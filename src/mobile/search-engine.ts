import type { SearchResult, VaultSearchSettings } from "../types";
import { embedMobileQuery } from "./gemini-embed";
import {
  type InvertedIndexData,
  type LoadedMobileIndex,
  type MobileSnapshotStore,
} from "./snapshot-store";
import { tokenizeMobileQuery } from "./tokenizer";

const BM25_K1 = 1.2;
const BM25_B = 0.75;
const BIGRAM_WEIGHT = 0.35;
const PRESERVE_RESULTS = 30;
const MAX_WIKI_FILES = 5;
const MAX_SOURCE_RESULTS = 5;
const RELATION_QUERY_RE =
  /(?:전체\s*(?:경과|이력|전말|연결)|공통\s*패턴|(?:사례|사안|문서|이슈|업체|인물|담당자).{0,12}연결)/;

export interface MobileSearchOutcome {
  results: SearchResult[];
  mode: "hybrid" | "lexical_fallback";
  fallbackReason?: string;
}

interface ChunkInfo {
  id: number;
  filePath: string;
  chunkIndex: number;
  startLine: number;
  headingPath: string[];
  content: string;
}

function bm25TermScore(
  tf: number,
  docLen: number,
  avgdl: number,
  docFreq: number,
  totalDocs: number,
): number {
  if (tf <= 0 || docFreq <= 0 || totalDocs <= 0) return 0;
  const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
  const denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (docLen / Math.max(avgdl, 1)));
  return idf * ((tf * (BM25_K1 + 1)) / denom);
}

function resolveChunkInfo(
  index: LoadedMobileIndex,
  chunkId: number,
): ChunkInfo | null {
  const deltaChunk = index.delta.chunksById.get(chunkId);
  if (deltaChunk) {
    return {
      id: deltaChunk.id,
      filePath: deltaChunk.filePath,
      chunkIndex: deltaChunk.chunkIndex,
      startLine: deltaChunk.startLine,
      headingPath: deltaChunk.headingPath,
      content: deltaChunk.content,
    };
  }
  if (index.delta.tombstonedChunkIds.has(chunkId)) return null;
  const baseChunk = index.base.chunksById.get(chunkId);
  if (!baseChunk) return null;
  const filePath = index.base.files[baseChunk.fileIdx];
  if (!filePath || index.delta.tombstonedFiles.has(filePath)) return null;
  return {
    id: baseChunk.id,
    filePath,
    chunkIndex: baseChunk.chunkIndex,
    startLine: baseChunk.startLine,
    headingPath: baseChunk.headingPath,
    content: baseChunk.content,
  };
}

function matchingPostingTerms(
  index: InvertedIndexData,
  term: string,
  prefix: boolean,
): string[] {
  if (!prefix) {
    return Object.prototype.hasOwnProperty.call(index.postings, term) &&
      Array.isArray(index.postings[term])
      ? [term]
      : [];
  }
  const matches: string[] = [];
  for (const key of Object.keys(index.postings)) {
    if (key.startsWith(term) && Array.isArray(index.postings[key])) {
      matches.push(key);
    }
  }
  return matches;
}

function scoreChunkChannel(
  baseLex: InvertedIndexData,
  tombstonedIds: Set<number>,
  deltaChunks: Array<{ id: number; len: number; tf: Map<string, number> }>,
  deltaAvgdl: number,
  terms: string[],
  bigrams: string[],
  topK: number,
  prefixFallback: boolean,
): number[] {
  const runPass = (usePrefixLast: boolean): number[] => {
    const scores = new Map<number, number>();
    const totalDocs =
      Math.max(0, baseLex.doc_count - tombstonedIds.size) + deltaChunks.length;
    if (totalDocs === 0) return [];
    const avgdl = baseLex.avgdl || deltaAvgdl || 1;

    const scoreQueryToken = (
      queryToken: string,
      weight: number,
      allowPrefix: boolean,
    ) => {
      const matchedBaseKeys = matchingPostingTerms(
        baseLex,
        queryToken,
        allowPrefix,
      );
      const baseDocEntries = new Map<number, number>();
      for (const key of matchedBaseKeys) {
        const list = baseLex.postings[key];
        for (let i = 0; i < list.length; i += 2) {
          const docId = list[i];
          if (tombstonedIds.has(docId)) continue;
          baseDocEntries.set(docId, (baseDocEntries.get(docId) ?? 0) + list[i + 1]);
        }
      }
      const deltaDocEntries: Array<[number, number, number]> = [];
      for (const dc of deltaChunks) {
        let tf = 0;
        if (!allowPrefix) {
          tf = dc.tf.get(queryToken) ?? 0;
        } else {
          for (const [k, v] of dc.tf) {
            if (k.startsWith(queryToken)) tf += v;
          }
        }
        if (tf > 0) deltaDocEntries.push([dc.id, tf, dc.len]);
      }
      const df = baseDocEntries.size + deltaDocEntries.length;
      if (df === 0) return;
      for (const [docId, tf] of baseDocEntries) {
        const docLen = baseLex.doc_lens[String(docId)] ?? avgdl;
        const add = weight * bm25TermScore(tf, docLen, avgdl, df, totalDocs);
        scores.set(docId, (scores.get(docId) ?? 0) + add);
      }
      for (const [docId, tf, docLen] of deltaDocEntries) {
        const add = weight * bm25TermScore(tf, docLen, avgdl, df, totalDocs);
        scores.set(docId, (scores.get(docId) ?? 0) + add);
      }
    };

    for (let i = 0; i < terms.length; i++) {
      const isLast = i === terms.length - 1;
      scoreQueryToken(terms[i], 1.0, usePrefixLast && isLast);
    }
    if (!usePrefixLast) {
      for (const bg of bigrams) {
        scoreQueryToken(bg, BIGRAM_WEIGHT, false);
      }
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, topK)
      .map((entry) => entry[0]);
  };

  let ranked = runPass(false);
  if (ranked.length === 0 && prefixFallback && terms.length > 0) {
    ranked = runPass(true);
  }
  return ranked;
}

function scoreFilePaths(
  index: LoadedMobileIndex,
  terms: string[],
  bigrams: string[],
  topK: number,
  prefixFallback: boolean,
): string[] {
  const { base, delta } = index;
  const weights = base.fileWeights;
  const deltaFiles = [...delta.upsertedFiles.values()];
  const totalDocs =
    Math.max(0, base.files.length - delta.tombstonedFileIdxs.size) +
    deltaFiles.length;
  if (totalDocs === 0) return [];

  const runPass = (usePrefixLast: boolean): string[] => {
    const scores = new Map<string, number>();

    const scoreFieldToken = (
      fieldIdx: number,
      token: string,
      tokenWeight: number,
      allowPrefix: boolean,
    ) => {
      const fieldLex = base.fileFields[fieldIdx];
      if (!fieldLex) return;
      const fieldWeight = weights[fieldIdx] ?? 1;
      const avgdl = fieldLex.avgdl || delta.fileFieldAvgdl[fieldIdx] || 1;
      const matchedKeys = matchingPostingTerms(fieldLex, token, allowPrefix);
      const baseEntries = new Map<number, number>();
      for (const key of matchedKeys) {
        const list = fieldLex.postings[key];
        for (let i = 0; i < list.length; i += 2) {
          const fidx = list[i];
          if (delta.tombstonedFileIdxs.has(fidx)) continue;
          baseEntries.set(fidx, (baseEntries.get(fidx) ?? 0) + list[i + 1]);
        }
      }
      const deltaEntries: Array<[string, number, number]> = [];
      for (const dfRecord of deltaFiles) {
        const field = dfRecord.fields[fieldIdx];
        let tf = 0;
        if (!allowPrefix) {
          tf = field.tf.get(token) ?? 0;
        } else {
          for (const [k, v] of field.tf) {
            if (k.startsWith(token)) tf += v;
          }
        }
        if (tf > 0) deltaEntries.push([dfRecord.filePath, tf, field.len]);
      }
      const df = baseEntries.size + deltaEntries.length;
      if (df === 0) return;

      for (const [fidx, tf] of baseEntries) {
        const fp = base.files[fidx];
        if (!fp) continue;
        const docLen = fieldLex.doc_lens[String(fidx)] ?? avgdl;
        const add =
          fieldWeight *
          tokenWeight *
          bm25TermScore(tf, docLen, avgdl, df, totalDocs);
        scores.set(fp, (scores.get(fp) ?? 0) + add);
      }
      for (const [fp, tf, docLen] of deltaEntries) {
        const add =
          fieldWeight *
          tokenWeight *
          bm25TermScore(tf, docLen, avgdl, df, totalDocs);
        scores.set(fp, (scores.get(fp) ?? 0) + add);
      }
    };

    for (let fieldIdx = 0; fieldIdx < base.fileFields.length; fieldIdx++) {
      for (let i = 0; i < terms.length; i++) {
        const isLast = i === terms.length - 1;
        scoreFieldToken(fieldIdx, terms[i], 1.0, usePrefixLast && isLast);
      }
      if (!usePrefixLast) {
        for (const bg of bigrams) {
          scoreFieldToken(fieldIdx, bg, BIGRAM_WEIGHT, false);
        }
      }
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, topK)
      .map((entry) => entry[0]);
  };

  let ranked = runPass(false);
  if (ranked.length === 0 && prefixFallback && terms.length > 0) {
    ranked = runPass(true);
  }
  return ranked;
}

function fileCandidateIds(
  index: LoadedMobileIndex,
  filePaths: string[],
  lexicalIds: number[],
): number[] {
  if (filePaths.length === 0) return [];
  const lexicalOrder = new Map<number, number>();
  for (let i = 0; i < lexicalIds.length; i++) {
    if (!lexicalOrder.has(lexicalIds[i])) lexicalOrder.set(lexicalIds[i], i);
  }
  const lexicalByFile = new Map<string, number[]>();
  for (const cid of lexicalIds) {
    const info = resolveChunkInfo(index, cid);
    if (!info) continue;
    let list = lexicalByFile.get(info.filePath);
    if (!list) {
      list = [];
      lexicalByFile.set(info.filePath, list);
    }
    list.push(cid);
  }

  const out: number[] = [];
  const seen = new Set<number>();
  for (const fp of filePaths) {
    const lexChunks = lexicalByFile.get(fp);
    let chosen: number | undefined;
    if (lexChunks && lexChunks.length > 0) {
      chosen = lexChunks.reduce((best, cid) =>
        (lexicalOrder.get(cid) ?? 1e9) < (lexicalOrder.get(best) ?? 1e9)
          ? cid
          : best,
      );
    } else {
      const deltaFile = index.delta.upsertedFiles.get(fp);
      if (deltaFile && deltaFile.chunks.length > 0) {
        chosen = deltaFile.chunks.reduce((best, c) =>
          c.chunkIndex < best.chunkIndex ? c : best,
        ).id;
      } else {
        const fidx = index.base.fileIdxByPath.get(fp);
        if (fidx !== undefined) {
          const ids = index.base.chunkIdsByFileIdx.get(fidx) || [];
          let bestIdx = Number.MAX_SAFE_INTEGER;
          for (const cid of ids) {
            const chunk = index.base.chunksById.get(cid);
            if (chunk && chunk.chunkIndex < bestIdx) {
              bestIdx = chunk.chunkIndex;
              chosen = cid;
            }
          }
        }
      }
    }
    if (chosen !== undefined && !seen.has(chosen)) {
      seen.add(chosen);
      out.push(chosen);
    }
  }
  return out;
}

function coalesceFileCandidates(
  index: LoadedMobileIndex,
  representativeIds: number[],
  rankedIds: number[],
): number[] {
  if (representativeIds.length === 0 || rankedIds.length === 0) {
    return rankedIds;
  }
  const repByFile = new Map<string, number>();
  for (const cid of representativeIds) {
    const info = resolveChunkInfo(index, cid);
    if (info) repByFile.set(info.filePath, cid);
  }
  return rankedIds.map((cid) => {
    const info = resolveChunkInfo(index, cid);
    if (!info) return cid;
    return repByFile.get(info.filePath) ?? cid;
  });
}

function scoreVectors(
  index: LoadedMobileIndex,
  queryVec: Float32Array,
  topK: number,
): number[] {
  const { base, delta } = index;
  const dim = base.vecDim;
  if (queryVec.length !== dim) return [];

  const scored: Array<[number, number]> = [];
  const data = base.vecData;
  const scales = base.vecScales;
  const ids = base.vecIds;
  const tombstoned = delta.tombstonedChunkIds;

  for (let i = 0; i < base.vecCount; i++) {
    const cid = ids[i];
    if (tombstoned.has(cid)) continue;
    const offset = i * dim;
    let dot = 0;
    for (let j = 0; j < dim; j++) {
      dot += queryVec[j] * data[offset + j];
    }
    scored.push([cid, dot * scales[i]]);
  }

  for (const dc of delta.chunksById.values()) {
    if (!dc.vec || dc.vecScale === null || dc.vec.length !== dim) continue;
    let dot = 0;
    for (let j = 0; j < dim; j++) {
      dot += queryVec[j] * dc.vec[j];
    }
    scored.push([dc.id, dot * dc.vecScale]);
  }

  scored.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return scored.slice(0, topK).map((entry) => entry[0]);
}

function weightedRrf(
  channels: Array<[string, number[], number]>,
  k: number,
): { ranked: Array<[number, number]>; sources: Map<number, Set<string>> } {
  const scores = new Map<number, number>();
  const sources = new Map<number, Set<string>>();
  for (const [name, ids, weight] of channels) {
    const seen = new Set<number>();
    let rank = 0;
    for (const cid of ids) {
      if (seen.has(cid)) continue;
      seen.add(cid);
      rank += 1;
      scores.set(cid, (scores.get(cid) ?? 0) + weight / (k + rank));
      let set = sources.get(cid);
      if (!set) {
        set = new Set<string>();
        sources.set(cid, set);
      }
      set.add(name);
    }
  }
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return { ranked, sources };
}

function getWikiSourcesForFile(
  index: LoadedMobileIndex,
  filePath: string,
): string[] {
  const deltaFile = index.delta.upsertedFiles.get(filePath);
  if (deltaFile) return deltaFile.wikiSources || [];
  if (index.delta.tombstonedFiles.has(filePath)) return [];
  return index.base.wikiSources[filePath] || [];
}

function firstChunkForFile(
  index: LoadedMobileIndex,
  filePath: string,
): ChunkInfo | null {
  const deltaFile = index.delta.upsertedFiles.get(filePath);
  if (deltaFile && deltaFile.chunks.length > 0) {
    const first = deltaFile.chunks.reduce((best, c) =>
      c.chunkIndex < best.chunkIndex ? c : best,
    );
    return {
      id: first.id,
      filePath: first.filePath,
      chunkIndex: first.chunkIndex,
      startLine: first.startLine,
      headingPath: first.headingPath,
      content: first.content,
    };
  }
  if (index.delta.tombstonedFiles.has(filePath)) return null;
  const fidx = index.base.fileIdxByPath.get(filePath);
  if (fidx === undefined) return null;
  const ids = index.base.chunkIdsByFileIdx.get(fidx) || [];
  let best: ChunkInfo | null = null;
  let bestIdx = Number.MAX_SAFE_INTEGER;
  for (const cid of ids) {
    const c = index.base.chunksById.get(cid);
    if (c && c.chunkIndex < bestIdx) {
      bestIdx = c.chunkIndex;
      best = {
        id: c.id,
        filePath,
        chunkIndex: c.chunkIndex,
        startLine: c.startLine,
        headingPath: c.headingPath,
        content: c.content,
      };
    }
  }
  return best;
}

function expandWikiSources(
  index: LoadedMobileIndex,
  direct: SearchResult[],
  query: string,
  wikiFolders: string[],
  intent: string | undefined,
  topK: number,
  verbose: boolean,
): SearchResult[] {
  if (direct.length === 0 || (direct.length >= topK && topK <= PRESERVE_RESULTS)) {
    return direct;
  }
  const shouldExpand =
    intent !== undefined ? intent === "timeline" : RELATION_QUERY_RE.test(query);
  if (!shouldExpand) return direct;

  const prefixes = wikiFolders
    .map((f) => f.trim().replace(/\\/g, "/").replace(/\/+$/, ""))
    .filter(Boolean)
    .map((f) => `${f}/`);
  if (prefixes.length === 0) return direct;

  const wikiPaths = direct
    .slice(0, PRESERVE_RESULTS)
    .map((r) => r.file_path)
    .filter((fp) => prefixes.some((p) => fp.startsWith(p)))
    .slice(0, MAX_WIKI_FILES);
  if (wikiPaths.length === 0) return direct;

  const directSet = new Set(direct.map((r) => r.file_path));
  const seen = new Set<string>();
  const expanded: SearchResult[] = [];
  for (const wp of wikiPaths) {
    for (const sourcePath of getWikiSourcesForFile(index, wp)) {
      if (directSet.has(sourcePath) || seen.has(sourcePath)) continue;
      const chunk = firstChunkForFile(index, sourcePath);
      if (!chunk) continue;
      seen.add(sourcePath);
      const entry: SearchResult = {
        rank: 0,
        file_path: sourcePath,
        score: 0,
        content: chunk.content,
        heading_path: chunk.headingPath,
        start_line: chunk.startLine,
        expanded: true,
        source: "wiki_sources",
        linked_from: wp,
      };
      if (verbose) entry.channels = ["wiki_sources"];
      expanded.push(entry);
      if (expanded.length >= MAX_SOURCE_RESULTS) break;
    }
    if (expanded.length >= MAX_SOURCE_RESULTS) break;
  }
  if (expanded.length === 0) return direct;

  const insertion = Math.min(PRESERVE_RESULTS, direct.length);
  const merged = [
    ...direct.slice(0, insertion),
    ...expanded,
    ...direct.slice(insertion),
  ].slice(0, topK);
  const tailScore = Math.min(...direct.slice(0, insertion).map((r) => r.score));
  return merged.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    score: item.expanded
      ? Number((tailScore - (idx + 1) / 1_000_000).toFixed(6))
      : item.score,
  }));
}

export interface IMobileSearchEngine {
  search(
    query: string,
    options?: { topK?: number; verbose?: boolean; intent?: string },
  ): Promise<MobileSearchOutcome>;
}

export class MobileSearchEngine implements IMobileSearchEngine {
  constructor(
    private readonly store: MobileSnapshotStore,
    private readonly getSettings: () => VaultSearchSettings,
    private readonly getGeminiApiKey: () => string,
  ) {}

  async search(
    query: string,
    options?: { topK?: number; verbose?: boolean; intent?: string },
  ): Promise<MobileSearchOutcome> {
    const trimmed = query.trim();
    if (!trimmed) {
      return { results: [], mode: "lexical_fallback", fallbackReason: "EMPTY_QUERY" };
    }
    const index = await this.store.ensureLoaded();
    if (!index) {
      throw new Error("모바일 인덱스가 아직 동기화되지 않았습니다.");
    }

    const settings = this.getSettings();
    const { terms, bigrams } = tokenizeMobileQuery(trimmed);
    const deltaBodyChunks = [...index.delta.chunksById.values()].map((c) => ({
      id: c.id,
      len: c.bodyLen,
      tf: c.bodyTf,
    }));
    const deltaHeadingChunks = [...index.delta.chunksById.values()].map((c) => ({
      id: c.id,
      len: c.headingLen,
      tf: c.headingTf,
    }));

    const bm25Ids = scoreChunkChannel(
      index.base.bodyLex,
      index.delta.tombstonedChunkIds,
      deltaBodyChunks,
      index.delta.bodyAvgdl,
      terms,
      bigrams,
      settings.bm25TopK,
      settings.prefixFallback,
    );
    const headingIds = scoreChunkChannel(
      index.base.headingLex,
      index.delta.tombstonedChunkIds,
      deltaHeadingChunks,
      index.delta.headingAvgdl,
      terms,
      bigrams,
      settings.bm25TopK,
      settings.prefixFallback,
    );
    const filePaths = scoreFilePaths(
      index,
      terms,
      bigrams,
      settings.bm25TopK,
      settings.prefixFallback,
    );
    const fileIds = fileCandidateIds(index, filePaths, [
      ...bm25Ids,
      ...headingIds,
    ]);

    let vectorIds: number[] = [];
    let mode: "hybrid" | "lexical_fallback" = "lexical_fallback";
    let fallbackReason: string | undefined;

    const apiKey = this.getGeminiApiKey().trim();
    if (!apiKey) {
      fallbackReason = "GEMINI_API_KEY_MISSING";
    } else {
      try {
        const queryVec = await embedMobileQuery(
          trimmed,
          apiKey,
          index.manifest.embedding_model,
          index.manifest.embedding_dim,
        );
        vectorIds = scoreVectors(index, queryVec, settings.vectorTopK);
        mode = "hybrid";
      } catch (error) {
        fallbackReason =
          error instanceof Error ? error.message : "GEMINI_EMBED_FAILED";
      }
    }

    const channels: Array<[string, number[], number]> = [
      ["body", bm25Ids, 1.0],
      ["heading", headingIds, 1.0],
    ];
    if (settings.titleRrfWeight > 0) {
      if (vectorIds.length > 0) {
        vectorIds = coalesceFileCandidates(index, fileIds, vectorIds);
      }
      channels.push(["file", fileIds, settings.titleRrfWeight]);
    }
    if (vectorIds.length > 0) {
      channels.push(["vector", vectorIds, 1.0]);
    }

    const { ranked, sources } = weightedRrf(channels, settings.rrfK);
    const requested = Math.max(1, options?.topK ?? settings.finalTopK);
    const maxPerFile = Math.max(1, settings.maxChunksPerFile);
    const fileCounts = new Map<string, number>();
    const results: SearchResult[] = [];

    for (const [cid, score] of ranked) {
      const info = resolveChunkInfo(index, cid);
      if (!info) continue;
      const count = fileCounts.get(info.filePath) ?? 0;
      if (count >= maxPerFile) continue;
      fileCounts.set(info.filePath, count + 1);
      const entry: SearchResult = {
        rank: results.length + 1,
        file_path: info.filePath,
        score: Number(score.toFixed(6)),
        content: info.content,
        heading_path: info.headingPath,
        start_line: info.startLine,
      };
      if (options?.verbose) {
        const ch = new Set(sources.get(cid) || []);
        if (ch.has("file")) ch.add("title");
        entry.channels = [...ch].sort();
      }
      results.push(entry);
      if (results.length >= requested) break;
    }

    const expanded = expandWikiSources(
      index,
      results,
      trimmed,
      settings.wikiFolders || [],
      options?.intent,
      requested,
      Boolean(options?.verbose),
    );
    return { results: expanded, mode, fallbackReason };
  }
}
