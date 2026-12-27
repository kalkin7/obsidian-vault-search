import type { App } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import {
  VaultPackageWriter,
  extractSeekChunksInBatches,
  publishVaultToKnotesMobile,
  type VaultAdapterLike,
} from "../../src/knotes-export/publisher";
import { verifyAndReadKnotesPackage } from "../../src/knotes-export/reader";
import type { SeekPluginDiagnosticHandle } from "../../src/knotes-export/seek-diagnostics";

function makeVec(seed: number): Int8Array {
  const arr = new Int8Array(384);
  for (let i = 0; i < 384; i++) arr[i] = ((i * 5 + seed) % 100) - 50;
  return arr;
}

function createMemoryAdapter() {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>();
  const writeOrder: string[] = [];

  const adapter: VaultAdapterLike = {
    exists: async (p) => files.has(p) || dirs.has(p),
    mkdir: async (p) => {
      dirs.add(p);
    },
    writeBinary: async (p, data) => {
      writeOrder.push(p);
      files.set(p, new Uint8Array(data));
    },
    readBinary: async (p) => {
      const val = files.get(p);
      if (!val) throw new Error(`ENOENT:${p}`);
      const copy = new Uint8Array(val.byteLength);
      copy.set(val);
      return copy.buffer;
    },
    list: async (dir) => {
      const prefix = dir.endsWith("/") ? dir : `${dir}/`;
      const childFiles: string[] = [];
      const childFolders = new Set<string>();
      for (const k of files.keys()) {
        if (!k.startsWith(prefix)) continue;
        const rest = k.slice(prefix.length);
        const slash = rest.indexOf("/");
        if (slash < 0) childFiles.push(k);
        else childFolders.add(`${prefix}${rest.slice(0, slash)}`);
      }
      return { files: childFiles, folders: [...childFolders].sort() };
    },
    remove: async (p) => {
      files.delete(p);
    },
    rmdir: async (dir) => {
      const prefix = dir.endsWith("/") ? dir : `${dir}/`;
      for (const k of [...files.keys()]) {
        if (k.startsWith(prefix)) files.delete(k);
      }
      dirs.delete(dir);
    },
  };
  return { adapter, files, dirs, writeOrder };
}

function createMockApp(
  docMap: Record<string, string>,
  adapter: VaultAdapterLike,
  seekHandle?: SeekPluginDiagnosticHandle | null,
) {
  const mdFiles = Object.keys(docMap).map((path) => ({
    path,
    basename: path.split("/").pop()?.replace(/\.md$/i, "") ?? path,
    stat: { mtime: 1000, size: docMap[path].length },
  }));
  const readSpy = vi.fn(async (file: { path: string }) => docMap[file.path] ?? "");
  const app = {
    vault: {
      adapter,
      getMarkdownFiles: () => mdFiles,
      read: readSpy,
      getConfig: () => [],
    },
    plugins: {
      enabledPlugins: new Set(seekHandle ? ["seek"] : []),
      getPlugin: (id: string) => (id === "seek" ? seekHandle ?? null : null),
    },
  } as unknown as App;
  return { app, readSpy };
}

describe("K_Notes Mobile publisher (Workstream 1)", () => {
  it("sandboxes VaultPackageWriter strictly to 9_System/knotes-mobile/", async () => {
    const { adapter } = createMemoryAdapter();
    const writer = new VaultPackageWriter(adapter);

    await expect(
      writer.writeFile("9_System/AI Vault Search/mobile-index/index.json", new Uint8Array([1])),
    ).rejects.toThrow(/FORBIDDEN_LEGACY_PATH/);

    await expect(
      writer.writeFile("8_Wiki/issues/apt/hack.md", new Uint8Array([1])),
    ).rejects.toThrow(/OUT_OF_PACKAGE_ROOT/);

    await expect(
      writer.writeFile("9_System/knotes-mobile/../escape.json", new Uint8Array([1])),
    ).rejects.toThrow(/INVALID_PACKAGE_PATH/);

    await expect(writer.deleteDir("9_System/knotes-mobile/releases")).rejects.toThrow(
      /REFUSED_DELETE_OUTSIDE_RELEASES/,
    );
  });

  it("extracts Seek chunks in bounded 128-256 batches and falls back to listAllEmbeddings", async () => {
    const count = 300;
    const allMeta = Array.from({ length: count }, (_, i) => ({
      chunk_id: `c-${i}`,
      note_path: "8_Wiki/issues/apt/주차장 도색 공사.md",
      heading: "본문",
      start_line: i + 1,
      end_line: i + 1,
    }));
    const batchSizes: number[] = [];
    let callIdx = 0;

    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      getIndexStats: async () => ({
        files: 1,
        chunks: count,
        lastUpdatedAt: "2026-12-18T00:00:00Z",
      }),
      store: {
        getMeta: async () => ({ generation: 42 }),
        listFileRecords: async () => [{ note_path: "8_Wiki/issues/apt/주차장 도색 공사.md" }],
        listAllMeta: async () => allMeta,
        getTiersByIds: async (ids) => {
          callIdx++;
          // First call is 100-sample diagnostic gate; subsequent calls are batched extraction
          if (callIdx > 1) batchSizes.push(ids.length);
          const out = new Map<string, { q?: { q: Int8Array; s: number } } | null>();
          for (const id of ids) {
            const num = Number(id.split("-")[1]);
            // Diagnostic sample (0..99) has valid vectors; chunk 250 omits vector to test fallback
            if (callIdx > 1 && num === 250) {
              out.set(id, { q: undefined });
            } else {
              out.set(id, { q: { q: makeVec(num), s: 0.01 } });
            }
          }
          return out;
        },
        listAllEmbeddings: async () => [
          { chunk_id: "c-250", q: { q: makeVec(250), s: 0.02 } },
        ],
      },
    };

    const { adapter } = createMemoryAdapter();
    const { app } = createMockApp(
      { "8_Wiki/issues/apt/주차장 도색 공사.md": "# 제목\n본문" },
      adapter,
      seekHandle,
    );

    const res = await extractSeekChunksInBatches(app, {
      batchSize: 128,
      allowLexicalFallback: false,
      seekHandle,
      existingMarkdownPaths: new Set(["8_Wiki/issues/apt/주차장 도색 공사.md"]),
    });

    expect(res.mode).toBe("seek-vectors");
    expect(batchSizes).toEqual([128, 128, 44]);
    const chunks = res.chunksByPath.get("8_Wiki/issues/apt/주차장 도색 공사.md")!;
    expect(chunks.length).toBe(300);
    expect(chunks.find((c) => c.chunkId === "c-250")?.scale).toBe(0.02);
  });

  it("aborts without writing current.json when Seek snapshot drifts mid-extraction", async () => {
    let statsCall = 0;
    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      getIndexStats: async () => {
        statsCall++;
        // Calls 1 & 2 pass diagnostic gate; call 4 (after extraction) drifts!
        return {
          files: 1,
          chunks: statsCall >= 4 ? 2 : 1,
          lastUpdatedAt: "2026-12-18T00:00:00Z",
        };
      },
      store: {
        getMeta: async () => ({ generation: 1 }),
        listFileRecords: async () => [{ note_path: "8_Wiki/issues/apt/주차장 도색 공사.md" }],
        listAllMeta: async () => [
          { chunk_id: "c-0", note_path: "8_Wiki/issues/apt/주차장 도색 공사.md", start_line: 1, end_line: 1 },
        ],
        getTiersByIds: async (ids) =>
          new Map(ids.map((id) => [id, { q: { q: makeVec(1), s: 0.01 } }])),
      },
    };

    const { adapter, files } = createMemoryAdapter();
    const { app } = createMockApp(
      { "8_Wiki/issues/apt/주차장 도색 공사.md": "# 제목\n본문" },
      adapter,
      seekHandle,
    );

    const pub = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-drift",
      allowLexicalFallback: false,
      seekHandle,
    });
    expect(pub.ok).toBe(false);
    expect(pub.reason).toBe("INDEX_CHANGED_DURING_EXPORT");
    expect(files.has("9_System/knotes-mobile/current.json")).toBe(false);
  });

  it("publishes atomically, skips excluded notes before reading, and retains previous release", async () => {
    const { adapter, files, writeOrder } = createMemoryAdapter();
    const docMap: Record<string, string> = {
      "8_Wiki/issues/apt/주차장 도색 공사.md": "---\ntitle: 주차장 도색 공사\nstatus: 진행중\n---\n본문 내용",
      "1_Journal/daily/2026-12-16 업무일지.md": "---\ndate: 2026-12-16\n---\n업무일지 본문 ".repeat(8),
      "8_Wiki/issues/apt/_index.md": "managed index",
      "Private/secret.md": "절대 읽히면 안 됨",
      "9_System/internal.md": "시스템 문서",
    };
    const { app, readSpy } = createMockApp(docMap, adapter, null);

    const res1 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-100",
      excludeGlobs: ["Private/**"],
      allowLexicalFallback: true,
    });
    expect(res1.ok).toBe(true);
    expect(res1.vectorMode).toBe("lexical-only");
    expect(writeOrder[writeOrder.length - 1]).toBe("9_System/knotes-mobile/current.json");

    const readPaths = readSpy.mock.calls.map((c) => c[0].path);
    expect(readPaths).not.toContain("Private/secret.md");
    expect(readPaths).not.toContain("9_System/internal.md");
    expect(readPaths).not.toContain("8_Wiki/issues/apt/_index.md");

    // Verify published package round-trips cleanly
    const currentBytes = files.get("9_System/knotes-mobile/current.json")!;
    const manifestBytes = files.get("9_System/knotes-mobile/releases/rel-100/manifest.json")!;
    const pkgFiles: Record<string, Uint8Array> = {};
    for (const name of [
      "wiki.json.gz",
      "docs.json.gz",
      "chunks.json.gz",
      "vectors.i8",
      "scales.f64le",
      "terms.json.gz",
      "links.json.gz",
    ]) {
      pkgFiles[name] = files.get(`9_System/knotes-mobile/releases/rel-100/${name}`)!;
    }
    const verified = verifyAndReadKnotesPackage(currentBytes, manifestBytes, pkgFiles);
    expect(verified.manifest.counts.wiki).toBe(1);
    expect(verified.manifest.counts.docs).toBe(2);

    // Publish second release and confirm rel-100 is retained for rollback
    const res2 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-101",
      excludeGlobs: ["Private/**"],
      allowLexicalFallback: true,
    });
    expect(res2.ok).toBe(true);
    expect(files.has("9_System/knotes-mobile/releases/rel-100/manifest.json")).toBe(true);
    expect(files.has("9_System/knotes-mobile/releases/rel-101/manifest.json")).toBe(true);
  });

  it("extracts vectors & bodies from real Seek Array and { ids, vecs } fallback", async () => {
    const docPath = "8_Wiki/issues/apt/주차장.md";
    const lexPath = "2_Notes/짧은메모.md";
    const vec1 = makeVec(7);
    const vec2 = makeVec(11);
    let tierCalls = 0;

    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      getIndexStats: async () => ({ files: 2, chunks: 2, lastUpdatedAt: "2026-12-27T00:00:00Z" }),
      store: {
        getMeta: async () => ({ embeddingDim: 384, schemaVersion: 2 }),
        listFileRecords: async () => [{ note_path: docPath }, { note_path: lexPath }],
        listAllMeta: async () => [
          { chunk_id: "c-1", note_path: docPath, start_line: 1, end_line: 5 },
          { chunk_id: "c-2", note_path: lexPath, start_line: 1, end_line: 3 },
        ],
        // First call (diagnoseSeekStore): both valid; second call (batch extract): c-2 returns null to exercise fallback
        getTiersByIds: async (ids) => {
          tierCalls++;
          return ids.map((id) => {
            if (id === "c-1") {
              return {
                chunk: { chunk_id: id, note_path: docPath, content: "주차장 첫 청크 본문" },
                q: { q: vec1, s: 0.02 },
                sign: new Uint8Array(48),
              };
            }
            if (tierCalls > 1) return null;
            return {
              chunk: { chunk_id: id, note_path: lexPath, content: "메모 청크 본문" },
              q: { q: vec2, s: 0.03 },
              sign: new Uint8Array(48),
            };
          });
        },
        listAllEmbeddings: async () => ({
          ids: ["c-1", "c-2"],
          vecs: [
            { q: vec1, s: 0.02 },
            { q: vec2, s: 0.03 },
          ],
        }),
      },
    };

    const { adapter } = createMemoryAdapter();
    const { app } = createMockApp(
      { [docPath]: "# 주차장\n주차장 첫 청크 본문", [lexPath]: "# 짧은메모\n메모 청크 본문" },
      adapter,
      seekHandle,
    );

    const extracted = await extractSeekChunksInBatches(app, {
      seekHandle,
      existingMarkdownPaths: new Set([docPath, lexPath]),
    });
    expect(extracted.mode).toBe("seek-vectors");
    const c1 = extracted.chunksByPath.get(docPath)?.[0];
    const c2 = extracted.chunksByPath.get(lexPath)?.[0];
    expect(c1?.body).toBe("주차장 첫 청크 본문");
    expect(c1?.vector).toBe(vec1);
    expect(c1?.scale).toBe(0.02);
    expect(c2?.vector).toBe(vec2);
    expect(c2?.scale).toBe(0.03);
  });

  it("enforces exclude_patterns from 9_System/scripts/llm-wiki/config.json during publish", async () => {
    const { adapter, files } = createMemoryAdapter();
    const configPath = "9_System/scripts/llm-wiki/config.json";
    const secretNote = "2_Notes/샘플 아파트 아이디 및 패스워드.md";
    const normalNote = "2_Notes/일반 메모.md";
    const docMap: Record<string, string> = {
      [configPath]: JSON.stringify({
        exclude_patterns: ["**/샘플 아파트 아이디 및 패스워드*"],
      }),
      [secretNote]: "password1234",
      [normalNote]: "공개 가능한 업무 메모 내용입니다.",
    };
    const { app, readSpy } = createMockApp(docMap, adapter, null);
    (app.vault.adapter as unknown as { read: (p: string) => Promise<string> }).read = async (p) =>
      docMap[p] ?? "";
    const origExists = adapter.exists;
    adapter.exists = async (p) => (p === configPath ? true : origExists(p));

    const res = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-llm-exclude",
      allowLexicalFallback: true,
    });
    expect(res.ok).toBe(true);
    const readPaths = readSpy.mock.calls.map((c) => c[0].path);
    expect(readPaths).not.toContain(secretNote);

    const currentBytes = files.get("9_System/knotes-mobile/current.json")!;
    const manifestBytes = files.get("9_System/knotes-mobile/releases/rel-llm-exclude/manifest.json")!;
    const pkgFiles: Record<string, Uint8Array> = {};
    for (const name of [
      "wiki.json.gz",
      "docs.json.gz",
      "chunks.json.gz",
      "vectors.i8",
      "scales.f64le",
      "terms.json.gz",
      "links.json.gz",
    ]) {
      pkgFiles[name] = files.get(`9_System/knotes-mobile/releases/rel-llm-exclude/${name}`)!;
    }
    const verified = verifyAndReadKnotesPackage(currentBytes, manifestBytes, pkgFiles);
    expect(verified.docs.map((d) => d.path)).toEqual([normalNote]);
  });

  it("extracts via Seek public exportIndexForCompanion API and blocks on consistent=false", async () => {
    const docPath = "8_Wiki/issues/apt/공용API.md";
    const vec = makeVec(13);
    const { adapter } = createMemoryAdapter();

    let consistent = true;
    const seekHandle: SeekPluginDiagnosticHandle = {
      manifest: { version: "1.3.4" },
      exportIndexForCompanion: async () => ({
        version: 1,
        consistent,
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
        filePaths: [docPath],
        chunks: [
          {
            chunk_id: "pub-1",
            note_path: docPath,
            title: "공용API",
            heading_path: ["개요"],
            start_line: 1,
            end_line: 5,
            lexicalOnly: false,
            content: "공용 API 본문",
            vector: vec,
            scale: 0.025,
          },
        ],
      }),
    };

    const { app } = createMockApp({ [docPath]: "# 개요\n공용 API 본문" }, adapter, seekHandle);
    const okResult = await extractSeekChunksInBatches(app, {
      seekHandle,
      existingMarkdownPaths: new Set([docPath]),
    });
    expect(okResult.mode).toBe("seek-vectors");
    expect(okResult.report.exportApiUsed).toBe(true);
    expect(okResult.chunksByPath.get(docPath)?.[0]?.body).toBe("공용 API 본문");
    expect(okResult.chunksByPath.get(docPath)?.[0]?.vector).toBe(vec);

    consistent = false;
    const driftedResult = await extractSeekChunksInBatches(app, {
      seekHandle,
      existingMarkdownPaths: new Set([docPath]),
      allowLexicalFallback: false,
    });
    expect(driftedResult.mode).toBe("blocked");
  });
});
