/** Strict verifier & reader for K_Notes Mobile package schema `knotes-mobile/1`.
 *  Rejects all-zero mock hashes, unknown/duplicate files, path traversal,
 *  oversized decompression, bad vector/scale lengths, forbidden raw body fields,
 *  and excluded paths. Zero Node built-ins. */

import { Gunzip, strFromU8 } from "fflate";
import { sha256BytesHex } from "../sha256";
import { isObsidianConfigPath, isSafeVaultRelativePath } from "../mobile/scope";
import { KNOTES_TOKENIZER_VERSION } from "./tokenizer";

export const KNOTES_MOBILE_SCHEMA = "knotes-mobile/1";

/** Primary Gemini Embedding API profile (decoupled from Seek). */
export const KNOTES_GEMINI_MODEL_PROVIDER = "gemini-api";
export const KNOTES_GEMINI_MODEL_ID = "gemini-embedding-001";
export const KNOTES_GEMINI_VECTOR_DIM = 768;
export const KNOTES_GEMINI_TASK_QUERY = "RETRIEVAL_QUERY";
export const KNOTES_GEMINI_TASK_DOCUMENT = "RETRIEVAL_DOCUMENT";

/** Legacy Granite 97M Seek 1.3.4 profile (retained for backward-compatible read). */
export const KNOTES_PINNED_MODEL_REPO =
  "tooape/granite-embedding-97m-multilingual-r2-GBQ4-ONNX";
export const KNOTES_PINNED_MODEL_REVISION =
  "54db88c5667bd79b4aea24ea6027a7ef45a7bbb5";
export const KNOTES_PINNED_MODEL_FILE = "onnx/model_q4.onnx";
export const KNOTES_GRANITE_VECTOR_DIM = 384;

/** Default vector dimension for new packages (Gemini 768-dim). */
export const KNOTES_VECTOR_DIM = KNOTES_GEMINI_VECTOR_DIM;
export const KNOTES_VECTOR_LAYOUT = "i8-row-major+f64le-scale";

export const ALLOWED_PACKAGE_FILES = new Set([
  "wiki.json.gz",
  "docs.json.gz",
  "chunks.json.gz",
  "vectors.i8",
  "scales.f64le",
  "terms.json.gz",
  "links.json.gz",
]);

const RELEASE_ID_RE = /^[A-Za-z0-9_-]+$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const ALL_ZERO_SHA256 = "0".repeat(64);
const FORBIDDEN_DOC_FIELDS = new Set(["body", "content", "fulltext", "rawtext", "markdown"]);
const FORBIDDEN_CHUNK_FIELDS = new Set(["body", "content", "fulltext", "rawtext", "markdown", "text", "title"]);

const DEFAULT_MAX_COMPRESSED_BYTES = 64 * 1024 * 1024;
const DEFAULT_MAX_UNCOMPRESSED_BYTES = 128 * 1024 * 1024;

export interface KnotesCurrentPointer {
  schema: "knotes-mobile/1";
  releaseId: string;
  manifestPath: string;
  manifestSha256: string;
  previousReleaseId: string | null;
}

export interface KnotesManifestFileEntry {
  name: string;
  bytes: number;
  sha256: string;
}

export interface KnotesGeminiManifestModel {
  provider: typeof KNOTES_GEMINI_MODEL_PROVIDER;
  modelId: typeof KNOTES_GEMINI_MODEL_ID;
  dim: typeof KNOTES_GEMINI_VECTOR_DIM;
  taskTypeQuery?: typeof KNOTES_GEMINI_TASK_QUERY;
  taskTypeDocument?: typeof KNOTES_GEMINI_TASK_DOCUMENT;
  normalize: true;
}

export interface KnotesLegacyGraniteManifestModel {
  provider?: "seek-granite";
  repo: string;
  revision: string;
  file: string;
  dim: typeof KNOTES_GRANITE_VECTOR_DIM;
  pooling: "cls";
  normalize: true;
}

export type KnotesManifestModel =
  | KnotesGeminiManifestModel
  | KnotesLegacyGraniteManifestModel;

export type KnotesManifestModelProfile =
  | {
      kind: "gemini-api";
      dim: typeof KNOTES_GEMINI_VECTOR_DIM;
      modelId: typeof KNOTES_GEMINI_MODEL_ID;
    }
  | {
      kind: "legacy-granite";
      dim: typeof KNOTES_GRANITE_VECTOR_DIM;
      repo: string;
    };

export interface KnotesManifest {
  schema: "knotes-mobile/1";
  readerMinVersion: string;
  model: KnotesManifestModel;
  source:
    | {
        exporter: string;
        version?: string;
        chunkerVersion: number;
      }
    | {
        seek: string;
        chunkerVersion: number;
      };
  vectorLayout: string;
  tokenizerVersion: number;
  releaseId: string;
  createdAt: string;
  scopeVersion: number;
  counts: {
    wiki: number;
    docs: number;
    chunks: number;
    vectors: number;
  };
  files: KnotesManifestFileEntry[];
}

/** Fail-closed manifest model validator supporting primary Gemini API (768d)
 *  and legacy Seek 1.3.4 Granite 97M (384d) packages. */
export function resolveManifestModelProfile(
  model: unknown,
): KnotesManifestModelProfile | null {
  if (!model || typeof model !== "object") return null;
  const m = model as Record<string, unknown>;

  if (m.provider === KNOTES_GEMINI_MODEL_PROVIDER) {
    if (
      m.modelId !== KNOTES_GEMINI_MODEL_ID ||
      m.dim !== KNOTES_GEMINI_VECTOR_DIM ||
      m.normalize !== true
    ) {
      return null;
    }
    if (
      m.taskTypeQuery !== undefined &&
      m.taskTypeQuery !== KNOTES_GEMINI_TASK_QUERY
    ) {
      return null;
    }
    if (
      m.taskTypeDocument !== undefined &&
      m.taskTypeDocument !== KNOTES_GEMINI_TASK_DOCUMENT
    ) {
      return null;
    }
    return {
      kind: "gemini-api",
      dim: KNOTES_GEMINI_VECTOR_DIM,
      modelId: KNOTES_GEMINI_MODEL_ID,
    };
  }

  if (m.provider !== undefined && m.provider !== "seek-granite") {
    return null;
  }
  if (
    m.repo === KNOTES_PINNED_MODEL_REPO &&
    m.revision === KNOTES_PINNED_MODEL_REVISION &&
    m.file === KNOTES_PINNED_MODEL_FILE &&
    m.dim === KNOTES_GRANITE_VECTOR_DIM &&
    m.pooling === "cls" &&
    m.normalize === true
  ) {
    return {
      kind: "legacy-granite",
      dim: KNOTES_GRANITE_VECTOR_DIM,
      repo: KNOTES_PINNED_MODEL_REPO,
    };
  }
  return null;
}

export interface KnotesWikiRecord {
  wikiId: string;
  docId: string;
  category: string;
  title: string;
  aliases: string[];
  summary: string;
  status: string;
  verificationStatus: string;
  coverageUntil: string | null;
  lastUpdated: string | null;
  body: string;
  sourcePaths: string[];
  relatedWikiIds: string[];
}

export interface KnotesDocRecord {
  docId: string;
  path: string;
  title: string;
  type: string;
  mtime: number;
  size: number;
  contentHash: string;
  excerpts: string[];
}

export interface KnotesChunkRecord {
  chunkId: string;
  docId: string;
  heading: string;
  startLine: number;
  endLine: number;
  vectorRow: number | null;
}

export interface KnotesTermIndex {
  tokenizerVersion: number;
  totalChunks: number;
  avgFieldLengths: Record<string, number>;
  fields: Record<
    string,
    {
      df: Record<string, number>;
      postings: Record<string, Array<[number, number]>>;
      lengths: number[];
    }
  >;
}

export interface KnotesLinkRecord {
  fromDocId: string;
  kind: "source" | "wikilink";
  targetDocId: string | null;
  anchor: string | null;
  status: "resolved" | "missing" | "ambiguous" | "excluded";
}

export interface VerifiedKnotesPackage {
  pointer: KnotesCurrentPointer;
  manifest: KnotesManifest;
  wiki: KnotesWikiRecord[];
  docs: KnotesDocRecord[];
  chunks: KnotesChunkRecord[];
  vectors: Int8Array;
  scales: Float64Array;
  terms: KnotesTermIndex;
  links: KnotesLinkRecord[];
}

export interface VerifyPackageOptions {
  maxCompressedBytes?: number;
  maxUncompressedBytes?: number;
  excludePrefixes?: string[];
  allowedTokenizerVersions?: number[];
}

function normalizeReaderPath(raw: string): string {
  return raw.replace(/\\/g, "/").trim();
}

function isSafeRelativePackagePath(path: unknown): path is string {
  if (typeof path !== "string") return false;
  if (/[\x00-\x1f\x7f]/.test(path)) return false;
  const norm = normalizeReaderPath(path);
  return (
    isSafeVaultRelativePath(norm) &&
    !isObsidianConfigPath(norm) &&
    !norm.split("/").some((p) => p.startsWith(".")) &&
    (norm.split("/")[0]?.toLowerCase() ?? "") !== "9_system"
  );
}

function parseJsonBytes<T>(bytes: Uint8Array, label: string): T {
  try {
    return JSON.parse(strFromU8(bytes)) as T;
  } catch (err) {
    throw new Error(
      `INVALID_JSON:${label}:${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function gunzipJsonChecked<T>(
  bytes: Uint8Array,
  label: string,
  maxUncompressed: number,
): T {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const gunzip = new Gunzip((chunk) => {
    total += chunk.byteLength;
    if (total > maxUncompressed) {
      throw new Error(`UNCOMPRESSED_SIZE_LIMIT_EXCEEDED:${label}`);
    }
    chunks.push(chunk);
  });
  const SLICE_SIZE = 1024;
  if (bytes.byteLength === 0) {
    gunzip.push(new Uint8Array(0), true);
  } else {
    for (let offset = 0; offset < bytes.byteLength; offset += SLICE_SIZE) {
      const end = Math.min(bytes.byteLength, offset + SLICE_SIZE);
      gunzip.push(bytes.subarray(offset, end), end >= bytes.byteLength);
    }
  }
  const inflated = new Uint8Array(total);
  let offset = 0;
  for (const ch of chunks) {
    inflated.set(ch, offset);
    offset += ch.byteLength;
  }
  return parseJsonBytes<T>(inflated, label);
}

function verifyDigest(bytes: Uint8Array, expected: string, label: string): void {
  if (typeof expected !== "string" || !SHA256_RE.test(expected)) {
    throw new Error(`INVALID_SHA256_FORMAT:${label}`);
  }
  if (expected === ALL_ZERO_SHA256) {
    throw new Error(`REJECTED_MOCK_ZERO_SHA256:${label}`);
  }
  const actual = sha256BytesHex(bytes);
  if (actual !== expected) {
    throw new Error(`SHA256_MISMATCH:${label}`);
  }
}

export function verifyAndReadKnotesPackage(
  currentJsonBytes: Uint8Array,
  manifestBytes: Uint8Array,
  fileMap: Record<string, Uint8Array>,
  options: VerifyPackageOptions = {},
): VerifiedKnotesPackage {
  const maxCompressed = options.maxCompressedBytes ?? DEFAULT_MAX_COMPRESSED_BYTES;
  const maxUncompressed = options.maxUncompressedBytes ?? DEFAULT_MAX_UNCOMPRESSED_BYTES;
  const excludePrefixes = (options.excludePrefixes ?? ["private/", ".obsidian/", "9_system/"]).map(
    (p) => p.toLowerCase(),
  );
  const allowedTokenizerVersions = options.allowedTokenizerVersions ?? [
    1,
    KNOTES_TOKENIZER_VERSION,
  ];

  const pointer = parseJsonBytes<KnotesCurrentPointer>(currentJsonBytes, "current.json");
  if (!pointer || pointer.schema !== KNOTES_MOBILE_SCHEMA) {
    throw new Error("INVALID_POINTER_SCHEMA");
  }
  if (typeof pointer.releaseId !== "string" || !RELEASE_ID_RE.test(pointer.releaseId)) {
    throw new Error("INVALID_RELEASE_ID");
  }
  const expectedManifestPath = `releases/${pointer.releaseId}/manifest.json`;
  if (pointer.manifestPath !== expectedManifestPath) {
    throw new Error("MANIFEST_PATH_MISMATCH");
  }
  if (
    pointer.previousReleaseId !== null &&
    (typeof pointer.previousReleaseId !== "string" ||
      !RELEASE_ID_RE.test(pointer.previousReleaseId))
  ) {
    throw new Error("INVALID_PREVIOUS_RELEASE_ID");
  }
  verifyDigest(manifestBytes, pointer.manifestSha256, "manifest.json");

  const manifest = parseJsonBytes<KnotesManifest>(manifestBytes, "manifest.json");
  if (!manifest || manifest.schema !== KNOTES_MOBILE_SCHEMA) {
    throw new Error("INVALID_MANIFEST_SCHEMA");
  }
  if (manifest.releaseId !== pointer.releaseId) {
    throw new Error("MANIFEST_RELEASE_ID_MISMATCH");
  }
  const modelProfile = resolveManifestModelProfile(manifest.model);
  if (!modelProfile || manifest.vectorLayout !== KNOTES_VECTOR_LAYOUT) {
    throw new Error("UNSUPPORTED_MODEL_OR_LAYOUT");
  }

  // Validate manifest file list strictly
  const seenNames = new Set<string>();
  const fileEntries = new Map<string, KnotesManifestFileEntry>();
  for (const entry of manifest.files || []) {
    if (!entry || typeof entry.name !== "string" || !ALLOWED_PACKAGE_FILES.has(entry.name)) {
      throw new Error(`UNKNOWN_PACKAGE_FILE:${String(entry?.name)}`);
    }
    if (seenNames.has(entry.name)) {
      throw new Error(`DUPLICATE_PACKAGE_FILE:${entry.name}`);
    }
    seenNames.add(entry.name);
    if (!Number.isInteger(entry.bytes) || entry.bytes < 0 || entry.bytes > maxCompressed) {
      throw new Error(`INVALID_FILE_BYTES:${entry.name}`);
    }
    const raw = fileMap[entry.name];
    if (!(raw instanceof Uint8Array)) {
      throw new Error(`MISSING_PACKAGE_FILE:${entry.name}`);
    }
    if (raw.byteLength !== entry.bytes) {
      throw new Error(`FILE_SIZE_MISMATCH:${entry.name}`);
    }
    verifyDigest(raw, entry.sha256, entry.name);
    fileEntries.set(entry.name, entry);
  }
  for (const required of ALLOWED_PACKAGE_FILES) {
    if (!fileEntries.has(required)) {
      throw new Error(`MISSING_REQUIRED_MANIFEST_ENTRY:${required}`);
    }
  }
  for (const extraName of Object.keys(fileMap)) {
    if (!ALLOWED_PACKAGE_FILES.has(extraName)) {
      throw new Error(`UNEXPECTED_EXTRA_FILE:${extraName}`);
    }
  }

  const wiki = gunzipJsonChecked<KnotesWikiRecord[]>(
    fileMap["wiki.json.gz"],
    "wiki.json.gz",
    maxUncompressed,
  );
  const docs = gunzipJsonChecked<KnotesDocRecord[]>(
    fileMap["docs.json.gz"],
    "docs.json.gz",
    maxUncompressed,
  );
  const chunks = gunzipJsonChecked<KnotesChunkRecord[]>(
    fileMap["chunks.json.gz"],
    "chunks.json.gz",
    maxUncompressed,
  );
  const terms = gunzipJsonChecked<KnotesTermIndex>(
    fileMap["terms.json.gz"],
    "terms.json.gz",
    maxUncompressed,
  );
  const links = gunzipJsonChecked<KnotesLinkRecord[]>(
    fileMap["links.json.gz"],
    "links.json.gz",
    maxUncompressed,
  );

  if (
    !Array.isArray(wiki) ||
    !Array.isArray(docs) ||
    !Array.isArray(chunks) ||
    !Array.isArray(links)
  ) {
    throw new Error("INVALID_ARRAY_PAYLOAD");
  }

  const vecBytes = fileMap["vectors.i8"];
  const scaleBytes = fileMap["scales.f64le"];
  const vecCount = manifest.counts?.vectors;
  if (!Number.isInteger(vecCount) || vecCount < 0) {
    throw new Error("INVALID_VECTOR_COUNT");
  }
  if (vecBytes.byteLength !== modelProfile.dim * vecCount) {
    throw new Error("VECTOR_BYTE_LENGTH_MISMATCH");
  }
  if (scaleBytes.byteLength !== 8 * vecCount) {
    throw new Error("SCALE_BYTE_LENGTH_MISMATCH");
  }

  const vectors = new Int8Array(
    vecBytes.buffer.slice(vecBytes.byteOffset, vecBytes.byteOffset + vecBytes.byteLength),
  );
  const scales = new Float64Array(vecCount);
  const scaleView = new DataView(
    scaleBytes.buffer,
    scaleBytes.byteOffset,
    scaleBytes.byteLength,
  );
  for (let i = 0; i < vecCount; i++) {
    const val = scaleView.getFloat64(i * 8, true);
    if (!Number.isFinite(val) || val <= 0) {
      throw new Error(`INVALID_SCALE_AT_ROW:${i}`);
    }
    scales[i] = val;
  }

  // Validate docs: safe paths, no raw full-text fields, no excluded paths
  const docIds = new Set<string>();
  for (const doc of docs) {
    if (!doc || typeof doc.docId !== "string" || !doc.docId) {
      throw new Error("INVALID_DOC_ID");
    }
    if (docIds.has(doc.docId)) throw new Error(`DUPLICATE_DOC_ID:${doc.docId}`);
    if (!isSafeRelativePackagePath(doc.path)) {
      throw new Error(`UNSAFE_DOC_PATH:${doc.path}`);
    }
    const lower = normalizeReaderPath(doc.path).toLowerCase();
    if (excludePrefixes.some((p) => lower.startsWith(p))) {
      throw new Error(`EXCLUDED_DOC_PATH_LEAK:${doc.path}`);
    }
    for (const key of Object.keys(doc as unknown as Record<string, unknown>)) {
      if (FORBIDDEN_DOC_FIELDS.has(key.toLowerCase())) {
        throw new Error(`FORBIDDEN_FULLTEXT_FIELD:${key}`);
      }
    }
    docIds.add(doc.docId);
  }

  for (const w of wiki) {
    if (!docIds.has(w.docId)) {
      throw new Error(`DANGLING_WIKI_DOC_REF:${w.wikiId}`);
    }
    if (!Array.isArray(w.sourcePaths)) {
      throw new Error("INVALID_ARRAY_PAYLOAD");
    }
    for (const srcPath of w.sourcePaths) {
      if (!isSafeRelativePackagePath(srcPath)) {
        throw new Error(`UNSAFE_WIKI_SOURCE_PATH:${srcPath}`);
      }
      const lowerSrc = normalizeReaderPath(srcPath).toLowerCase();
      if (excludePrefixes.some((p) => lowerSrc.startsWith(p))) {
        throw new Error(`EXCLUDED_WIKI_SOURCE_LEAK:${srcPath}`);
      }
    }
  }

  for (const ch of chunks) {
    if (!docIds.has(ch.docId)) {
      throw new Error(`DANGLING_CHUNK_DOC_REF:${ch.chunkId}`);
    }
    for (const key of Object.keys(ch as unknown as Record<string, unknown>)) {
      if (FORBIDDEN_CHUNK_FIELDS.has(key.toLowerCase())) {
        throw new Error(`FORBIDDEN_CHUNK_FIELD:${key}`);
      }
    }
    if (
      ch.vectorRow !== null &&
      (!Number.isInteger(ch.vectorRow) || ch.vectorRow < 0 || ch.vectorRow >= vecCount)
    ) {
      throw new Error(`INVALID_VECTOR_ROW:${ch.chunkId}`);
    }
  }

  if (
    !Number.isInteger(manifest.tokenizerVersion) ||
    terms?.tokenizerVersion !== manifest.tokenizerVersion ||
    !allowedTokenizerVersions.includes(manifest.tokenizerVersion)
  ) {
    throw new Error("TOKENIZER_VERSION_MISMATCH");
  }

  if (
    wiki.length !== manifest.counts.wiki ||
    docs.length !== manifest.counts.docs ||
    chunks.length !== manifest.counts.chunks
  ) {
    throw new Error("MANIFEST_COUNT_MISMATCH");
  }

  // Validate links do not leak excluded targets
  for (const link of links) {
    if (!docIds.has(link.fromDocId)) {
      throw new Error(`DANGLING_LINK_FROM:${link.fromDocId}`);
    }
    if (link.status === "excluded" && (link.targetDocId !== null || link.anchor !== null)) {
      throw new Error("EXCLUDED_LINK_TARGET_LEAK");
    }
    if (link.status === "resolved" && (link.targetDocId === null || !docIds.has(link.targetDocId))) {
      throw new Error(`DANGLING_LINK_TARGET:${String(link.targetDocId)}`);
    }
  }

  return {
    pointer,
    manifest,
    wiki,
    docs,
    chunks,
    vectors,
    scales,
    terms,
    links,
  };
}
