/** Read-only diagnostic & 100-sample validator for the live Seek plugin store (MOB-01).
 *  Zero writes to Seek, zero Node built-ins, safe for mobile-bundle loading. */

import type { App } from "obsidian";
import { isObsidianConfigPath, isPathInScope, isSafeVaultRelativePath } from "../mobile/scope";

export const SEEK_EXPECTED_DIM = 384;
export const SEEK_DEFAULT_SAMPLE_SIZE = 100;

export interface SeekMetaRecord {
  chunk_id?: unknown;
  note_path?: unknown;
  heading?: unknown;
  heading_path?: unknown;
  start_line?: unknown;
  end_line?: unknown;
  lexicalOnly?: unknown;
  mtime?: unknown;
  [key: string]: unknown;
}

export interface SeekFileRecord {
  path?: unknown;
  note_path?: unknown;
  mtime?: unknown;
  [key: string]: unknown;
}

export interface SeekTierRecord {
  chunk?: unknown;
  q?: {
    q?: unknown;
    s?: unknown;
  } | null;
  sign?: unknown;
  lexicalOnly?: unknown;
}

export interface SeekStoreLike {
  getMeta?: () => Promise<Record<string, unknown> | null> | Record<string, unknown> | null;
  listFileRecords?: () => Promise<SeekFileRecord[]> | SeekFileRecord[];
  listAllMeta?: () => Promise<SeekMetaRecord[]> | SeekMetaRecord[];
  getTiersByIds?: (
    ids: string[],
  ) => Promise<
    | Array<SeekTierRecord | null>
    | Map<string, SeekTierRecord | null>
    | Record<string, SeekTierRecord | null>
  >;
  getBodiesMap?: (
    ids: string[],
  ) => Promise<Map<string, string> | Record<string, string>>;
  listAllEmbeddings?: () => Promise<
    | { ids: string[]; vecs: Array<{ q?: unknown; s?: unknown }> }
    | Array<{ id?: string; chunk_id?: string; q?: { q?: unknown; s?: unknown } }>
  >;
}

export interface SeekCompanionExportSnapshotLike {
  version: number;
  consistent: boolean;
  meta: {
    version: number;
    pluginVersion: string;
    embeddingDim: number;
    modelId: string;
    revision: string | null;
    chunkerVersion: number;
    lastIndexedAt: string | null;
    files: number;
    chunks: number;
  };
  filePaths: string[];
  chunks: Array<{
    chunk_id: string;
    note_path: string;
    title: string;
    heading_path: string[];
    start_line: number;
    end_line: number;
    lexicalOnly: boolean;
    content: string | null;
    vector: Int8Array | null;
    scale: number | null;
  }>;
}

export interface SeekPluginDiagnosticHandle {
  manifest?: { version?: string };
  getIndexStats?: () => Promise<{ files: number; chunks: number; lastUpdatedAt: string | null }>;
  exportIndexForCompanion?: (options?: {
    limit?: number;
    batchSize?: number;
    includeBodies?: boolean;
  }) => Promise<SeekCompanionExportSnapshotLike>;
  store?: SeekStoreLike;
}

export interface SeekSnapshot {
  fileCount: number;
  chunkCount: number;
  lastUpdatedAt: string | null;
  generation: string | number | null;
  filePathsDigest: string;
}

export interface SeekDiagnosticIssue {
  chunkId: string;
  reason: string;
}

export interface SeekDiagnosticReport {
  available: boolean;
  seekVersion: string | null;
  stats: { files: number; chunks: number; lastUpdatedAt: string | null } | null;
  storeMeta: Record<string, unknown> | null;
  methods: {
    exportIndexForCompanion: boolean;
    getMeta: boolean;
    listFileRecords: boolean;
    listAllMeta: boolean;
    getTiersByIds: boolean;
    getBodiesMap: boolean;
    listAllEmbeddings: boolean;
  };
  exportApiUsed?: boolean;
  schemaValid: boolean;
  schemaError: string | null;
  totalMeta: number;
  excludedOrMissingCount: number;
  eligibleCount: number;
  sampledCount: number;
  validVectorCount: number;
  lexicalOnlyCount: number;
  unexplainedNullCount: number;
  invalidRecordCount: number;
  duplicateIdCount: number;
  issues: SeekDiagnosticIssue[];
  snapshotConsistent: boolean;
  fallbackEmbeddingsAvailable: boolean;
  publishSafe: boolean;
  reason: string | null;
}

export interface DiagnoseSeekOptions {
  sampleSize?: number;
  expectedDim?: number;
  includeGlobs?: string[];
  excludeGlobs?: string[];
  /** Override handle for unit tests. */
  seekHandle?: SeekPluginDiagnosticHandle | null;
  /** Override vault file paths for unit tests. */
  existingMarkdownPaths?: Set<string>;
}

function getSeekHandle(app: App): SeekPluginDiagnosticHandle | null {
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

function toRecordMap<T>(
  value: Map<string, T> | Record<string, T> | null | undefined,
): Map<string, T> {
  if (!value) return new Map();
  if (value instanceof Map) return value;
  return new Map(Object.entries(value));
}

/** Normalize Seek `getTiersByIds(ids)` return values: supports the real Seek
 *  positional `Array<tier | null>` aligned to `ids` as well as `Map`/`Record`. */
export function resolveTiersByIdsMap(
  ids: string[],
  value:
    | Array<SeekTierRecord | null>
    | Map<string, SeekTierRecord | null>
    | Record<string, SeekTierRecord | null>
    | null
    | undefined,
): Map<string, SeekTierRecord | null> {
  const out = new Map<string, SeekTierRecord | null>();
  if (!value) return out;
  if (Array.isArray(value)) {
    for (let i = 0; i < ids.length; i++) {
      out.set(ids[i], value[i] ?? null);
    }
    return out;
  }
  if (value instanceof Map) {
    return value;
  }
  if (typeof value === "object") {
    return new Map(Object.entries(value));
  }
  return out;
}

/** Extract chunk text from either a raw string or Seek's `{ content: string }` Chunk object. */
export function extractTierChunkBody(
  tier: SeekTierRecord | null | undefined,
): string | null {
  if (typeof tier?.chunk === "string") return tier.chunk;
  if (
    tier?.chunk &&
    typeof tier.chunk === "object" &&
    typeof (tier.chunk as { content?: unknown }).content === "string"
  ) {
    return (tier.chunk as { content: string }).content;
  }
  return null;
}

function digestStrings(values: string[]): string {
  const sorted = [...values].sort();
  let hash = 2166136261;
  for (const s of sorted) {
    for (let i = 0; i < s.length; i++) {
      hash ^= s.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    hash ^= 0x7c;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `${sorted.length}:${hash.toString(16)}`;
}

export function captureSeekSnapshot(
  stats: { files: number; chunks: number; lastUpdatedAt: string | null } | null,
  storeMeta: Record<string, unknown> | null,
  filePaths: string[],
): SeekSnapshot {
  const gen = storeMeta?.generation ?? storeMeta?.indexGeneration ?? null;
  return {
    fileCount: stats?.files ?? filePaths.length,
    chunkCount: stats?.chunks ?? 0,
    lastUpdatedAt: stats?.lastUpdatedAt ?? null,
    generation:
      typeof gen === "string" || typeof gen === "number" ? gen : null,
    filePathsDigest: digestStrings(filePaths),
  };
}

export function isSeekSnapshotConsistent(
  before: SeekSnapshot,
  after: SeekSnapshot,
): boolean {
  return (
    before.fileCount === after.fileCount &&
    before.chunkCount === after.chunkCount &&
    before.lastUpdatedAt === after.lastUpdatedAt &&
    before.generation === after.generation &&
    before.filePathsDigest === after.filePathsDigest
  );
}

function getExistingMarkdownSet(app: App, override?: Set<string>): Set<string> {
  if (override) {
    return new Set([...override].map((p) => p.replace(/\\/g, "/")));
  }
  const files = app?.vault?.getMarkdownFiles?.() ?? [];
  return new Set(files.map((f) => f.path.replace(/\\/g, "/")));
}

function isValidPathForDiagnostic(
  relPath: string,
  includeGlobs: string[],
  excludeGlobs: string[],
): boolean {
  const norm = relPath.replace(/\\/g, "/").trim();
  if (!isSafeVaultRelativePath(norm)) return false;
  if (isObsidianConfigPath(norm)) return false;
  const first = norm.split("/")[0]?.toLowerCase() ?? "";
  if (first === "9_system" || first.startsWith(".")) return false;
  return isPathInScope(norm, includeGlobs, excludeGlobs);
}

export async function diagnoseSeekStore(
  app: App,
  options: DiagnoseSeekOptions = {},
): Promise<SeekDiagnosticReport> {
  const expectedDim = options.expectedDim ?? SEEK_EXPECTED_DIM;
  const sampleSize = Math.max(1, options.sampleSize ?? SEEK_DEFAULT_SAMPLE_SIZE);
  const includeGlobs = options.includeGlobs ?? [];
  const excludeGlobs = options.excludeGlobs ?? [".obsidian/**", "**/node_modules/**"];

  const handle =
    options.seekHandle !== undefined ? options.seekHandle : getSeekHandle(app);
  const emptyMethods = {
    exportIndexForCompanion: false,
    getMeta: false,
    listFileRecords: false,
    listAllMeta: false,
    getTiersByIds: false,
    getBodiesMap: false,
    listAllEmbeddings: false,
  };

  if (!handle) {
    return {
      available: false,
      seekVersion: null,
      stats: null,
      storeMeta: null,
      methods: emptyMethods,
      schemaValid: false,
      schemaError: null,
      totalMeta: 0,
      excludedOrMissingCount: 0,
      eligibleCount: 0,
      sampledCount: 0,
      validVectorCount: 0,
      lexicalOnlyCount: 0,
      unexplainedNullCount: 0,
      invalidRecordCount: 0,
      duplicateIdCount: 0,
      issues: [],
      snapshotConsistent: false,
      fallbackEmbeddingsAvailable: false,
      publishSafe: false,
      reason: "SEEK_PLUGIN_UNAVAILABLE",
    };
  }

  const seekVersion =
    typeof handle.manifest?.version === "string" ? handle.manifest.version : null;
  const store = handle.store;
  const methods = {
    exportIndexForCompanion: typeof handle.exportIndexForCompanion === "function",
    getMeta: typeof store?.getMeta === "function",
    listFileRecords: typeof store?.listFileRecords === "function",
    listAllMeta: typeof store?.listAllMeta === "function",
    getTiersByIds: typeof store?.getTiersByIds === "function",
    getBodiesMap: typeof store?.getBodiesMap === "function",
    listAllEmbeddings: typeof store?.listAllEmbeddings === "function",
  };

  // Option B primary path: prefer Seek's isolated read-only public export API
  if (methods.exportIndexForCompanion) {
    const existingMd = getExistingMarkdownSet(app, options.existingMarkdownPaths);
    let snapshot: SeekCompanionExportSnapshotLike;
    try {
      snapshot = await handle.exportIndexForCompanion!({
        includeBodies: true,
      });
    } catch {
      return {
        available: true,
        seekVersion,
        stats: null,
        storeMeta: null,
        methods,
        exportApiUsed: true,
        schemaValid: false,
        schemaError: "COMPANION_EXPORT_API_FAILED",
        totalMeta: 0,
        excludedOrMissingCount: 0,
        eligibleCount: 0,
        sampledCount: 0,
        validVectorCount: 0,
        lexicalOnlyCount: 0,
        unexplainedNullCount: 0,
        invalidRecordCount: 0,
        duplicateIdCount: 0,
        issues: [],
        snapshotConsistent: false,
        fallbackEmbeddingsAvailable: methods.listAllEmbeddings,
        publishSafe: false,
        reason: "COMPANION_EXPORT_API_FAILED",
      };
    }

    if (
      !snapshot ||
      snapshot.version !== 1 ||
      !snapshot.meta ||
      !Array.isArray(snapshot.chunks)
    ) {
      return {
        available: true,
        seekVersion,
        stats: null,
        storeMeta: null,
        methods,
        exportApiUsed: true,
        schemaValid: false,
        schemaError: "COMPANION_EXPORT_SCHEMA_MISMATCH",
        totalMeta: 0,
        excludedOrMissingCount: 0,
        eligibleCount: 0,
        sampledCount: 0,
        validVectorCount: 0,
        lexicalOnlyCount: 0,
        unexplainedNullCount: 0,
        invalidRecordCount: 0,
        duplicateIdCount: 0,
        issues: [],
        snapshotConsistent: false,
        fallbackEmbeddingsAvailable: methods.listAllEmbeddings,
        publishSafe: false,
        reason: "META_SCHEMA_MISMATCH",
      };
    }

    const stats: SeekDiagnosticReport["stats"] = {
      files: Number.isFinite(snapshot.meta.files) ? snapshot.meta.files : snapshot.filePaths.length,
      chunks: Number.isFinite(snapshot.meta.chunks) ? snapshot.meta.chunks : snapshot.chunks.length,
      lastUpdatedAt: snapshot.meta.lastIndexedAt ?? null,
    };
    const storeMeta: Record<string, unknown> = {
      embeddingDim: snapshot.meta.embeddingDim,
      modelId: snapshot.meta.modelId,
      revision: snapshot.meta.revision,
      chunkerVersion: snapshot.meta.chunkerVersion,
    };

    const seenIds = new Set<string>();
    const eligibleRows: typeof snapshot.chunks = [];
    let duplicateIdCount = 0;
    let excludedOrMissingCount = 0;
    let validVectorCount = 0;
    let lexicalOnlyCount = 0;
    let unexplainedNullCount = 0;
    let invalidRecordCount = 0;
    const issues: SeekDiagnosticIssue[] = [];

    for (const row of snapshot.chunks) {
      if (
        !row ||
        typeof row.chunk_id !== "string" ||
        !row.chunk_id.trim() ||
        typeof row.note_path !== "string" ||
        !row.note_path.trim()
      ) {
        invalidRecordCount++;
        issues.push({ chunkId: String(row?.chunk_id ?? ""), reason: "META_SCHEMA_MISMATCH" });
        continue;
      }
      const id = row.chunk_id.trim();
      const notePath = row.note_path.replace(/\\/g, "/").trim();
      if (seenIds.has(id)) {
        duplicateIdCount++;
        continue;
      }
      seenIds.add(id);
      if (
        !existingMd.has(notePath) ||
        !isValidPathForDiagnostic(notePath, includeGlobs, excludeGlobs)
      ) {
        excludedOrMissingCount++;
        continue;
      }
      eligibleRows.push(row);
    }

    const eligibleCount = eligibleRows.length;
    const sampled = eligibleRows.slice(0, sampleSize);

    for (const row of sampled) {
      const id = row.chunk_id.trim();
      const lineRangeOk =
        Number.isInteger(row.start_line) &&
        row.start_line >= 1 &&
        Number.isInteger(row.end_line) &&
        row.end_line >= row.start_line;
      if (!lineRangeOk) {
        invalidRecordCount++;
        issues.push({ chunkId: id, reason: "INVALID_LINE_RANGE" });
        continue;
      }

      if (row.lexicalOnly) {
        if (typeof row.content === "string") {
          lexicalOnlyCount++;
        } else {
          unexplainedNullCount++;
          issues.push({ chunkId: id, reason: "LEXICAL_ONLY_BODY_MISSING" });
        }
        continue;
      }

      if (row.vector === null || row.vector === undefined) {
        unexplainedNullCount++;
        issues.push({ chunkId: id, reason: "UNEXPLAINED_NULL_TIER" });
        continue;
      }

      const qOk = row.vector instanceof Int8Array && row.vector.length === expectedDim;
      const sOk = typeof row.scale === "number" && Number.isFinite(row.scale) && row.scale > 0;
      if (!qOk) {
        invalidRecordCount++;
        issues.push({ chunkId: id, reason: "INVALID_VECTOR_DIM_OR_TYPE" });
        continue;
      }
      if (!sOk) {
        invalidRecordCount++;
        issues.push({ chunkId: id, reason: "INVALID_SCALE_FACTOR" });
        continue;
      }
      validVectorCount++;
    }

    const snapshotConsistent = Boolean(snapshot.consistent);
    const publishSafe =
      snapshotConsistent &&
      duplicateIdCount === 0 &&
      unexplainedNullCount === 0 &&
      invalidRecordCount === 0 &&
      eligibleCount > 0;

    let reason: string | null = null;
    if (!snapshotConsistent) reason = "INDEX_CHANGED_DURING_DIAGNOSTIC";
    else if (eligibleCount === 0) reason = "NO_ELIGIBLE_CHUNKS";
    else if (duplicateIdCount > 0) reason = "DUPLICATE_CHUNK_IDS";
    else if (unexplainedNullCount > 0) reason = "UNEXPLAINED_NULL_TIERS";
    else if (invalidRecordCount > 0) reason = "INVALID_VECTOR_OR_LINE_RECORDS";

    return {
      available: true,
      seekVersion: snapshot.meta.pluginVersion || seekVersion,
      stats,
      storeMeta,
      methods,
      exportApiUsed: true,
      schemaValid: true,
      schemaError: null,
      totalMeta: snapshot.meta.chunks,
      excludedOrMissingCount,
      eligibleCount,
      sampledCount: sampled.length,
      validVectorCount,
      lexicalOnlyCount,
      unexplainedNullCount,
      invalidRecordCount,
      duplicateIdCount,
      issues,
      snapshotConsistent,
      fallbackEmbeddingsAvailable: methods.listAllEmbeddings,
      publishSafe,
      reason,
    };
  }

  let stats: { files: number; chunks: number; lastUpdatedAt: string | null } | null = null;
  if (typeof handle.getIndexStats === "function") {
    try {
      const s = await handle.getIndexStats();
      if (s && typeof s === "object") {
        stats = {
          files: Number.isFinite(s.files) ? s.files : 0,
          chunks: Number.isFinite(s.chunks) ? s.chunks : 0,
          lastUpdatedAt:
            typeof s.lastUpdatedAt === "string" ? s.lastUpdatedAt : null,
        };
      }
    } catch {
      stats = null;
    }
  }

  let storeMeta: Record<string, unknown> | null = null;
  if (methods.getMeta) {
    try {
      const m = await store!.getMeta!();
      storeMeta = m && typeof m === "object" ? m : null;
    } catch {
      storeMeta = null;
    }
  }

  if (!methods.listAllMeta || !methods.listFileRecords || !methods.getTiersByIds) {
    return {
      available: true,
      seekVersion,
      stats,
      storeMeta,
      methods,
      schemaValid: false,
      schemaError: "REQUIRED_STORE_METHODS_MISSING",
      totalMeta: 0,
      excludedOrMissingCount: 0,
      eligibleCount: 0,
      sampledCount: 0,
      validVectorCount: 0,
      lexicalOnlyCount: 0,
      unexplainedNullCount: 0,
      invalidRecordCount: 0,
      duplicateIdCount: 0,
      issues: [],
      snapshotConsistent: false,
      fallbackEmbeddingsAvailable: methods.listAllEmbeddings,
      publishSafe: false,
      reason: "REQUIRED_STORE_METHODS_MISSING",
    };
  }

  const existingMd = getExistingMarkdownSet(app, options.existingMarkdownPaths);
  const fileRecordsBefore = (await store!.listFileRecords!()) || [];
  const allMetaBefore = (await store!.listAllMeta!()) || [];

  const filePathsBefore = fileRecordsBefore
    .map((r) => String(r?.note_path ?? r?.path ?? "").replace(/\\/g, "/"))
    .filter(Boolean);
  const beforeSnap = captureSeekSnapshot(stats, storeMeta, filePathsBefore);

  // Strict schema check on chunk_id & note_path fields
  for (const row of allMetaBefore) {
    if (
      !row ||
      typeof row !== "object" ||
      typeof row.chunk_id !== "string" ||
      !row.chunk_id.trim() ||
      typeof row.note_path !== "string" ||
      !row.note_path.trim()
    ) {
      return {
        available: true,
        seekVersion,
        stats,
        storeMeta,
        methods,
        schemaValid: false,
        schemaError: "META_SCHEMA_MISMATCH_EXPECTED_CHUNK_ID_AND_NOTE_PATH",
        totalMeta: allMetaBefore.length,
        excludedOrMissingCount: 0,
        eligibleCount: 0,
        sampledCount: 0,
        validVectorCount: 0,
        lexicalOnlyCount: 0,
        unexplainedNullCount: 0,
        invalidRecordCount: 0,
        duplicateIdCount: 0,
        issues: [],
        snapshotConsistent: false,
        fallbackEmbeddingsAvailable: methods.listAllEmbeddings,
        publishSafe: false,
        reason: "META_SCHEMA_MISMATCH",
      };
    }
  }

  const seenIds = new Set<string>();
  let duplicateIdCount = 0;
  let excludedOrMissingCount = 0;
  const eligible: Array<{ id: string; notePath: string; meta: SeekMetaRecord }> = [];

  for (const row of allMetaBefore) {
    const id = String(row.chunk_id).trim();
    const notePath = String(row.note_path).replace(/\\/g, "/").trim();
    if (seenIds.has(id)) {
      duplicateIdCount++;
      continue;
    }
    seenIds.add(id);
    if (
      !existingMd.has(notePath) ||
      !isValidPathForDiagnostic(notePath, includeGlobs, excludeGlobs)
    ) {
      excludedOrMissingCount++;
      continue;
    }
    eligible.push({ id, notePath, meta: row });
  }

  const sample = eligible.slice(0, sampleSize);
  const sampleIds = sample.map((item) => item.id);
  const tiersMap = resolveTiersByIdsMap(
    sampleIds,
    await store!.getTiersByIds!(sampleIds),
  );
  const bodiesMap = methods.getBodiesMap
    ? toRecordMap(await store!.getBodiesMap!(sampleIds))
    : new Map<string, string>();

  let validVectorCount = 0;
  let lexicalOnlyCount = 0;
  let unexplainedNullCount = 0;
  let invalidRecordCount = 0;
  const issues: SeekDiagnosticIssue[] = [];

  for (const item of sample) {
    const tier = tiersMap.get(item.id);
    const startLine = Number(item.meta.start_line ?? 1);
    const endLine = Number(item.meta.end_line ?? startLine);
    const lineRangeOk =
      Number.isInteger(startLine) &&
      startLine >= 1 &&
      Number.isInteger(endLine) &&
      endLine >= startLine;

    if (!lineRangeOk) {
      invalidRecordCount++;
      issues.push({ chunkId: item.id, reason: "INVALID_LINE_RANGE" });
      continue;
    }

    if (item.meta.lexicalOnly === true || tier?.lexicalOnly === true) {
      const hasBody =
        typeof bodiesMap.get(item.id) === "string" ||
        extractTierChunkBody(tier) !== null;
      if (hasBody) {
        lexicalOnlyCount++;
      } else {
        unexplainedNullCount++;
        issues.push({ chunkId: item.id, reason: "LEXICAL_ONLY_BODY_MISSING" });
      }
      continue;
    }

    if (tier === null || tier === undefined) {
      unexplainedNullCount++;
      issues.push({ chunkId: item.id, reason: "UNEXPLAINED_NULL_TIER" });
      continue;
    }

    const q = tier.q?.q;
    const s = tier.q?.s;
    const qOk = q instanceof Int8Array && q.length === expectedDim;
    const sOk = typeof s === "number" && Number.isFinite(s) && s > 0;
    if (!qOk) {
      invalidRecordCount++;
      issues.push({ chunkId: item.id, reason: `INVALID_VECTOR_DIM_OR_TYPE` });
      continue;
    }
    if (!sOk) {
      invalidRecordCount++;
      issues.push({ chunkId: item.id, reason: "INVALID_SCALE_FACTOR" });
      continue;
    }
    validVectorCount++;
  }

  // Re-check snapshot consistency after sampling
  const statsAfter =
    typeof handle.getIndexStats === "function"
      ? await handle.getIndexStats().catch(() => null)
      : null;
  const metaAfter = methods.getMeta
    ? await Promise.resolve(store!.getMeta!()).catch(() => null)
    : null;
  const fileRecordsAfter: SeekFileRecord[] =
    (await Promise.resolve(store!.listFileRecords!()).catch(() => [])) || [];
  const filePathsAfter = fileRecordsAfter
    .map((r: SeekFileRecord) =>
      String(r?.note_path ?? r?.path ?? "").replace(/\\/g, "/"),
    )
    .filter(Boolean);
  const afterSnap = captureSeekSnapshot(
    statsAfter && typeof statsAfter === "object" ? statsAfter : null,
    metaAfter && typeof metaAfter === "object" ? metaAfter : null,
    filePathsAfter,
  );
  const snapshotConsistent = isSeekSnapshotConsistent(beforeSnap, afterSnap);

  const publishSafe =
    snapshotConsistent &&
    duplicateIdCount === 0 &&
    unexplainedNullCount === 0 &&
    invalidRecordCount === 0 &&
    sample.length > 0;

  let reason: string | null = null;
  if (!snapshotConsistent) reason = "INDEX_CHANGED_DURING_DIAGNOSTIC";
  else if (sample.length === 0) reason = "NO_ELIGIBLE_CHUNKS";
  else if (duplicateIdCount > 0) reason = "DUPLICATE_CHUNK_IDS";
  else if (unexplainedNullCount > 0) reason = "UNEXPLAINED_NULL_TIERS";
  else if (invalidRecordCount > 0) reason = "INVALID_VECTOR_OR_LINE_RECORDS";

  return {
    available: true,
    seekVersion,
    stats,
    storeMeta,
    methods,
    schemaValid: true,
    schemaError: null,
    totalMeta: allMetaBefore.length,
    excludedOrMissingCount,
    eligibleCount: eligible.length,
    sampledCount: sample.length,
    validVectorCount,
    lexicalOnlyCount,
    unexplainedNullCount,
    invalidRecordCount,
    duplicateIdCount,
    issues,
    snapshotConsistent,
    fallbackEmbeddingsAvailable: methods.listAllEmbeddings,
    publishSafe,
    reason,
  };
}
