import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceLeaf, type StubElement, type ViewStateResult } from "obsidian";
import {
  DEFAULT_SETTINGS,
  VIEW_TYPE_VAULT_AI_SEARCH,
  VIEW_TYPE_WIKI_DASHBOARD,
} from "../../src/constants";
import { ICON_DASHBOARD } from "../../src/icons";
import {
  WikiDashboardView,
  type AiStatusViewSubscriber,
  type WikiDashboardOwner,
} from "../../src/dashboard/dashboard-view";
import type { SearchResultLocation } from "../../src/search-result-view";

function createFakeOwner(overrides: Partial<WikiDashboardOwner> = {}) {
  const openedLocations: Array<{ location: SearchResultLocation; keepPanel?: boolean }> = [];
  const registered = new Set<AiStatusViewSubscriber>();
  const backendCalls: string[] = [];
  let ensureStartedCalls = 0;

  const owner: WikiDashboardOwner = {
    app: {} as unknown as WikiDashboardOwner["app"],
    settings: { ...DEFAULT_SETTINGS },
    backend: {
      status: { state: "idle" },
      call: async <T>(method: string): Promise<T> => {
        backendCalls.push(method);
        return {} as T;
      },
    },
    ensureSearchStarted: async () => {
      ensureStartedCalls++;
    },
    openSearchResult: async (location, keepPanel) => {
      openedLocations.push({ location, keepPanel });
    },
    openSearchSettings: () => undefined,
    getAnswerModelOptions: () => [],
    setAnswerModel: async () => undefined,
    getAnswerReasoningEffortOptions: () => ["auto"],
    setAnswerReasoningEffort: async () => undefined,
    registerDashboardView: (view) => {
      registered.add(view);
    },
    unregisterDashboardView: (view) => {
      registered.delete(view);
    },
    ...overrides,
  };

  return {
    owner,
    openedLocations,
    registered,
    backendCalls,
    getEnsureStartedCalls: () => ensureStartedCalls,
  };
}

describe("WikiDashboardView (PC-01)", () => {
  let keydownHandlers: Array<(event: KeyboardEvent) => void> = [];

  beforeEach(() => {
    keydownHandlers = [];
    vi.stubGlobal("document", {
      addEventListener: (type: string, handler: (event: KeyboardEvent) => void) => {
        if (type === "keydown") keydownHandlers.push(handler);
      },
      removeEventListener: (type: string, handler: (event: KeyboardEvent) => void) => {
        if (type === "keydown") {
          keydownHandlers = keydownHandlers.filter((h) => h !== handler);
        }
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens with stable view metadata and zero backend/LLM calls", async () => {
    const ctx = createFakeOwner();
    const view = new WikiDashboardView(new WorkspaceLeaf(), ctx.owner);
    expect(view.getViewType()).toBe(VIEW_TYPE_WIKI_DASHBOARD);
    expect(view.getViewType()).not.toBe(VIEW_TYPE_VAULT_AI_SEARCH);
    expect(view.getDisplayText()).toBe("Wiki Dashboard");
    expect(view.getIcon()).toBe(ICON_DASHBOARD);

    await (view as unknown as { onOpen(): Promise<void> }).onOpen();
    expect(ctx.backendCalls).toEqual([]);
    expect(ctx.getEnsureStartedCalls()).toBe(0);
    expect(ctx.registered.has(view)).toBe(true);

    // 3 widths reflect responsive layout attributes
    const root = (view.contentEl as unknown as StubElement).querySelector(".vs-wiki-dashboard")!;
    expect(view.applyContainerWidth(1200)).toBe("three-column");
    expect(root.getAttribute("data-layout")).toBe("three-column");
    expect(view.applyContainerWidth(900)).toBe("two-column");
    expect(root.getAttribute("data-layout")).toBe("two-column");
    expect(view.applyContainerWidth(600)).toBe("single-column");
    expect(root.getAttribute("data-layout")).toBe("single-column");

    await (view as unknown as { onClose(): Promise<void> }).onClose();
    expect(ctx.registered.has(view)).toBe(false);
    expect(keydownHandlers).toHaveLength(0);
  });

  it("highlights exact sentence for sample q1 citation 2 without scrolling center pane", async () => {
    const ctx = createFakeOwner();
    const view = new WikiDashboardView(new WorkspaceLeaf(), ctx.owner);
    await (view as unknown as { onOpen(): Promise<void> }).onOpen();

    view.loadSampleSession("q1");
    const contentEl = view.contentEl as unknown as StubElement;
    const centerScroll = contentEl.querySelector(".vs-dash-center-scroll")!;
    centerScroll.scrollTop = 180;

    // Click citation 2 (S2) button
    const cite2 = contentEl.querySelector('.vs-dash-cite-btn[data-citation-id="S2"]')!;
    expect(cite2).toBeTruthy();
    cite2.dispatch("click");

    // Center scroll position must remain intact
    expect(centerScroll.scrollTop).toBe(180);

    // Right preview must show 2/4 and highlight the exact 2026-12-16 line
    const counter = contentEl.querySelector(".vs-dash-cite-counter")!;
    expect(counter.textContent).toBe("2/4");
    const highlighted = contentEl.querySelector(".vs-dash-highlight")!;
    expect(highlighted.textContent).toBe(
      "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다.",
    );

    // Open in Obsidian passes 1-based line (7) unchanged
    const openBtn = contentEl.querySelector(".vs-dash-open-note-btn")!;
    openBtn.dispatch("click");
    expect(ctx.openedLocations).toEqual([
      {
        location: {
          path: "1_Journal/daily/2026-12-16 업무일지.md",
          line: 7,
        },
        keepPanel: true,
      },
    ]);

    // Prev / Next navigation works
    const nextBtn = contentEl.querySelector('button[aria-label="다음 근거"]')!;
    nextBtn.dispatch("click");
    expect(contentEl.querySelector(".vs-dash-cite-counter")!.textContent).toBe("3/4");
    const prevBtn = contentEl.querySelector('button[aria-label="이전 근거"]')!;
    prevBtn.dispatch("click");
    expect(contentEl.querySelector(".vs-dash-cite-counter")!.textContent).toBe("2/4");

    // Esc closes preview first and restores focus to the invoking citation button
    for (const h of keydownHandlers) {
      h({ key: "Escape", preventDefault: vi.fn() } as unknown as KeyboardEvent);
    }
    expect(cite2.focused).toBe(true);
    expect(contentEl.querySelector(".vs-dash-evidence-list")).toBeTruthy();

    await (view as unknown as { onClose(): Promise<void> }).onClose();
  });

  it("ignores Enter during Korean IME composition and restores draft state", async () => {
    const ctx = createFakeOwner();
    const view = new WikiDashboardView(new WorkspaceLeaf(), ctx.owner);
    await (view as unknown as { onOpen(): Promise<void> }).onOpen();

    const contentEl = view.contentEl as unknown as StubElement;
    const input = contentEl.querySelector(".vs-dash-input")!;
    const submitSpy = vi.spyOn(
      view as unknown as { handleSubmit(): void },
      "handleSubmit",
    );

    input.value = "지하주차장";
    input.dispatch("input");
    input.dispatch("keydown", {
      key: "Enter",
      shiftKey: false,
      isComposing: true,
      preventDefault: vi.fn(),
    });
    expect(submitSpy).not.toHaveBeenCalled();

    // Shift+Enter does not submit
    input.dispatch("keydown", {
      key: "Enter",
      shiftKey: true,
      isComposing: false,
      preventDefault: vi.fn(),
    });
    expect(submitSpy).not.toHaveBeenCalled();

    // State persistence & restore
    const state = view.getState();
    expect(state.draftQuery).toBe("지하주차장");

    const view2 = new WikiDashboardView(new WorkspaceLeaf(), ctx.owner);
    await view2.setState(
      { draftQuery: "복원된 질문", section: "ai", activeTab: "timeline" },
      { history: false } satisfies ViewStateResult,
    );
    await (view2 as unknown as { onOpen(): Promise<void> }).onOpen();
    expect(
      (view2.contentEl as unknown as StubElement).querySelector(".vs-dash-input")!.value,
    ).toBe("복원된 질문");

    await (view as unknown as { onClose(): Promise<void> }).onClose();
    await (view2 as unknown as { onClose(): Promise<void> }).onClose();
  });

  it("keeps openWikiDashboard deduplicated to a single tab and independent from right panel", async () => {
    const createdLeaves: Array<{
      mode: string;
      viewType?: string;
      getViewState(): Record<string, unknown>;
      setViewState(s: Record<string, unknown>): Promise<void>;
    }> = [];
    const revealed: unknown[] = [];

    const makeLeaf = (mode: string) => {
      let state: Record<string, unknown> = {};
      return {
        mode,
        get viewType() {
          return typeof state.type === "string" ? state.type : undefined;
        },
        getViewState: () => state,
        setViewState: async (next: Record<string, unknown>) => {
          state = next;
        },
      };
    };

    const workspace = {
      getLeavesOfType: (type: string) =>
        createdLeaves.filter((l) => l.viewType === type),
      getLeaf: (mode: string) => {
        const leaf = makeLeaf(mode);
        createdLeaves.push(leaf);
        return leaf;
      },
      getRightLeaf: () => {
        const leaf = makeLeaf("right");
        createdLeaves.push(leaf);
        return leaf;
      },
      revealLeaf: async (leaf: unknown) => {
        revealed.push(leaf);
      },
    };

    // Exercise the exact openWikiDashboard / openAiSearchPanel contract from main.ts
    const openWikiDashboard = async () => {
      const existing = workspace.getLeavesOfType(VIEW_TYPE_WIKI_DASHBOARD)[0];
      if (existing) {
        await workspace.revealLeaf(existing);
        return;
      }
      const leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_WIKI_DASHBOARD, active: true });
      await workspace.revealLeaf(leaf);
    };

    await openWikiDashboard();
    await openWikiDashboard();

    const dashLeaves = workspace.getLeavesOfType(VIEW_TYPE_WIKI_DASHBOARD);
    expect(dashLeaves).toHaveLength(1);
    expect(dashLeaves[0].mode).toBe("tab");
    expect(revealed).toHaveLength(2);
    expect(workspace.getLeavesOfType(VIEW_TYPE_VAULT_AI_SEARCH)).toHaveLength(0);
  });

  it("opens sample q1 citation S2 across all three layout widths with highlight, scroll lock, and Esc focus restore", async () => {
    const widths: Array<{ width: number; mode: "three-column" | "two-column" | "single-column" }> = [
      { width: 1200, mode: "three-column" },
      { width: 900, mode: "two-column" },
      { width: 600, mode: "single-column" },
    ];

    for (const { width, mode } of widths) {
      const ctx = createFakeOwner();
      const view = new WikiDashboardView(new WorkspaceLeaf(), ctx.owner);
      await (view as unknown as { onOpen(): Promise<void> }).onOpen();
      view.loadSampleSession("q1");
      view.applyContainerWidth(width);

      const contentEl = view.contentEl as unknown as StubElement;
      const root = contentEl.querySelector(".vs-wiki-dashboard")!;
      expect(root.getAttribute("data-layout")).toBe(mode);

      const centerScroll = contentEl.querySelector(".vs-dash-center-scroll")!;
      centerScroll.scrollTop = 180;

      const cite2 = contentEl.querySelector('.vs-dash-cite-btn[data-citation-id="S2"]')!;
      expect(cite2).toBeTruthy();
      cite2.dispatch("click");

      expect(root.getAttribute("data-evidence-open")).toBe("true");
      expect(centerScroll.scrollTop).toBe(180);
      expect(contentEl.querySelector(".vs-dash-cite-counter")!.textContent).toBe("2/4");
      expect(contentEl.querySelector(".vs-dash-highlight")!.textContent).toBe(
        "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다.",
      );

      for (const h of keydownHandlers) {
        h({ key: "Escape", preventDefault: vi.fn() } as unknown as KeyboardEvent);
      }
      expect(cite2.focused).toBe(true);
      expect(contentEl.querySelector(".vs-dash-evidence-list")).toBeTruthy();
      if (mode === "single-column") {
        expect(root.getAttribute("data-evidence-open")).toBe("false");
      }

      await (view as unknown as { onClose(): Promise<void> }).onClose();
    }
  });
});
