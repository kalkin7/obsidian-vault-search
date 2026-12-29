/** PC-side real package publisher for K_Notes Mobile (`9_System/knotes-mobile/`).
 *  - Strictly read-only against Seek store & vault notes; writes ONLY under `9_System/knotes-mobile/`.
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
import { KNOTES_VECTOR_DIM } from "./reader";
import {
  captureSeekSnapshot,
  diagnoseSeekStore,
  extractTierChunkBody,
  isSeekSnapshotConsistent,
  resolveTiersByIdsMap,
  type SeekDiagnosticReport,
  type SeekFileRecord,
  type SeekMetaRecord,
  type SeekPluginDiagnosticHandle,
} from "./seek-diagnostics";

const MIN_BATCH_SIZE = 128;
const MAX_BATCH_SIZE = 256;
const DEFAULT_BATCH_SIZE = 192;
const DEFAULT_KEEP_RELEASES = 2;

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

export type ExtractedChunkInput = NonNullable<ExportInputDoc["chunks"]>[number];

export interface ExtractSeekOptions {
  batchSize?: number;
  includeGlobs?: string[];
  excludeGlobs?: string[];
  allowLexicalFallback?: boolean;
  seekHandle?: SeekPluginDiagnosticHandle | null;
  existingMarkdownPaths?: Set<string>;
}

export interface ExtractSeekResult {
  mode: "seek-vectors" | "lexical-only" | "blocked";
  chunksByPath: Map<string, ExtractedChunkInput[]>;
  report: SeekDiagnosticReport;
  reason: string | null;
}

function getSeekPluginHandle(app: App): SeekPluginDiagnosticHandle | null {
  const manager = (app as unknown as {
    plugins?: {
      enabledPlugins?: Set<string>;
      plugins?: Record<string, unknown>;
      getPlugin?: (id: string) => unknown;
    };
  }).plugins;
  if (!manager) return null;
  const seekIds = ["seek-knotes", "seek"];
  const enabled = manager.enabledPlugins;
  if (enabled instanceof Set && !seekIds.some((id) => enabled.has(id))) {
    return null;
  }
  const plugin = seekIds
    .map((id) =>
      typeof manager.getPlugin === "function"
        ? manager.getPlugin(id)
        : manager.plugins?.[id],
    )
    .find((entry) => entry && typeof entry === "object");
  return plugin && typeof plugin === "object"
    ? (plugin as SeekPluginDiagnosticHandle)
    : null;
}

function clampBatchSize(raw?: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return DEFAULT_BATCH_SIZE;
  return Math.max(MIN_BATCH_SIZE, Math.min(MAX_BATCH_SIZE, Math.round(raw)));
}

function isValidVectorPair(q: unknown, s: unknown): q is Int8Array {
  return (
    q instanceof Int8Array &&
    q.length === KNOTES_VECTOR_DIM &&
    typeof s === "number" &&
    Number.isFinite(s) &&
    s > 0
  );
}

/** Extract Seek chunks in bounded 128-256 batches after passing the 100-sample gate.
 *  Falls back to `listAllEmbeddings()` once if `getTiersByIds` omits vectors. */
export async function extractSeekChunksInBatches(
  app: App,
  options: ExtractSeekOptions = {},
): Promise<ExtractSeekResult> {
  const batchSize = clampBatchSize(options.batchSize);
  const report = await diagnoseSeekStore(app, {
    includeGlobs: options.includeGlobs,
    excludeGlobs: options.excludeGlobs,
    seekHandle: options.seekHandle,
    existingMarkdownPaths: options.existingMarkdownPaths,
  });

  if (!report.available || !report.publishSafe) {
    if (options.allowLexicalFallback) {
      return {
        mode: "lexical-only",
        chunksByPath: new Map(),
        report,
        reason: report.reason,
      };
    }
    return {
      mode: "blocked",
      chunksByPath: new Map(),
      report,
      reason: report.reason || "SEEK_DIAGNOSTIC_FAILED",
    };
  }

  const handle =
    options.seekHandle !== undefined ? options.seekHandle : getSeekPluginHandle(app);
  const existingMd = options.existingMarkdownPaths
    ? new Set([...options.existingMarkdownPaths].map(normRelPath))
    : new Set((app.vault?.getMarkdownFiles?.() ?? []).map((f) => normRelPath(f.path)));
  const excludes = options.excludeGlobs ?? [];

  // Option B primary path: prefer Seek's public read-only exportIndexForCompanion API
  if (handle && typeof handle.exportIndexForCompanion === "function") {
    const snapshot = await handle
      .exportIndexForCompanion({ batchSize, includeBodies: true })
      .catch(() => null);
    if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.chunks)) {
      return options.allowLexicalFallback
        ? { mode: "lexical-only", chunksByPath: new Map(), report, reason: "COMPANION_EXPORT_API_FAILED" }
        : { mode: "blocked", chunksByPath: new Map(), report, reason: "COMPANION_EXPORT_API_FAILED" };
    }
    if (!snapshot.consistent) {
      return {
        mode: "blocked",
        chunksByPath: new Map(),
        report: {
          ...report,
          snapshotConsistent: false,
          publishSafe: false,
          reason: "INDEX_CHANGED_DURING_EXPORT",
        },
        reason: "INDEX_CHANGED_DURING_EXPORT",
      };
    }

    const chunksByPath = new Map<string, ExtractedChunkInput[]>();
    const seenIds = new Set<string>();
    for (const row of snapshot.chunks) {
      const id = typeof row?.chunk_id === "string" ? row.chunk_id.trim() : "";
      const notePath = typeof row?.note_path === "string" ? normRelPath(row.note_path) : "";
      if (!id || !notePath || seenIds.has(id)) continue;
      seenIds.add(id);
      if (!existingMd.has(notePath)) continue;
      if (classifyExportPath(notePath, excludes) === "excluded") continue;

      const heading = Array.isArray(row.heading_path) && row.heading_path.length > 0
        ? String(row.heading_path[0])
        : notePath.split("/").pop()?.replace(/\.md$/i, "") ?? "";
      const startLine = Math.max(1, Math.floor(Number(row.start_line ?? 1) || 1));
      const endLine = Math.max(startLine, Math.floor(Number(row.end_line ?? startLine) || startLine));
      const hasValidVec = !row.lexicalOnly && isValidVectorPair(row.vector, row.scale);

      const entry: ExtractedChunkInput = {
        chunkId: id,
        heading,
        startLine,
        endLine,
        body: typeof row.content === "string" ? row.content : undefined,
        vector: hasValidVec ? (row.vector as Int8Array) : null,
        scale: hasValidVec ? (row.scale as number) : null,
      };
      const arr = chunksByPath.get(notePath) ?? [];
      arr.push(entry);
      chunksByPath.set(notePath, arr);
    }

    return {
      mode: "seek-vectors",
      chunksByPath,
      report,
      reason: null,
    };
  }

  const store = handle?.store;
  if (!handle || !store?.listAllMeta || !store.listFileRecords || !store.getTiersByIds) {
    return options.allowLexicalFallback
      ? { mode: "lexical-only", chunksByPath: new Map(), report, reason: "SEEK_PLUGIN_UNAVAILABLE" }
      : { mode: "blocked", chunksByPath: new Map(), report, reason: "SEEK_PLUGIN_UNAVAILABLE" };
  }

  const statsBefore =
    typeof handle.getIndexStats === "function"
      ? await handle.getIndexStats().catch(() => null)
      : null;
  const metaBefore = store.getMeta
    ? await Promise.resolve(store.getMeta()).catch(() => null)
    : null;
  const filesBefore: SeekFileRecord[] =
    (await Promise.resolve(store.listFileRecords()).catch(() => [])) || [];
  const filePathsBefore = filesBefore
    .map((r) => normRelPath(String(r?.note_path ?? r?.path ?? "")))
    .filter(Boolean);
  const snapBefore = captureSeekSnapshot(
    statsBefore && typeof statsBefore === "object" ? statsBefore : null,
    metaBefore && typeof metaBefore === "object" ? metaBefore : null,
    filePathsBefore,
  );

  const allMeta: SeekMetaRecord[] = (await Promise.resolve(store.listAllMeta())) || [];
  const seenIds = new Set<string>();
  const eligible: Array<{ id: string; notePath: string; meta: SeekMetaRecord }> = [];

  for (const row of allMeta) {
    const id = typeof row?.chunk_id === "string" ? row.chunk_id.trim() : "";
    const notePath = typeof row?.note_path === "string" ? normRelPath(row.note_path) : "";
    if (!id || !notePath || seenIds.has(id)) continue;
    seenIds.add(id);
    if (!existingMd.has(notePath)) continue;
    if (classifyExportPath(notePath, excludes) === "excluded") continue;
    eligible.push({ id, notePath, meta: row });
  }

  const chunksByPath = new Map<string, ExtractedChunkInput[]>();
  const missingVectorIds: Array<{ item: { id: string; notePath: string; meta: SeekMetaRecord }; target: ExtractedChunkInput }> = [];

  for (let i = 0; i < eligible.length; i += batchSize) {
    const batch = eligible.slice(i, i + batchSize);
    const batchIds = batch.map((item) => item.id);
    const tierMap = resolveTiersByIdsMap(
      batchIds,
      await store.getTiersByIds(batchIds),
    );

    for (const item of batch) {
      const tier = tierMap.get(item.id);
      const headingRaw = item.meta.heading ?? item.meta.heading_path;
      const heading = Array.isArray(headingRaw)
        ? String(headingRaw[0] ?? "")
        : typeof headingRaw === "string"
          ? headingRaw
          : item.notePath.split("/").pop()?.replace(/\.md$/i, "") ?? "";
      const startLine = Math.max(1, Math.floor(Number(item.meta.start_line ?? 1) || 1));
      const endLine = Math.max(startLine, Math.floor(Number(item.meta.end_line ?? startLine) || startLine));

      const isLexicalOnly = item.meta.lexicalOnly === true || tier?.lexicalOnly === true;
      let vector: Int8Array | null = null;
      let scale: number | null = null;

      if (!isLexicalOnly && tier && isValidVectorPair(tier.q?.q, tier.q?.s)) {
        vector = tier.q!.q as Int8Array;
        scale = tier.q!.s as number;
      }

      const chunkEntry: ExtractedChunkInput = {
        chunkId: item.id,
        heading,
        startLine,
        endLine,
        body: extractTierChunkBody(tier) ?? undefined,
        vector,
        scale,
      };
      if (!isLexicalOnly && vector === null) {
        missingVectorIds.push({ item, target: chunkEntry });
      }
      const arr = chunksByPath.get(item.notePath) ?? [];
      arr.push(chunkEntry);
      chunksByPath.set(item.notePath, arr);
    }
  }

  // Fallback once to listAllEmbeddings if getTiersByIds left non-lexical chunks without vectors
  if (missingVectorIds.length > 0 && typeof store.listAllEmbeddings === "function") {
    const fallbackRaw = await store.listAllEmbeddings().catch(() => null);
    const fallbackMap = new Map<string, { q?: unknown; s?: unknown }>();
    if (Array.isArray(fallbackRaw)) {
      for (const row of fallbackRaw) {
        const key = String(row?.chunk_id ?? row?.id ?? "").trim();
        if (key && row?.q) fallbackMap.set(key, row.q);
      }
    } else if (
      fallbackRaw &&
      typeof fallbackRaw === "object" &&
      Array.isArray(fallbackRaw.ids) &&
      Array.isArray(fallbackRaw.vecs)
    ) {
      const count = Math.min(fallbackRaw.ids.length, fallbackRaw.vecs.length);
      for (let i = 0; i < count; i++) {
        const key = String(fallbackRaw.ids[i] ?? "").trim();
        const vec = fallbackRaw.vecs[i];
        if (key && vec && typeof vec === "object") {
          fallbackMap.set(key, vec);
        }
      }
    }
    for (const entry of missingVectorIds) {
      const fb = fallbackMap.get(entry.item.id);
      if (fb && isValidVectorPair(fb.q, fb.s)) {
        entry.target.vector = fb.q;
        entry.target.scale = fb.s as number;
      }
    }
  }

  // Snapshot consistency check after extraction
  const statsAfter =
    typeof handle.getIndexStats === "function"
      ? await handle.getIndexStats().catch(() => null)
      : null;
  const metaAfter = store.getMeta
    ? await Promise.resolve(store.getMeta()).catch(() => null)
    : null;
  const filesAfter: SeekFileRecord[] =
    (await Promise.resolve(store.listFileRecords()).catch(() => [])) || [];
  const filePathsAfter = filesAfter
    .map((r) => normRelPath(String(r?.note_path ?? r?.path ?? "")))
    .filter(Boolean);
  const snapAfter = captureSeekSnapshot(
    statsAfter && typeof statsAfter === "object" ? statsAfter : null,
    metaAfter && typeof metaAfter === "object" ? metaAfter : null,
    filePathsAfter,
  );

  if (!isSeekSnapshotConsistent(snapBefore, snapAfter)) {
    return {
      mode: "blocked",
      chunksByPath: new Map(),
      report: { ...report, snapshotConsistent: false, publishSafe: false, reason: "INDEX_CHANGED_DURING_EXPORT" },
      reason: "INDEX_CHANGED_DURING_EXPORT",
    };
  }

  return {
    mode: "seek-vectors",
    chunksByPath,
    report,
    reason: null,
  };
}

export interface PublishKnotesOptions {
  releaseId?: string;
  excludeGlobs?: string[];
  mobileExcludeGlobs?: string[];
  batchSize?: number;
  allowLexicalFallback?: boolean;
  forceDropOverride?: boolean;
  keepReleases?: number;
  seekHandle?: SeekPluginDiagnosticHandle | null;
  writer?: PackageWriter;
}

export interface PublishKnotesResult {
  ok: boolean;
  releaseId: string | null;
  vectorMode: "seek-vectors" | "lexical-only" | "blocked";
  preview: KnotesExportPreview | null;
  reason: string | null;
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

/** Build, verify, and atomically publish `9_System/knotes-mobile/` release.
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
  const allMdFiles = app.vault?.getMarkdownFiles?.() ?? [];
  const eligibleFiles = allMdFiles.filter(
    (file) => classifyExportPath(file.path, effectiveExcludes) !== "excluded",
  );
  const eligiblePathSet = new Set(eligibleFiles.map((f) => normRelPath(f.path)));

  const seekResult = await extractSeekChunksInBatches(app, {
    batchSize: options.batchSize,
    excludeGlobs: effectiveExcludes,
    allowLexicalFallback: options.allowLexicalFallback ?? true,
    seekHandle: options.seekHandle,
    existingMarkdownPaths: eligiblePathSet,
  });

  if (seekResult.mode === "blocked") {
    return {
      ok: false,
      releaseId: null,
      vectorMode: "blocked",
      preview: null,
      reason: seekResult.reason ?? "SEEK_EXTRACTION_BLOCKED",
    };
  }

  const inputDocs: ExportInputDoc[] = [];
  for (const file of eligibleFiles) {
    const content = await app.vault.read(file);
    const norm = normRelPath(file.path);
    const extracted = seekResult.chunksByPath.get(norm);
    inputDocs.push({
      path: norm,
      content,
      mtime: file.stat?.mtime ?? 0,
      size: file.stat?.size ?? content.length,
      chunks: extracted && extracted.length > 0 ? extracted : undefined,
    });
  }

  const preview = previewKnotesExport(inputDocs, {
    excludeGlobs: effectiveExcludes,
    previousDocCount,
  });

  if (preview.blocked && !options.forceDropOverride) {
    return {
      ok: false,
      releaseId: null,
      vectorMode: seekResult.mode,
      preview,
      reason: preview.warnings[0] ?? "EXPORT_BLOCKED_BY_GUARD",
    };
  }

  const releaseId = options.releaseId ?? makeReleaseId();
  const pkg = buildKnotesMobilePackage(inputDocs, {
    releaseId,
    previousReleaseId,
    seekVersion: seekResult.report.seekVersion ?? "unavailable",
    excludeGlobs: effectiveExcludes,
    previousDocCount,
  });

  // Always retain at least the immediate previous release for rollback safety
  await stageAndCommitRelease(writer, pkg, {
    purgePrevious: false,
    previousReleaseId,
  });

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
    vectorMode: seekResult.mode,
    preview,
    reason: null,
  };
}
