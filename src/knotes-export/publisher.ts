/** PC-side real package publisher for K_Notes Mobile (`9_System/knotes-mobile/`).
 *  - Decoupled from Seek; targets Gemini Embedding API (`gemini-embedding-001`, 768-dim).
 *  - Chunks eligible markdown notes deterministically on PC and optionally requests
 *    batched document embeddings via the Python sidecar (`x-goog-api-key` header only,
 *    SHA-256 SQLite incremental cache outside the vault).
 *  - Falls back safely to `vectors: 0` lexical-only (`tokenizerVersion: 2`) when
 *    API key is missing or external embedding transfer is not approved.
 *  - Strictly read-only against vault notes; writes ONLY under `9_System/knotes-mobile/`.
 *  - Zero Node built-in imports so mobile-bundle loading stays clean. */

import type { App } from "obsidian";
import {
  getEffectiveExcludeGlobs,
  loadLlmWikiExcludePatterns,
} from "../dashboard/wiki-index";
import {
  KNOTES_MOBILE_PACKAGE_ROOT,
  buildKnotesMobilePackage,
  classifyExportPath,
  previewKnotesExport,
  stageAndCommitRelease,
  type ExportInputDoc,
  type KnotesExportPreview,
  type PackageWriter,
} from "./exporter";
import {
  KNOTES_GEMINI_MODEL_ID,
  KNOTES_GEMINI_VECTOR_DIM,
} from "./reader";

const DEFAULT_KEEP_RELEASES = 2;
const DEFAULT_EMBED_BATCH_SIZE = 64;
const MAX_EMBED_BATCH_CHARS = 180_000;
const MAX_CHUNK_CHARS = 1_600;
const DEFAULT_EXPORTER_VERSION = "0.1.77";

export interface VaultAdapterLike {
  exists(normalizedPath: string): Promise<boolean>;
  mkdir(normalizedPath: string): Promise<void>;
  writeBinary(normalizedPath: string, data: ArrayBuffer): Promise<void>;
  readBinary(normalizedPath: string): Promise<ArrayBuffer>;
  rename?(fromNormalizedPath: string, toNormalizedPath: string): Promise<void>;
  list?(normalizedPath: string): Promise<{ files: string[]; folders: string[] }>;
  remove?(normalizedPath: string): Promise<void>;
  rmdir?(normalizedPath: string, recursive?: boolean): Promise<void>;
}

function normRelPath(raw: string): string {
  return raw.replace(/\\/g, "/").trim().replace(/^\/+/, "");
}

function assertAllowedPackagePath(relPath: string): string {
  const norm = normRelPath(relPath);
  if (!norm || norm.includes("..")) {
    throw new Error(`INVALID_PACKAGE_PATH:${relPath}`);
  }
  const lower = norm.toLowerCase();
  if (lower.startsWith("9_system/ai vault search")) {
    throw new Error(`FORBIDDEN_LEGACY_PATH:${relPath}`);
  }
  if (!norm.startsWith(`${KNOTES_MOBILE_PACKAGE_ROOT}/`)) {
    throw new Error(`OUT_OF_PACKAGE_ROOT:${relPath}`);
  }
  return norm;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/** Obsidian `app.vault.adapter`-backed writer strictly sandboxed to `9_System/knotes-mobile/`. */
export class VaultPackageWriter implements PackageWriter {
  constructor(private readonly adapter: VaultAdapterLike) {}

  private async ensureParentDirs(relPath: string): Promise<void> {
    const parts = relPath.split("/");
    parts.pop();
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      if (!(await this.adapter.exists(current))) {
        await this.adapter.mkdir(current);
      }
    }
  }

  async writeFile(relPath: string, data: Uint8Array): Promise<void> {
    const safe = assertAllowedPackagePath(relPath);
    await this.ensureParentDirs(safe);
    await this.adapter.writeBinary(safe, toArrayBuffer(data));
  }

  async readFile(relPath: string): Promise<Uint8Array | null> {
    const safe = assertAllowedPackagePath(relPath);
    if (!(await this.adapter.exists(safe))) return null;
    const buf = await this.adapter.readBinary(safe);
    return new Uint8Array(buf);
  }

  async rename(fromRelPath: string, toRelPath: string): Promise<void> {
    const safeFrom = assertAllowedPackagePath(fromRelPath);
    const safeTo = assertAllowedPackagePath(toRelPath);
    if (typeof this.adapter.rename === "function") {
      await this.adapter.rename(safeFrom, safeTo);
      return;
    }
    const bytes = await this.readFile(safeFrom);
    if (!bytes) throw new Error(`RENAME_SOURCE_MISSING:${safeFrom}`);
    await this.writeFile(safeTo, bytes);
    if (typeof this.adapter.remove === "function") {
      await this.adapter.remove(safeFrom).catch(() => undefined);
    }
  }

  async deleteDir(relPath: string): Promise<void> {
    const safe = assertAllowedPackagePath(relPath);
    const releasesPrefix = `${KNOTES_MOBILE_PACKAGE_ROOT}/releases/`;
    if (!safe.startsWith(releasesPrefix) || safe.length <= releasesPrefix.length) {
      throw new Error(`REFUSED_DELETE_OUTSIDE_RELEASES:${safe}`);
    }
    if (!(await this.adapter.exists(safe))) return;
    if (typeof this.adapter.rmdir === "function") {
      await this.adapter.rmdir(safe, true);
      return;
    }
    if (typeof this.adapter.list === "function" && typeof this.adapter.remove === "function") {
      const listing = await this.adapter.list(safe);
      for (const file of listing.files || []) {
        await this.adapter.remove(file);
      }
      for (const folder of listing.folders || []) {
        await this.deleteDir(folder);
      }
    }
  }

  async listReleases(): Promise<string[]> {
    const dir = `${KNOTES_MOBILE_PACKAGE_ROOT}/releases`;
    if (!(await this.adapter.exists(dir)) || typeof this.adapter.list !== "function") {
      return [];
    }
    const listing = await this.adapter.list(dir);
    return (listing.folders || [])
      .map((f) => normRelPath(f).split("/").pop() || "")
      .filter(Boolean)
      .sort();
  }
}

export interface ChunkForEmbedding {
  chunkId: string;
  heading: string;
  startLine: number;
  endLine: number;
  body: string;
  embeddingText: string;
  vector?: Int8Array | null;
  scale?: number | null;
}

export interface EmbeddedChunkVector {
  vector: Int8Array;
  scale: number;
}

export interface KnotesEmbedBatchResponse {
  items: EmbeddedChunkVector[];
  cachedCount?: number;
  embeddedCount?: number;
}

export type KnotesEmbedChunksFn = (
  texts: string[],
  model: string,
  dim: number,
) => Promise<KnotesEmbedBatchResponse>;

export interface PublishProgress {
  stage: "reading_db" | "embedding" | "writing_snapshot";
  done: number;
  total: number;
  cachedCount: number;
}

export interface PublishKnotesOptions {
  releaseId?: string;
  exporterVersion?: string;
  excludeGlobs?: string[];
  mobileExcludeGlobs?: string[];
  batchSize?: number;
  allowExternalEmbedding?: boolean;
  allowLexicalFallback?: boolean;
  forceDropOverride?: boolean;
  keepReleases?: number;
  embedChunks?: KnotesEmbedChunksFn | null;
  writer?: PackageWriter;
  onProgress?: (progress: PublishProgress) => void;
}

export interface PublishKnotesResult {
  ok: boolean;
  releaseId: string | null;
  vectorMode: "gemini-768" | "lexical-only" | "blocked";
  preview: KnotesExportPreview | null;
  cachedChunks: number;
  embeddedChunks: number;
  totalBytes?: number;
  exportedFolder?: string;
  reason: string | null;
}

function fileStem(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/\.md$/i, "");
}

function extractTitle(path: string, content: string): string {
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const fmMatch = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (fmMatch) {
    for (const line of fmMatch[1].split("\n")) {
      const m = /^(?:title|name):\s*(.+)$/.exec(line);
      if (m) {
        const val = m[1].trim().replace(/^['"]|['"]$/g, "");
        if (val) return val;
      }
    }
  }
  return fileStem(path);
}

/** Deterministic heading/paragraph markdown chunker for knotes-mobile/1 publishing.
 *  Preserves 1-based line ranges and builds `${title} > ${heading}\n\n${body}` for Gemini embedding. */
export function chunkMarkdownForKnotesExport(
  path: string,
  content: string,
  maxChunkChars = MAX_CHUNK_CHARS,
): ChunkForEmbedding[] {
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const title = extractTitle(path, normalized);

  let startIdx = 0;
  if (lines[0]?.trim() === "---") {
    const closeIdx = lines.findIndex(
      (line, idx) => idx > 0 && (line.trim() === "---" || line.trim() === "..."),
    );
    if (closeIdx > 0) startIdx = closeIdx + 1;
  }

  interface Section {
    heading: string;
    startLine: number;
    endLine: number;
    lines: string[];
  }

  const sections: Section[] = [];
  let current: Section | null = null;
  let activeHeading = title;

  const flush = () => {
    if (!current) return;
    const text = current.lines.join("\n").trim();
    if (text) {
      sections.push(current);
    }
    current = null;
  };

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    const hMatch = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
    if (hMatch) {
      flush();
      activeHeading = hMatch[2].trim() || title;
      current = {
        heading: activeHeading,
        startLine: i + 1,
        endLine: i + 1,
        lines: [line],
      };
      continue;
    }
    if (!current) {
      if (!line.trim()) continue;
      current = {
        heading: activeHeading,
        startLine: i + 1,
        endLine: i + 1,
        lines: [line],
      };
    } else {
      current.lines.push(line);
      current.endLine = i + 1;
    }
  }
  flush();

  if (sections.length === 0) {
    return [
      {
        chunkId: `${path}:0`,
        heading: title,
        startLine: 1,
        endLine: Math.max(1, lines.length),
        body: "",
        embeddingText: title.slice(0, 15_000),
      },
    ];
  }

  const chunks: ChunkForEmbedding[] = [];
  const MAX_EMBED_TEXT_CHARS = 15_000;
  const formatEmbedText = (heading: string, body: string): string => {
    const prefix = `${title} > ${heading}`.slice(0, 500);
    const full = `${prefix}\n\n${body}`;
    return full.length > MAX_EMBED_TEXT_CHARS
      ? full.slice(0, MAX_EMBED_TEXT_CHARS)
      : full;
  };
  for (const sec of sections) {
    const secText = sec.lines.join("\n").trim();
    if (secText.length <= maxChunkChars) {
      chunks.push({
        chunkId: `${path}:${chunks.length}`,
        heading: sec.heading,
        startLine: sec.startLine,
        endLine: sec.endLine,
        body: secText,
        embeddingText: formatEmbedText(sec.heading, secText),
      });
      continue;
    }
    // Split oversized section on line boundaries and slice oversized single lines
    let buf: string[] = [];
    let bufStart = sec.startLine;
    let bufLen = 0;
    const emitSub = (endLine: number) => {
      const body = buf.join("\n").trim();
      if (!body) return;
      chunks.push({
        chunkId: `${path}:${chunks.length}`,
        heading: sec.heading,
        startLine: bufStart,
        endLine: Math.max(bufStart, endLine),
        body,
        embeddingText: formatEmbedText(sec.heading, body),
      });
    };
    for (let offset = 0; offset < sec.lines.length; offset++) {
      const line = sec.lines[offset];
      const lineNo = sec.startLine + offset;
      if (line.length > maxChunkChars) {
        if (buf.length > 0) {
          emitSub(lineNo - 1);
          buf = [];
          bufLen = 0;
        }
        let pos = 0;
        while (pos < line.length) {
          let end = Math.min(pos + maxChunkChars, line.length);
          if (end < line.length) {
            const code = line.charCodeAt(end - 1);
            if (code >= 0xd800 && code <= 0xdbff) {
              end = Math.max(pos + 1, end - 1);
            }
          }
          const piece = line.slice(pos, end).trim();
          pos = end;
          if (!piece) continue;
          chunks.push({
            chunkId: `${path}:${chunks.length}`,
            heading: sec.heading,
            startLine: lineNo,
            endLine: lineNo,
            body: piece,
            embeddingText: formatEmbedText(sec.heading, piece),
          });
        }
        bufStart = lineNo + 1;
        continue;
      }
      if (buf.length > 0 && bufLen + line.length + 1 > maxChunkChars) {
        emitSub(lineNo - 1);
        buf = [];
        bufStart = lineNo;
        bufLen = 0;
      }
      buf.push(line);
      bufLen += line.length + 1;
    }
    if (buf.length > 0) emitSub(sec.endLine);
  }

  return chunks;
}

function makeReleaseId(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}` +
    `-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`
  );
}

function decodeUtf8Bytes(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function isKeyMissingError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  const message = err instanceof Error ? err.message : String(err);
  return code === "GEMINI_API_KEY_MISSING" || message.includes("GEMINI_API_KEY_MISSING");
}

function isValidGeminiVector(vec: unknown, scale: unknown): vec is Int8Array {
  return (
    vec instanceof Int8Array &&
    vec.length === KNOTES_GEMINI_VECTOR_DIM &&
    typeof scale === "number" &&
    Number.isFinite(scale) &&
    scale > 0
  );
}

/** Build, verify, and atomically publish `9_System/knotes-mobile/` release
 *  targeting Gemini Embedding API (`gemini-embedding-001`, 768-dim).
 *  Never touches excluded notes or legacy `9_System/AI Vault Search/mobile-index/`. */
export async function publishVaultToKnotesMobile(
  app: App,
  options: PublishKnotesOptions = {},
): Promise<PublishKnotesResult> {
  const writer =
    options.writer ?? new VaultPackageWriter(app.vault.adapter as unknown as VaultAdapterLike);
  await loadLlmWikiExcludePatterns(app, true);
  const effectiveExcludes = [
    ...getEffectiveExcludeGlobs(app, options.excludeGlobs ?? []),
    ...(options.mobileExcludeGlobs ?? []),
  ];
  const allowLexicalFallback = options.allowLexicalFallback ?? true;

  // Read previous pointer/manifest if present (for rollback metadata & drop guard)
  let previousReleaseId: string | null = null;
  let previousDocCount: number | undefined;
  try {
    const prevPtrBytes = await writer.readFile(`${KNOTES_MOBILE_PACKAGE_ROOT}/current.json`);
    if (prevPtrBytes) {
      const ptr = JSON.parse(decodeUtf8Bytes(prevPtrBytes)) as {
        releaseId?: string;
        manifestPath?: string;
      };
      if (
        typeof ptr.releaseId === "string" &&
        /^[A-Za-z0-9_-]+$/.test(ptr.releaseId) &&
        ptr.manifestPath === `releases/${ptr.releaseId}/manifest.json`
      ) {
        previousReleaseId = ptr.releaseId;
        const prevManifestBytes = await writer.readFile(
          `${KNOTES_MOBILE_PACKAGE_ROOT}/${ptr.manifestPath}`,
        );
        if (prevManifestBytes) {
          const prevManifest = JSON.parse(decodeUtf8Bytes(prevManifestBytes)) as {
            counts?: { docs?: number };
          };
          if (typeof prevManifest.counts?.docs === "number") {
            previousDocCount = prevManifest.counts.docs;
          }
        }
      }
    }
  } catch {
    previousReleaseId = null;
    previousDocCount = undefined;
  }

  // Filter markdown files BEFORE reading contents
  options.onProgress?.({
    stage: "reading_db",
    done: 0,
    total: 0,
    cachedCount: 0,
  });
  const allMdFiles = app.vault?.getMarkdownFiles?.() ?? [];
  const eligibleFiles = allMdFiles.filter(
    (file) => classifyExportPath(file.path, effectiveExcludes) !== "excluded",
  );

  // Enforce >50% doc-drop guard BEFORE reading files or calling external Gemini API
  if (
    previousDocCount !== undefined &&
    previousDocCount >= 10 &&
    eligibleFiles.length < previousDocCount * 0.5 &&
    !options.forceDropOverride
  ) {
    const dropPct = Math.round(
      ((previousDocCount - eligibleFiles.length) / previousDocCount) * 100,
    );
    return {
      ok: false,
      releaseId: null,
      vectorMode: "blocked",
      preview: null,
      cachedChunks: 0,
      embeddedChunks: 0,
      reason: `Eligible document count dropped by ${dropPct}% (${previousDocCount} -> ${eligibleFiles.length}); aborted before embedding`,
    };
  }

  const inputDocs: ExportInputDoc[] = [];
  const embedTargets: ChunkForEmbedding[] = [];
  for (const file of eligibleFiles) {
    const content = await app.vault.read(file);
    const norm = normRelPath(file.path);
    const chunks = chunkMarkdownForKnotesExport(norm, content);
    for (const chunk of chunks) {
      if (chunk.embeddingText.trim()) {
        embedTargets.push(chunk);
      }
    }
    inputDocs.push({
      path: norm,
      content,
      mtime: file.stat?.mtime ?? 0,
      size: file.stat?.size ?? content.length,
      chunks,
    });
  }

  // Optional Gemini 768-dim embedding pass (strictly gated by consent & callback)
  let vectorMode: PublishKnotesResult["vectorMode"] = "lexical-only";
  let cachedChunks = 0;
  let embeddedChunks = 0;
  let fallbackReason: string | null = null;

  const canEmbed =
    Boolean(options.allowExternalEmbedding) &&
    typeof options.embedChunks === "function" &&
    embedTargets.length > 0;

  if (canEmbed) {
    const batchSize = Math.max(
      1,
      Math.min(100, Math.round(options.batchSize ?? DEFAULT_EMBED_BATCH_SIZE)),
    );
    const embedFn = options.embedChunks!;
    try {
      let idx = 0;
      while (idx < embedTargets.length) {
        const batch: ChunkForEmbedding[] = [];
        let batchChars = 0;
        while (idx < embedTargets.length && batch.length < batchSize) {
          const next = embedTargets[idx];
          const textLen = next.embeddingText.length;
          if (batch.length > 0 && batchChars + textLen > MAX_EMBED_BATCH_CHARS) {
            break;
          }
          batch.push(next);
          batchChars += textLen;
          idx++;
        }
        const resp = await embedFn(
          batch.map((c) => c.embeddingText),
          KNOTES_GEMINI_MODEL_ID,
          KNOTES_GEMINI_VECTOR_DIM,
        );
        if (!resp || !Array.isArray(resp.items) || resp.items.length !== batch.length) {
          throw new Error("GEMINI_EMBED_COUNT_MISMATCH");
        }
        for (let i = 0; i < batch.length; i++) {
          const entry = resp.items[i];
          if (!isValidGeminiVector(entry?.vector, entry?.scale)) {
            throw new Error("GEMINI_EMBED_INVALID_VECTOR");
          }
          batch[i].vector = entry.vector;
          batch[i].scale = entry.scale;
        }
        cachedChunks += Number(resp.cachedCount ?? 0) || 0;
        embeddedChunks += Number(resp.embeddedCount ?? 0) || 0;
        options.onProgress?.({
          stage: "embedding",
          done: idx,
          total: embedTargets.length,
          cachedCount: cachedChunks,
        });
      }
      vectorMode = "gemini-768";
    } catch (err) {
      // Clear any partial vectors before falling back or aborting
      for (const target of embedTargets) {
        target.vector = null;
        target.scale = null;
      }
      cachedChunks = 0;
      embeddedChunks = 0;
      if (allowLexicalFallback) {
        vectorMode = "lexical-only";
        fallbackReason = isKeyMissingError(err)
          ? "GEMINI_API_KEY_MISSING"
          : err instanceof Error
            ? err.message
            : String(err);
      } else {
        return {
          ok: false,
          releaseId: null,
          vectorMode: "blocked",
          preview: null,
          cachedChunks: 0,
          embeddedChunks: 0,
          reason: isKeyMissingError(err)
            ? "GEMINI_API_KEY_MISSING"
            : err instanceof Error
              ? err.message
              : String(err),
        };
      }
    }
  } else if (!allowLexicalFallback && embedTargets.length > 0) {
    return {
      ok: false,
      releaseId: null,
      vectorMode: "blocked",
      preview: null,
      cachedChunks: 0,
      embeddedChunks: 0,
      reason: options.allowExternalEmbedding
        ? "GEMINI_EMBEDDER_UNAVAILABLE"
        : "EXTERNAL_EMBEDDING_NOT_APPROVED",
    };
  }

  const preview = previewKnotesExport(inputDocs, {
    excludeGlobs: effectiveExcludes,
    previousDocCount,
  });

  if (preview.blocked && !options.forceDropOverride) {
    return {
      ok: false,
      releaseId: null,
      vectorMode,
      preview,
      cachedChunks,
      embeddedChunks,
      reason: preview.warnings[0] ?? "EXPORT_BLOCKED_BY_GUARD",
    };
  }

  const now = new Date();
  let releaseId = options.releaseId ?? makeReleaseId(now);
  if (!options.releaseId && releaseId === previousReleaseId) {
    const ms = String(now.getUTCMilliseconds()).padStart(3, "0");
    releaseId = `${releaseId}-${ms}`;
    if (releaseId === previousReleaseId) {
      releaseId = `${releaseId}-2`;
    }
  }
  const pkg = buildKnotesMobilePackage(inputDocs, {
    releaseId,
    previousReleaseId,
    exporterVersion: options.exporterVersion ?? DEFAULT_EXPORTER_VERSION,
    excludeGlobs: effectiveExcludes,
    previousDocCount,
  });

  options.onProgress?.({
    stage: "writing_snapshot",
    done: embedTargets.length,
    total: embedTargets.length,
    cachedCount: cachedChunks,
  });
  // Always retain at least the immediate previous release for rollback safety
  await stageAndCommitRelease(writer, pkg, {
    purgePrevious: false,
    previousReleaseId,
  });

  let totalBytes = pkg.currentJsonBytes.byteLength + pkg.manifestBytes.byteLength;
  for (const data of Object.values(pkg.files)) {
    totalBytes += data.byteLength;
  }

  // Prune older releases beyond `keepReleases` (default 2)
  const keepCount = Math.max(2, options.keepReleases ?? DEFAULT_KEEP_RELEASES);
  if (writer instanceof VaultPackageWriter && writer.deleteDir) {
    const releases = await writer.listReleases().catch(() => []);
    const toDelete = releases
      .filter((id) => id !== releaseId && id !== previousReleaseId)
      .slice(0, Math.max(0, releases.length - keepCount));
    for (const oldId of toDelete) {
      await writer.deleteDir(`${KNOTES_MOBILE_PACKAGE_ROOT}/releases/${oldId}`).catch(() => undefined);
    }
  }

  return {
    ok: true,
    releaseId,
    vectorMode,
    preview,
    cachedChunks,
    embeddedChunks,
    totalBytes,
    exportedFolder: KNOTES_MOBILE_PACKAGE_ROOT,
    reason: fallbackReason,
  };
}
