import { describe, expect, it } from "vitest";
import type { App } from "obsidian";
import {
  diagnoseSeekStore,
  type SeekMetaRecord,
  type SeekPluginDiagnosticHandle,
  type SeekTierRecord,
} from "../../src/knotes-export/seek-diagnostics";

function makeValidVec(dim = 384): Int8Array {
  const arr = new Int8Array(dim);
  for (let i = 0; i < dim; i++) arr[i] = (i % 120) - 60;
  return arr;
}

function makeFakeHandle(
  metas: SeekMetaRecord[],
  tiers: Record<string, SeekTierRecord | null>,
  opts: {
    bodies?: Record<string, string>;
    filePaths?: string[];
    mutateOnSecondRead?: boolean;
    hasListAllEmbeddings?: boolean;
  } = {},
): SeekPluginDiagnosticHandle {
  let reads = 0;
  const filePaths = opts.filePaths ?? [...new Set(metas.map((m) => String(m.note_path)))];
  return {
    manifest: { version: "1.3.4" },
    getIndexStats: async () => {
      reads++;
      return {
        files: opts.mutateOnSecondRead && reads > 1 ? filePaths.length + 1 : filePaths.length,
        chunks: metas.length,
        lastUpdatedAt: "2026-12-26T00:00:00Z",
      };
    },
    store: {
      getMeta: async () => ({ schema: 3, dim: 384, generation: 1 }),
      listFileRecords: async () => filePaths.map((p) => ({ note_path: p })),
      listAllMeta: async () => metas,
      getTiersByIds: async (ids) => {
        const out = new Map<string, SeekTierRecord | null>();
        for (const id of ids) out.set(id, id in tiers ? tiers[id] : null);
        return out;
      },
      getBodiesMap: async (ids) => {
        const out = new Map<string, string>();
        for (const id of ids) {
          if (opts.bodies && id in opts.bodies) out.set(id, opts.bodies[id]);
        }
        return out;
      },
      ...(opts.hasListAllEmbeddings
        ? { listAllEmbeddings: async () => [] }
        : {}),
    },
  };
}

describe("Seek store diagnostics (MOB-01)", () => {
  it("validates 100 eligible chunks with 384-dim Int8 vectors and positive scales", async () => {
    const metas: SeekMetaRecord[] = [];
    const tiers: Record<string, SeekTierRecord | null> = {};
    const existing = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const p = `8_Wiki/issues/apt/doc-${i}.md`;
      existing.add(p);
      const id = `c-${i}`;
      metas.push({ chunk_id: id, note_path: p, start_line: 1, end_line: 10 });
      tiers[id] = { chunk: "text", q: { q: makeValidVec(384), s: 0.015 }, sign: new Uint8Array(48) };
    }
    const report = await diagnoseSeekStore({} as App, {
      seekHandle: makeFakeHandle(metas, tiers, { hasListAllEmbeddings: true }),
      existingMarkdownPaths: existing,
    });
    expect(report.available).toBe(true);
    expect(report.seekVersion).toBe("1.3.4");
    expect(report.schemaValid).toBe(true);
    expect(report.sampledCount).toBe(100);
    expect(report.validVectorCount).toBe(100);
    expect(report.unexplainedNullCount).toBe(0);
    expect(report.invalidRecordCount).toBe(0);
    expect(report.snapshotConsistent).toBe(true);
    expect(report.fallbackEmbeddingsAvailable).toBe(true);
    expect(report.publishSafe).toBe(true);
  });

  it("separates lexicalOnly, blocks unexplained null, detects bad dim/scale/duplicates/deleted/excluded", async () => {
    const existing = new Set([
      "8_Wiki/ok.md",
      "8_Wiki/lex.md",
      "8_Wiki/null.md",
      "8_Wiki/baddim.md",
      "8_Wiki/badscale.md",
      "Private/excluded.md",
    ]);
    const metas: SeekMetaRecord[] = [
      { chunk_id: "c-ok", note_path: "8_Wiki/ok.md", start_line: 1, end_line: 5 },
      { chunk_id: "c-ok", note_path: "8_Wiki/ok.md", start_line: 1, end_line: 5 }, // dup
      { chunk_id: "c-lex", note_path: "8_Wiki/lex.md", start_line: 1, end_line: 3, lexicalOnly: true },
      { chunk_id: "c-null", note_path: "8_Wiki/null.md", start_line: 1, end_line: 3 },
      { chunk_id: "c-dim", note_path: "8_Wiki/baddim.md", start_line: 1, end_line: 3 },
      { chunk_id: "c-scale", note_path: "8_Wiki/badscale.md", start_line: 1, end_line: 3 },
      { chunk_id: "c-del", note_path: "8_Wiki/deleted.md", start_line: 1, end_line: 3 },
      { chunk_id: "c-exc", note_path: "Private/excluded.md", start_line: 1, end_line: 3 },
    ];
    const tiers: Record<string, SeekTierRecord | null> = {
      "c-ok": { chunk: "ok", q: { q: makeValidVec(384), s: 0.02 } },
      "c-lex": { lexicalOnly: true },
      "c-null": null,
      "c-dim": { chunk: "bad", q: { q: makeValidVec(128), s: 0.02 } },
      "c-scale": { chunk: "bad", q: { q: makeValidVec(384), s: -1 } },
    };
    const report = await diagnoseSeekStore({} as App, {
      seekHandle: makeFakeHandle(metas, tiers, { bodies: { "c-lex": "body" } }),
      existingMarkdownPaths: existing,
      excludeGlobs: ["Private/**"],
    });
    expect(report.duplicateIdCount).toBe(1);
    expect(report.excludedOrMissingCount).toBe(2);
    expect(report.validVectorCount).toBe(1);
    expect(report.lexicalOnlyCount).toBe(1);
    expect(report.unexplainedNullCount).toBe(1);
    expect(report.invalidRecordCount).toBe(2);
    expect(report.publishSafe).toBe(false);
  });

  it("aborts cleanly on schema mismatch and flags snapshot drift during sampling", async () => {
    const badSchema = await diagnoseSeekStore({} as App, {
      seekHandle: makeFakeHandle(
        [{ wrong_id: "1", wrong_path: "a.md" } as unknown as SeekMetaRecord],
        {},
        { filePaths: ["a.md"] },
      ),
      existingMarkdownPaths: new Set(["a.md"]),
    });
    expect(badSchema.schemaValid).toBe(false);
    expect(badSchema.publishSafe).toBe(false);

    const drifted = await diagnoseSeekStore({} as App, {
      seekHandle: makeFakeHandle(
        [{ chunk_id: "c1", note_path: "8_Wiki/a.md", start_line: 1, end_line: 2 }],
        { c1: { chunk: "x", q: { q: makeValidVec(384), s: 0.01 } } },
        { mutateOnSecondRead: true },
      ),
      existingMarkdownPaths: new Set(["8_Wiki/a.md"]),
    });
    expect(drifted.snapshotConsistent).toBe(false);
    expect(drifted.publishSafe).toBe(false);
    expect(drifted.reason).toBe("INDEX_CHANGED_DURING_DIAGNOSTIC");
  });

  it("supports real Seek IndexStore return shapes (positional array & { ids, vecs })", async () => {
    const existing = new Set([
      "8_Wiki/issues/apt/real-1.md",
      "8_Wiki/issues/apt/real-2.md",
    ]);
    const metas: SeekMetaRecord[] = [
      { chunk_id: "h-1", note_path: "8_Wiki/issues/apt/real-1.md", start_line: 1, end_line: 5 },
      { chunk_id: "h-2", note_path: "8_Wiki/issues/apt/real-2.md", start_line: 1, end_line: 3, lexicalOnly: true },
    ];
    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      getIndexStats: async () => ({ files: 2, chunks: 2, lastUpdatedAt: "2026-12-27T00:00:00Z" }),
      store: {
        getMeta: async () => ({ embeddingDim: 384, schemaVersion: 2 }),
        listFileRecords: async () => [...existing].map((p) => ({ note_path: p })),
        listAllMeta: async () => metas,
        // Real Seek returns positional Array aligned to ids, with chunk object containing content
        getTiersByIds: async (ids) =>
          ids.map((id) =>
            id === "h-1"
              ? {
                  chunk: { chunk_id: id, note_path: "8_Wiki/issues/apt/real-1.md", content: "본문 1" },
                  q: { q: makeValidVec(384), s: 0.015 },
                  sign: new Uint8Array(48),
                }
              : {
                  chunk: { chunk_id: id, note_path: "8_Wiki/issues/apt/real-2.md", content: "제목만 있는 노트" },
                  q: { q: makeValidVec(384), s: 0.01 },
                  sign: new Uint8Array(48),
                  lexicalOnly: true,
                },
          ),
        // Real Seek returns { ids, vecs }
        listAllEmbeddings: async () => ({
          ids: ["h-1"],
          vecs: [{ q: makeValidVec(384), s: 0.015 }],
        }),
      },
    };

    const report = await diagnoseSeekStore({} as App, {
      seekHandle,
      existingMarkdownPaths: existing,
    });
    expect(report.available).toBe(true);
    expect(report.validVectorCount).toBe(1);
    expect(report.lexicalOnlyCount).toBe(1);
    expect(report.unexplainedNullCount).toBe(0);
    expect(report.invalidRecordCount).toBe(0);
    expect(report.fallbackEmbeddingsAvailable).toBe(true);
    expect(report.publishSafe).toBe(true);
  });

  it("prefers Seek public exportIndexForCompanion API when available", async () => {
    const existing = new Set(["8_Wiki/issues/apt/api-1.md"]);
    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      exportIndexForCompanion: async () => ({
        version: 1,
        consistent: true,
        meta: {
          version: 1,
          pluginVersion: "1.3.4",
          embeddingDim: 384,
          modelId: "test-model",
          revision: "rev-1",
          chunkerVersion: 12,
          lastIndexedAt: "2026-12-27T00:00:00Z",
          files: 1,
          chunks: 1,
        },
        filePaths: ["8_Wiki/issues/apt/api-1.md"],
        chunks: [
          {
            chunk_id: "api-c1",
            note_path: "8_Wiki/issues/apt/api-1.md",
            title: "API 테스트",
            heading_path: ["H1"],
            start_line: 1,
            end_line: 4,
            lexicalOnly: false,
            content: "본문",
            vector: makeValidVec(384),
            scale: 0.02,
          },
        ],
      }),
    };

    const report = await diagnoseSeekStore({} as App, {
      seekHandle,
      existingMarkdownPaths: existing,
    });
    expect(report.exportApiUsed).toBe(true);
    expect(report.methods.exportIndexForCompanion).toBe(true);
    expect(report.validVectorCount).toBe(1);
    expect(report.publishSafe).toBe(true);
  });

  it("filters eligible chunks before sampling on companion API path (no pre-filter limit slicing)", async () => {
    let seenLimit: number | undefined;
    const existing = new Set([
      "8_Wiki/issues/apt/ok-1.md",
      "8_Wiki/issues/apt/ok-2.md",
      "8_Wiki/issues/apt/ok-3.md",
    ]);
    const chunks = [
      ...Array.from({ length: 5 }, (_, i) => ({
        chunk_id: `exc-${i}`,
        note_path: `Private/secret-${i}.md`,
        title: `비밀-${i}`,
        heading_path: [] as string[],
        start_line: 1,
        end_line: 2,
        lexicalOnly: false,
        content: "제외 본문",
        vector: makeValidVec(384),
        scale: 0.02,
      })),
      ...Array.from({ length: 3 }, (_, i) => ({
        chunk_id: `ok-${i + 1}`,
        note_path: `8_Wiki/issues/apt/ok-${i + 1}.md`,
        title: `정상-${i + 1}`,
        heading_path: ["H1"],
        start_line: 1,
        end_line: 4,
        lexicalOnly: false,
        content: "정상 본문",
        vector: makeValidVec(384),
        scale: 0.02,
      })),
    ];

    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      exportIndexForCompanion: async (opts) => {
        seenLimit = opts?.limit;
        const returned = opts?.limit !== undefined ? chunks.slice(0, opts.limit) : chunks;
        return {
          version: 1,
          consistent: true,
          meta: {
            version: 1,
            pluginVersion: "1.3.4",
            embeddingDim: 384,
            modelId: "test-model",
            revision: "rev-1",
            chunkerVersion: 12,
            lastIndexedAt: "2026-12-27T00:00:00Z",
            files: existing.size + 5,
            chunks: chunks.length,
          },
          filePaths: [...new Set(chunks.map((c) => c.note_path))],
          chunks: returned,
        };
      },
    };

    const report = await diagnoseSeekStore({} as App, {
      seekHandle,
      existingMarkdownPaths: existing,
      excludeGlobs: ["Private/**"],
      sampleSize: 2,
    });
    expect(seenLimit).toBeUndefined();
    expect(report.excludedOrMissingCount).toBe(5);
    expect(report.eligibleCount).toBe(3);
    expect(report.sampledCount).toBe(2);
    expect(report.validVectorCount).toBe(2);
    expect(report.publishSafe).toBe(true);
  });
});
