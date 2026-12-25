import { normalizePath, type App } from "obsidian";
import { base64ToUint8Array, concatBytes, gunzipToString } from "./gzip";

export class MobileSnapshotError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface MobileSnapshotManifest {
  schema_version: number;
  embedding_model: string;
  embedding_dim: number;
  base_generation: string;
  delta_generation: string;
  base_files: {
    chunks: string[];
    lex: string[];
    vec: string[];
  };
  delta_file: string;
  file_count: number;
  chunk_count: number;
  delta_chunk_count: number;
  updated_at: number;
}

export interface InvertedIndexData {
  avgdl: number;
  doc_count: number;
  doc_lens: Record<string, number>;
  postings: Record<string, number[]>;
}

export interface BaseChunkTuple {
  id: number;
  fileIdx: number;
  chunkIndex: number;
  startLine: number;
  headingPath: string[];
  content: string;
  lexicalOnly: boolean;
}

export interface DeltaChunkRecord {
  id: number;
  filePath: string;
  chunkIndex: number;
  startLine: number;
  headingPath: string[];
  content: string;
  lexicalOnly: boolean;
  bodyTokens: string[];
  bodyLen: number;
  bodyTf: Map<string, number>;
  headingTokens: string[];
  headingLen: number;
  headingTf: Map<string, number>;
  vecScale: number | null;
  vec: Int8Array | null;
}

export interface DeltaFileFields {
  len: number;
  tf: Map<string, number>;
}

export interface DeltaFileRecord {
  filePath: string;
  fileHash: string;
  wikiSources: string[];
  fields: [
    DeltaFileFields,
    DeltaFileFields,
    DeltaFileFields,
    DeltaFileFields,
    DeltaFileFields,
  ];
  chunks: DeltaChunkRecord[];
}

export interface LoadedBaseIndex {
  generation: string;
  files: string[];
  fileIdxByPath: Map<string, number>;
  fileHashes: Record<string, string>;
  wikiSources: Record<string, string[]>;
  chunksById: Map<number, BaseChunkTuple>;
  chunkIdsByFileIdx: Map<number, number[]>;
  bodyLex: InvertedIndexData;
  headingLex: InvertedIndexData;
  fileWeights: number[];
  fileFields: InvertedIndexData[];
  vecDim: number;
  vecCount: number;
  vecIds: Uint32Array;
  vecScales: Float32Array;
  vecData: Int8Array;
}

export interface LoadedDeltaIndex {
  generation: string;
  tombstonedFiles: Set<string>;
  tombstonedFileIdxs: Set<number>;
  tombstonedChunkIds: Set<number>;
  upsertedFiles: Map<string, DeltaFileRecord>;
  chunksById: Map<number, DeltaChunkRecord>;
  bodyAvgdl: number;
  headingAvgdl: number;
  fileFieldAvgdl: number[];
}

export interface LoadedMobileIndex {
  manifest: MobileSnapshotManifest;
  base: LoadedBaseIndex;
  delta: LoadedDeltaIndex;
}

const VEC_MAGIC = [0x4f, 0x56, 0x53, 0x56]; // "OVSV"

function countTokens(tokens: string[]): { len: number; tf: Map<string, number> } {
  const tf = new Map<string, number>();
  for (const raw of tokens) {
    if (!raw) continue;
    tf.set(raw, (tf.get(raw) ?? 0) + 1);
  }
  return { len: tokens.length, tf };
}

export function parseVectorBinary(raw: Uint8Array): {
  dim: number;
  count: number;
  ids: Uint32Array;
  scales: Float32Array;
  data: Int8Array;
} {
  if (raw.byteLength < 16) {
    throw new MobileSnapshotError(
      "SNAPSHOT_CORRUPT",
      "Vector binary is truncated (header < 16 bytes)",
    );
  }
  for (let i = 0; i < 4; i++) {
    if (raw[i] !== VEC_MAGIC[i]) {
      throw new MobileSnapshotError(
        "SNAPSHOT_CORRUPT",
        "Vector binary magic header mismatch",
      );
    }
  }
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const version = view.getUint32(4, true);
  if (version !== 1) {
    throw new MobileSnapshotError(
      "SNAPSHOT_UNSUPPORTED_VERSION",
      `Unsupported mobile vector binary version: ${version}`,
    );
  }
  const count = view.getUint32(8, true);
  const dim = view.getUint32(12, true);
  const idsBytes = count * 4;
  const scalesBytes = count * 4;
  const dataBytes = count * dim;
  const expected = 16 + idsBytes + scalesBytes + dataBytes;
  if (raw.byteLength !== expected) {
    throw new MobileSnapshotError(
      "SNAPSHOT_CORRUPT",
      `Vector binary size mismatch: expected ${expected}, got ${raw.byteLength}`,
    );
  }
  const ids = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    ids[i] = view.getUint32(16 + i * 4, true);
  }
  const scales = new Float32Array(count);
  const scalesOffset = 16 + idsBytes;
  for (let i = 0; i < count; i++) {
    scales[i] = view.getFloat32(scalesOffset + i * 4, true);
  }
  const dataOffset = scalesOffset + scalesBytes;
  const data = new Int8Array(raw.buffer, raw.byteOffset + dataOffset, dataBytes).slice();
  return { dim, count, ids, scales, data };
}

const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;
const DRIVE_PREFIX_RE = /^[a-zA-Z]:/;

export function validateVaultRelativeFolder(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (CONTROL_CHARS_RE.test(trimmed)) {
    throw new MobileSnapshotError(
      "INVALID_SNAPSHOT_FOLDER",
      "스냅샷 폴더 경로에 제어 문자가 포함되어 있습니다.",
    );
  }
  const slashNorm = trimmed.replace(/\\/g, "/");
  if (slashNorm.startsWith("/") || DRIVE_PREFIX_RE.test(slashNorm)) {
    throw new MobileSnapshotError(
      "INVALID_SNAPSHOT_FOLDER",
      "스냅샷 폴더는 볼트 상대 경로여야 합니다.",
    );
  }
  const stripped = slashNorm.replace(/\/+$/g, "");
  if (!stripped) return "";
  const parts = stripped.split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) {
    throw new MobileSnapshotError(
      "INVALID_SNAPSHOT_FOLDER",
      `스냅샷 폴더 경로에 허용되지 않는 구간이 있습니다: ${raw}`,
    );
  }
  return normalizePath(stripped);
}

export function validateSnapshotFileName(name: string): string {
  if (
    typeof name !== "string" ||
    !name ||
    name === "." ||
    name === ".." ||
    name.includes("/") ||
    name.includes("\\") ||
    CONTROL_CHARS_RE.test(name)
  ) {
    throw new MobileSnapshotError(
      "SNAPSHOT_CORRUPT",
      `manifest.json에 유효하지 않은 파일명이 포함되어 있습니다: ${String(name)}`,
    );
  }
  return name;
}

export class MobileSnapshotStore {
  private loaded: LoadedMobileIndex | null = null;
  private loadedFolder = "";
  private inflightLoad: Promise<LoadedMobileIndex | null> | null = null;

  constructor(
    private readonly app: App,
    private readonly getFolder: () => string,
  ) {}

  get current(): LoadedMobileIndex | null {
    return this.loaded;
  }

  clear(): void {
    this.loaded = null;
    this.loadedFolder = "";
    this.inflightLoad = null;
  }

  private resolvePath(folder: string, fileName: string): string {
    const safeName = validateSnapshotFileName(fileName);
    return normalizePath(`${folder}/${safeName}`);
  }

  async inspectManifest(): Promise<MobileSnapshotManifest | null> {
    const folder = validateVaultRelativeFolder(this.getFolder());
    if (!folder) return null;
    const manifestPath = this.resolvePath(folder, "manifest.json");
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(manifestPath))) {
      return null;
    }
    const text = await adapter.read(manifestPath);
    const parsed = JSON.parse(text) as MobileSnapshotManifest;
    if (
      !parsed ||
      parsed.schema_version !== 1 ||
      !parsed.base_generation ||
      !parsed.delta_generation ||
      !parsed.base_files ||
      !parsed.delta_file ||
      !Array.isArray(parsed.base_files.chunks) ||
      !Array.isArray(parsed.base_files.lex) ||
      !Array.isArray(parsed.base_files.vec)
    ) {
      throw new MobileSnapshotError(
        "SNAPSHOT_CORRUPT",
        "manifest.json 형식이 올바르지 않습니다.",
      );
    }
    validateSnapshotFileName(parsed.delta_file);
    for (const part of [
      ...parsed.base_files.chunks,
      ...parsed.base_files.lex,
      ...parsed.base_files.vec,
    ]) {
      validateSnapshotFileName(part);
    }
    return parsed;
  }

  async ensureLoaded(): Promise<LoadedMobileIndex | null> {
    if (this.inflightLoad) {
      return this.inflightLoad;
    }
    const loadPromise = this.ensureLoadedInternal().finally(() => {
      if (this.inflightLoad === loadPromise) {
        this.inflightLoad = null;
      }
    });
    this.inflightLoad = loadPromise;
    return loadPromise;
  }

  private async ensureLoadedInternal(): Promise<LoadedMobileIndex | null> {
    const folder = validateVaultRelativeFolder(this.getFolder());
    if (!folder) return null;
    const manifest = await this.inspectManifest();
    if (!manifest) {
      this.loaded = null;
      this.loadedFolder = "";
      return null;
    }

    if (
      this.loaded &&
      this.loadedFolder === folder &&
      this.loaded.manifest.base_generation === manifest.base_generation &&
      this.loaded.manifest.delta_generation === manifest.delta_generation
    ) {
      return this.loaded;
    }

    const adapter = this.app.vault.adapter;
    const neededBase =
      !this.loaded ||
      this.loadedFolder !== folder ||
      this.loaded.base.generation !== manifest.base_generation;

    const requiredFiles: string[] = [manifest.delta_file];
    if (neededBase) {
      requiredFiles.push(
        ...manifest.base_files.chunks,
        ...manifest.base_files.lex,
        ...manifest.base_files.vec,
      );
    }
    for (const fileName of requiredFiles) {
      if (!(await adapter.exists(this.resolvePath(folder, fileName)))) {
        throw new MobileSnapshotError(
          "SNAPSHOT_SYNC_INCOMPLETE",
          `스냅샷 파일이 아직 동기화 중입니다: ${fileName}`,
        );
      }
    }

    try {
      const base = neededBase
        ? await this.loadBase(folder, manifest)
        : this.loaded!.base;
      const delta = await this.loadDelta(folder, manifest, base);
      this.loaded = { manifest, base, delta };
      this.loadedFolder = folder;
      return this.loaded;
    } catch (error) {
      // Keep prior loaded index intact if a mid-sync read fails.
      if (this.loaded) {
        if (error instanceof MobileSnapshotError) throw error;
        throw new MobileSnapshotError(
          "SNAPSHOT_SYNC_INCOMPLETE",
          error instanceof Error ? error.message : String(error),
        );
      }
      throw error;
    }
  }

  private async readParts(folder: string, parts: string[]): Promise<Uint8Array> {
    const adapter = this.app.vault.adapter;
    const buffers: Uint8Array[] = [];
    for (const name of parts) {
      const raw = await adapter.readBinary(this.resolvePath(folder, name));
      buffers.push(new Uint8Array(raw));
    }
    return concatBytes(buffers);
  }

  private async loadBase(
    folder: string,
    manifest: MobileSnapshotManifest,
  ): Promise<LoadedBaseIndex> {
    const [chunksRaw, lexRaw, vecRaw] = await Promise.all([
      this.readParts(folder, manifest.base_files.chunks),
      this.readParts(folder, manifest.base_files.lex),
      this.readParts(folder, manifest.base_files.vec),
    ]);

    const chunksJson = JSON.parse(gunzipToString(chunksRaw)) as {
      files: string[];
      file_hashes: Record<string, string>;
      wiki_sources?: Record<string, string[]>;
      chunks: Array<[number, number, number, number, string[], string, number]>;
    };
    const lexJson = JSON.parse(gunzipToString(lexRaw)) as {
      body: InvertedIndexData;
      heading: InvertedIndexData;
      file: {
        weights: number[];
        fields: InvertedIndexData[];
      };
    };
    const vec = parseVectorBinary(vecRaw);
    if (vec.dim !== manifest.embedding_dim) {
      throw new MobileSnapshotError(
        "SNAPSHOT_CORRUPT",
        `Vector dim mismatch: manifest=${manifest.embedding_dim}, vec=${vec.dim}`,
      );
    }

    const fileIdxByPath = new Map<string, number>();
    for (let i = 0; i < chunksJson.files.length; i++) {
      fileIdxByPath.set(chunksJson.files[i], i);
    }

    const chunksById = new Map<number, BaseChunkTuple>();
    const chunkIdsByFileIdx = new Map<number, number[]>();
    for (const row of chunksJson.chunks) {
      const tuple: BaseChunkTuple = {
        id: row[0],
        fileIdx: row[1],
        chunkIndex: row[2],
        startLine: row[3],
        headingPath: Array.isArray(row[4]) ? row[4] : [],
        content: row[5],
        lexicalOnly: Boolean(row[6]),
      };
      chunksById.set(tuple.id, tuple);
      let list = chunkIdsByFileIdx.get(tuple.fileIdx);
      if (!list) {
        list = [];
        chunkIdsByFileIdx.set(tuple.fileIdx, list);
      }
      list.push(tuple.id);
    }

    return {
      generation: manifest.base_generation,
      files: chunksJson.files,
      fileIdxByPath,
      fileHashes: chunksJson.file_hashes || {},
      wikiSources: chunksJson.wiki_sources || {},
      chunksById,
      chunkIdsByFileIdx,
      bodyLex: lexJson.body,
      headingLex: lexJson.heading,
      fileWeights: lexJson.file.weights || [10, 7, 8, 3, 2],
      fileFields: lexJson.file.fields,
      vecDim: vec.dim,
      vecCount: vec.count,
      vecIds: vec.ids,
      vecScales: vec.scales,
      vecData: vec.data,
    };
  }

  private async loadDelta(
    folder: string,
    manifest: MobileSnapshotManifest,
    base: LoadedBaseIndex,
  ): Promise<LoadedDeltaIndex> {
    const raw = await this.readParts(folder, [manifest.delta_file]);
    const parsed = JSON.parse(gunzipToString(raw)) as {
      base_generation: string;
      delta_generation: string;
      deleted_files: string[];
      upserted_files: Array<{
        file_path: string;
        file_hash: string;
        wiki_sources?: string[];
        fields: {
          basename: string[];
          directory: string[];
          aliases: string[];
          tags: string[];
          properties: string[];
        };
        chunks: Array<{
          id: number;
          chunk_index: number;
          start_line: number;
          heading_path: string[];
          content: string;
          lexical_only: boolean;
          body_tokens: string[];
          heading_tokens: string[];
          vec_scale: number | null;
          vec_b64: string | null;
        }>;
      }>;
    };

    if (parsed.base_generation !== base.generation) {
      throw new MobileSnapshotError(
        "SNAPSHOT_SYNC_INCOMPLETE",
        "delta 파일과 base 세대가 일치하지 않습니다.",
      );
    }

    const tombstonedFiles = new Set<string>(parsed.deleted_files || []);
    const tombstonedFileIdxs = new Set<number>();
    const tombstonedChunkIds = new Set<number>();
    const upsertedFiles = new Map<string, DeltaFileRecord>();
    const chunksById = new Map<number, DeltaChunkRecord>();

    for (const file of parsed.upserted_files || []) {
      tombstonedFiles.add(file.file_path);
    }
    for (const fp of tombstonedFiles) {
      const fidx = base.fileIdxByPath.get(fp);
      if (fidx === undefined) continue;
      tombstonedFileIdxs.add(fidx);
      for (const cid of base.chunkIdsByFileIdx.get(fidx) || []) {
        tombstonedChunkIds.add(cid);
      }
    }

    let bodyLenSum = 0;
    let headingLenSum = 0;
    let chunkTotal = 0;
    const fileLenSums = [0, 0, 0, 0, 0];

    for (const file of parsed.upserted_files || []) {
      const f0 = countTokens(file.fields?.basename || []);
      const f1 = countTokens(file.fields?.directory || []);
      const f2 = countTokens(file.fields?.aliases || []);
      const f3 = countTokens(file.fields?.tags || []);
      const f4 = countTokens(file.fields?.properties || []);
      fileLenSums[0] += f0.len;
      fileLenSums[1] += f1.len;
      fileLenSums[2] += f2.len;
      fileLenSums[3] += f3.len;
      fileLenSums[4] += f4.len;

      const deltaChunks: DeltaChunkRecord[] = [];
      for (const c of file.chunks || []) {
        const bodyCount = countTokens(c.body_tokens || []);
        const headingCount = countTokens(c.heading_tokens || []);
        let vec: Int8Array | null = null;
        if (c.vec_b64) {
          const bytes = base64ToUint8Array(c.vec_b64);
          if (bytes.byteLength === manifest.embedding_dim) {
            vec = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
          }
        }
        const record: DeltaChunkRecord = {
          id: c.id,
          filePath: file.file_path,
          chunkIndex: c.chunk_index,
          startLine: c.start_line,
          headingPath: Array.isArray(c.heading_path) ? c.heading_path : [],
          content: c.content,
          lexicalOnly: Boolean(c.lexical_only),
          bodyTokens: c.body_tokens || [],
          bodyLen: bodyCount.len,
          bodyTf: bodyCount.tf,
          headingTokens: c.heading_tokens || [],
          headingLen: headingCount.len,
          headingTf: headingCount.tf,
          vecScale: typeof c.vec_scale === "number" ? c.vec_scale : null,
          vec,
        };
        deltaChunks.push(record);
        chunksById.set(record.id, record);
        bodyLenSum += bodyCount.len;
        headingLenSum += headingCount.len;
        chunkTotal += 1;
      }

      upsertedFiles.set(file.file_path, {
        filePath: file.file_path,
        fileHash: file.file_hash,
        wikiSources: file.wiki_sources || [],
        fields: [f0, f1, f2, f3, f4],
        chunks: deltaChunks,
      });
    }

    const fileCount = upsertedFiles.size;
    return {
      generation: parsed.delta_generation,
      tombstonedFiles,
      tombstonedFileIdxs,
      tombstonedChunkIds,
      upsertedFiles,
      chunksById,
      bodyAvgdl: chunkTotal ? bodyLenSum / chunkTotal : base.bodyLex.avgdl || 1,
      headingAvgdl: chunkTotal
        ? headingLenSum / chunkTotal
        : base.headingLex.avgdl || 1,
      fileFieldAvgdl: fileLenSums.map((sum, idx) =>
        fileCount ? sum / fileCount : base.fileFields[idx]?.avgdl || 1,
      ),
    };
  }
}
