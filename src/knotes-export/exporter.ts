/** Read-only K_Notes Mobile package exporter (`9_System/knotes-mobile/`).
 *  Targets Gemini Embedding API (`gemini-embedding-001`, 768-dim) contract,
 *  strictly separated from legacy `mobile_export.py` snapshot folder.
 *  Zero Node built-in imports so mobile bundle loading stays clean. */

import { gzipSync, strToU8 } from "fflate";
import { sha256BytesHex, sha256Hex } from "../sha256";
import { isObsidianConfigPath, isPathInScope, isSafeVaultRelativePath } from "../mobile/scope";
import { KNOTES_TOKENIZER_VERSION, tokenizeKnotesText } from "./tokenizer";
import {
  KNOTES_GEMINI_MODEL_ID,
  KNOTES_GEMINI_MODEL_PROVIDER,
  KNOTES_GEMINI_TASK_DOCUMENT,
  KNOTES_GEMINI_TASK_QUERY,
  KNOTES_GEMINI_VECTOR_DIM,
  KNOTES_MOBILE_SCHEMA,
  KNOTES_VECTOR_LAYOUT,
  verifyAndReadKnotesPackage,
  type KnotesChunkRecord,
  type KnotesCurrentPointer,
  type KnotesDocRecord,
  type KnotesLinkRecord,
  type KnotesManifest,
  type KnotesManifestFileEntry,
  type KnotesTermIndex,
  type KnotesWikiRecord,
} from "./reader";

export const KNOTES_EXPORTER_ID = "vault-search-gemini";
export const KNOTES_DEFAULT_CHUNKER_VERSION = 1;

export const KNOTES_MOBILE_PACKAGE_ROOT = "9_System/knotes-mobile";
export const KNOTES_ALLOWED_WIKI_PREFIXES = [
  "8_Wiki/issues/apt/",
  "8_Wiki/entities/",
  "8_Wiki/decisions/",
  "8_Wiki/law/",
  "8_Wiki/facilities/",
];
export const KNOTES_ALLOWED_SOURCE_PREFIXES = [
  "1_Journal/daily/",
  "2_Notes/",
  "3_External/apt_news/",
];

const MAX_EXCERPTS_PER_DOC = 2;
const MAX_EXCERPT_CHARS = 120;
const MAX_EXCERPT_RATIO = 0.3;
const MANAGED_BASENAMES = new Set(["_index.md", "_log.md", "_schema.md", "status.md"]);

export interface ExportInputDoc {
  path: string;
  content: string;
  mtime: number;
  size: number;
  /** Optional pre-computed 768-dim Int8 vector + scale per document chunk. */
  chunks?: Array<{
    chunkId?: string;
    heading: string;
    startLine: number;
    endLine: number;
    body?: string;
    vector?: Int8Array | null;
    scale?: number | null;
  }>;
}

export interface KnotesExportOptions {
  releaseId: string;
  previousReleaseId?: string | null;
  createdAt?: string;
  exporterVersion?: string;
  chunkerVersion?: number;
  excludeGlobs?: string[];
  mobileExcludeGlobs?: string[];
  previousDocCount?: number;
}

export interface KnotesExportPreview {
  eligibleDocs: number;
  wikiDocs: number;
  sourceDocs: number;
  excludedDocs: number;
  lexicalOnlyChunks: number;
  vectorChunks: number;
  missingSourceLinks: number;
  estimatedBytes: number;
  warnings: string[];
  blocked: boolean;
}

export interface BuiltKnotesPackage {
  releaseId: string;
  currentJsonBytes: Uint8Array;
  manifestBytes: Uint8Array;
  files: Record<string, Uint8Array>;
  preview: KnotesExportPreview;
}

export interface PackageWriter {
  writeFile(relPath: string, data: Uint8Array): Promise<void>;
  readFile(relPath: string): Promise<Uint8Array | null>;
  rename?(fromRelPath: string, toRelPath: string): Promise<void>;
  deleteDir?(relPath: string): Promise<void>;
}

function normPath(raw: string): string {
  return raw.replace(/\\/g, "/").trim().replace(/^\/+/, "");
}

function isManagedFile(path: string): boolean {
  const lower = path.toLowerCase();
  if (lower.endsWith(".base")) return true;
  const base = lower.split("/").pop() ?? lower;
  return MANAGED_BASENAMES.has(base) || base.startsWith("_");
}

function isAlwaysForbidden(path: string): boolean {
  const parts = path.split("/");
  if (parts.some((p) => p.startsWith("."))) return true;
  const first = parts[0]?.toLowerCase() ?? "";
  if (first === "9_system" || first === ".obsidian") return true;
  if (parts.some((p) => /^(?:backup|tmp|temp|cache)$/i.test(p))) return true;
  return false;
}

export function classifyExportPath(
  rawPath: string,
  excludeGlobs: string[],
): "wiki" | "source" | "excluded" {
  const path = normPath(rawPath);
  if (
    !isSafeVaultRelativePath(path) ||
    isObsidianConfigPath(path) ||
    isAlwaysForbidden(path) ||
    isManagedFile(path) ||
    !path.toLowerCase().endsWith(".md")
  ) {
    return "excluded";
  }
  if (!isPathInScope(path, [], excludeGlobs)) return "excluded";
  if (KNOTES_ALLOWED_WIKI_PREFIXES.some((p) => path.startsWith(p))) return "wiki";
  if (KNOTES_ALLOWED_SOURCE_PREFIXES.some((p) => path.startsWith(p))) return "source";
  return "excluded";
}

function parseFrontmatter(content: string): { fm: Record<string, string | string[]>; body: string } {
  const normalized = content.replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (!match) return { fm: {}, body: normalized.trim() };
  const fm: Record<string, string | string[]> = {};
  const lines = match[1].split("\n");
  let listKey: string | null = null;
  for (const line of lines) {
    const item = /^\s+-\s+(.+)$/.exec(line);
    if (item && listKey) {
      const current = Array.isArray(fm[listKey]) ? (fm[listKey] as string[]) : [];
      current.push(item[1].trim().replace(/^['"]|['"]$/g, ""));
      fm[listKey] = current;
      continue;
    }
    const kv = /^([a-zA-Z0-9_-]+):\s*(.*)$/.exec(line);
    if (kv) {
      const key = kv[1];
      const val = kv[2].trim();
      if (!val) {
        listKey = key;
        fm[key] = [];
      } else if (val.startsWith("[") && val.endsWith("]")) {
        listKey = null;
        const inner = val.slice(1, -1).trim();
        fm[key] = inner
          ? inner
              .split(",")
              .map((part) => part.trim().replace(/^['"]|['"]$/g, ""))
              .filter(Boolean)
          : [];
      } else {
        listKey = null;
        fm[key] = val.replace(/^['"]|['"]$/g, "");
      }
    }
  }
  return { fm, body: normalized.slice(match[0].length).trim() };
}

function wikiCategoryOf(path: string): string {
  if (path.startsWith("8_Wiki/issues/apt/")) return "issues";
  if (path.startsWith("8_Wiki/entities/")) return "entities";
  if (path.startsWith("8_Wiki/decisions/")) return "decisions";
  if (path.startsWith("8_Wiki/law/")) return "law";
  if (path.startsWith("8_Wiki/facilities/")) return "facilities";
  return "wiki";
}

function fileStem(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/\.md$/i, "");
}

/** Minimize source excerpts: max 2 excerpts, each <= 120 chars, combined <= 30%
 *  of original text length (short memos expose title only). */
export function buildMinimizedExcerpts(body: string): string[] {
  const cleaned = body.replace(/^#+\s+.+$/gm, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const budget = Math.floor(cleaned.length * MAX_EXCERPT_RATIO);
  if (budget < 12) return [];
  const firstLen = Math.min(MAX_EXCERPT_CHARS, budget);
  const first = cleaned.slice(0, firstLen).trim();
  const out = first ? [first] : [];
  const remaining = budget - first.length;
  if (out.length < MAX_EXCERPTS_PER_DOC && remaining >= 20 && cleaned.length > firstLen + 40) {
    const mid = Math.floor(cleaned.length / 2);
    const secondLen = Math.min(MAX_EXCERPT_CHARS, remaining);
    const second = cleaned.slice(mid, mid + secondLen).trim();
    if (second && second !== first) out.push(second);
  }
  return out;
}

function addTermPostings(
  fieldStore: { df: Record<string, number>; postings: Record<string, Array<[number, number]>>; lengths: number[] },
  chunkIdx: number,
  text: string,
): void {
  const { terms, bigrams } = tokenizeKnotesText(text);
  const all = [...terms, ...bigrams];
  const counts = new Map<string, number>();
  for (const t of all) counts.set(t, (counts.get(t) ?? 0) + 1);
  fieldStore.lengths[chunkIdx] = all.length;
  for (const [tok, tf] of counts.entries()) {
    fieldStore.df[tok] = (fieldStore.df[tok] ?? 0) + 1;
    (fieldStore.postings[tok] ||= []).push([chunkIdx, tf]);
  }
}

export function previewKnotesExport(
  docs: ExportInputDoc[],
  options: Pick<KnotesExportOptions, "excludeGlobs" | "mobileExcludeGlobs" | "previousDocCount"> = {},
): KnotesExportPreview {
  const excludes = [...(options.excludeGlobs ?? []), ...(options.mobileExcludeGlobs ?? [])];
  const eligiblePaths = new Set(
    docs
      .map((d) => normPath(d.path))
      .filter((p) => classifyExportPath(p, excludes) !== "excluded"),
  );
  let wikiDocs = 0;
  let sourceDocs = 0;
  let excludedDocs = 0;
  let vectorChunks = 0;
  let lexicalOnlyChunks = 0;
  let missingSourceLinks = 0;
  let estimatedBytes = 0;
  const warnings: string[] = [];

  for (const doc of docs) {
    const p = normPath(doc.path);
    const kind = classifyExportPath(p, excludes);
    if (kind === "excluded") {
      excludedDocs++;
      continue;
    }
    if (kind === "wiki") wikiDocs++;
    else sourceDocs++;

    const { fm, body } = parseFrontmatter(doc.content);
    if (kind === "wiki") {
      estimatedBytes += Math.ceil(body.length * 0.4);
      const srcs = Array.isArray(fm.sources) ? fm.sources : [];
      for (const s of srcs) {
        const clean = normPath(s.replace(/^\[\[|\]\]$/g, "").split("|")[0]);
        if (classifyExportPath(clean, excludes) === "excluded") continue;
        if (!eligiblePaths.has(clean)) missingSourceLinks++;
      }
    } else {
      estimatedBytes += Math.min(240, Math.ceil(body.length * 0.3));
    }

    const chunks = doc.chunks?.length
      ? doc.chunks
      : [{ heading: fileStem(p), startLine: 1, endLine: 1 }];
    for (const c of chunks) {
      if (
        c.vector instanceof Int8Array &&
        c.vector.length === KNOTES_GEMINI_VECTOR_DIM &&
        typeof c.scale === "number" &&
        Number.isFinite(c.scale) &&
        c.scale > 0
      ) {
        vectorChunks++;
        estimatedBytes += KNOTES_GEMINI_VECTOR_DIM + 8;
      } else {
        lexicalOnlyChunks++;
      }
    }
  }

  const eligibleDocs = wikiDocs + sourceDocs;
  let blocked = false;
  if (
    typeof options.previousDocCount === "number" &&
    options.previousDocCount >= 10 &&
    eligibleDocs < options.previousDocCount * 0.5
  ) {
    warnings.push("ELIGIBLE_DOC_COUNT_DROPPED_OVER_50_PERCENT");
    blocked = true;
  }

  return {
    eligibleDocs,
    wikiDocs,
    sourceDocs,
    excludedDocs,
    lexicalOnlyChunks,
    vectorChunks,
    missingSourceLinks,
    estimatedBytes,
    warnings,
    blocked,
  };
}

export function buildKnotesMobilePackage(
  inputDocs: ExportInputDoc[],
  options: KnotesExportOptions,
): BuiltKnotesPackage {
  const excludes = [...(options.excludeGlobs ?? []), ...(options.mobileExcludeGlobs ?? [])];
  const preview = previewKnotesExport(inputDocs, options);

  const wikiRecords: KnotesWikiRecord[] = [];
  const docRecords: KnotesDocRecord[] = [];
  const chunkRecords: KnotesChunkRecord[] = [];
  const linkRecords: KnotesLinkRecord[] = [];
  const vectorRows: Int8Array[] = [];
  const scaleValues: number[] = [];

  const docIdByPath = new Map<string, string>();
  const eligibleDocs: Array<{ doc: ExportInputDoc; path: string; kind: "wiki" | "source"; docId: string }> = [];

  const sorted = [...inputDocs].sort((a, b) => normPath(a.path).localeCompare(normPath(b.path)));
  for (const doc of sorted) {
    const p = normPath(doc.path);
    const kind = classifyExportPath(p, excludes);
    if (kind === "excluded") continue;
    const docId = `d-${sha256Hex(p).slice(0, 12)}`;
    docIdByPath.set(p, docId);
    eligibleDocs.push({ doc, path: p, kind, docId });
  }

  const titleField = { df: {} as Record<string, number>, postings: {} as Record<string, Array<[number, number]>>, lengths: [] as number[] };
  const bodyField = { df: {} as Record<string, number>, postings: {} as Record<string, Array<[number, number]>>, lengths: [] as number[] };
  const pathField = { df: {} as Record<string, number>, postings: {} as Record<string, Array<[number, number]>>, lengths: [] as number[] };

  for (const item of eligibleDocs) {
    const { fm, body } = parseFrontmatter(item.doc.content);
    const title =
      (typeof fm.title === "string" && fm.title) ||
      (typeof fm.name === "string" && fm.name) ||
      fileStem(item.path);
    const aliases = Array.isArray(fm.aliases) ? fm.aliases : [];
    const excerpts = item.kind === "wiki" ? [] : buildMinimizedExcerpts(body);

    docRecords.push({
      docId: item.docId,
      path: item.path,
      title,
      type: item.kind === "wiki" ? wikiCategoryOf(item.path) : "source",
      mtime: item.doc.mtime,
      size: item.doc.size,
      contentHash: sha256Hex(item.doc.content),
      excerpts,
    });

    const rawSources = Array.isArray(fm.sources) ? fm.sources : [];
    const safeSources: string[] = [];
    if (item.kind === "wiki") {
      for (const s of rawSources) {
        const clean = normPath(s.replace(/^\[\[|\]\]$/g, "").split("|")[0]);
        const targetKind = classifyExportPath(clean, excludes);
        if (targetKind === "excluded") {
          linkRecords.push({
            fromDocId: item.docId,
            kind: "source",
            targetDocId: null,
            anchor: null,
            status: "excluded",
          });
          continue;
        }
        const targetId = docIdByPath.get(clean) ?? null;
        if (targetId) {
          safeSources.push(clean);
          linkRecords.push({
            fromDocId: item.docId,
            kind: "source",
            targetDocId: targetId,
            anchor: null,
            status: "resolved",
          });
        } else {
          linkRecords.push({
            fromDocId: item.docId,
            kind: "source",
            targetDocId: null,
            anchor: null,
            status: "missing",
          });
        }
      }

      wikiRecords.push({
        wikiId: `w-${sha256Hex(item.path).slice(0, 12)}`,
        docId: item.docId,
        category: wikiCategoryOf(item.path),
        title,
        aliases,
        summary: typeof fm.summary === "string" ? fm.summary : "",
        status: typeof fm.status === "string" ? fm.status : "미상",
        verificationStatus:
          typeof fm.verification_status === "string" ? fm.verification_status : "unknown",
        coverageUntil: typeof fm.coverage_until === "string" ? fm.coverage_until : null,
        lastUpdated: typeof fm.last_updated === "string" ? fm.last_updated : null,
        body,
        sourcePaths: safeSources,
        relatedWikiIds: [],
      });
    }

    const inputChunks = item.doc.chunks?.length
      ? item.doc.chunks
      : [
          {
            chunkId: `${item.docId}:0`,
            heading: title,
            startLine: 1,
            endLine: Math.max(1, item.doc.content.split(/\r?\n/).length),
            vector: null,
            scale: null,
          },
        ];

    const normalizedDoc = item.doc.content.replace(/\r\n/g, "\n");
    const rawLines = normalizedDoc.split("\n");
    const fmBlockMatch = /^---\n[\s\S]*?\n---\n?/.exec(normalizedDoc);
    const fmLineCount = fmBlockMatch
      ? fmBlockMatch[0].split("\n").length - (fmBlockMatch[0].endsWith("\n") ? 1 : 0)
      : 0;

    for (let i = 0; i < inputChunks.length; i++) {
      const c = inputChunks[i];
      let vectorRow: number | null = null;
      if (
        c.vector instanceof Int8Array &&
        c.vector.length === KNOTES_GEMINI_VECTOR_DIM &&
        typeof c.scale === "number" &&
        Number.isFinite(c.scale) &&
        c.scale > 0
      ) {
        vectorRow = vectorRows.length;
        vectorRows.push(c.vector);
        scaleValues.push(c.scale);
      }
      const chunkIdx = chunkRecords.length;
      const startLine = Math.max(1, c.startLine);
      const endLine = Math.max(startLine, c.endLine);
      chunkRecords.push({
        chunkId: c.chunkId || `${item.docId}:${i}`,
        docId: item.docId,
        heading: c.heading || title,
        startLine,
        endLine,
        vectorRow,
      });

      let chunkBodyText: string;
      if (typeof c.body === "string") {
        chunkBodyText = c.body;
      } else if (!item.doc.chunks?.length) {
        chunkBodyText = body;
      } else {
        const sliceStart = Math.max(fmLineCount, startLine - 1);
        const sliceEnd = Math.min(rawLines.length, endLine);
        const sliced =
          sliceEnd > sliceStart ? rawLines.slice(sliceStart, sliceEnd).join("\n").trim() : "";
        chunkBodyText = sliced || (inputChunks.length === 1 ? body : "");
      }

      addTermPostings(titleField, chunkIdx, `${title} ${aliases.join(" ")}`);
      addTermPostings(pathField, chunkIdx, item.path);
      addTermPostings(bodyField, chunkIdx, chunkBodyText);
    }
  }

  const avgLen = (arr: number[]) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const terms: KnotesTermIndex = {
    tokenizerVersion: KNOTES_TOKENIZER_VERSION,
    totalChunks: chunkRecords.length,
    avgFieldLengths: {
      title: avgLen(titleField.lengths),
      path: avgLen(pathField.lengths),
      body: avgLen(bodyField.lengths),
    },
    fields: {
      title: titleField,
      path: pathField,
      body: bodyField,
    },
  };

  const vecFlat = new Uint8Array(vectorRows.length * KNOTES_GEMINI_VECTOR_DIM);
  for (let i = 0; i < vectorRows.length; i++) {
    vecFlat.set(
      new Uint8Array(
        vectorRows[i].buffer,
        vectorRows[i].byteOffset,
        KNOTES_GEMINI_VECTOR_DIM,
      ),
      i * KNOTES_GEMINI_VECTOR_DIM,
    );
  }
  const scaleFlat = new Uint8Array(scaleValues.length * 8);
  const scaleView = new DataView(scaleFlat.buffer);
  for (let i = 0; i < scaleValues.length; i++) {
    scaleView.setFloat64(i * 8, scaleValues[i], true);
  }

  const files: Record<string, Uint8Array> = {
    "wiki.json.gz": gzipSync(strToU8(JSON.stringify(wikiRecords))),
    "docs.json.gz": gzipSync(strToU8(JSON.stringify(docRecords))),
    "chunks.json.gz": gzipSync(strToU8(JSON.stringify(chunkRecords))),
    "vectors.i8": vecFlat,
    "scales.f64le": scaleFlat,
    "terms.json.gz": gzipSync(strToU8(JSON.stringify(terms))),
    "links.json.gz": gzipSync(strToU8(JSON.stringify(linkRecords))),
  };

  const fileEntries: KnotesManifestFileEntry[] = Object.entries(files).map(([name, bytes]) => ({
    name,
    bytes: bytes.byteLength,
    sha256: sha256BytesHex(bytes),
  }));

  const manifest: KnotesManifest = {
    schema: KNOTES_MOBILE_SCHEMA,
    readerMinVersion: "0.1.0",
    model: {
      provider: KNOTES_GEMINI_MODEL_PROVIDER,
      modelId: KNOTES_GEMINI_MODEL_ID,
      dim: KNOTES_GEMINI_VECTOR_DIM,
      taskTypeQuery: KNOTES_GEMINI_TASK_QUERY,
      taskTypeDocument: KNOTES_GEMINI_TASK_DOCUMENT,
      normalize: true,
    },
    source: {
      exporter: KNOTES_EXPORTER_ID,
      version: options.exporterVersion ?? "0.1.77",
      chunkerVersion: options.chunkerVersion ?? KNOTES_DEFAULT_CHUNKER_VERSION,
    },
    vectorLayout: KNOTES_VECTOR_LAYOUT,
    tokenizerVersion: KNOTES_TOKENIZER_VERSION,
    releaseId: options.releaseId,
    createdAt: options.createdAt ?? new Date().toISOString(),
    scopeVersion: 1,
    counts: {
      wiki: wikiRecords.length,
      docs: docRecords.length,
      chunks: chunkRecords.length,
      vectors: vectorRows.length,
    },
    files: fileEntries,
  };

  const manifestBytes = strToU8(JSON.stringify(manifest, null, 2));
  const pointer: KnotesCurrentPointer = {
    schema: KNOTES_MOBILE_SCHEMA,
    releaseId: options.releaseId,
    manifestPath: `releases/${options.releaseId}/manifest.json`,
    manifestSha256: sha256BytesHex(manifestBytes),
    previousReleaseId: options.previousReleaseId ?? null,
  };
  const currentJsonBytes = strToU8(JSON.stringify(pointer, null, 2));

  // Self-verify before returning package
  verifyAndReadKnotesPackage(currentJsonBytes, manifestBytes, files);

  return {
    releaseId: options.releaseId,
    currentJsonBytes,
    manifestBytes,
    files,
    preview,
  };
}

/** Write release folder first, re-verify every written file, and swap
 *  `current.json` LAST so an interrupted upload leaves the previous release live. */
export async function stageAndCommitRelease(
  writer: PackageWriter,
  pkg: BuiltKnotesPackage,
  options: { purgePrevious?: boolean; previousReleaseId?: string | null } = {},
): Promise<void> {
  const releasePrefix = `${KNOTES_MOBILE_PACKAGE_ROOT}/releases/${pkg.releaseId}`;
  for (const [name, data] of Object.entries(pkg.files)) {
    await writer.writeFile(`${releasePrefix}/${name}`, data);
  }
  await writer.writeFile(`${releasePrefix}/manifest.json`, pkg.manifestBytes);

  // Read back and verify written bytes before flipping current.json
  const verifyMap: Record<string, Uint8Array> = {};
  for (const name of Object.keys(pkg.files)) {
    const readBack = await writer.readFile(`${releasePrefix}/${name}`);
    if (!readBack) throw new Error(`STAGED_FILE_MISSING:${name}`);
    verifyMap[name] = readBack;
  }
  const readManifest = await writer.readFile(`${releasePrefix}/manifest.json`);
  if (!readManifest) throw new Error("STAGED_MANIFEST_MISSING");
  verifyAndReadKnotesPackage(pkg.currentJsonBytes, readManifest, verifyMap);

  // Commit pointer last (temp file + rename when adapter supports rename)
  const targetPointer = `${KNOTES_MOBILE_PACKAGE_ROOT}/current.json`;
  if (typeof writer.rename === "function") {
    const tmpPointer = `${KNOTES_MOBILE_PACKAGE_ROOT}/current.json.tmp`;
    await writer.writeFile(tmpPointer, pkg.currentJsonBytes);
    await writer.rename(tmpPointer, targetPointer);
  } else {
    await writer.writeFile(targetPointer, pkg.currentJsonBytes);
  }

  if (options.purgePrevious && options.previousReleaseId && writer.deleteDir) {
    await writer.deleteDir(
      `${KNOTES_MOBILE_PACKAGE_ROOT}/releases/${options.previousReleaseId}`,
    );
  }
}
