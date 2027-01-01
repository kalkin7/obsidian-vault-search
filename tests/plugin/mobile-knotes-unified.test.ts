import type { App, TFile } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/constants";
import {
  publishVaultToKnotesMobile,
  type VaultAdapterLike,
} from "../../src/knotes-export/publisher";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import {
  KNOTES_GEMINI_VECTOR_DIM,
  KNOTES_GRANITE_VECTOR_DIM,
  KNOTES_MOBILE_SCHEMA,
  KNOTES_PINNED_MODEL_FILE,
  KNOTES_PINNED_MODEL_REPO,
  KNOTES_PINNED_MODEL_REVISION,
  KNOTES_VECTOR_LAYOUT,
} from "../../src/knotes-export/reader";
import { KNOTES_TOKENIZER_VERSION } from "../../src/knotes-export/tokenizer";
import { KnotesPackageStore } from "../../src/mobile/knotes-package-store";
import { MobileBackendManager } from "../../src/mobile/mobile-backend";
import { searchVerifiedKnotesPackage } from "../../src/mobile/knotes-search-engine";
import { cloneSettings } from "../../src/settings";

function makeMemoryAdapter(): {
  adapter: VaultAdapterLike;
  files: Map<string, Uint8Array>;
} {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>();
  const adapter: VaultAdapterLike = {
    exists: async (p) => files.has(p) || dirs.has(p),
    mkdir: async (p) => {
      dirs.add(p);
    },
    writeBinary: async (p, data) => {
      files.set(p, new Uint8Array(data));
    },
    readBinary: async (p) => {
      const hit = files.get(p);
      if (!hit) throw new Error(`ENOENT:${p}`);
      const copy = new Uint8Array(hit.byteLength);
      copy.set(hit);
      return copy.buffer;
    },
    rename: async (from, to) => {
      const hit = files.get(from);
      if (!hit) throw new Error(`ENOENT:${from}`);
      files.set(to, hit);
      files.delete(from);
    },
    list: async (dir) => {
      const prefix = dir.endsWith("/") ? dir : `${dir}/`;
      const outFiles: string[] = [];
      const outFolders = new Set<string>();
      for (const key of files.keys()) {
        if (!key.startsWith(prefix)) continue;
        const rest = key.slice(prefix.length);
        const slash = rest.indexOf("/");
        if (slash < 0) outFiles.push(key);
        else outFolders.add(`${prefix}${rest.slice(0, slash)}`);
      }
      return { files: outFiles, folders: [...outFolders] };
    },
    remove: async (p) => {
      files.delete(p);
    },
    rmdir: async (p) => {
      const prefix = p.endsWith("/") ? p : `${p}/`;
      for (const k of [...files.keys()]) {
        if (k.startsWith(prefix)) files.delete(k);
      }
      dirs.delete(p);
    },
  };
  return { adapter, files };
}

function makeMockApp(
  docMap: Record<string, string>,
  adapter: VaultAdapterLike,
): App {
  const mdFiles = Object.keys(docMap)
    .filter((p) => p.endsWith(".md"))
    .map(
      (p) =>
        ({
          path: p,
          name: p.split("/").pop() ?? p,
          basename: (p.split("/").pop() ?? p).replace(/\.md$/i, ""),
          extension: "md",
          stat: { mtime: 1_700_000_000_000, size: docMap[p].length, ctime: 0 },
        }) as TFile,
    );
  return {
    vault: {
      adapter,
      getMarkdownFiles: () => mdFiles,
      read: async (file: TFile) => docMap[file.path] ?? "",
      getConfig: () => [],
    },
    plugins: { plugins: {} },
  } as unknown as App;
}

function makeQuantizedVec(axis: number): Int8Array {
  const arr = new Int8Array(KNOTES_GEMINI_VECTOR_DIM);
  arr[axis % KNOTES_GEMINI_VECTOR_DIM] = 127;
  return arr;
}

describe("Unified knotes-mobile/1 Obsidian Mobile round-trip", () => {
  it("publishes ONE knotes-mobile/1 package and searches it via MobileBackendManager (hybrid + lexical fallback)", async () => {
    const { adapter } = makeMemoryAdapter();
    const docMap: Record<string, string> = {
      "8_Wiki/issues/apt/전기차 충전기.md":
        "---\ntitle: 전기차 충전기 설치 이슈\naliases: [EV충전기]\nsources:\n  - 1_Journal/daily/2026-12-01.md\n---\n\n지하주차장 전기차 충전기 증설 경과 요약입니다.",
      "1_Journal/daily/2026-12-01.md":
        "---\ndate: 2026-12-01\n---\n\n업체 미팅 및 배전반 용량 점검 결과를 기록했습니다.",
      "2_Notes/승강기 점검.md":
        "정기 승강기 와이어로프 교체 견적 검토 내용입니다.",
    };
    const app = makeMockApp(docMap, adapter);

    const progressStages: string[] = [];
    const pub = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-unified-1",
      allowExternalEmbedding: true,
      allowLexicalFallback: false,
      onProgress: (p) => progressStages.push(p.stage),
      embedChunks: async (texts) => ({
        cachedCount: 0,
        embeddedCount: texts.length,
        items: texts.map((t) => ({
          vector: makeQuantizedVec(
            t.includes("충전기") ? 0 : t.includes("배전반") ? 1 : 2,
          ),
          scale: 1 / 127,
        })),
      }),
    });

    expect(pub.ok).toBe(true);
    expect(pub.vectorMode).toBe("gemini-768");
    expect(pub.totalBytes).toBeGreaterThan(0);
    expect(pub.exportedFolder).toBe("9_System/knotes-mobile");
    expect(progressStages).toContain("reading_db");
    expect(progressStages).toContain("embedding");
    expect(progressStages).toContain("writing_snapshot");

    // Load via MobileBackendManager (same path Obsidian Mobile uses)
    const settings = cloneSettings(DEFAULT_SETTINGS);
    expect(settings.mobileSnapshotFolder).toBe("9_System/knotes-mobile");
    settings.mobileSearchBackend = "snapshot";

    const manager = new MobileBackendManager(
      app,
      () => settings,
      () => "", // no key -> lexical_fallback
      () => "",
      () => undefined,
    );
    await manager.ensureStarted();
    expect(manager.status.state).toBe("ready");
    expect(manager.status.files).toBe(3);
    expect(manager.status.model_id).toBe("gemini-embedding-001");
    expect(manager.status.dimension).toBe(768);
    expect(manager.status.device).toBe("lexical-only");

    // Lexical fallback search via MobileBackendManager.call("search")
    const lexResp = await manager.call<{
      mode: string;
      results: Array<{ file_path: string; open_line?: number; snippet?: string }>;
    }>("search", { query: "전기차 충전기 전체 경과", top_k: 10, verbose: true });
    expect(lexResp.mode).toBe("lexical_fallback");
    expect(lexResp.results[0].file_path).toBe("8_Wiki/issues/apt/전기차 충전기.md");
    expect(
      lexResp.results.some((r) => r.file_path === "1_Journal/daily/2026-12-01.md"),
    ).toBe(true);

    // Verify 768d quantized vector scoring promotes exact vector match
    const loaded = await manager.knotesStore.ensureLoaded();
    expect(loaded).not.toBeNull();
    const qVec = new Float32Array(KNOTES_GEMINI_VECTOR_DIM);
    qVec[2] = 1.0; // 승강기 점검
    const hybHits = searchVerifiedKnotesPackage(loaded!.pkg, "관련없는질의", {
      topK: 5,
      rrfK: 60,
      queryVector: qVec,
      verbose: true,
    });
    expect(hybHits[0]?.file_path).toBe("2_Notes/승강기 점검.md");
    expect(hybHits[0]?.channels).toContain("vector");

    // Reload picks up a newer release atomically
    const pub2 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-unified-2",
      allowExternalEmbedding: false,
      allowLexicalFallback: true,
    });
    expect(pub2.ok).toBe(true);
    await manager.reloadSnapshot();
    const reloaded = await manager.knotesStore.ensureLoaded();
    expect(reloaded?.releaseId).toBe("rel-unified-2");
    expect(manager.status.device).toBe("lexical-only");
    vi.restoreAllMocks();
  });

  it("rejects traversal manifestPath and disallowed/oversized manifest file entries BEFORE readBinary", async () => {
    const readPaths: string[] = [];
    const { adapter, files } = makeMemoryAdapter();
    const origRead = adapter.readBinary;
    adapter.readBinary = async (p: string) => {
      readPaths.push(p);
      return origRead(p);
    };
    const app = makeMockApp({}, adapter);
    const store = new KnotesPackageStore(app, () => "9_System/knotes-mobile");
    const enc = new TextEncoder();

    // 1) Traversal manifestPath
    files.set(
      "9_System/knotes-mobile/current.json",
      enc.encode(
        JSON.stringify({
          schema: KNOTES_MOBILE_SCHEMA,
          releaseId: "rel-bad-1",
          manifestPath: "../../secret.json",
          manifestSha256: "a".repeat(64),
          previousReleaseId: null,
        }),
      ),
    );
    files.set("secret.json", enc.encode("{}"));
    await expect(store.ensureLoaded(true)).rejects.toThrow(/unsafe manifestPath/);
    expect(readPaths).not.toContain("secret.json");

    // 2) Disallowed filename inside manifest.files
    readPaths.length = 0;
    const badManifestBytes = enc.encode(
      JSON.stringify({
        schema: KNOTES_MOBILE_SCHEMA,
        releaseId: "rel-bad-2",
        files: [{ name: "../evil.json", bytes: 2, sha256: "a".repeat(64) }],
      }),
    );
    files.set(
      "9_System/knotes-mobile/current.json",
      enc.encode(
        JSON.stringify({
          schema: KNOTES_MOBILE_SCHEMA,
          releaseId: "rel-bad-2",
          manifestPath: "releases/rel-bad-2/manifest.json",
          manifestSha256: createHash("sha256").update(badManifestBytes).digest("hex"),
          previousReleaseId: null,
        }),
      ),
    );
    files.set("9_System/knotes-mobile/releases/rel-bad-2/manifest.json", badManifestBytes);
    await expect(store.ensureLoaded(true)).rejects.toThrow(/disallowed file name/);
    expect(readPaths.some((p) => p.includes("evil.json"))).toBe(false);

    // 3) Oversized file entry (> 64 MiB) rejected before reading
    readPaths.length = 0;
    const bigManifestBytes = enc.encode(
      JSON.stringify({
        schema: KNOTES_MOBILE_SCHEMA,
        releaseId: "rel-bad-3",
        files: [{ name: "docs.json.gz", bytes: 65 * 1024 * 1024, sha256: "a".repeat(64) }],
      }),
    );
    files.set(
      "9_System/knotes-mobile/current.json",
      enc.encode(
        JSON.stringify({
          schema: KNOTES_MOBILE_SCHEMA,
          releaseId: "rel-bad-3",
          manifestPath: "releases/rel-bad-3/manifest.json",
          manifestSha256: createHash("sha256").update(bigManifestBytes).digest("hex"),
          previousReleaseId: null,
        }),
      ),
    );
    files.set("9_System/knotes-mobile/releases/rel-bad-3/manifest.json", bigManifestBytes);
    files.set("9_System/knotes-mobile/releases/rel-bad-3/docs.json.gz", enc.encode("xx"));
    await expect(store.ensureLoaded(true)).rejects.toThrow(/invalid byte length/);
    expect(readPaths.some((p) => p.endsWith("docs.json.gz"))).toBe(false);
  });

  it("invalidates stale in-flight load via loadEpoch on clear()/ensureLoaded(true)", async () => {
    const { adapter } = makeMemoryAdapter();
    const app = makeMockApp(
      { "2_Notes/doc-a.md": "첫번째 문서입니다." },
      adapter,
    );
    await publishVaultToKnotesMobile(app, {
      releaseId: "rel-epoch-1",
      allowExternalEmbedding: false,
      allowLexicalFallback: true,
    });

    let releaseFirstRead!: () => void;
    const firstReadGate = new Promise<void>((r) => {
      releaseFirstRead = r;
    });
    let pausedOnce = false;
    const origRead = adapter.readBinary;
    adapter.readBinary = async (p: string) => {
      if (!pausedOnce && p.endsWith("current.json")) {
        pausedOnce = true;
        await firstReadGate;
      }
      return origRead(p);
    };

    const store = new KnotesPackageStore(app, () => "9_System/knotes-mobile");
    const staleLoad = store.ensureLoaded();
    await Promise.resolve();

    // Publish newer release and forceRefresh while staleLoad is still paused
    await publishVaultToKnotesMobile(app, {
      releaseId: "rel-epoch-2",
      allowExternalEmbedding: false,
      allowLexicalFallback: true,
    });
    const freshLoad = await store.ensureLoaded(true);
    expect(freshLoad?.releaseId).toBe("rel-epoch-2");

    // Let staleLoad finish — it must NOT overwrite cached rel-epoch-2
    releaseFirstRead();
    await staleLoad;
    const cachedAfter = await store.ensureLoaded();
    expect(cachedAfter?.releaseId).toBe("rel-epoch-2");
  });

  it("promotes exact title match over >60 docs and expands wiki sources honoring intent and verbose channels", async () => {
    const { adapter } = makeMemoryAdapter();
    const docMap: Record<string, string> = {};
    for (let i = 0; i < 65; i++) {
      docMap[`2_Notes/comp-${i}.md`] = `타겟문서 타겟문서 타겟문서 반복 키워드 본문 ${i}`;
    }
    docMap["8_Wiki/issues/apt/타겟문서.md"] =
      "---\ntitle: 타겟문서\nsources:\n  - 1_Journal/daily/2026-12-05.md\n---\n\n요약 노트";
    docMap["1_Journal/daily/2026-12-05.md"] = "원본 일지 기록 내용";

    const app = makeMockApp(docMap, adapter);
    await publishVaultToKnotesMobile(app, {
      releaseId: "rel-rank-1",
      allowExternalEmbedding: false,
      allowLexicalFallback: true,
    });

    const store = new KnotesPackageStore(app, () => "9_System/knotes-mobile");
    const loaded = await store.ensureLoaded();
    expect(loaded).not.toBeNull();

    // Exact title match survives >60 competing BM25 docs
    const exactHits = searchVerifiedKnotesPackage(loaded!.pkg, "타겟문서", {
      topK: 40,
      rrfK: 60,
      verbose: true,
      intent: "fact",
    });
    expect(exactHits[0]?.file_path).toBe("8_Wiki/issues/apt/타겟문서.md");
    // intent: "fact" suppresses wiki source expansion
    expect(exactHits.some((r) => r.source === "wiki_sources")).toBe(false);

    // intent: "timeline" expands wiki_sources even when results.length === topK (>30)
    const timelineHits = searchVerifiedKnotesPackage(loaded!.pkg, "타겟문서", {
      topK: 40,
      rrfK: 60,
      verbose: true,
      intent: "timeline",
    });
    const expanded = timelineHits.find((r) => r.file_path === "1_Journal/daily/2026-12-05.md");
    expect(expanded).toBeDefined();
    expect(expanded?.source).toBe("wiki_sources");
    expect(expanded?.channels).toEqual(["wiki_sources"]);
  });

  it("reports device: lexical-only for legacy Granite knotes-mobile/1 package even with Gemini key", async () => {
    const { adapter, files } = makeMemoryAdapter();
    const root = "9_System/knotes-mobile";
    const rel = "rel-granite-1";
    const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
    const gz = (v: unknown) => new Uint8Array(gzipSync(JSON.stringify(v)));

    const vecs = new Uint8Array(new Int8Array(KNOTES_GRANITE_VECTOR_DIM).buffer);
    const scales = new Uint8Array(new Float64Array([0.01]).buffer);
    const pkgFiles: Record<string, Uint8Array> = {
      "docs.json.gz": gz([
        {
          docId: "d1",
          path: "2_Notes/g.md",
          title: "Granite",
          type: "source",
          mtime: 1,
          size: 12,
          contentHash: sha(new TextEncoder().encode("Granite test")),
          excerpts: ["Granite test"],
        },
      ]),
      "wiki.json.gz": gz([]),
      "chunks.json.gz": gz([
        {
          chunkId: "c1",
          docId: "d1",
          heading: "",
          startLine: 1,
          endLine: 1,
          vectorRow: 0,
        },
      ]),
      "vectors.i8": vecs,
      "scales.f64le": scales,
      "terms.json.gz": gz({
        tokenizerVersion: KNOTES_TOKENIZER_VERSION,
        totalChunks: 1,
        avgFieldLengths: { title: 1, path: 1, body: 1 },
        fields: { body: { df: {}, postings: {}, lengths: [1] } },
      }),
      "links.json.gz": gz([]),
    };

    const manifestBytes = new TextEncoder().encode(
      JSON.stringify({
        schema: KNOTES_MOBILE_SCHEMA,
        readerMinVersion: "1.0.0",
        model: {
          provider: "seek-granite",
          repo: KNOTES_PINNED_MODEL_REPO,
          revision: KNOTES_PINNED_MODEL_REVISION,
          file: KNOTES_PINNED_MODEL_FILE,
          dim: KNOTES_GRANITE_VECTOR_DIM,
          pooling: "cls",
          normalize: true,
        },
        source: { seek: "1.3.4", chunkerVersion: 1 },
        vectorLayout: KNOTES_VECTOR_LAYOUT,
        tokenizerVersion: KNOTES_TOKENIZER_VERSION,
        releaseId: rel,
        createdAt: "2026-12-31T00:00:00.000Z",
        scopeVersion: 1,
        counts: { wiki: 0, docs: 1, chunks: 1, vectors: 1 },
        files: Object.entries(pkgFiles).map(([name, buf]) => ({
          name,
          bytes: buf.byteLength,
          sha256: sha(buf),
        })),
      }),
    );

    files.set(`${root}/releases/${rel}/manifest.json`, manifestBytes);
    for (const [name, buf] of Object.entries(pkgFiles)) {
      files.set(`${root}/releases/${rel}/${name}`, buf);
    }
    files.set(
      `${root}/current.json`,
      new TextEncoder().encode(
        JSON.stringify({
          schema: KNOTES_MOBILE_SCHEMA,
          releaseId: rel,
          manifestPath: `releases/${rel}/manifest.json`,
          manifestSha256: sha(manifestBytes),
          previousReleaseId: null,
        }),
      ),
    );

    const app = makeMockApp({}, adapter);
    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.mobileSearchBackend = "snapshot";
    const manager = new MobileBackendManager(
      app,
      () => settings,
      () => "fake-gemini-key",
      () => "",
      () => undefined,
    );
    await manager.ensureStarted();
    expect(manager.status.state).toBe("ready");
    expect(manager.status.device).toBe("lexical-only");
  });
});
