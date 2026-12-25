import { describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../../src/constants";
import { cloneSettings } from "../../src/settings";
import { MobileBackendManager } from "../../src/mobile/mobile-backend";
import {
  extractFrontmatterSources,
  resolveSeekPlugin,
  SeekBridgeError,
  SeekBridgeSearchEngine,
  type SeekPluginHandle,
} from "../../src/mobile/seek-bridge";

vi.mock("obsidian", () => ({
  normalizePath: (p: string) => p.replace(/\\/g, "/").replace(/^\/+|\/+$/g, ""),
  TFile: class TFile {
    path = "";
  },
  requestUrl: vi.fn(),
}));

function makeApp(pluginsObj?: unknown): App {
  return {
    plugins: pluginsObj,
    vault: {
      adapter: {
        exists: vi.fn(async () => false),
        read: vi.fn(async () => ""),
        readBinary: vi.fn(async () => new ArrayBuffer(0)),
      },
      getAbstractFileByPath: () => null,
      cachedRead: vi.fn(async () => ""),
      getMarkdownFiles: () => [],
    },
  } as unknown as App;
}

function makeSeekPlugin(overrides: Partial<SeekPluginHandle> = {}): SeekPluginHandle {
  return {
    searchForApi: vi.fn(async (query: string) => ({
      version: 1,
      query,
      results: [
        {
          file_path: "notes\\electric.md",
          score: 0.91,
          content: "전기차 충전소 운영 규정 본문",
          snippet: "충전소 규정",
          title: "electric",
          heading_path: ["운영", "규정"],
          start_line: 7,
          end_line: 15,
          channels: ["seek", "vector", "body"],
        },
        {
          file_path: "notes/snippet-only.md",
          score: 0.52,
          content: "",
          snippet: "스니펫 전용 내용",
          start_line: 0,
        },
      ],
    })),
    getIndexStats: vi.fn(async () => ({
      files: 120,
      chunks: 480,
      lastUpdatedAt: "2026-12-25T10:00:00.000Z",
    })),
    ...overrides,
  };
}

describe("Seek bridge adapter", () => {
  it("resolveSeekPlugin detects missing, disabled, unsupported, and ready states", () => {
    expect(resolveSeekPlugin(makeApp(undefined))).toEqual({
      plugin: null,
      reason: "missing",
    });

    const handle = makeSeekPlugin();
    expect(
      resolveSeekPlugin(
        makeApp({
          enabledPlugins: new Set<string>(),
          plugins: { seek: handle },
        }),
      ),
    ).toEqual({ plugin: null, reason: "missing" });

    expect(
      resolveSeekPlugin(
        makeApp({
          enabledPlugins: new Set<string>(["seek"]),
          plugins: { seek: { notSearchForApi: true } },
        }),
      ),
    ).toEqual({ plugin: null, reason: "unsupported_version" });

    const ready = resolveSeekPlugin(
      makeApp({
        enabledPlugins: new Set<string>(["seek"]),
        getPlugin: (id: string) => (id === "seek" ? handle : null),
      }),
    );
    expect(ready.reason).toBe("ready");
    expect(ready.plugin).toBe(handle);
  });

  it("SeekBridgeSearchEngine maps Seek hits and fails cleanly when unavailable", async () => {
    const settings = cloneSettings(DEFAULT_SETTINGS);
    const unavailable = new SeekBridgeSearchEngine(
      makeApp(undefined),
      () => settings,
    );
    await expect(unavailable.search("전기차")).rejects.toBeInstanceOf(
      SeekBridgeError,
    );

    const handle = makeSeekPlugin();
    const engine = new SeekBridgeSearchEngine(
      makeApp({
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: handle },
      }),
      () => settings,
    );

    const outcome = await engine.search("전기차", { topK: 5 });
    expect(handle.searchForApi).toHaveBeenCalledWith("전기차", { topK: 10 });
    expect(outcome.mode).toBe("hybrid");
    expect(outcome.results).toHaveLength(2);
    expect(outcome.results[0]).toMatchObject({
      rank: 1,
      file_path: "notes/electric.md",
      score: 0.91,
      content: "전기차 충전소 운영 규정 본문",
      heading_path: ["운영", "규정"],
      start_line: 7,
      channels: ["seek", "vector", "body"],
    });
    expect(outcome.results[1]).toMatchObject({
      rank: 2,
      file_path: "notes/snippet-only.md",
      content: "스니펫 전용 내용",
      start_line: 1,
      channels: ["seek"],
    });
  });

  it("MobileBackendManager auto mode prefers Seek when available and falls back to snapshot otherwise", async () => {
    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.mobileSearchBackend = "auto";
    const seekHandle = makeSeekPlugin();
    const statuses: string[] = [];

    const withSeek = new MobileBackendManager(
      makeApp({
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: seekHandle },
      }),
      () => settings,
      () => "",
      () => "",
      (s) => statuses.push(s.state),
    );
    expect(withSeek.activeEngine).toBe("seek");
    await withSeek.ensureStarted();
    expect(withSeek.status).toMatchObject({
      state: "ready",
      files: 120,
      chunks: 480,
      model_id: "Seek (on-device)",
      device: "seek-bridge",
    });

    const searchResp = await withSeek.call<{
      mode: string;
      results: Array<{ file_path: string }>;
    }>("search", { query: "전기차", top_k: 4 });
    expect(searchResp.mode).toBe("hybrid");
    expect(searchResp.results[0].file_path).toBe("notes/electric.md");

    // Without Seek, auto mode falls back to snapshot store (ready_no_index when empty).
    const withoutSeek = new MobileBackendManager(
      makeApp(undefined),
      () => settings,
      () => "",
      () => "",
      () => undefined,
    );
    expect(withoutSeek.activeEngine).toBe("snapshot");
    await withoutSeek.ensureStarted();
    expect(withoutSeek.status.state).toBe("ready_no_index");
  });

  it("MobileBackendManager explicit seek mode fails when missing and snapshot mode ignores Seek", async () => {
    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.mobileSearchBackend = "seek";

    const missingSeek = new MobileBackendManager(
      makeApp(undefined),
      () => settings,
      () => "",
      () => "",
      () => undefined,
    );
    await expect(missingSeek.ensureStarted()).rejects.toMatchObject({
      code: "SEEK_UNAVAILABLE",
    });
    expect(missingSeek.status.state).toBe("error");

    settings.mobileSearchBackend = "snapshot";
    const seekHandle = makeSeekPlugin();
    const forceSnapshot = new MobileBackendManager(
      makeApp({
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: seekHandle },
      }),
      () => settings,
      () => "",
      () => "",
      () => undefined,
    );
    expect(forceSnapshot.activeEngine).toBe("snapshot");
    await forceSnapshot.ensureStarted();
    expect(forceSnapshot.status.state).toBe("ready_no_index");
    expect(seekHandle.searchForApi).not.toHaveBeenCalled();
  });

  it("MobileBackendManager routes agentRunner vault_search through Seek bridge", async () => {
    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.mobileSearchBackend = "seek";
    settings.answerProvider = "openai";
    settings.answerModel = "gpt-5.6";

    const seekHandle = makeSeekPlugin();
    const backend = new MobileBackendManager(
      makeApp({
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: seekHandle },
      }),
      () => settings,
      () => "",
      () => "sk-test",
      () => undefined,
    );

    const completeSpy = vi
      .spyOn(backend.agentRunner as any, "advance")
      .mockImplementation(async (run: any) => {
        const toolOut = await (backend.agentRunner as any).runToolSearch(
          run,
          "전기차 충전소",
        );
        expect(toolOut).toContain("notes/electric.md");
        expect(toolOut).toContain("S1");
        const result = (backend.agentRunner as any).buildResult(
          run,
          "규정에 따라 운영합니다 [S1].",
          "openai",
          "gpt-5.6",
          true,
        );
        run.status = "complete";
        run.result = result;
        return {
          status: "complete",
          run_id: run.runId,
          result,
        };
      });

    const resp = await backend.call<{
      status: string;
      result: { answer: string; citations: Array<{ id: string; file_path: string }> };
    }>("answer_start", { query: "전기차 충전소 규정은?" });

    expect(resp.status).toBe("complete");
    expect(resp.result.answer).toContain("[S1]");
    expect(resp.result.citations).toHaveLength(1);
    expect(resp.result.citations[0].file_path).toBe("notes/electric.md");
    expect(seekHandle.searchForApi).toHaveBeenCalled();
    completeSpy.mockRestore();
  });

  it("extractFrontmatterSources parses CRLF block lists, inline lists, wikilinks, and rejects traversal", () => {
    const crlf = [
      "---",
      "sources:",
      "  - \"[[2_Areas/보험/사고1|별칭]]\"",
      "  - '[[2_Areas/주차/규정#단속]]'",
      "  - ../secret.md",
      "  - .obsidian/plugins/x/data.json",
      "  - 2_Areas/회의/회의록.md",
      "---",
      "본문",
    ].join("\r\n");
    expect(extractFrontmatterSources(crlf)).toEqual([
      "2_Areas/보험/사고1",
      "2_Areas/주차/규정",
      "2_Areas/회의/회의록.md",
    ]);

    const inline = [
      "---",
      'sources: ["[[a/note]]", "b/doc.md", "C:/abs.md"]',
      "---",
      "body",
    ].join("\n");
    expect(extractFrontmatterSources(inline)).toEqual(["a/note", "b/doc.md"]);
  });

  it("SeekBridgeSearchEngine expands wiki_sources on timeline/relation queries only", async () => {
    const { TFile } = await import("obsidian");
    const files: Record<string, string> = {
      "5_Wiki/entities/LG_U+.md": [
        "---",
        "sources:",
        "  - [[2_Areas/보험/2025-배상책임사고]]",
        "  - [[2_Areas/회의/2026-회의록|회의]]",
        "---",
        "# LG U+",
      ].join("\r\n"),
      "2_Areas/보험/2025-배상책임사고.md": [
        "---",
        "상태: 최종 완료",
        "---",
        "",
        "손해사정사 최종 결과보고서 수령 완료",
      ].join("\r\n"),
      "2_Areas/회의/2026-회의록.md": "LG U+ 관련 협의 내용",
    };

    const fileMap = new Map<string, InstanceType<typeof TFile>>();
    for (const p of Object.keys(files)) {
      const tf = new TFile();
      tf.path = p;
      fileMap.set(p, tf);
    }

    const handle = makeSeekPlugin({
      searchForApi: vi.fn(async (query: string) => ({
        version: 1,
        query,
        results: [
          {
            file_path: "5_Wiki/entities/LG_U+.md",
            score: 0.9,
            content: "# LG U+",
            start_line: 6,
            channels: ["seek", "vector"],
          },
        ],
      })),
    });

    const app = {
      plugins: {
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: handle },
      },
      vault: {
        adapter: {
          exists: vi.fn(async () => false),
          read: vi.fn(async () => ""),
          readBinary: vi.fn(async () => new ArrayBuffer(0)),
        },
        getAbstractFileByPath: (p: string) => fileMap.get(p) ?? null,
        cachedRead: vi.fn(async (f: { path: string }) => files[f.path] ?? ""),
        getMarkdownFiles: () => [...fileMap.values()],
      },
    } as unknown as App;

    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.wikiFolders = ["5_Wiki/entities"];
    const engine = new SeekBridgeSearchEngine(app, () => settings);

    // Non-timeline query must NOT expand.
    const normal = await engine.search("LG U+", { topK: 5, verbose: true });
    expect(normal.results).toHaveLength(1);

    // Korean relation phrase expands frontmatter sources at tail.
    const relation = await engine.search("LG유플러스 전체 경과", {
      topK: 5,
      verbose: true,
    });
    expect(relation.results).toHaveLength(3);
    expect(relation.results[0].file_path).toBe("5_Wiki/entities/LG_U+.md");
    expect(relation.results[1]).toMatchObject({
      rank: 2,
      file_path: "2_Areas/보험/2025-배상책임사고.md",
      expanded: true,
      source: "wiki_sources",
      linked_from: "5_Wiki/entities/LG_U+.md",
      start_line: 5,
      channels: ["wiki_sources"],
    });
    expect(relation.results[1].content).toContain("손해사정사 최종 결과보고서");
    expect(relation.results[1].score).toBeLessThan(relation.results[0].score);
    expect(relation.results[2]).toMatchObject({
      rank: 3,
      file_path: "2_Areas/회의/2026-회의록.md",
      expanded: true,
      source: "wiki_sources",
      start_line: 1,
    });

    // Explicit intent: "timeline" also expands.
    const explicit = await engine.search("LG U+", {
      topK: 5,
      intent: "timeline",
    });
    expect(explicit.results).toHaveLength(3);
  });

  it("enforces includeGlobs/excludeGlobs/.obsidian/traversal on Seek hits and expanded wiki sources", async () => {
    const { TFile } = await import("obsidian");
    const files: Record<string, string> = {
      "5_Wiki/entities/Test.md": [
        "\uFEFF---",
        "sources:",
        "- [[2_Areas/public]]",
        "- [[Private/secret]]",
        "---",
        "# Test",
      ].join("\r\n"),
      "2_Areas/public.md": "\uFEFF---\nkind: note\n---\n\n공개 본문",
      "Private/secret.md": "비공개 본문",
    };
    const fileMap = new Map<string, InstanceType<typeof TFile>>();
    for (const p of Object.keys(files)) {
      const tf = new TFile();
      tf.path = p;
      fileMap.set(p, tf);
    }

    const handle = makeSeekPlugin({
      searchForApi: vi.fn(async (query: string) => ({
        version: 1,
        query,
        results: [
          { file_path: "Private/secret.md", score: 0.99, content: "비공개", start_line: 1 },
          { file_path: ".obsidian/plugins/x/data.json", score: 0.95, content: "cfg", start_line: 1 },
          { file_path: "../outside.md", score: 0.94, content: "out", start_line: 1 },
          // Duplicate wiki chunks must be deduplicated in wikiPaths.
          { file_path: "5_Wiki/entities/Test.md", score: 0.9, content: "chunk 1", start_line: 6 },
          { file_path: "5_Wiki/entities/Test.md", score: 0.8, content: "chunk 2", start_line: 8 },
        ],
      })),
    });

    const cachedRead = vi.fn(async (f: { path: string }) => files[f.path] ?? "");
    const app = {
      plugins: {
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: handle },
      },
      vault: {
        adapter: {
          exists: vi.fn(async () => false),
          read: vi.fn(async () => ""),
          readBinary: vi.fn(async () => new ArrayBuffer(0)),
        },
        getAbstractFileByPath: (p: string) => fileMap.get(p) ?? null,
        cachedRead,
        getMarkdownFiles: () => [...fileMap.values()],
      },
    } as unknown as App;

    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.wikiFolders = ["5_Wiki/entities"];
    settings.includeGlobs = ["**/*.md"];
    settings.excludeGlobs = [".obsidian/**", "Private/**"];

    const engine = new SeekBridgeSearchEngine(app, () => settings);
    const out = await engine.search("Test 전체 경과", { topK: 5 });

    // Direct hits exclude Private, .obsidian, and ../outside.
    // Expanded sources include 2_Areas/public.md (BOM + 0-indent YAML list) and exclude Private/secret.md.
    expect(out.results.map((r) => r.file_path)).toEqual([
      "5_Wiki/entities/Test.md",
      "5_Wiki/entities/Test.md",
      "2_Areas/public.md",
    ]);
    // Wiki file read only once despite 2 chunks in direct hits.
    const wikiReads = cachedRead.mock.calls.filter(
      ([f]) => f.path === "5_Wiki/entities/Test.md",
    );
    expect(wikiReads).toHaveLength(1);
  });

  it("MobileBackendManager caches Seek getIndexStats across searches until reloadSnapshot()", async () => {
    const settings = cloneSettings(DEFAULT_SETTINGS);
    settings.mobileSearchBackend = "seek";
    const seekHandle = makeSeekPlugin();
    const backend = new MobileBackendManager(
      makeApp({
        enabledPlugins: new Set(["seek"]),
        plugins: { seek: seekHandle },
      }),
      () => settings,
      () => "",
      () => "",
      () => undefined,
    );

    await backend.call("search", { query: "첫번째" });
    await backend.call("search", { query: "두번째" });
    await backend.call("search", { query: "세번째" });
    expect(seekHandle.getIndexStats).toHaveBeenCalledTimes(1);

    await backend.reloadSnapshot();
    expect(seekHandle.getIndexStats).toHaveBeenCalledTimes(2);
  });
});
