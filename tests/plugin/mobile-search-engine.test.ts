import { gzipSync, strToU8 } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../../src/constants";
import type { VaultSearchSettings } from "../../src/types";

const requestUrlMock = vi.fn();

vi.mock("obsidian", async () => {
  const actual = await vi.importActual<typeof import("./obsidian-stub")>(
    "./obsidian-stub",
  );
  return {
    ...actual,
    requestUrl: (...args: unknown[]) => requestUrlMock(...args),
  };
});

import { MobileSearchEngine } from "../../src/mobile/search-engine";
import {
  MobileSnapshotError,
  MobileSnapshotStore,
} from "../../src/mobile/snapshot-store";

function packVecBinary(
  dim: number,
  entries: Array<{ id: number; vec: number[] }>,
): Uint8Array {
  const count = entries.length;
  const total = 16 + count * 4 + count * 4 + count * dim;
  const buf = new Uint8Array(total);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4f; // O
  buf[1] = 0x56; // V
  buf[2] = 0x53; // S
  buf[3] = 0x56; // V
  view.setUint32(4, 1, true);
  view.setUint32(8, count, true);
  view.setUint32(12, dim, true);

  const scalesOffset = 16 + count * 4;
  const dataOffset = scalesOffset + count * 4;
  entries.forEach((entry, idx) => {
    const norm = Math.sqrt(entry.vec.reduce((s, v) => s + v * v, 0)) || 1;
    const normed = entry.vec.map((v) => v / norm);
    const maxAbs = Math.max(...normed.map(Math.abs), 1e-9);
    const scale = maxAbs / 127;
    view.setUint32(16 + idx * 4, entry.id, true);
    view.setFloat32(scalesOffset + idx * 4, scale, true);
    for (let j = 0; j < dim; j++) {
      const q = Math.max(-127, Math.min(127, Math.round(normed[j] / scale)));
      view.setInt8(dataOffset + idx * dim + j, q);
    }
  });
  return buf;
}

function makeMemoryApp(files: Map<string, string | Uint8Array>): App {
  const adapter = {
    exists: async (p: string) => files.has(p),
    read: async (p: string) => {
      const v = files.get(p);
      if (v === undefined) throw new Error(`ENOENT: ${p}`);
      return typeof v === "string" ? v : new TextDecoder().decode(v);
    },
    readBinary: async (p: string) => {
      const v = files.get(p);
      if (v === undefined) throw new Error(`ENOENT: ${p}`);
      if (typeof v === "string") return new TextEncoder().encode(v).buffer;
      return v.slice().buffer;
    },
  };
  return { vault: { adapter } } as unknown as App;
}

function makeFixtureFiles() {
  const folder = "AI Vault Search/mobile-index";
  const files = new Map<string, string | Uint8Array>();

  const chunksGz = gzipSync(
    strToU8(
      JSON.stringify({
        schema_version: 1,
        base_generation: "b1",
        files: [
          "notes/ev.md",
          "notes/insurance.md",
          "5_Wiki/issues/parking.md",
          "raw/source-1.md",
        ],
        file_hashes: {
          "notes/ev.md": "h1",
          "notes/insurance.md": "h2",
          "5_Wiki/issues/parking.md": "h3",
          "raw/source-1.md": "h4",
        },
        wiki_sources: {
          "5_Wiki/issues/parking.md": ["raw/source-1.md"],
        },
        chunks: [
          [1, 0, 0, 1, ["전기차"], "충전소 주차관리 규정", 0],
          [2, 1, 0, 1, ["보험"], "사고배상책임보험 가입 완료", 0],
          [3, 2, 0, 1, ["요약"], "주차 이슈 전체 경과 요약", 0],
          [4, 3, 0, 1, ["원본"], "2026년 7월 회의 원본 메모", 0],
        ],
      }),
    ),
  );
  const splitAt = Math.ceil(chunksGz.byteLength / 2);
  files.set(`${folder}/base-b1-chunks-000.bin`, chunksGz.slice(0, splitAt));
  files.set(`${folder}/base-b1-chunks-001.bin`, chunksGz.slice(splitAt));

  const lexGz = gzipSync(
    strToU8(
      JSON.stringify({
        schema_version: 1,
        base_generation: "b1",
        body: {
          avgdl: 3,
          doc_count: 4,
          doc_lens: { "1": 3, "2": 3, "3": 4, "4": 4 },
          postings: {
            충전소: [1, 1],
            주차관리: [1, 1],
            "bg:주차": [1, 1],
            보험: [2, 1],
            주차: [3, 1],
            경과: [3, 1],
            회의: [4, 1],
          },
        },
        heading: {
          avgdl: 1,
          doc_count: 4,
          doc_lens: { "1": 1, "2": 1, "3": 1, "4": 1 },
          postings: { 전기차: [1, 1], 보험: [2, 1] },
        },
        file: {
          weights: [10, 7, 8, 3, 2],
          fields: [
            {
              avgdl: 1,
              doc_count: 4,
              doc_lens: { "0": 1, "1": 1, "2": 1, "3": 1 },
              postings: { ev: [0, 1], insurance: [1, 1], parking: [2, 1] },
            },
            { avgdl: 1, doc_count: 4, doc_lens: {}, postings: {} },
            { avgdl: 0, doc_count: 4, doc_lens: {}, postings: {} },
            { avgdl: 0, doc_count: 4, doc_lens: {}, postings: {} },
            { avgdl: 0, doc_count: 4, doc_lens: {}, postings: {} },
          ],
        },
      }),
    ),
  );
  files.set(`${folder}/base-b1-lex-000.bin`, lexGz);

  const vecRaw = packVecBinary(4, [
    { id: 1, vec: [1, 0, 0, 0] },
    { id: 2, vec: [0, 1, 0, 0] },
    { id: 3, vec: [0.7, 0.7, 0, 0] },
    { id: 4, vec: [0, 0, 1, 0] },
  ]);
  files.set(`${folder}/base-b1-vec-000.bin`, vecRaw);

  const deltaGz = gzipSync(
    strToU8(
      JSON.stringify({
        schema_version: 1,
        base_generation: "b1",
        delta_generation: "d1",
        deleted_files: [],
        upserted_files: [],
      }),
    ),
  );
  files.set(`${folder}/delta-d1.json.gz`, deltaGz);
  files.set(
    `${folder}/manifest.json`,
    JSON.stringify({
      schema_version: 1,
      embedding_model: "gemini-embedding-001",
      embedding_dim: 4,
      base_generation: "b1",
      delta_generation: "d1",
      base_files: {
        chunks: ["base-b1-chunks-000.bin", "base-b1-chunks-001.bin"],
        lex: ["base-b1-lex-000.bin"],
        vec: ["base-b1-vec-000.bin"],
      },
      delta_file: "delta-d1.json.gz",
      file_count: 4,
      chunk_count: 4,
      delta_chunk_count: 0,
      updated_at: 1700000000,
    }),
  );

  return { folder, files };
}

describe("MobileSearchEngine", () => {
  beforeEach(() => {
    requestUrlMock.mockReset();
  });

  it("loads sharded base snapshot and performs hybrid BM25 + Gemini vector RRF search", async () => {
    const { folder, files } = makeFixtureFiles();
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: folder,
    };
    const app = makeMemoryApp(files);
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);
    const engine = new MobileSearchEngine(store, () => settings, () => "gem-key");

    requestUrlMock.mockResolvedValue({
      status: 200,
      json: { embedding: { values: [0, 10, 0, 0] } }, // unnormalized vector pointing to insurance
    });

    const outcome = await engine.search("보장 내용", { verbose: true });
    expect(outcome.mode).toBe("hybrid");
    expect(outcome.results[0]?.file_path).toBe("notes/insurance.md");
    expect(outcome.results[0]?.channels).toContain("vector");
    // Verify API key sent in header only, not URL
    const call = requestUrlMock.mock.calls[0][0];
    expect(call.url).not.toContain("gem-key");
    expect(call.headers["x-goog-api-key"]).toBe("gem-key");
  });

  it("falls back to lexical-only when Gemini API key is missing or fails", async () => {
    const { folder, files } = makeFixtureFiles();
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: folder,
    };
    const app = makeMemoryApp(files);
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);

    const noKeyEngine = new MobileSearchEngine(store, () => settings, () => "");
    const outcome1 = await noKeyEngine.search("충전소");
    expect(outcome1.mode).toBe("lexical_fallback");
    expect(outcome1.fallbackReason).toBe("GEMINI_API_KEY_MISSING");
    expect(outcome1.results[0]?.file_path).toBe("notes/ev.md");

    requestUrlMock.mockRejectedValue(new Error("network offline"));
    const failingEngine = new MobileSearchEngine(
      store,
      () => settings,
      () => "gem-key",
    );
    const outcome2 = await failingEngine.search("보험");
    expect(outcome2.mode).toBe("lexical_fallback");
    expect(outcome2.results[0]?.file_path).toBe("notes/insurance.md");
  });

  it("applies delta tombstones and upserts cleanly", async () => {
    const { folder, files } = makeFixtureFiles();
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: folder,
    };
    const app = makeMemoryApp(files);
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);
    const engine = new MobileSearchEngine(store, () => settings, () => "");

    // Initial load
    expect((await engine.search("보험")).results[0]?.file_path).toBe(
      "notes/insurance.md",
    );

    // Update delta: delete insurance.md, add notes/new.md
    const delta2 = gzipSync(
      strToU8(
        JSON.stringify({
          schema_version: 1,
          base_generation: "b1",
          delta_generation: "d2",
          deleted_files: ["notes/insurance.md"],
          upserted_files: [
            {
              file_path: "notes/new.md",
              file_hash: "hn1",
              wiki_sources: [],
              fields: {
                basename: ["신규"],
                directory: ["notes"],
                aliases: [],
                tags: [],
                properties: [],
              },
              chunks: [
                {
                  id: 100,
                  chunk_index: 0,
                  start_line: 1,
                  heading_path: ["새 노트"],
                  content: "보험 갱신 완료 보고",
                  lexical_only: false,
                  body_tokens: ["보험", "갱신", "완료"],
                  heading_tokens: ["노트"],
                  vec_scale: null,
                  vec_b64: null,
                },
              ],
            },
          ],
        }),
      ),
    );
    files.set(`${folder}/delta-d2.json.gz`, delta2);
    const manifest = JSON.parse(files.get(`${folder}/manifest.json`) as string);
    manifest.delta_generation = "d2";
    manifest.delta_file = "delta-d2.json.gz";
    files.set(`${folder}/manifest.json`, JSON.stringify(manifest));

    const outcome = await engine.search("보험");
    expect(outcome.results.map((r) => r.file_path)).toEqual(["notes/new.md"]);
  });

  it("expands wiki sources on timeline intent", async () => {
    const { folder, files } = makeFixtureFiles();
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: folder,
      wikiFolders: ["5_Wiki/issues"],
    };
    const app = makeMemoryApp(files);
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);
    const engine = new MobileSearchEngine(store, () => settings, () => "");

    const outcome = await engine.search("주차 전체 경과", {
      topK: 40,
      intent: "timeline",
      verbose: true,
    });
    const expanded = outcome.results.find((r) => r.file_path === "raw/source-1.md");
    expect(expanded).toBeDefined();
    expect(expanded?.expanded).toBe(true);
    expect(expanded?.linked_from).toBe("5_Wiki/issues/parking.md");
  });

  it("throws SNAPSHOT_SYNC_INCOMPLETE and preserves prior index if delta file is missing", async () => {
    const { folder, files } = makeFixtureFiles();
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: folder,
    };
    const app = makeMemoryApp(files);
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);

    const loaded = await store.ensureLoaded();
    expect(loaded?.manifest.delta_generation).toBe("d1");

    const manifest = JSON.parse(files.get(`${folder}/manifest.json`) as string);
    manifest.delta_generation = "d-missing";
    manifest.delta_file = "delta-d-missing.json.gz";
    files.set(`${folder}/manifest.json`, JSON.stringify(manifest));

    await expect(store.ensureLoaded()).rejects.toBeInstanceOf(MobileSnapshotError);
    expect(store.current?.manifest.delta_generation).toBe("d1");
  });

  it("ignores Object.prototype keys like constructor/toString/__proto__ during BM25 lookup", async () => {
    const { folder, files } = makeFixtureFiles();
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: folder,
    };
    const app = makeMemoryApp(files);
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);
    const engine = new MobileSearchEngine(store, () => settings, () => "");

    const outcome = await engine.search("constructor toString valueOf __proto__");
    expect(outcome.results).toEqual([]);
  });

  it("rejects traversal folders and traversal manifest filenames", async () => {
    const { folder, files } = makeFixtureFiles();
    const app = makeMemoryApp(files);

    for (const badFolder of ["../escape", "/abs", "C:/secret", "a/../b"]) {
      const badStore = new MobileSnapshotStore(app, () => badFolder);
      await expect(badStore.inspectManifest()).rejects.toMatchObject({
        code: "INVALID_SNAPSHOT_FOLDER",
      });
    }

    const badManifest = JSON.parse(files.get(`${folder}/manifest.json`) as string);
    badManifest.delta_file = "../secret.json.gz";
    files.set(`${folder}/manifest.json`, JSON.stringify(badManifest));
    const store = new MobileSnapshotStore(app, () => folder);
    await expect(store.inspectManifest()).rejects.toMatchObject({
      code: "SNAPSHOT_CORRUPT",
    });
  });

  it("deduplicates concurrent ensureLoaded() calls into a single read", async () => {
    const { folder, files } = makeFixtureFiles();
    let readBinaryCalls = 0;
    const baseApp = makeMemoryApp(files);
    const countingApp = {
      vault: {
        adapter: {
          exists: baseApp.vault.adapter.exists,
          read: baseApp.vault.adapter.read,
          readBinary: async (p: string) => {
            readBinaryCalls += 1;
            await new Promise((r) => setTimeout(r, 15));
            return baseApp.vault.adapter.readBinary(p);
          },
        },
      },
    } as unknown as App;
    const store = new MobileSnapshotStore(countingApp, () => folder);
    const [a, b] = await Promise.all([store.ensureLoaded(), store.ensureLoaded()]);
    expect(a).toBe(b);
    // 2 chunk parts + 1 lex + 1 vec + 1 delta = 5 reads total (not 10)
    expect(readBinaryCalls).toBe(5);
  });
});
