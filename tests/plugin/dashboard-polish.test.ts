import { WorkspaceLeaf, type App, type StubElement } from "obsidian";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WikiDashboardView, type WikiDashboardOwner } from "../../src/dashboard/dashboard-view";
import {
  LEFT_MAX_WIDTH,
  LEFT_MIN_WIDTH,
  RIGHT_MAX_WIDTH,
  RIGHT_MIN_WIDTH,
  loadDashboardBookmarks,
  loadLayoutPrefs,
  saveDashboardBookmarks,
  saveLayoutPrefs,
} from "../../src/dashboard/layout";
import { canExecuteScopedQuery, createDefaultScopeState } from "../../src/dashboard/scope";
import { DEFAULT_SETTINGS } from "../../src/constants";

function collectText(el: StubElement): string {
  return [el.textContent || "", ...el.children.map(collectText)].join(" ");
}

function makeOwner(files: Record<string, { content: string; fm?: Record<string, unknown> }>, callSpy = vi.fn()): WikiDashboardOwner {
  const mdFiles = Object.keys(files).map((path) => ({
    path,
    basename: path.split("/").pop()?.replace(/\.md$/i, "") ?? path,
    stat: { mtime: 1000, size: files[path].content.length },
  }));
  const app = {
    vault: {
      getMarkdownFiles: () => mdFiles,
      getAbstractFileByPath: (p: string) => mdFiles.find((f) => f.path === p) ?? null,
      read: async (f: { path: string }) => files[f.path]?.content ?? "",
      getConfig: () => [],
      on: () => ({}),
      offref: () => undefined,
    },
    metadataCache: {
      getFileCache: (f: { path: string }) =>
        files[f.path]?.fm ? { frontmatter: files[f.path].fm } : {},
      on: () => ({}),
      offref: () => undefined,
    },
  } as unknown as App;

  return {
    app,
    settings: { ...DEFAULT_SETTINGS, answerModel: "test-model", excludeGlobs: [] },
    backend: {
      status: { state: "ready", dashboard_v1: true } as WikiDashboardOwner["backend"]["status"],
      call: callSpy,
    },
    ensureSearchStarted: async () => undefined,
    openSearchResult: async () => undefined,
    openSearchSettings: () => undefined,
    getAnswerModelOptions: () => [{ provider: "openrouter", model: "test-model" }],
    setAnswerModel: async () => undefined,
    getAnswerReasoningEffortOptions: () => ["auto"],
    setAnswerReasoningEffort: async () => undefined,
    registerDashboardView: () => undefined,
    unregisterDashboardView: () => undefined,
  };
}

describe("PC Dashboard polish (Workstream 2)", () => {
  beforeEach(() => {
    vi.stubGlobal("document", {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("persists bookmarks and renders bookmark toggle, list, and delete actions", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });

    const owner = makeOwner({
      "8_Wiki/issues/apt/주차장 도색.md": {
        content: "---\ntitle: 주차장 도색\n---\n본문",
        fm: { title: "주차장 도색", status: "진행중", coverage_until: "2026-12-18", last_updated: "2026-12-18" },
      },
    });
    const view = new WikiDashboardView(new WorkspaceLeaf(), owner);
    const root = view.contentEl as unknown as StubElement;
    await (view as unknown as { onOpen(): Promise<void> }).onOpen();

    view.loadSampleSession("q1");
    const bmToggle = root.querySelector("button[aria-pressed]")!;
    expect(bmToggle).toBeTruthy();
    expect(bmToggle.getAttribute("aria-pressed")).toBe("false");
    bmToggle.dispatch("click", {});

    expect(loadDashboardBookmarks().length).toBe(1);
    expect(loadDashboardBookmarks()[0].kind).toBe("turn");

    // Navigate to bookmarks section and verify card + delete button
    const navBtns = root.querySelectorAll(".vs-dash-nav-item");
    navBtns.find((b) => b.textContent === "북마크")!.dispatch("click", {});

    expect(collectText(root)).toContain("지하주차장 도색");
    const delBtn = root.querySelector(".vs-dash-bookmark-card .vs-dash-nav-mini")!;
    expect(delBtn.textContent).toBe("삭제");
    delBtn.dispatch("click", {});
    expect(loadDashboardBookmarks().length).toBe(0);

    await (view as unknown as { onClose(): Promise<void> }).onClose();
  });

  it("wires dateFrom/dateTo filters into WikiIndex and blocks inverted ranges", async () => {
    const owner = makeOwner({
      "8_Wiki/issues/apt/과거 사안.md": {
        content: "old",
        fm: { title: "과거 사안", status: "진행중", coverage_until: "2026-11-01", last_updated: "2026-11-01" },
      },
      "8_Wiki/issues/apt/최신 사안.md": {
        content: "new",
        fm: { title: "최신 사안", status: "진행중", coverage_until: "2026-12-18", last_updated: "2026-12-18" },
      },
    });
    const leaf = new WorkspaceLeaf();
    (leaf as unknown as { app: App }).app = owner.app;
    const view = new WikiDashboardView(leaf, owner);
    (view as unknown as { app: App }).app = owner.app;
    const root = view.contentEl as unknown as StubElement;
    await (view as unknown as { onOpen(): Promise<void> }).onOpen();

    const navBtns = root.querySelectorAll(".vs-dash-nav-item");
    navBtns.find((b) => b.textContent === "위키 탐색")!.dispatch("click", {});

    expect(collectText(root)).toContain("과거 사안");
    expect(collectText(root)).toContain("최신 사안");

    const fromInput = root.querySelector('input[aria-label="시작 날짜"]')!;
    expect(fromInput).toBeTruthy();
    fromInput.value = "2026-12-01";
    fromInput.dispatch("change", {});

    expect(collectText(root)).not.toContain("과거 사안");
    expect(collectText(root)).toContain("최신 사안");
    expect(collectText(root)).toContain("기간: 2026-12-01");

    const badScope = canExecuteScopedQuery(
      { ...createDefaultScopeState(), dateFrom: "2026-12-20", dateTo: "2026-12-01" },
      [],
      { supportsDashboardScope: true },
    );
    expect(badScope.allowed).toBe(false);

    await (view as unknown as { onClose(): Promise<void> }).onClose();
  });

  it("renders left/right resizers and clamps/persists keyboard resizing", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });
    saveLayoutPrefs({ leftWidth: 236, rightWidth: 360, sidebarCollapsed: false });
    saveDashboardBookmarks([]);

    const owner = makeOwner({});
    const view = new WikiDashboardView(new WorkspaceLeaf(), owner);
    const root = view.contentEl as unknown as StubElement;
    await (view as unknown as { onOpen(): Promise<void> }).onOpen();

    const leftResizer = root.querySelector(".vs-dash-resizer.is-left")!;
    const rightResizer = root.querySelector(".vs-dash-resizer.is-right")!;
    expect(leftResizer.getAttribute("role")).toBe("separator");
    expect(rightResizer.getAttribute("role")).toBe("separator");

    for (let i = 0; i < 10; i++) {
      leftResizer.dispatch("keydown", { key: "ArrowRight", preventDefault: () => undefined });
      rightResizer.dispatch("keydown", { key: "ArrowLeft", preventDefault: () => undefined });
    }
    const prefs = loadLayoutPrefs();
    expect(prefs.leftWidth).toBe(LEFT_MAX_WIDTH);
    expect(prefs.rightWidth).toBe(RIGHT_MAX_WIDTH);

    for (let i = 0; i < 20; i++) {
      leftResizer.dispatch("keydown", { key: "ArrowLeft", preventDefault: () => undefined });
      rightResizer.dispatch("keydown", { key: "ArrowRight", preventDefault: () => undefined });
    }
    const clamped = loadLayoutPrefs();
    expect(clamped.leftWidth).toBe(LEFT_MIN_WIDTH);
    expect(clamped.rightWidth).toBe(RIGHT_MIN_WIDTH);

    await (view as unknown as { onClose(): Promise<void> }).onClose();
  });
});
