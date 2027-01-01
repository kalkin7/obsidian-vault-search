/** Native hybrid search engine (BM25 + Int8 vector dot-product + RRF + Wiki expansion)
 *  for the unified `knotes-mobile/1` package inside Obsidian Mobile.
 *  Zero Node built-ins; reuses `tokenizeKoreanQuery` from `src/knotes-export/tokenizer.ts`. */

import type {
  KnotesDocRecord,
  VerifiedKnotesPackage,
} from "../knotes-export/reader";
import { tokenizeKnotesText } from "../knotes-export/tokenizer";
import type { SearchResult, VaultSearchSettings } from "../types";
import { embedMobileQuery } from "./gemini-embed";
import type { KnotesPackageStore } from "./knotes-package-store";
import type { IMobileSearchEngine, MobileSearchOutcome } from "./search-engine";

const CHANNEL_TOP_K = 60;
const BM25_K1 = 1.2;
const BM25_B = 0.75;
const BIGRAM_WEIGHT = 0.35;
const DENSE_WEIGHT = 0.7;
const PRESERVE_RESULTS = 30;
const MAX_WIKI_FILES = 5;
const MAX_SOURCE_RESULTS = 5;
const FIELD_WEIGHTS: Record<string, number> = {
  title: 3.0,
  path: 1.5,
  body: 1.0,
};
const RELATION_QUERY_RE =
  /(?:전체\s*(?:경과|이력|전말|연결)|공통\s*패턴|(?:사례|사안|문서|이슈|업체|인물|담당자).{0,12}연결)/;

function bm25(
  tf: number,
  dl: number,
  avgdl: number,
  df: number,
  total: number,
): number {
  if (tf <= 0 || df <= 0 || total <= 0) return 0;
  const idf = Math.log(1 + (total - df + 0.5) / (df + 0.5));
  const denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (dl / Math.max(avgdl, 1)));
  return idf * ((tf * (BM25_K1 + 1)) / denom);
}

function extractQuotedPhrases(query: string): string[] {
  const out: string[] = [];
  for (const m of query.matchAll(/"([^"]+)"/g)) {
    const p = m[1].trim().toLowerCase();
    if (p) out.push(p);
  }
  return out;
}

export function scoreQuantizedKnotesVectors(
  queryVec: Float32Array,
  vectors: Int8Array,
  scales: Float64Array,
  dim: number,
  topK = CHANNEL_TOP_K * 2,
): Array<{ vectorRow: number; score: number }> {
  if (queryVec.length !== dim || scales.length === 0) return [];
  for (let i = 0; i < dim; i++) {
    if (!Number.isFinite(queryVec[i])) return [];
  }
  const scored: Array<{ vectorRow: number; score: number }> = [];
  for (let row = 0; row < scales.length; row++) {
    const offset = row * dim;
    let dot = 0;
    for (let j = 0; j < dim; j++) {
      dot += queryVec[j] * vectors[offset + j];
    }
    scored.push({ vectorRow: row, score: dot * scales[row] });
  }
  scored.sort((a, b) => b.score - a.score || a.vectorRow - b.vectorRow);
  return scored.slice(0, topK);
}

function buildContentPreview(
  doc: KnotesDocRecord,
  wikiBody: string | undefined,
): string {
  if (wikiBody && wikiBody.trim()) {
    return wikiBody.trim().slice(0, 600);
  }
  if (doc.excerpts.length > 0) {
    return doc.excerpts.join("\n").trim().slice(0, 600);
  }
  return doc.title;
}

export function searchVerifiedKnotesPackage(
  pkg: VerifiedKnotesPackage,
  rawQuery: string,
  options: {
    topK: number;
    rrfK: number;
    queryVector?: Float32Array | null;
    verbose?: boolean;
    intent?: string;
  },
): SearchResult[] {
  const query = (rawQuery || "").trim();
  if (!query) return [];

  const topK = Math.max(1, options.topK || 20);
  const rrfK = Math.max(1, options.rrfK || 60);
  const docById = new Map<string, KnotesDocRecord>();
  const docByPath = new Map<string, KnotesDocRecord>();
  for (const d of pkg.docs) {
    docById.set(d.docId, d);
    docByPath.set(d.path, d);
  }
  const wikiByDocId = new Map(pkg.wiki.map((w) => [w.docId, w]));

  // 1. Multi-field BM25 over shared Korean tokenizer
  const quotes = extractQuotedPhrases(query);
  const stripped = query.replace(/"[^"]+"/g, " ").trim();
  const { terms, bigrams } = tokenizeKnotesText(stripped || query);
  const totalChunks = pkg.terms.totalChunks || pkg.chunks.length;
  const chunkLexScores = new Map<number, number>();

  for (const [fieldName, fieldStore] of Object.entries(pkg.terms.fields || {})) {
    const fWeight = Object.prototype.hasOwnProperty.call(FIELD_WEIGHTS, fieldName)
      ? FIELD_WEIGHTS[fieldName]
      : 1.0;
    const avgdl =
      pkg.terms.avgFieldLengths &&
      Object.prototype.hasOwnProperty.call(pkg.terms.avgFieldLengths, fieldName)
        ? pkg.terms.avgFieldLengths[fieldName]
        : 1;
    const applyToken = (tok: string, tWeight: number) => {
      if (
        !fieldStore.df ||
        !fieldStore.postings ||
        !Object.prototype.hasOwnProperty.call(fieldStore.df, tok) ||
        !Object.prototype.hasOwnProperty.call(fieldStore.postings, tok)
      ) {
        return;
      }
      const df = fieldStore.df[tok];
      const postings = fieldStore.postings[tok];
      if (!Array.isArray(postings) || !df) return;
      for (const [chunkIdx, tf] of postings) {
        const dl = fieldStore.lengths?.[chunkIdx] ?? avgdl;
        chunkLexScores.set(
          chunkIdx,
          (chunkLexScores.get(chunkIdx) ?? 0) +
            fWeight * tWeight * bm25(tf, dl, avgdl, df, totalChunks),
        );
      }
    };
    for (const t of terms) applyToken(t, 1.0);
    for (const bg of bigrams) applyToken(bg, BIGRAM_WEIGHT);
  }

  const lexDocScores = new Map<string, { score: number; chunkIdx: number }>();
  for (const [chunkIdx, score] of chunkLexScores.entries()) {
    const ch = pkg.chunks[chunkIdx];
    if (!ch) continue;
    const doc = docById.get(ch.docId);
    if (!doc) continue;
    if (quotes.length > 0) {
      const hay = `${doc.title} ${doc.excerpts.join(" ")} ${wikiByDocId.get(doc.docId)?.body ?? ""}`.toLowerCase();
      if (!quotes.every((q) => hay.includes(q))) continue;
    }
    const prev = lexDocScores.get(doc.docId);
    if (!prev || score > prev.score) {
      lexDocScores.set(doc.docId, { score, chunkIdx });
    }
  }

  const lowerQuery = query.toLowerCase();
  const exactTitleDocIds = new Set<string>();
  for (const doc of pkg.docs) {
    const wiki = wikiByDocId.get(doc.docId);
    const titleMatch = doc.title.toLowerCase() === lowerQuery;
    const aliasMatch = Boolean(
      wiki?.aliases?.some((a) => a.toLowerCase() === lowerQuery),
    );
    if (titleMatch || aliasMatch) {
      exactTitleDocIds.add(doc.docId);
      const prev = lexDocScores.get(doc.docId);
      const idx =
        prev?.chunkIdx ?? pkg.chunks.findIndex((c) => c.docId === doc.docId);
      lexDocScores.set(doc.docId, {
        score: Math.max(prev?.score ?? 0, 1000),
        chunkIdx: idx,
      });
    }
  }

  const lexRanked = [...lexDocScores.entries()]
    .sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0]))
    .slice(0, CHANNEL_TOP_K);

  // 2. Semantic vector channel
  const canUseSemantic =
    options.queryVector instanceof Float32Array &&
    options.queryVector.length === pkg.manifest.model.dim &&
    pkg.scales.length > 0;
  const denseDocScores = new Map<string, { score: number; chunkIdx: number }>();
  if (canUseSemantic) {
    const chunkIdxByRow = new Map<number, number>();
    for (let i = 0; i < pkg.chunks.length; i++) {
      const row = pkg.chunks[i].vectorRow;
      if (row !== null) chunkIdxByRow.set(row, i);
    }
    const rawVecHits = scoreQuantizedKnotesVectors(
      options.queryVector!,
      pkg.vectors,
      pkg.scales,
      pkg.manifest.model.dim,
      CHANNEL_TOP_K * 2,
    );
    for (const vh of rawVecHits) {
      const chunkIdx = chunkIdxByRow.get(vh.vectorRow);
      if (chunkIdx === undefined) continue;
      const ch = pkg.chunks[chunkIdx];
      const doc = docById.get(ch.docId);
      if (!doc) continue;
      const prev = denseDocScores.get(doc.docId);
      if (!prev || vh.score > prev.score) {
        denseDocScores.set(doc.docId, { score: vh.score, chunkIdx });
      }
    }
  }

  const denseRanked = [...denseDocScores.entries()]
    .sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0]))
    .slice(0, CHANNEL_TOP_K);

  // 3. RRF fusion
  const combined = new Map<
    string,
    {
      score: number;
      chunkIdx: number;
      channels: Set<string>;
    }
  >();

  lexRanked.forEach(([docId, info], idx) => {
    const rank = idx + 1;
    const contrib = (canUseSemantic ? 1 - DENSE_WEIGHT : 1.0) / (rrfK + rank);
    const entry = combined.get(docId) ?? {
      score: 0,
      chunkIdx: info.chunkIdx,
      channels: new Set<string>(),
    };
    entry.score += contrib;
    entry.channels.add("lexical");
    combined.set(docId, entry);
  });

  if (canUseSemantic) {
    denseRanked.forEach(([docId, info], idx) => {
      const rank = idx + 1;
      const contrib = DENSE_WEIGHT / (rrfK + rank);
      const entry = combined.get(docId) ?? {
        score: 0,
        chunkIdx: info.chunkIdx,
        channels: new Set<string>(),
      };
      entry.score += contrib;
      entry.channels.add("vector");
      combined.set(docId, entry);
    });
  }

  for (const docId of exactTitleDocIds) {
    const entry = combined.get(docId);
    if (entry) {
      entry.score += 0.08;
      entry.channels.add("nav");
    }
  }

  const ordered = [...combined.entries()].sort(
    (a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0]),
  );

  const results: SearchResult[] = [];
  const seenPaths = new Set<string>();
  for (const [docId, entry] of ordered) {
    if (results.length >= topK) break;
    const doc = docById.get(docId);
    if (!doc || seenPaths.has(doc.path)) continue;
    seenPaths.add(doc.path);
    const wiki = wikiByDocId.get(docId);
    const chunk = entry.chunkIdx >= 0 ? pkg.chunks[entry.chunkIdx] : undefined;
    const startLine = Math.max(1, chunk?.startLine ?? 1);
    const isExact = exactTitleDocIds.has(docId);
    const content = buildContentPreview(doc, wiki?.body);
    const result: SearchResult = {
      rank: results.length + 1,
      file_path: doc.path,
      score: Number(entry.score.toFixed(6)),
      content,
      heading_path: chunk?.heading ? [chunk.heading] : [],
      start_line: startLine,
      open_line: isExact ? 1 : startLine,
      snippet: content.replace(/\s+/g, " ").slice(0, 240),
    };
    if (options.verbose) {
      result.channels = [...entry.channels].sort();
    }
    results.push(result);
  }

  // 4. Optional wiki source expansion for broad/relational queries
  const shouldExpand =
    options.intent !== undefined
      ? options.intent === "timeline"
      : RELATION_QUERY_RE.test(query);
  if (
    shouldExpand &&
    results.length > 0 &&
    (results.length < topK || topK > PRESERVE_RESULTS)
  ) {
    const wikiHits = results
      .map((r) => ({ r, doc: docByPath.get(r.file_path) }))
      .filter((item) => item.doc && wikiByDocId.has(item.doc.docId))
      .slice(0, MAX_WIKI_FILES);

    const added: SearchResult[] = [];
    for (const item of wikiHits) {
      if (added.length >= MAX_SOURCE_RESULTS) break;
      const wiki = wikiByDocId.get(item.doc!.docId)!;
      for (const srcPath of wiki.sourcePaths || []) {
        if (added.length >= MAX_SOURCE_RESULTS) break;
        if (seenPaths.has(srcPath)) continue;
        const srcDoc = docByPath.get(srcPath);
        if (!srcDoc) continue;
        seenPaths.add(srcPath);
        const content = buildContentPreview(srcDoc, wikiByDocId.get(srcDoc.docId)?.body);
        const expandedResult: SearchResult = {
          rank: 0,
          file_path: srcDoc.path,
          score: Number((item.r.score * 0.85).toFixed(6)),
          content,
          heading_path: [],
          start_line: 1,
          open_line: 1,
          snippet: content.replace(/\s+/g, " ").slice(0, 240),
          expanded: true,
          source: "wiki_sources",
          linked_from: item.r.file_path,
        };
        if (options.verbose) {
          expandedResult.channels = ["wiki_sources"];
        }
        added.push(expandedResult);
      }
    }
    if (added.length > 0) {
      const merged = [...results.slice(0, PRESERVE_RESULTS), ...added, ...results.slice(PRESERVE_RESULTS)]
        .slice(0, topK)
        .map((r, i) => ({ ...r, rank: i + 1 }));
      return merged;
    }
  }

  return results;
}

export class KnotesMobileSearchEngine implements IMobileSearchEngine {
  constructor(
    private readonly store: KnotesPackageStore,
    private readonly getSettings: () => VaultSearchSettings,
    private readonly getGeminiApiKey: () => string,
  ) {}

  async search(
    query: string,
    options?: { topK?: number; verbose?: boolean; intent?: string },
  ): Promise<MobileSearchOutcome> {
    const loaded = await this.store.ensureLoaded();
    if (!loaded) {
      throw new Error("모바일 패키지가 아직 동기화되지 않았습니다.");
    }
    const { pkg } = loaded;
    const settings = this.getSettings();
    const topK = options?.topK ?? settings.finalTopK ?? 40;
    const rrfK = settings.rrfK ?? 60;
    const apiKey = this.getGeminiApiKey().trim();

    let queryVector: Float32Array | null = null;
    let mode: MobileSearchOutcome["mode"] = "lexical_fallback";
    let fallbackReason: string | undefined;

    if (pkg.scales.length === 0) {
      fallbackReason = "NO_VECTORS_IN_PACKAGE";
    } else if (
      !("modelId" in pkg.manifest.model) ||
      pkg.manifest.model.provider !== "gemini-api"
    ) {
      fallbackReason = "NON_GEMINI_PACKAGE_MODEL";
    } else if (!apiKey) {
      fallbackReason = "GEMINI_API_KEY_MISSING";
    } else {
      try {
        queryVector = await embedMobileQuery(
          query,
          apiKey,
          pkg.manifest.model.modelId,
          pkg.manifest.model.dim,
        );
        mode = "hybrid";
      } catch (error) {
        queryVector = null;
        fallbackReason = error instanceof Error ? error.message : String(error);
      }
    }

    const results = searchVerifiedKnotesPackage(pkg, query, {
      topK,
      rrfK,
      queryVector,
      verbose: options?.verbose,
      intent: options?.intent,
    });
    return { results, mode, fallbackReason };
  }
}
