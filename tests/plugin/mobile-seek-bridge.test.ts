import { describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../../src/constants";
import { cloneSettings } from "../../src/settings";
import { MobileBackendManager } from "../../src/mobile/mobile-backend";
import {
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
    expect(handle.searchForApi).toHaveBeenCalledWith("전기차", { topK: 5 });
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
});
