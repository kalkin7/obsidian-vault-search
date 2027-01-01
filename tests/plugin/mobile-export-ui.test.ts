/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  notices: [] as string[],
  buttons: [] as Array<{
    text: string;
    disabled: boolean;
    clickHandler: (() => Promise<void> | void) | null;
    click: () => Promise<void>;
  }>,
}));

vi.mock("obsidian", () => {
  function makeComponent() {
    return {
      value: "",
      inputEl: { type: "text", rows: 0, setAttribute: vi.fn() },
      setValue(v: string) {
        this.value = v;
        return this;
      },
      setPlaceholder() {
        return this;
      },
      setDisabled() {
        return this;
      },
      addOption() {
        return this;
      },
      onChange() {
        return this;
      },
    };
  }

  class FakeEl {
    children: FakeEl[] = [];
    classes: string[] = [];
    text = "";
    attrs: Record<string, string> = {};
    style: Record<string, string> = {};
    isConnected = true;
    listeners: Record<string, Array<() => void>> = {};
    tagName = "DIV";

    get textContent() {
      return this.text;
    }
    set textContent(v: string) {
      this.text = v;
    }

    createDiv(options?: { cls?: string; text?: string }) {
      const el = new FakeEl();
      if (options?.cls) el.classes.push(...options.cls.split(" "));
      if (options?.text) el.text = options.text;
      this.children.push(el);
      return el;
    }
    createEl(
      tag: string,
      options?: { text?: string; cls?: string; attr?: Record<string, unknown> },
    ) {
      const el = new FakeEl();
      el.tagName = tag.toUpperCase();
      if (options?.text !== undefined) el.text = options.text;
      if (options?.cls) el.classes.push(...options.cls.split(" "));
      for (const [k, v] of Object.entries(options?.attr ?? {})) {
        el.attrs[k] = String(v);
      }
      this.children.push(el);
      return el;
    }
    appendChild(child: FakeEl) {
      this.children.push(child);
      return child;
    }
    addClass(cls: string) {
      if (!this.classes.includes(cls)) this.classes.push(cls);
    }
    removeClass(cls: string) {
      this.classes = this.classes.filter((c) => c !== cls);
    }
    toggleClass(cls: string, on: boolean) {
      if (on) this.addClass(cls);
      else this.removeClass(cls);
    }
    hasClass(cls: string) {
      return this.classes.includes(cls);
    }
    setAttribute(key: string, value: string) {
      this.attrs[key] = value;
    }
    setText(text: string) {
      this.text = text;
      return this;
    }
    addEventListener(event: string, handler: () => void) {
      (this.listeners[event] ??= []).push(handler);
    }
    empty() {
      this.children = [];
    }
    querySelectorAll(selector: string): FakeEl[] {
      const results: FakeEl[] = [];
      const walk = (node: FakeEl) => {
        if (!node || !Array.isArray(node.children)) return;
        for (const child of node.children) {
          if (!child) continue;
          if (
            selector.startsWith(".") &&
            Array.isArray(child.classes) &&
            child.classes.includes(selector.slice(1))
          ) {
            results.push(child);
          }
          walk(child);
        }
      };
      walk(this);
      return results;
    }
    querySelector(selector: string): FakeEl | null {
      return this.querySelectorAll(selector)[0] ?? null;
    }
  }

  class Notice {
    constructor(public message: string) {
      h.notices.push(message);
    }
  }

  class Setting {
    settingEl = new FakeEl();
    controlEl = new FakeEl();
    constructor(parent?: FakeEl) {
      this.settingEl.appendChild(this.controlEl);
      parent?.children.push(this.settingEl);
    }
    setName() {
      return this;
    }
    setDesc() {
      return this;
    }
    setClass() {
      return this;
    }
    setHeading() {
      return this;
    }
    addText(cb: (c: ReturnType<typeof makeComponent>) => unknown) {
      cb(makeComponent());
      return this;
    }
    addTextArea(cb: (c: ReturnType<typeof makeComponent>) => unknown) {
      cb(makeComponent());
      return this;
    }
    addDropdown(cb: (c: ReturnType<typeof makeComponent>) => unknown) {
      cb(makeComponent());
      return this;
    }
    addToggle(cb: (t: { setValue: (v: boolean) => any; onChange: (cb: (v: boolean) => void) => any }) => unknown) {
      const toggle = {
        setValue() {
          return this;
        },
        onChange() {
          return this;
        },
      };
      cb(toggle);
      return this;
    }
    addButton(cb: (b: Record<string, unknown>) => unknown) {
      const button = {
        text: "",
        disabled: false,
        clickHandler: null as (() => Promise<void> | void) | null,
        setButtonText(text: string) {
          button.text = text;
          return button;
        },
        setCta() {
          return button;
        },
        setWarning() {
          return button;
        },
        setTooltip() {
          return button;
        },
        setDisabled(disabled: boolean) {
          button.disabled = disabled;
          return button;
        },
        onClick(fn: () => Promise<void> | void) {
          button.clickHandler = fn;
          return button;
        },
        async click() {
          if (button.clickHandler) await button.clickHandler();
        },
      };
      h.buttons.push(button);
      cb(button);
      return this;
    }
  }

  class PluginSettingTab {
    containerEl = new FakeEl();
    constructor(
      public app: any,
      public plugin: any,
    ) {}
  }

  class Plugin {
    app: any = {};
    manifest: any = { id: "obsidian-vault-search", version: "0.1.74" };
    constructor(app?: any, manifest?: any) {
      this.app = app || {};
      if (manifest) this.manifest = manifest;
    }
    registerEvent() {}
    registerView() {}
    addSettingTab() {}
    addRibbonIcon() {
      return {};
    }
    addCommand() {}
  }

  class FileSystemAdapter {
    getBasePath() {
      return "C:/vault";
    }
  }

  class TFile {}
  class Modal {
    contentEl = new FakeEl();
    modalEl = new FakeEl();
    titleEl = new FakeEl();
    constructor(public app: any) {}
    open() {}
    close() {}
  }
  class SuggestModal extends Modal {}
  class ItemView {
    containerEl = new FakeEl();
    constructor(public leaf: any) {}
  }
  class WorkspaceLeaf {}

  return {
    Notice,
    Setting,
    PluginSettingTab,
    Plugin,
    FileSystemAdapter,
    TFile,
    requestUrl: () => Promise.resolve({ json: { data: [] } }),
    Modal,
    SuggestModal,
    ItemView,
    WorkspaceLeaf,
    setIcon: () => {},
    addIcon: () => {},
  };
});

import { VaultSearchSettingTab } from "../../src/settings-tab";
import { DEFAULT_SETTINGS } from "../../src/constants";
import { cloneSettings } from "../../src/settings";
import { BackendManager } from "../../src/backend-manager";
import VaultSearchPlugin from "../../src/main";
import type { MobileExportStatus } from "../../src/types";

function makeStatus(overrides: Partial<MobileExportStatus> = {}): MobileExportStatus {
  return {
    enabled: true,
    state: "ready",
    folder: "AI Vault Search/mobile-index",
    exported_folder: "AI Vault Search/mobile-index",
    embedding_model: "gemini-embedding-001",
    embedding_dim: 768,
    base_generation: "base1",
    delta_generation: "delta1",
    file_count: 2350,
    chunk_count: 9225,
    delta_chunk_count: 12,
    total_bytes: Math.round(11.3 * 1024 * 1024),
    last_exported_at: 1_700_000_000,
    last_error: null,
    has_api_key: true,
    progress_stage: null,
    progress_done: 0,
    progress_total: 0,
    cached_count: 0,
    scheduled_for: null,
    ...overrides,
  };
}

function createOwner(overrides: Record<string, unknown> = {}) {
  const settings = cloneSettings(DEFAULT_SETTINGS);
  settings.mobileExportEnabled = true;
  settings.mobileSnapshotFolder = "9_System/AI Vault Search/mobile-index";
  const draftSettings = cloneSettings(settings);
  return {
    app: {},
    settings,
    draftSettings,
    backend: { status: { state: "ready" as const } },
    backendInstall: { installed: true, version: "0.1.74", expected: "0.1.74" },
    runtimeSummary: "런타임: venv",
    runtimeWarning: null,
    agentIntegration: null,
    lastMobileExportStatus: null as MobileExportStatus | null,
    getGeminiApiKey: () => "gem-key",
    getMobileExportStatus: vi.fn(async () => makeStatus()),
    exportMobileSnapshot: vi.fn(async () => makeStatus()),
    getProviderApiKey: () => "k",
    getProviderModels: () => [],
    refreshMcpStatus: async () => ({ enabled: false, servers: [], connected: 0 }),
    refreshSkillsStatus: async () => ({ enabled: false, skills: [], roots: [] }),
    ...overrides,
  } as unknown as VaultSearchPlugin;
}

beforeEach(() => {
  h.notices.length = 0;
  h.buttons.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("document", {
    createElement: () => ({
      type: "",
      value: "",
      placeholder: "",
      className: "",
      rows: 0,
      setAttribute() {},
      addEventListener() {},
      appendChild() {},
    }),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Mobile export live progress UI & event routing", () => {
  it("updates progress bar, cache reuse, MB size, and folder mismatch hint in place without calling display()", () => {
    const owner = createOwner({
      getMobileExportStatus: vi.fn(async () => makeStatus({ state: "idle", base_generation: null })),
    });
    const tab = new VaultSearchSettingTab(owner);
    tab.display();
    const displaySpy = vi.spyOn(tab, "display");

    tab.updateMobileExportStatus(
      makeStatus({
        state: "exporting",
        progress_stage: "embedding",
        progress_done: 4500,
        progress_total: 9000,
        cached_count: 1200,
      }),
    );

    const card = (tab.containerEl as any).querySelector(".vault-search-mobile-status-card");
    expect(card).not.toBeNull();
    expect(card.querySelector(".vault-search-status-label").text).toContain("Gemini 임베딩 중");
    expect(card.querySelector(".vault-search-mobile-progress-wrap").hasClass("is-visible")).toBe(true);
    expect(card.querySelector(".vault-search-mobile-progress-fill").style.width).toBe("50%");
    expect(card.querySelector(".vault-search-mobile-progress-text").text).toContain("4,500 / 9,000 청크 (50%)");
    expect(card.querySelector(".vault-search-mobile-progress-text").text).toContain("캐시 1,200개 재사용");

    tab.updateMobileExportStatus(
      makeStatus({
        state: "ready",
        folder: "9_System/AI Vault Search/mobile-index",
        exported_folder: "AI Vault Search/mobile-index",
      }),
    );

    expect(card.querySelector(".vault-search-mobile-progress-wrap").hasClass("is-visible")).toBe(false);
    expect(card.querySelector(".vault-search-mobile-status-detail").text).toContain("11.3 MB");
    expect(card.querySelector(".vault-search-mobile-status-detail").text).toContain(
      "AI Vault Search/mobile-index",
    );
    expect(card.querySelector(".vault-search-inline-warn").hasClass("is-visible")).toBe(true);
    expect(card.querySelector(".vault-search-inline-warn").text).toContain("다릅니다");
    expect(displaySpy).not.toHaveBeenCalled();

    tab.hide();
  });

  it("clears polling timer on hide()", async () => {
    const getStatus = vi.fn(async () =>
      makeStatus({
        state: "exporting",
        progress_stage: "embedding",
        progress_done: 100,
        progress_total: 1000,
      }),
    );
    const owner = createOwner({ getMobileExportStatus: getStatus });
    const tab = new VaultSearchSettingTab(owner);
    tab.display();
    await vi.advanceTimersByTimeAsync(10);
    const callsAfterOpen = getStatus.mock.calls.length;

    await vi.advanceTimersByTimeAsync(3100);
    expect(getStatus.mock.calls.length).toBeGreaterThan(callsAfterOpen);

    tab.hide();
    const callsAfterHide = getStatus.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(getStatus.mock.calls.length).toBe(callsAfterHide);
  });

  it("shows immediate exporting state on manual sync click and updates in place on completion", async () => {
    let resolveExport!: (value: MobileExportStatus) => void;
    const exportGate = new Promise<MobileExportStatus>((resolve) => {
      resolveExport = resolve;
    });
    const owner = createOwner({
      exportMobileSnapshot: vi.fn(() => exportGate),
    });
    const tab = new VaultSearchSettingTab(owner);
    tab.display();
    const displaySpy = vi.spyOn(tab, "display");

    const syncBtn = h.buttons.find((b) => b.text === "지금 동기화");
    expect(syncBtn).toBeDefined();

    const clickPromise = syncBtn!.click();
    const card = (tab.containerEl as any).querySelector(".vault-search-mobile-status-card");
    expect(card.querySelector(".vault-search-status-label").text).toContain("로컬 인덱스 읽는 중");
    expect(syncBtn!.disabled).toBe(true);

    resolveExport(makeStatus({ state: "ready", file_count: 10, chunk_count: 42 }));
    await clickPromise;

    expect(card.querySelector(".vault-search-status-label").text).toContain("최신");
    expect(syncBtn!.disabled).toBe(false);
    expect(displaySpy).not.toHaveBeenCalled();
    expect(h.notices.some((n) => n.includes("모바일 스냅샷 동기화 완료"))).toBe(true);
    expect(h.notices.some((n) => n.includes("11.3 MB"))).toBe(true);

    tab.hide();
  });

  it("BackendManager forwards mobile_export JSONL events to callback", () => {
    const received: MobileExportStatus[] = [];
    const manager = new BackendManager(
      "C:/vault",
      "C:/vault/.obsidian/plugins/obsidian-vault-search",
      () => cloneSettings(DEFAULT_SETTINGS),
      () => undefined,
      "0.1.74",
      () => ({}),
      undefined,
      (status) => received.push(status),
    );
    const payload = makeStatus({
      state: "exporting",
      progress_stage: "embedding",
      progress_done: 200,
      progress_total: 400,
    });
    (manager as any).handleBackendLine(
      JSON.stringify({ event: "mobile_export", data: payload }),
    );
    expect(received).toHaveLength(1);
    expect(received[0].progress_done).toBe(200);
    expect(received[0].progress_total).toBe(400);
  });

  it("shows completion Notice for background export and suppresses duplicate during manual export", async () => {
    const plugin = new VaultSearchPlugin({} as any, {
      id: "obsidian-vault-search",
      version: "0.1.74",
    } as any);
    const tabUpdate = vi.fn();
    (plugin as any).settingTab = { updateMobileExportStatus: tabUpdate };

    // Background export: exporting -> ready emits Notice.
    (plugin as any).handleMobileExportStatus(makeStatus({ state: "exporting" }));
    (plugin as any).handleMobileExportStatus(makeStatus({ state: "ready" }));
    expect(h.notices).toHaveLength(1);
    expect(h.notices[0]).toContain("모바일 스냅샷 내보내기 완료");
    expect(h.notices[0]).toContain("11.3 MB");

    // Background error: exporting -> error emits error Notice.
    (plugin as any).handleMobileExportStatus(makeStatus({ state: "exporting" }));
    (plugin as any).handleMobileExportStatus(
      makeStatus({ state: "error", last_error: "GEMINI_RATE_LIMITED" }),
    );
    expect(h.notices).toHaveLength(2);
    expect(h.notices[1]).toContain("GEMINI_RATE_LIMITED");

    // Manual export suppresses background Notice (flag owned inside runUnifiedMobilePublish).
    h.notices.length = 0;
    (plugin as any).settings = cloneSettings(DEFAULT_SETTINGS);
    (plugin as any).applyDraftSettings = vi.fn(async () => undefined);
    const files = new Map<string, Uint8Array>();
    (plugin as any).app = {
      vault: {
        adapter: {
          exists: async (p: string) => files.has(p),
          mkdir: async () => undefined,
          writeBinary: async (p: string, data: ArrayBuffer) => {
            files.set(p, new Uint8Array(data));
          },
          readBinary: async (p: string) => {
            const buf = files.get(p);
            if (!buf) throw new Error(`ENOENT:${p}`);
            return buf.slice().buffer;
          },
          rename: async (from: string, to: string) => {
            const buf = files.get(from);
            if (buf) {
              files.set(to, buf);
              files.delete(from);
            }
          },
          list: async () => ({ files: [], folders: [] }),
          remove: async (p: string) => {
            files.delete(p);
          },
          rmdir: async () => undefined,
        },
        getMarkdownFiles: () => [],
        getConfig: () => [],
      },
      secretStorage: { getSecret: () => "" },
    };
    const origRun = (plugin as any).runUnifiedMobilePublish.bind(plugin);
    (plugin as any).runUnifiedMobilePublish = vi.fn(async (opts?: { isBackground?: boolean }) => {
      // Confirm real manual path sets manualMobileExportInFlight before status events.
      const res = await origRun(opts);
      return {
        ...res,
        result: { ...res.result, ok: true },
      };
    });
    await plugin.exportMobileSnapshot(false);
    expect(h.notices).toHaveLength(0);
    expect((plugin as any).manualMobileExportInFlight).toBe(false);
    expect((plugin as any).knotesMobilePublishInFlight).toBe(false);
    expect(tabUpdate).toHaveBeenCalled();
  });
});
