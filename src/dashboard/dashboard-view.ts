import {
  ItemView,
  Notice,
  type IconName,
  type ViewStateResult,
  type WorkspaceLeaf,
} from "obsidian";
import {
  AnswerSession,
  type AnswerDecision,
} from "../answer-session";
import { buildAnswerTransport } from "../answer-transport";
import { VIEW_TYPE_WIKI_DASHBOARD } from "../constants";
import { ICON_DASHBOARD } from "../icons";
import type { SearchResultLocation } from "../search-result-view";
import {
  isTurnBudgetCall,
  renderToolApprovalCard,
  renderToolRunning,
  renderTurnBudgetCard,
} from "../tool-approval-renderer";
import type {
  AnswerResult,
  AnswerState,
  BackendStatus,
  FavoriteAnswerModel,
  LLMProviderId,
  PendingToolCall,
  VaultSearchSettings,
} from "../types";
import {
  clampLeftWidth,
  clampRightWidth,
  computeLayoutMode,
  loadDashboardBookmarks,
  loadLayoutPrefs,
  saveDashboardBookmarks,
  saveLayoutPrefs,
  type DashboardBookmark,
  type DashboardLayoutMode,
  type DashboardLayoutPrefs,
} from "./layout";
import { adaptBackendAnswerResult } from "./adapter";
import {
  listDashboardHistory,
  loadDashboardHistory,
  saveDashboardHistory,
  type DashboardHistoryMeta,
  type DashboardHistorySession,
} from "./dashboard-history";
import {
  SAMPLE_SESSION_TURNS,
  SAMPLE_VAULT_DOCS,
  type SampleCitation,
} from "./sample-data";
import {
  WikiIndex,
  getEffectiveExcludeGlobs,
  type IssueStatus,
  type VerificationStatus,
  type WikiCategory,
  type WikiEntry,
} from "./wiki-index";
import {
  readVerifiedEvidence,
  type VerifiedEvidencePreview,
} from "./evidence-reader";
import {
  makeEvidenceKey,
  normalizeVaultPath,
  isSafeDashboardPath,
  validateAnswerView,
  type AnswerView,
  type TurnEvidenceKey,
} from "./contracts";
import {
  canExecuteScopedQuery,
  createDefaultScopeState,
  resolveSelectedPaths,
  toggleSelectedEvidence,
  type DashboardScopeState,
} from "./scope";
import {
  renderAnswerTabView,
  renderComparisonTabView,
  renderNotesTabView,
  renderRelationsTabView,
  renderTimelineTabView,
  type DashboardRenderCallbacks,
} from "./view-renderers";
import {
  captureActiveInsertTarget,
  copyDashboardTurnMarkdown,
  executeCreateDashboardNote,
  executeInsertToCapturedTarget,
  prepareNewNoteTarget,
} from "./note-export";

export type DashboardSection =
  | "home"
  | "ai"
  | "wiki"
  | "active"
  | "bookmarks";

export type DashboardAnswerTab =
  | "answer"
  | "timeline"
  | "comparison"
  | "notes"
  | "relations";

export interface DashboardViewState {
  draftQuery?: string;
  section?: DashboardSection;
  activeTab?: DashboardAnswerTab;
  centerScrollTop?: number;
  isSampleMode?: boolean;
}

export interface AiStatusViewSubscriber {
  updateBackendStatus(status: BackendStatus): void;
  refreshModelSelector(): void;
}

export interface WikiDashboardOwner {
  app: ItemView["app"];
  settings: VaultSearchSettings;
  isMobileMode?: boolean;
  backend: {
    status: BackendStatus;
    call<T>(
      method: string,
      params?: Record<string, unknown>,
      timeoutMs?: number,
    ): Promise<T>;
  };
  ensureSearchStarted(): Promise<void>;
  openSearchResult(
    location: SearchResultLocation,
    keepPanel?: boolean,
  ): Promise<void>;
  openSearchSettings(): void;
  getAnswerModelOptions(): FavoriteAnswerModel[];
  setAnswerModel(
    provider: LLMProviderId,
    model: string,
    options?: { notify?: boolean },
  ): Promise<void>;
  getAnswerReasoningEffortOptions(): string[];
  setAnswerReasoningEffort(effort: string): Promise<void>;
  registerDashboardView(view: AiStatusViewSubscriber): void;
  unregisterDashboardView(view: AiStatusViewSubscriber): void;
}

const VALID_SECTIONS: readonly DashboardSection[] = [
  "home",
  "ai",
  "wiki",
  "active",
  "bookmarks",
];

const VALID_TABS: readonly DashboardAnswerTab[] = [
  "answer",
  "timeline",
  "comparison",
  "notes",
  "relations",
];

function fileDisplayName(filePath: string): string {
  const base = filePath.split("/").pop() ?? filePath;
  return base.replace(/\.md$/i, "");
}

function citationIndex(id: string): number {
  const match = /^S([1-9][0-9]*)$/.exec(id);
  return match ? Number(match[1]) : 0;
}

function folderLabel(filePath: string): string {
  if (filePath.startsWith("8_Wiki/")) return "위키";
  if (filePath.startsWith("1_Journal/daily/")) return "업무일지";
  if (filePath.startsWith("2_Notes/")) return "노트";
  if (filePath.startsWith("3_External/")) return "외부자료";
  return filePath.split("/")[0] || "문서";
}

function docDateLabel(filePath: string, content?: string): string {
  if (content) {
    const match = /^(?:date|coverage_until):\s*(\d{4}-\d{2}-\d{2})/m.exec(
      content,
    );
    if (match) return match[1].replace(/-/g, ".");
  }
  const fileMatch = /(\d{4}-\d{2}-\d{2})/.exec(filePath);
  if (fileMatch) return fileMatch[1].replace(/-/g, ".");
  return "";
}

/** PC center-tab Wiki Dashboard view (PC-01 shell + responsive 3-column layout
 *  + explicit sample/preview provider). No automatic LLM or search calls on open. */
export class WikiDashboardView
  extends ItemView
  implements AiStatusViewSubscriber
{
  private readonly listeners: Array<() => void> = [];
  private resizeObserver: ResizeObserver | null = null;
  private rootEl!: HTMLElement;
  private leftPaneEl!: HTMLElement;
  private centerPaneEl!: HTMLElement;
  private centerScrollEl!: HTMLElement;
  private rightPaneEl!: HTMLElement;
  private inputEl!: HTMLTextAreaElement;
  private cancelBtnEl!: HTMLButtonElement;
  private sendBtnEl!: HTMLButtonElement;
  private statusTextEl!: HTMLElement;
  private sidebarToggleEl!: HTMLButtonElement;
  private modelSelectEl!: HTMLSelectElement;
  private effortSelectEl!: HTMLSelectElement;
  private transientStateEl!: HTMLElement;
  private session!: AnswerSession;

  private layoutMode: DashboardLayoutMode = "three-column";
  private layoutPrefs: DashboardLayoutPrefs = loadLayoutPrefs();
  private section: DashboardSection = "home";
  private activeTab: DashboardAnswerTab = "answer";
  private draftQuery = "";
  private lastSubmittedQuery = "";
  private centerScrollTop = 0;

  private isSampleMode = false;
  private conversationId = `dash-${Date.now()}`;
  private sessionCreated = "";
  private sessionTitle = "";
  private turns: AnswerView[] = [];
  private historyMetas: DashboardHistoryMeta[] = [];
  private lastLiveError: {
    code?: string;
    message: string;
    query: string;
  } | null = null;
  private activeTurnIndex = 0;
  private selectedCitationId: string | null = null;
  private evidenceDrawerOpen = false;
  private lastCitationInvoker: HTMLElement | null = null;
  private isBusy = false;

  private wikiIndex: WikiIndex | null = null;
  private wikiUnsubscribe: (() => void) | null = null;
  private wikiFilterCategory: WikiCategory | "all" = "all";
  private wikiFilterStatus: IssueStatus | "all" = "all";
  private wikiFilterVerification: VerificationStatus | "all" = "all";
  private wikiSearchQuery = "";
  private selectedWikiPath: string | null = null;
  private selectedWikiBody = "";
  private previewCache = new Map<string, VerifiedEvidencePreview>();
  private previewRequestSeq = 0;
  private scopeState: DashboardScopeState = createDefaultScopeState();
  private scopeBarEl!: HTMLElement;
  private bookmarks: DashboardBookmark[] = [];
  private activeResizeCleanup: (() => void) | null = null;
  private lastSubmittedAllowedPaths: string[] | undefined = undefined;
  private turnCandidates = new Map<
    string,
    Array<{ path: string; heading?: string; excerpt?: string }>
  >();

  private readonly onKeyDownGlobal = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    if (this.selectedCitationId || this.evidenceDrawerOpen) {
      event.preventDefault();
      this.closeEvidencePreview(true);
    }
  };

  constructor(
    viewLeaf: WorkspaceLeaf,
    private readonly owner: WikiDashboardOwner,
  ) {
    super(viewLeaf);
  }

  getViewType(): string {
    return VIEW_TYPE_WIKI_DASHBOARD;
  }

  getDisplayText(): string {
    return "Wiki Dashboard";
  }

  getIcon(): IconName {
    return ICON_DASHBOARD;
  }

  getState(): Record<string, unknown> {
    if (this.inputEl) this.draftQuery = this.inputEl.value;
    if (this.centerScrollEl) {
      this.centerScrollTop = this.centerScrollEl.scrollTop || 0;
    }
    return {
      draftQuery: this.draftQuery,
      section: this.section,
      activeTab: this.activeTab,
      centerScrollTop: this.centerScrollTop,
      isSampleMode: this.isSampleMode,
    };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    await super.setState(state, result);
    if (state && typeof state === "object") {
      const s = state as DashboardViewState;
      if (typeof s.draftQuery === "string") this.draftQuery = s.draftQuery;
      if (s.section && VALID_SECTIONS.includes(s.section)) {
        this.section = s.section;
      }
      if (s.activeTab && VALID_TABS.includes(s.activeTab)) {
        this.activeTab = s.activeTab;
      }
      if (typeof s.centerScrollTop === "number" && s.centerScrollTop >= 0) {
        this.centerScrollTop = s.centerScrollTop;
      }
      if (s.isSampleMode) {
        this.isSampleMode = true;
        this.turns = SAMPLE_SESSION_TURNS.map((t) => ({ ...t })) as AnswerView[];
        this.conversationId = "sample-park";
      }
    }
    if (this.rootEl) {
      if (this.inputEl) this.inputEl.value = this.draftQuery;
      this.renderAll();
      if (this.centerScrollEl) {
        this.centerScrollEl.scrollTop = this.centerScrollTop;
      }
    }
  }

  /** Exposed for explicit preview mode & deterministic UI verification. */
  loadSampleSession(initialTurnId = "q1"): void {
    this.isSampleMode = true;
    this.conversationId = "sample-park";
    this.turns = SAMPLE_SESSION_TURNS.map((t) => ({ ...t })) as AnswerView[];
    const foundIndex = this.turns.findIndex(
      (turn) => turn.turnId === initialTurnId,
    );
    this.activeTurnIndex = foundIndex >= 0 ? foundIndex : 0;
    this.section = "ai";
    this.activeTab = "answer";
    this.selectedCitationId = null;
    this.evidenceDrawerOpen = false;
    this.renderAll();
  }

  /** Programmatic layout width hook for tests and ResizeObserver callbacks. */
  applyContainerWidth(width: number): DashboardLayoutMode {
    const mode = computeLayoutMode(width);
    this.layoutMode = mode;
    if (this.rootEl) {
      this.rootEl.setAttribute("data-layout", mode);
      const effectiveCollapsed =
        mode === "three-column" ? this.layoutPrefs.sidebarCollapsed : true;
      this.rootEl.setAttribute(
        "data-sidebar-collapsed",
        effectiveCollapsed ? "true" : "false",
      );
      this.rootEl.setAttribute(
        "data-evidence-open",
        this.isEvidenceOpen() ? "true" : "false",
      );
    }
    return mode;
  }

  updateBackendStatus(status: BackendStatus): void {
    if (!this.statusTextEl) return;
    if (status.state === "error") {
      this.statusTextEl.setText(
        status.error || "검색 서비스 오류가 발생했습니다.",
      );
    } else if (
      status.state === "starting" ||
      status.state === "loading_model"
    ) {
      this.statusTextEl.setText("검색 모델을 준비하는 중…");
    } else if (status.state === "ready") {
      this.statusTextEl.setText("검색 준비됨");
    } else {
      this.statusTextEl.setText("대기 중 · 질문 시 시작");
    }
  }

  refreshModelSelector(): void {
    if (!this.modelSelectEl) return;
    const options = this.owner.getAnswerModelOptions();
    const currentProvider = this.owner.settings.answerProvider;
    const currentModel = this.owner.settings.answerModel;
    this.modelSelectEl.empty();
    if (options.length > 0) {
      for (const option of options) {
        const cross = option.provider !== currentProvider;
        const text = cross
          ? `${option.model} (${option.provider})`
          : option.model;
        this.modelSelectEl.createEl("option", {
          text,
          value: `${option.provider}::${option.model}`,
        });
      }
      this.modelSelectEl.value = `${currentProvider}::${currentModel}`;
    } else {
      this.modelSelectEl.createEl("option", {
        text: "모델 미선택",
        value: "",
      });
      this.modelSelectEl.value = "";
    }
    if (this.effortSelectEl) {
      const levels = this.owner.getAnswerReasoningEffortOptions();
      const currentEffort = this.owner.settings.answerReasoningEffort;
      this.effortSelectEl.empty();
      for (const level of levels) {
        this.effortSelectEl.createEl("option", {
          text: level === "auto" ? "추론 자동" : `추론 ${level}`,
          value: level,
        });
      }
      this.effortSelectEl.value = levels.includes(currentEffort)
        ? currentEffort
        : "auto";
    }
  }

  protected async onOpen(): Promise<void> {
    this.owner.registerDashboardView(this);
    this.contentEl.empty();
    this.rootEl = this.contentEl.createDiv({ cls: "vs-wiki-dashboard" });
    this.applyLayoutStyles();
    this.applyContainerWidth(this.initialContainerWidth());

    this.bookmarks = loadDashboardBookmarks();
    this.leftPaneEl = this.rootEl.createDiv({ cls: "vs-dash-left" });
    const leftResizer = this.createResizer("left");
    this.centerPaneEl = this.rootEl.createDiv({ cls: "vs-dash-center" });
    const rightResizer = this.createResizer("right");
    this.rightPaneEl = this.rootEl.createDiv({ cls: "vs-dash-right" });
    this.bindResizer(leftResizer, "left");
    this.bindResizer(rightResizer, "right");

    this.session = new AnswerSession(
      buildAnswerTransport(this.owner),
      (state) => this.renderAnswerState(state),
    );

    if (this.app?.vault && typeof this.app.vault.getMarkdownFiles === "function") {
      this.wikiIndex = new WikiIndex(
        this.app,
        () => this.owner.settings.excludeGlobs || [],
      );
      this.wikiUnsubscribe = this.wikiIndex.onChange(() => {
        this.previewRequestSeq++;
        this.previewCache.clear();
        if (this.section === "home" || this.section === "wiki" || this.section === "active") {
          this.renderCenterContent();
        } else if (this.section === "ai" && this.selectedCitationId) {
          this.renderRightPane();
        }
      });
      this.wikiIndex.subscribe();
    }

    if (!this.owner.isMobileMode && this.app?.vault) {
      void listDashboardHistory(
        this.app.vault,
        this.owner.settings.historyFolder,
      )
        .then((metas) => {
          this.historyMetas = metas;
          this.renderLeftPane();
        })
        .catch(() => undefined);
    }

    this.buildCenterShell();
    this.refreshModelSelector();
    this.renderAll();
    this.updateBackendStatus(this.owner.backend.status);

    if (typeof document !== "undefined") {
      document.addEventListener("keydown", this.onKeyDownGlobal);
      this.listeners.push(() =>
        document.removeEventListener("keydown", this.onKeyDownGlobal),
      );
    }

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        this.applyContainerWidth(entry.contentRect.width);
      });
      this.resizeObserver.observe(this.rootEl);
    }
  }

  protected async onClose(): Promise<void> {
    this.wikiUnsubscribe?.();
    this.wikiUnsubscribe = null;
    this.wikiIndex?.dispose();
    this.wikiIndex = null;
    this.session?.dispose();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.activeResizeCleanup) {
      this.activeResizeCleanup();
      this.activeResizeCleanup = null;
    }
    for (const remove of this.listeners.splice(0)) remove();
    this.owner.unregisterDashboardView(this);
    this.contentEl.empty();
  }

  private initialContainerWidth(): number {
    const el = this.contentEl as unknown as { clientWidth?: number };
    if (typeof el.clientWidth === "number" && el.clientWidth > 0) {
      return el.clientWidth;
    }
    return 1280;
  }

  private createResizer(side: "left" | "right"): HTMLElement {
    return this.rootEl.createDiv({
      cls: `vs-dash-resizer is-${side}`,
      attr: {
        role: "separator",
        "aria-orientation": "vertical",
        "aria-label": side === "left" ? "좌측 열 너비 조절" : "우측 근거 열 너비 조절",
        tabindex: "0",
      },
    });
  }

  private bindResizer(el: HTMLElement, side: "left" | "right"): void {
    const applyWidth = (width: number, persist: boolean) => {
      if (side === "left") {
        this.layoutPrefs = { ...this.layoutPrefs, leftWidth: clampLeftWidth(width) };
      } else {
        this.layoutPrefs = { ...this.layoutPrefs, rightWidth: clampRightWidth(width) };
      }
      this.applyLayoutStyles();
      if (persist) saveLayoutPrefs(this.layoutPrefs);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (typeof window === "undefined") return;
      event.preventDefault();
      this.activeResizeCleanup?.();
      const startX = event.clientX;
      const startWidth =
        side === "left" ? this.layoutPrefs.leftWidth : this.layoutPrefs.rightWidth;
      const onMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startX;
        applyWidth(side === "left" ? startWidth + delta : startWidth - delta, false);
      };
      const onUp = () => {
        saveLayoutPrefs(this.layoutPrefs);
        cleanup();
      };
      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (this.activeResizeCleanup === cleanup) this.activeResizeCleanup = null;
      };
      this.activeResizeCleanup = cleanup;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 10 : -10;
      const current =
        side === "left" ? this.layoutPrefs.leftWidth : this.layoutPrefs.rightWidth;
      applyWidth(side === "left" ? current + step : current - step, true);
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("keydown", onKeyDown);
    this.listeners.push(() => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("keydown", onKeyDown);
    });
  }

  private isBookmarked(id: string): boolean {
    return this.bookmarks.some((b) => b.id === id);
  }

  private toggleBookmark(item: Omit<DashboardBookmark, "savedAt">): void {
    const exists = this.isBookmarked(item.id);
    if (exists) {
      this.bookmarks = this.bookmarks.filter((b) => b.id !== item.id);
    } else {
      this.bookmarks = [{ ...item, savedAt: new Date().toISOString() }, ...this.bookmarks];
    }
    saveDashboardBookmarks(this.bookmarks);
    this.renderAll();
  }

  private applyLayoutStyles(): void {
    if (!this.rootEl?.style) return;
    this.rootEl.style.setProperty?.(
      "--vs-dash-left-width",
      `${clampLeftWidth(this.layoutPrefs.leftWidth)}px`,
    );
    this.rootEl.style.setProperty?.(
      "--vs-dash-right-width",
      `${clampRightWidth(this.layoutPrefs.rightWidth)}px`,
    );
  }

  private isEvidenceOpen(): boolean {
    return this.evidenceDrawerOpen || this.selectedCitationId !== null;
  }

  private buildCenterShell(): void {
    this.centerPaneEl.empty();

    const topBar = this.centerPaneEl.createDiv({ cls: "vs-dash-topbar" });
    this.sidebarToggleEl = topBar.createEl("button", {
      cls: "vs-dash-icon-btn",
      text: "☰",
      attr: { type: "button", "aria-label": "탐색 열 접기 또는 펼치기" },
    });
    this.sidebarToggleEl.addEventListener("click", () => {
      this.layoutPrefs = {
        ...this.layoutPrefs,
        sidebarCollapsed: !this.layoutPrefs.sidebarCollapsed,
      };
      saveLayoutPrefs(this.layoutPrefs);
      this.rootEl.setAttribute(
        "data-sidebar-collapsed",
        this.layoutPrefs.sidebarCollapsed ? "true" : "false",
      );
    });

    this.statusTextEl = topBar.createSpan({
      cls: "vs-dash-status-text",
      text: "대기 중 · 질문 시 시작",
    });

    const openEvidenceBtn = topBar.createEl("button", {
      cls: "vs-dash-icon-btn vs-dash-evidence-toggle",
      text: "근거 보기",
      attr: { type: "button", "aria-label": "근거 문서 열기" },
    });
    openEvidenceBtn.addEventListener("click", () => {
      this.evidenceDrawerOpen = true;
      this.rootEl.setAttribute("data-evidence-open", "true");
      this.renderRightPane();
    });

    if (!this.owner.isMobileMode) {
      const saveBtn = topBar.createEl("button", {
        cls: "vs-dash-icon-btn vs-dash-save-note-btn",
        text: "노트로 저장",
        attr: { type: "button", "aria-label": "현재 답변을 노트로 저장" },
      });
      saveBtn.addEventListener("click", () => this.openSaveNotePanel());
    }

    this.centerScrollEl = this.centerPaneEl.createDiv({
      cls: "vs-dash-center-scroll",
    });
    this.centerScrollEl.addEventListener("scroll", () => {
      this.centerScrollTop = this.centerScrollEl.scrollTop || 0;
    });

    this.transientStateEl = this.centerPaneEl.createDiv({
      cls: "vs-dash-transient",
    });

    this.scopeBarEl = this.centerPaneEl.createDiv({
      cls: "vs-dash-scope-bar",
    });

    const composer = this.centerPaneEl.createDiv({ cls: "vs-dash-composer" });
    this.inputEl = composer.createEl("textarea", {
      cls: "vs-dash-input",
      attr: {
        rows: "2",
        placeholder: "업무 질문하기… (Enter: 전송 · Shift+Enter: 줄바꿈)",
        "aria-label": "Wiki Dashboard 질문 입력",
      },
    });
    this.inputEl.value = this.draftQuery;
    const onInput = () => {
      this.draftQuery = this.inputEl.value;
    };
    this.inputEl.addEventListener("input", onInput);
    this.listeners.push(() =>
      this.inputEl.removeEventListener("input", onInput),
    );

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        this.handleSubmit();
      }
    };
    this.inputEl.addEventListener("keydown", onKeyDown);
    this.listeners.push(() =>
      this.inputEl.removeEventListener("keydown", onKeyDown),
    );

    const actions = composer.createDiv({ cls: "vs-dash-composer-actions" });
    this.modelSelectEl = actions.createEl("select", {
      cls: "vs-dash-select",
      attr: { "aria-label": "대시보드 답변 모델" },
    });
    const onModelChange = async () => {
      const [provider, model] = this.modelSelectEl.value.split("::", 2);
      if (!provider || !model) return;
      this.modelSelectEl.disabled = true;
      try {
        await this.owner.setAnswerModel(provider as LLMProviderId, model);
      } catch (error) {
        new Notice(
          `모델 변경 실패: ${error instanceof Error ? error.message : String(error)}`,
          8000,
        );
        this.refreshModelSelector();
      } finally {
        this.modelSelectEl.disabled = false;
      }
    };
    this.modelSelectEl.addEventListener("change", onModelChange);
    this.listeners.push(() =>
      this.modelSelectEl.removeEventListener("change", onModelChange),
    );

    this.effortSelectEl = actions.createEl("select", {
      cls: "vs-dash-select",
      attr: { "aria-label": "대시보드 추론 강도" },
    });
    const onEffortChange = async () => {
      const value = this.effortSelectEl.value;
      if (!value) return;
      this.effortSelectEl.disabled = true;
      try {
        await this.owner.setAnswerReasoningEffort(value);
      } catch (error) {
        new Notice(
          `추론 강도 설정 실패: ${error instanceof Error ? error.message : String(error)}`,
          8000,
        );
        this.refreshModelSelector();
      } finally {
        this.effortSelectEl.disabled = false;
      }
    };
    this.effortSelectEl.addEventListener("change", onEffortChange);
    this.listeners.push(() =>
      this.effortSelectEl.removeEventListener("change", onEffortChange),
    );

    actions.createSpan({
      cls: "vs-dash-composer-hint",
      text: "Enter 전송 · Shift+Enter 줄바꿈 · Esc 미리보기 닫기",
    });

    this.cancelBtnEl = actions.createEl("button", {
      cls: "vs-dash-cancel-btn",
      text: "취소",
      attr: { type: "button", "aria-label": "진행 중인 요청 취소" },
    });
    this.cancelBtnEl.addEventListener("click", () => this.handleCancel());

    this.sendBtnEl = actions.createEl("button", {
      cls: "vs-dash-send-btn",
      text: "질문",
      attr: { type: "button", "aria-label": "질문 전송" },
    });
    this.sendBtnEl.addEventListener("click", () => this.handleSubmit());
  }

  private supportsDashboardScope(): boolean {
    const status = this.owner.backend?.status;
    return Boolean(status?.dashboard_v1 || status?.capabilities?.dashboard_v1);
  }

  private renderScopeBar(): void {
    if (!this.scopeBarEl) return;
    this.scopeBarEl.empty();
    const selectedPaths = resolveSelectedPaths(
      this.turns,
      this.scopeState.selectedKeys,
      getEffectiveExcludeGlobs(this.app, this.owner.settings.excludeGlobs || []),
    );
    const hasDate = Boolean(this.scopeState.dateFrom || this.scopeState.dateTo);
    if (selectedPaths.length === 0 && this.scopeState.scope === "vault" && !hasDate) {
      return;
    }

    if (hasDate) {
      this.scopeBarEl.createSpan({
        cls: "vs-dash-scope-summary",
        text: `기간: ${this.scopeState.dateFrom || "처음"} – ${this.scopeState.dateTo || "현재"}`,
      });
      const clearDateBtn = this.scopeBarEl.createEl("button", {
        cls: "vs-dash-nav-mini",
        text: "기간 초기화",
        attr: { type: "button" },
      });
      clearDateBtn.addEventListener("click", () => {
        this.scopeState = { ...this.scopeState, dateFrom: null, dateTo: null };
        this.renderScopeBar();
        this.renderCenterContent();
      });
    }

    if (selectedPaths.length === 0 && this.scopeState.scope === "vault") {
      return;
    }

    this.scopeBarEl.createSpan({
      cls: "vs-dash-scope-summary",
      text:
        this.scopeState.scope === "selected"
          ? `선택한 근거 ${selectedPaths.length}건으로 질문`
          : `선택됨 ${selectedPaths.length}건 (현재 전체 볼트)`,
    });

    if (selectedPaths.length > 0 && this.scopeState.scope === "vault") {
      const useSelectedBtn = this.scopeBarEl.createEl("button", {
        cls: "vs-dash-nav-mini",
        text: "선택한 근거로 질문",
        attr: { type: "button" },
      });
      useSelectedBtn.addEventListener("click", () => {
        this.scopeState = { ...this.scopeState, scope: "selected" };
        this.renderScopeBar();
      });
    }

    if (this.scopeState.scope === "selected") {
      const switchBtn = this.scopeBarEl.createEl("button", {
        cls: "vs-dash-nav-mini",
        text: "전체 볼트로 전환",
        attr: { type: "button" },
      });
      switchBtn.addEventListener("click", () => {
        this.scopeState = { ...this.scopeState, scope: "vault" };
        this.renderScopeBar();
      });
    }

    const clearBtn = this.scopeBarEl.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "선택 해제",
      attr: { type: "button" },
    });
    clearBtn.addEventListener("click", () => {
      this.scopeState = createDefaultScopeState();
      this.renderScopeBar();
      this.renderCenterContent();
    });
  }

  protected handleSubmit(): void {
    const query = (this.inputEl?.value ?? this.draftQuery).trim();
    if (query.length < 2) return;
    if (!this.owner.settings.answerModel) {
      this.statusTextEl?.setText(
        "답변 모델을 먼저 선택해 주세요. (설정에서 즐겨찾기 지정)",
      );
      return;
    }

    if (this.isSampleMode) {
      this.turns = [];
      this.conversationId = `dash-${Date.now()}`;
      this.sessionCreated = "";
      this.sessionTitle = "";
      this.activeTurnIndex = 0;
      this.turnCandidates.clear();
      this.previewRequestSeq++;
      this.previewCache.clear();
      this.scopeState = createDefaultScopeState();
      this.selectedCitationId = null;
      this.evidenceDrawerOpen = false;
      this.isSampleMode = false;
    }

    const scopeCheck = canExecuteScopedQuery(this.scopeState, this.turns, {
      supportsDashboardScope: this.supportsDashboardScope(),
      excludeGlobs: getEffectiveExcludeGlobs(
        this.app,
        this.owner.settings.excludeGlobs || [],
      ),
    });
    if (!scopeCheck.allowed) {
      this.statusTextEl?.setText(scopeCheck.reason || "질문 범위 조건을 확인하세요.");
      return;
    }
    this.draftQuery = "";
    if (this.inputEl) this.inputEl.value = "";
    this.lastSubmittedQuery = query;
    this.lastSubmittedAllowedPaths =
      this.scopeState.scope === "selected" ? scopeCheck.allowedPaths : undefined;
    this.lastLiveError = null;
    this.section = "ai";
    this.isBusy = true;
    const submitOptions =
      this.supportsDashboardScope() || this.scopeState.scope === "selected"
        ? {
            dashboard_version: 1,
            scope: this.scopeState.scope,
            ...(this.scopeState.scope === "selected"
              ? { selected_paths: scopeCheck.allowedPaths }
              : {}),
            ...(this.scopeState.dateFrom
              ? { date_from: this.scopeState.dateFrom }
              : {}),
            ...(this.scopeState.dateTo
              ? { date_to: this.scopeState.dateTo }
              : {}),
          }
        : { dashboard_version: 1 };
    this.session.submit(query, submitOptions);
    this.renderAll();
  }

  protected handleCancel(): void {
    const hadActive = Boolean(this.session?.activeRun);
    this.isBusy = false;
    this.transientStateEl?.empty();
    if (this.session) void this.session.cancelActive();
    this.statusTextEl?.setText(
      hadActive ? "요청이 취소되었습니다." : "대기 중 · 질문 시 시작",
    );
  }

  private renderAnswerState(state: AnswerState): void {
    this.transientStateEl?.empty();
    if (state.kind === "idle") {
      this.isBusy = false;
      this.statusTextEl?.setText("대기 중 · 질문 시 시작");
      return;
    }
    if (state.kind === "retrieving") {
      this.isBusy = true;
      this.statusTextEl?.setText("볼트 근거를 찾는 중…");
      return;
    }
    if (state.kind === "answering") {
      this.isBusy = true;
      this.statusTextEl?.setText("답변을 작성하는 중…");
      return;
    }
    if (state.kind === "tool-approval") {
      this.isBusy = true;
      this.statusTextEl?.setText("승인 대기 중");
      this.renderDashboardApprovalCards(state.runId, state.calls);
      return;
    }
    if (state.kind === "tool-running") {
      this.isBusy = true;
      this.statusTextEl?.setText("도구 실행 중…");
      if (this.transientStateEl) {
        renderToolRunning(this.transientStateEl, state.calls, () =>
          this.handleCancel(),
        );
      }
      return;
    }
    if (state.kind === "answer") {
      this.isBusy = false;
      this.lastLiveError = null;
      if (this.isSampleMode) {
        this.turns = [];
        this.conversationId = `dash-${Date.now()}`;
        this.sessionCreated = "";
        this.sessionTitle = "";
      }
      this.isSampleMode = false;
      const turnId = `q${this.turns.length + 1}`;
      const question = this.lastSubmittedQuery || "질문";
      const effectiveExcludes = getEffectiveExcludeGlobs(
        this.app,
        this.owner.settings.excludeGlobs || [],
      );
      const adapted = adaptBackendAnswerResult(state.result, {
        conversationId: this.conversationId,
        turnId,
        question,
        allowedPaths: this.lastSubmittedAllowedPaths,
        excludeGlobs: effectiveExcludes,
      });
      this.turns.push(adapted);
      this.turnCandidates.set(
        `${this.conversationId}:${turnId}`,
        (state.result.evidence || [])
          .filter((ev) => {
            const norm = normalizeVaultPath(ev.file_path || "");
            if (!isSafeDashboardPath(norm, effectiveExcludes)) return false;
            return (
              !this.lastSubmittedAllowedPaths ||
              this.lastSubmittedAllowedPaths.includes(norm)
            );
          })
          .map((ev) => ({
            path: normalizeVaultPath(ev.file_path || ""),
            heading: ev.heading_path?.[0],
            excerpt: ev.content,
          })),
      );
      if (!this.sessionCreated) this.sessionCreated = new Date().toISOString();
      if (!this.sessionTitle) this.sessionTitle = question.slice(0, 60);
      this.activeTurnIndex = this.turns.length - 1;
      this.selectedCitationId = null;
      this.section = "ai";
      this.statusTextEl?.setText("답변 완료");
      this.renderAll();
      if (this.owner.settings.historyAutosave && this.app?.vault) {
        void this.persistCurrentSession().catch(() => undefined);
      }
      return;
    }
    this.isBusy = false;
    const message = this.formatUnavailableMessage(state);
    this.lastLiveError = {
      code: state.code,
      message,
      query: this.lastSubmittedQuery,
    };
    this.statusTextEl?.setText(`오류: ${message}`);
    this.renderTransientError(message);
    this.renderCenterContent();
  }

  private openSaveNotePanel(): void {
    const rawTurn = this.activeDisplayTurn();
    if (!rawTurn || !this.transientStateEl) {
      this.statusTextEl?.setText("저장할 답변이 없습니다.");
      return;
    }
    const effectiveExcludes = getEffectiveExcludeGlobs(
      this.app,
      this.owner.settings.excludeGlobs || [],
    );
    const sanitized = validateAnswerView(rawTurn, {
      excludeGlobs: effectiveExcludes,
    });
    if (!sanitized.view) {
      this.statusTextEl?.setText("저장 가능한 근거가 없어 노트를 생성할 수 없습니다.");
      return;
    }
    const turn = sanitized.view;
    this.transientStateEl.empty();
    const box = this.transientStateEl.createDiv({ cls: "vs-dash-export-box" });
    const prepared = prepareNewNoteTarget(this.app, turn);
    const captured = captureActiveInsertTarget(this.app);

    box.createDiv({
      cls: "vs-dash-export-title",
      text: `노트로 저장 (${turn.turnId}) — 예상 파일: ${prepared.fullPath}`,
    });

    const row = box.createDiv({ cls: "vs-dash-export-actions" });
    const copyBtn = row.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "복사",
      attr: { type: "button" },
    });
    copyBtn.addEventListener("click", () => {
      void copyDashboardTurnMarkdown(turn).then(() => {
        this.transientStateEl?.empty();
      });
    });

    const createBtn = row.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "새 노트 생성 확인",
      attr: { type: "button" },
    });
    createBtn.addEventListener("click", () => {
      void executeCreateDashboardNote(this.app, prepared).then(() => {
        this.transientStateEl?.empty();
      });
    });

    if (captured) {
      const insertBtn = row.createEl("button", {
        cls: "vs-dash-nav-mini",
        text: `현재 노트 삽입 (${captured.filePath})`,
        attr: { type: "button" },
      });
      insertBtn.addEventListener("click", () => {
        const res = executeInsertToCapturedTarget(
          this.app,
          captured,
          prepared.markdown,
        );
        if (!res.ok) {
          new Notice(res.reason || "삽입 실패", 6000);
        } else {
          new Notice(`노트에 삽입했습니다: ${captured.filePath}`);
        }
        this.transientStateEl?.empty();
      });
    }

    const closeBtn = row.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "닫기",
      attr: { type: "button" },
    });
    closeBtn.addEventListener("click", () => this.transientStateEl?.empty());
  }

  private renderDashboardApprovalCards(
    runId: string,
    calls: PendingToolCall[],
  ): void {
    if (!this.transientStateEl) return;
    const wrap = this.transientStateEl.createDiv({
      cls: "vs-dash-approval-wrap",
    });
    const budgetCalls = calls.filter((call) => isTurnBudgetCall(call));
    const toolCalls = calls.filter((call) => !isTurnBudgetCall(call));
    const handleCancel = () => {
      if (this.session.activeRun !== runId) return;
      this.handleCancel();
    };
    for (const call of budgetCalls) {
      renderTurnBudgetCard(wrap, call, {
        onDecide: (decision) => {
          if (this.session.activeRun !== runId) return;
          this.session.decide([decision]);
        },
        onCancel: handleCancel,
      });
    }
    if (toolCalls.length > 0) {
      const collected = new Map<string, AnswerDecision>();
      for (const call of toolCalls) {
        renderToolApprovalCard(wrap, call, {
          onDecide: (decision) => {
            if (this.session.activeRun !== runId) return;
            if (toolCalls.length === 1) {
              this.session.decide([decision]);
              return;
            }
            collected.set(decision.call_id, decision);
            if (collected.size === toolCalls.length) {
              this.session.decide(
                toolCalls.map((pending) => collected.get(pending.call_id)!),
              );
            }
          },
          onCancel: handleCancel,
        });
      }
    }
  }

  private formatUnavailableMessage(
    state: Extract<AnswerState, { kind: "unavailable" }>,
  ): string {
    const code = state.code || "";
    if (code === "LLM_AUTH_FAILED") {
      return "API 키가 유효하지 않습니다. 설정에서 확인해 주세요.";
    }
    if (code === "LLM_TIMEOUT") {
      return "AI 응답 시간이 초과되었습니다. 다시 시도해 주세요.";
    }
    if (code === "RUN_EXPIRED" || code === "RUN_NOT_FOUND") {
      return "이전 실행이 만료되었습니다. 다시 질문해 주세요.";
    }
    if (code.startsWith("LOCAL_BACKEND")) {
      return "로컬 검색 서비스에 연결할 수 없습니다.";
    }
    return state.message || "일시적인 오류가 발생했습니다.";
  }

  private renderTransientError(message: string): void {
    if (!this.transientStateEl) return;
    const box = this.transientStateEl.createDiv({ cls: "vs-dash-error-box" });
    box.createSpan({ cls: "vs-dash-error-text", text: message });
    if (this.lastSubmittedQuery) {
      const retryBtn = box.createEl("button", {
        cls: "vs-dash-nav-mini",
        text: "다시 시도",
        attr: { type: "button" },
      });
      retryBtn.addEventListener("click", () => {
        if (!this.lastSubmittedQuery) return;
        this.draftQuery = this.lastSubmittedQuery;
        if (this.inputEl) this.inputEl.value = this.lastSubmittedQuery;
        this.handleSubmit();
      });
    }
  }

  private renderAll(): void {
    this.renderLeftPane();
    this.renderCenterContent();
    this.renderScopeBar();
    this.renderRightPane();
    this.rootEl?.setAttribute(
      "data-evidence-open",
      this.isEvidenceOpen() ? "true" : "false",
    );
  }

  private async persistCurrentSession(): Promise<void> {
    if (!this.app?.vault || this.isSampleMode || this.turns.length === 0) return;
    const session: DashboardHistorySession = {
      schema: 2,
      conversationId: this.conversationId,
      title: this.sessionTitle || this.turns[0].question.slice(0, 60),
      created: this.sessionCreated || new Date().toISOString(),
      provider: this.owner.settings.answerProvider,
      model: this.owner.settings.answerModel,
      reasoningEffort: this.owner.settings.answerReasoningEffort,
      turns: this.turns,
    };
    await saveDashboardHistory(
      this.app.vault,
      this.owner.settings.historyFolder,
      session,
    );
    this.historyMetas = await listDashboardHistory(
      this.app.vault,
      this.owner.settings.historyFolder,
    );
    this.renderLeftPane();
  }

  private async restoreHistoryMeta(meta: DashboardHistoryMeta): Promise<void> {
    if (!this.app?.vault) return;
    const effectiveExcludes = getEffectiveExcludeGlobs(
      this.app,
      this.owner.settings.excludeGlobs || [],
    );
    const loaded = await loadDashboardHistory(this.app.vault, meta.file, {
      excludeGlobs: effectiveExcludes,
    });
    if (!loaded) {
      new Notice("대화를 불러올 수 없습니다.");
      return;
    }
    this.isSampleMode = false;
    this.conversationId = loaded.conversationId;
    this.sessionCreated = loaded.created;
    this.sessionTitle = loaded.title;
    this.turns = loaded.turns;
    this.activeTurnIndex = Math.max(0, this.turns.length - 1);
    this.selectedCitationId = null;
    this.section = "ai";
    this.activeTab = "answer";
    this.renderAll();
  }

  private renderLeftPane(): void {
    if (!this.leftPaneEl) return;
    this.leftPaneEl.empty();

    const brand = this.leftPaneEl.createDiv({ cls: "vs-dash-brand" });
    brand.createSpan({ cls: "vs-dash-brand-badge", text: "K" });
    brand.createSpan({ cls: "vs-dash-brand-title", text: "K_Notes" });

    const newQuestionBtn = this.leftPaneEl.createEl("button", {
      cls: "vs-dash-new-btn",
      text: "+ 새 질문",
      attr: { type: "button" },
    });
    newQuestionBtn.addEventListener("click", () => {
      this.section = "home";
      this.isSampleMode = false;
      this.turns = [];
      this.conversationId = `dash-${Date.now()}`;
      this.sessionCreated = "";
      this.sessionTitle = "";
      this.activeTurnIndex = 0;
      this.selectedCitationId = null;
      this.evidenceDrawerOpen = false;
      this.scopeState = createDefaultScopeState();
      this.turnCandidates.clear();
      this.previewRequestSeq++;
      this.previewCache.clear();
      this.session?.clear();
      this.renderAll();
      this.inputEl?.focus();
    });

    const navItems: Array<{ id: DashboardSection; label: string }> = [
      { id: "home", label: "업무 홈" },
      { id: "ai", label: "AI 검색" },
      { id: "wiki", label: "위키 탐색" },
      { id: "active", label: "진행 중" },
      { id: "bookmarks", label: "북마크" },
    ];
    const nav = this.leftPaneEl.createDiv({ cls: "vs-dash-nav" });
    for (const item of navItems) {
      const btn = nav.createEl("button", {
        cls: `vs-dash-nav-item${this.section === item.id ? " is-active" : ""}`,
        text: item.label,
        attr: { type: "button" },
      });
      btn.addEventListener("click", () => {
        this.section = item.id;
        this.renderAll();
      });
    }

    const recentSection = this.leftPaneEl.createDiv({ cls: "vs-dash-recent" });
    recentSection.createDiv({
      cls: "vs-dash-section-label",
      text: "최근 대화",
    });
    if (this.turns.length > 0) {
      this.turns.forEach((turn, idx) => {
        const row = recentSection.createEl("button", {
          cls: `vs-dash-recent-item${idx === this.activeTurnIndex ? " is-active" : ""}`,
          text: `${turn.turnId.toUpperCase()} · ${turn.question}`,
          attr: { type: "button" },
        });
        row.addEventListener("click", () => {
          this.activeTurnIndex = idx;
          this.section = "ai";
          this.selectedCitationId = null;
          this.renderAll();
        });
      });
    } else if (this.historyMetas.length > 0) {
      for (const meta of this.historyMetas.slice(0, 8)) {
        const row = recentSection.createEl("button", {
          cls: "vs-dash-recent-item",
          text: meta.schema === 1 ? `${meta.title} (구버전)` : meta.title,
          attr: { type: "button" },
        });
        row.addEventListener("click", () => {
          void this.restoreHistoryMeta(meta);
        });
      }
    } else {
      recentSection.createDiv({
        cls: "vs-dash-muted",
        text: "저장된 대화가 없습니다.",
      });
    }

    const footer = this.leftPaneEl.createDiv({ cls: "vs-dash-left-footer" });
    const sampleBtn = footer.createEl("button", {
      cls: "vs-dash-sample-btn",
      text: this.isSampleMode ? "예제 다시 불러오기" : "예제 불러오기 (시안)",
      attr: { type: "button" },
    });
    sampleBtn.addEventListener("click", () => this.loadSampleSession("q1"));
  }

  private activeDisplayTurn(): AnswerView | null {
    if (!this.turns.length) return null;
    return this.turns[this.activeTurnIndex] ?? this.turns[this.turns.length - 1];
  }

  private currentSampleTurn(): AnswerView | null {
    return this.activeDisplayTurn();
  }

  private renderCenterContent(): void {
    if (!this.centerScrollEl) return;
    const preservedScroll = this.centerScrollTop;
    this.centerScrollEl.empty();

    if (this.section === "home") {
      this.renderHomeContent();
    } else if (this.section === "ai") {
      this.renderAiContent();
    } else {
      this.renderPlaceholderSection();
    }

    this.centerScrollEl.scrollTop = preservedScroll;
  }

  private renderHomeContent(): void {
    const hero = this.centerScrollEl.createDiv({ cls: "vs-dash-home-hero" });
    hero.createEl("h1", {
      cls: "vs-dash-title",
      text: "무엇을 찾아볼까요?",
    });
    hero.createDiv({
      cls: "vs-dash-muted",
      text: "홈을 열 때 자동 AI 요청은 발생하지 않습니다. 아래에서 질문을 입력하거나 위키 현황을 바로 탐색하세요.",
    });

    if (this.wikiIndex) {
      const stats = this.wikiIndex.getStats();
      const grid = this.centerScrollEl.createDiv({ cls: "vs-dash-stat-grid" });
      const cards: Array<{ label: string; value: number; filter?: () => void }> = [
        {
          label: "진행 중",
          value: stats.activeIssues,
          filter: () => {
            this.section = "active";
            this.wikiFilterStatus = "진행중";
            this.renderAll();
          },
        },
        {
          label: "보류",
          value: stats.onHoldIssues,
          filter: () => {
            this.section = "wiki";
            this.wikiFilterCategory = "issues";
            this.wikiFilterStatus = "보류";
            this.renderAll();
          },
        },
        {
          label: "종결",
          value: stats.closedIssues,
          filter: () => {
            this.section = "wiki";
            this.wikiFilterCategory = "issues";
            this.wikiFilterStatus = "종결";
            this.renderAll();
          },
        },
        {
          label: "전체 위키",
          value: stats.total,
          filter: () => {
            this.section = "wiki";
            this.wikiFilterCategory = "all";
            this.wikiFilterStatus = "all";
            this.renderAll();
          },
        },
      ];
      for (const c of cards) {
        const btn = grid.createEl("button", {
          cls: "vs-dash-stat-card",
          attr: { type: "button" },
        });
        btn.createSpan({ cls: "vs-dash-stat-value", text: String(c.value) });
        btn.createSpan({ cls: "vs-dash-stat-label", text: c.label });
        if (c.filter) btn.addEventListener("click", c.filter);
      }

      const recentWikis = this.wikiIndex.getAll().slice(0, 5);
      if (recentWikis.length > 0) {
        const sec = this.centerScrollEl.createDiv({ cls: "vs-dash-progress" });
        sec.createEl("h3", { text: "최근 수정 위키" });
        for (const entry of recentWikis) {
          this.renderWikiListRow(sec, entry);
        }
      }
    }

    const quickRow = this.centerScrollEl.createDiv({ cls: "vs-dash-quick-row" });
    const sampleOpen = quickRow.createEl("button", {
      cls: "vs-dash-chip-btn",
      text: "예제: 지하주차장 도색 공사 보기",
      attr: { type: "button" },
    });
    sampleOpen.addEventListener("click", () => this.loadSampleSession("q1"));
  }

  private renderPlaceholderSection(): void {
    if (this.section === "bookmarks") {
      const header = this.centerScrollEl.createDiv({ cls: "vs-dash-question-head" });
      header.createEl("h1", { cls: "vs-dash-title", text: "북마크" });
      if (this.bookmarks.length === 0) {
        const box = this.centerScrollEl.createDiv({ cls: "vs-dash-empty-box" });
        box.createDiv({
          cls: "vs-dash-muted",
          text: "북마크한 위키나 대화가 아직 없습니다. 위키 상세 또는 AI 답변 상단에서 북마크를 추가하세요.",
        });
        return;
      }
      const list = this.centerScrollEl.createDiv({ cls: "vs-dash-note-list" });
      for (const bm of this.bookmarks) {
        const card = list.createDiv({ cls: "vs-dash-bookmark-card" });
        const openBtn = card.createEl("button", {
          cls: "vs-dash-note-card",
          attr: { type: "button" },
        });
        const top = openBtn.createDiv({ cls: "vs-dash-note-head" });
        top.createSpan({ cls: "vs-dash-note-title", text: bm.title });
        top.createSpan({
          cls: "vs-dash-badge",
          text: bm.kind === "wiki" ? "위키" : "대화",
        });
        if (bm.subtitle) {
          openBtn.createDiv({ cls: "vs-dash-muted", text: bm.subtitle });
        }
        openBtn.addEventListener("click", () => {
          if (bm.kind === "wiki" && bm.path && this.wikiIndex) {
            const entry = this.wikiIndex.getAll().find((e) => e.path === bm.path);
            if (entry) {
              this.section = "wiki";
              this.selectedWikiPath = entry.path;
              this.selectedWikiBody = "";
              void this.loadSelectedWikiBody(entry);
              this.renderAll();
              return;
            }
          }
          if (bm.kind === "turn" && bm.turnId) {
            const idx = this.turns.findIndex(
              (t) =>
                t.turnId === bm.turnId &&
                (!bm.conversationId || t.conversationId === bm.conversationId),
            );
            if (idx >= 0) {
              this.activeTurnIndex = idx;
              this.section = "ai";
              this.renderAll();
              return;
            }
            new Notice("해당 대화가 현재 세션에 없습니다.");
          }
        });
        const rmBtn = card.createEl("button", {
          cls: "vs-dash-nav-mini",
          text: "삭제",
          attr: { type: "button", "aria-label": `${bm.title} 북마크 삭제` },
        });
        rmBtn.addEventListener("click", () => {
          this.bookmarks = this.bookmarks.filter((item) => item.id !== bm.id);
          saveDashboardBookmarks(this.bookmarks);
          this.renderCenterContent();
        });
      }
      return;
    }

    if (!this.wikiIndex) {
      const box = this.centerScrollEl.createDiv({ cls: "vs-dash-empty-box" });
      box.createEl("h2", {
        cls: "vs-dash-title",
        text: this.section === "active" ? "진행 중 업무" : "위키 탐색",
      });
      box.createDiv({
        cls: "vs-dash-muted",
        text: "볼트 메타데이터 인덱스를 사용할 수 없습니다.",
      });
      return;
    }

    if (this.selectedWikiPath) {
      const entry = this.wikiIndex
        .getAll()
        .find((e) => e.path === this.selectedWikiPath);
      if (entry) {
        this.renderWikiDetail(entry);
        return;
      }
      this.selectedWikiPath = null;
    }

    const header = this.centerScrollEl.createDiv({ cls: "vs-dash-question-head" });
    header.createEl("h1", {
      cls: "vs-dash-title",
      text: this.section === "active" ? "진행 중 업무" : "위키 탐색",
    });

    const filterRow = this.centerScrollEl.createDiv({ cls: "vs-dash-filter-row" });
    const listContainer = this.centerScrollEl.createDiv({
      cls: "vs-dash-wiki-results",
    });
    const renderWikiResults = () => {
      listContainer.empty();
      const items = this.wikiIndex!.filter({
        category: this.section === "active" ? "issues" : this.wikiFilterCategory,
        status: this.section === "active" ? "진행중" : this.wikiFilterStatus,
        verificationStatus: this.wikiFilterVerification,
        dateFrom: this.scopeState.dateFrom,
        dateTo: this.scopeState.dateTo,
        query: this.wikiSearchQuery,
      });
      if (items.length === 0) {
        listContainer.createDiv({
          cls: "vs-dash-muted",
          text: "조건에 맞는 위키 문서가 없습니다.",
        });
        return;
      }
      const list = listContainer.createDiv({ cls: "vs-dash-note-list" });
      for (const entry of items) {
        this.renderWikiListRow(list, entry);
      }
    };

    const searchInput = filterRow.createEl("input", {
      cls: "vs-dash-filter-input",
      attr: {
        type: "search",
        placeholder: "제목·별칭·요약 검색…",
        "aria-label": "위키 검색",
      },
    });
    searchInput.value = this.wikiSearchQuery;
    searchInput.addEventListener("input", (event) => {
      if ((event as InputEvent).isComposing) return;
      this.wikiSearchQuery = searchInput.value;
      renderWikiResults();
    });
    searchInput.addEventListener("compositionend", () => {
      this.wikiSearchQuery = searchInput.value;
      renderWikiResults();
    });

    const catSelect = filterRow.createEl("select", {
      cls: "vs-dash-select",
      attr: { "aria-label": "위키 유형 필터" },
    });
    const categories: Array<{ value: WikiCategory | "all"; label: string }> = [
      { value: "all", label: "전체 유형" },
      { value: "issues", label: "사안 (issues)" },
      { value: "entities", label: "인물·업체 (entities)" },
      { value: "decisions", label: "결정 (decisions)" },
      { value: "law", label: "법령 (law)" },
      { value: "facilities", label: "시설 (facilities)" },
    ];
    for (const opt of categories) {
      catSelect.createEl("option", { text: opt.label, value: opt.value });
    }
    catSelect.value = this.section === "active" ? "issues" : this.wikiFilterCategory;
    catSelect.disabled = this.section === "active";
    catSelect.addEventListener("change", () => {
      this.wikiFilterCategory = catSelect.value as WikiCategory | "all";
      renderWikiResults();
    });

    const verSelect = filterRow.createEl("select", {
      cls: "vs-dash-select",
      attr: { "aria-label": "검증 상태 필터" },
    });
    const verOpts: Array<{ value: VerificationStatus | "all"; label: string }> = [
      { value: "all", label: "전체 검증" },
      { value: "draft", label: "초안 (draft)" },
      { value: "reviewed", label: "검토 (reviewed)" },
      { value: "verified", label: "확인 (verified)" },
    ];
    for (const opt of verOpts) {
      verSelect.createEl("option", { text: opt.label, value: opt.value });
    }
    verSelect.value = this.wikiFilterVerification;
    verSelect.addEventListener("change", () => {
      this.wikiFilterVerification = verSelect.value as VerificationStatus | "all";
      renderWikiResults();
    });

    const dateFromInput = filterRow.createEl("input", {
      cls: "vs-dash-date-input",
      attr: { type: "date", "aria-label": "시작 날짜" },
    });
    dateFromInput.value = this.scopeState.dateFrom ?? "";
    dateFromInput.addEventListener("change", () => {
      this.scopeState = {
        ...this.scopeState,
        dateFrom: dateFromInput.value || null,
      };
      this.renderScopeBar();
      renderWikiResults();
    });

    const dateToInput = filterRow.createEl("input", {
      cls: "vs-dash-date-input",
      attr: { type: "date", "aria-label": "종료 날짜" },
    });
    dateToInput.value = this.scopeState.dateTo ?? "";
    dateToInput.addEventListener("change", () => {
      this.scopeState = {
        ...this.scopeState,
        dateTo: dateToInput.value || null,
      };
      this.renderScopeBar();
      renderWikiResults();
    });

    if (this.scopeState.dateFrom || this.scopeState.dateTo) {
      const clearPeriodBtn = filterRow.createEl("button", {
        cls: "vs-dash-nav-mini",
        text: "기간 초기화",
        attr: { type: "button" },
      });
      clearPeriodBtn.addEventListener("click", () => {
        this.scopeState = { ...this.scopeState, dateFrom: null, dateTo: null };
        dateFromInput.value = "";
        dateToInput.value = "";
        this.renderScopeBar();
        renderWikiResults();
      });
    }

    renderWikiResults();
  }

  private renderWikiListRow(container: HTMLElement, entry: WikiEntry): void {
    const row = container.createEl("button", {
      cls: "vs-dash-note-card",
      attr: { type: "button" },
    });
    const top = row.createDiv({ cls: "vs-dash-note-head" });
    top.createSpan({ cls: "vs-dash-note-title", text: entry.name });
    if (entry.verificationStatus === "draft") {
      top.createSpan({ cls: "vs-dash-badge", text: "초안" });
    }
    if (entry.hasNewerJournal) {
      top.createSpan({ cls: "vs-dash-badge is-warn", text: "위키 갱신 이후 자료" });
    }
    if (entry.summary) {
      row.createDiv({ cls: "vs-dash-evidence-excerpt", text: entry.summary });
    }
    const metaParts: string[] = [];
    if (entry.status !== "미상") metaParts.push(entry.status);
    if (entry.coverageUntil) metaParts.push(`기준일 ${entry.coverageUntil}`);
    if (entry.lastUpdated) metaParts.push(`수정일 ${entry.lastUpdated}`);
    row.createDiv({
      cls: "vs-dash-muted",
      text: metaParts.join(" · ") || entry.path,
    });
    row.addEventListener("click", () => {
      this.selectedWikiPath = entry.path;
      this.selectedWikiBody = "";
      void this.loadSelectedWikiBody(entry);
      this.renderCenterContent();
    });
  }

  private async loadSelectedWikiBody(entry: WikiEntry): Promise<void> {
    const file = this.app?.vault?.getAbstractFileByPath?.(entry.path);
    if (!file || typeof this.app?.vault?.read !== "function") return;
    try {
      const content = await this.app.vault.read(file as Parameters<typeof this.app.vault.read>[0]);
      if (this.selectedWikiPath !== entry.path) return;
      this.selectedWikiBody = content.replace(/^---[\s\S]*?---\s*/, "").trim();
      this.renderCenterContent();
    } catch {
      // Ignore read errors gracefully.
    }
  }

  private renderWikiDetail(entry: WikiEntry): void {
    const backBtn = this.centerScrollEl.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "← 목록으로",
      attr: { type: "button" },
    });
    backBtn.addEventListener("click", () => {
      this.selectedWikiPath = null;
      this.renderCenterContent();
    });

    const head = this.centerScrollEl.createDiv({ cls: "vs-dash-question-head" });
    head.createEl("h1", { cls: "vs-dash-title", text: entry.name });
    const badges = head.createDiv({ cls: "vs-dash-badge-row" });
    const bmId = `wiki:${entry.path}`;
    const bmActive = this.isBookmarked(bmId);
    const bmBtn = badges.createEl("button", {
      cls: `vs-dash-nav-mini${bmActive ? " is-active" : ""}`,
      text: bmActive ? "★ 북마크됨" : "☆ 북마크",
      attr: { type: "button", "aria-pressed": bmActive ? "true" : "false" },
    });
    bmBtn.addEventListener("click", () => {
      this.toggleBookmark({
        id: bmId,
        kind: "wiki",
        title: entry.name,
        subtitle: entry.summary || entry.path,
        path: entry.path,
      });
    });
    if (entry.status !== "미상") {
      badges.createSpan({ cls: "vs-dash-badge is-mint", text: entry.status });
    }
    if (entry.verificationStatus !== "unknown") {
      badges.createSpan({
        cls: "vs-dash-badge",
        text:
          entry.verificationStatus === "draft"
            ? "초안 (draft)"
            : entry.verificationStatus,
      });
    }
    if (entry.coverageUntil) {
      badges.createSpan({
        cls: "vs-dash-muted",
        text: `자료 기준일: ${entry.coverageUntil}`,
      });
    }
    if (entry.lastUpdated) {
      badges.createSpan({
        cls: "vs-dash-muted",
        text: `수정일: ${entry.lastUpdated}`,
      });
    }
    if (entry.hasNewerJournal) {
      badges.createSpan({
        cls: "vs-dash-badge is-warn",
        text: "위키 갱신 이후 자료",
      });
    }
    if (entry.frontmatterWarning) {
      badges.createSpan({
        cls: "vs-dash-badge is-warn",
        text: entry.frontmatterWarning,
      });
    }

    if (entry.summary) {
      const card = this.centerScrollEl.createDiv({ cls: "vs-dash-summary-card" });
      card.createDiv({ cls: "vs-dash-conclusion", text: entry.summary });
    }

    if (this.selectedWikiBody) {
      const body = this.centerScrollEl.createDiv({ cls: "vs-dash-answer-body" });
      body.setText(this.selectedWikiBody);
    }

    if (entry.sources.length > 0) {
      const sec = this.centerScrollEl.createDiv({ cls: "vs-dash-progress" });
      sec.createEl("h3", { text: `출처 (${entry.sources.length})` });
      for (const src of entry.sources) {
        if (src.status === "excluded") {
          sec.createDiv({
            cls: "vs-dash-muted",
            text: "제외된 문서 (비노출)",
          });
          continue;
        }
        const row = sec.createDiv({ cls: "vs-dash-progress-row" });
        row.createSpan({ cls: "vs-dash-progress-text", text: src.raw });
        if (src.status === "missing") {
          row.createSpan({ cls: "vs-dash-badge is-warn", text: "누락" });
        } else {
          const openBtn = row.createEl("button", {
            cls: "vs-dash-nav-mini",
            text: "열기",
            attr: { type: "button" },
          });
          openBtn.addEventListener("click", () => {
            void this.owner.openSearchResult(
              { path: src.resolvedPath!, line: 1 },
              true,
            );
          });
        }
      }
    }
  }

  private renderAiContent(): void {
    const turn = this.currentSampleTurn();
    if (!turn) {
      const box = this.centerScrollEl.createDiv({ cls: "vs-dash-empty-box" });
      box.createEl("h2", { cls: "vs-dash-title", text: "AI 검색" });
      box.createDiv({
        cls: "vs-dash-muted",
        text: "아래에 질문을 입력하거나 '예제 불러오기 (시안)'를 클릭하세요.",
      });
      return;
    }

    const head = this.centerScrollEl.createDiv({ cls: "vs-dash-question-head" });
    const headTop = head.createDiv({ cls: "vs-dash-badge-row" });
    headTop.createSpan({
      cls: "vs-dash-kicker",
      text: this.isSampleMode ? `AI 검색 · 예제 (${turn.turnId})` : `AI 검색 (${turn.turnId})`,
    });
    const turnBmId = `turn:${turn.conversationId}:${turn.turnId}`;
    const turnBmActive = this.isBookmarked(turnBmId);
    const turnBmBtn = headTop.createEl("button", {
      cls: `vs-dash-nav-mini${turnBmActive ? " is-active" : ""}`,
      text: turnBmActive ? "★ 북마크됨" : "☆ 북마크",
      attr: { type: "button", "aria-pressed": turnBmActive ? "true" : "false" },
    });
    turnBmBtn.addEventListener("click", () => {
      this.toggleBookmark({
        id: turnBmId,
        kind: "turn",
        title: turn.question,
        subtitle: turn.asOf ? `${turn.asOf} 기준` : turn.conversationId,
        conversationId: turn.conversationId,
        turnId: turn.turnId,
      });
    });
    head.createEl("h1", { cls: "vs-dash-question-title", text: turn.question });

    const tabs = this.centerScrollEl.createDiv({ cls: "vs-dash-tabs" });
    const tabDefs: Array<{ id: DashboardAnswerTab; label: string }> = [
      { id: "answer", label: "AI 답변" },
      { id: "timeline", label: "타임라인" },
      ...(turn.comparison.length > 0
        ? [{ id: "comparison" as const, label: "비교표" }]
        : []),
      {
        id: "notes",
        label: `관련 노트 ${turn.citations.length}`,
      },
      { id: "relations", label: "연결 관계" },
    ];
    for (const def of tabDefs) {
      const btn = tabs.createEl("button", {
        cls: `vs-dash-tab${this.activeTab === def.id ? " is-active" : ""}`,
        text: def.label,
        attr: { type: "button" },
      });
      btn.addEventListener("click", () => {
        this.activeTab = def.id;
        this.renderCenterContent();
      });
    }

    const callbacks: DashboardRenderCallbacks = {
      selectedCitationId: this.selectedCitationId,
      selectedEvidenceKeys: new Set(
        this.scopeState.selectedKeys.map((k) => makeEvidenceKey(k)),
      ),
      candidateEvidencePaths: this.turnCandidates.get(
        `${turn.conversationId}:${turn.turnId}`,
      ),
      onOpenCitation: (cid, invoker) => this.openCitationPreview(cid, invoker),
      onToggleSelectEvidence: (key) => {
        this.scopeState = toggleSelectedEvidence(this.scopeState, key);
        this.renderScopeBar();
        this.renderCenterContent();
      },
    };

    if (this.activeTab === "comparison" && turn.comparison.length === 0) {
      this.activeTab = "answer";
    }
    if (this.activeTab === "answer") {
      renderAnswerTabView(this.centerScrollEl, turn, callbacks);
    } else if (this.activeTab === "timeline") {
      renderTimelineTabView(this.centerScrollEl, turn, callbacks);
    } else if (this.activeTab === "comparison") {
      renderComparisonTabView(this.centerScrollEl, turn, callbacks);
    } else if (this.activeTab === "notes") {
      renderNotesTabView(this.centerScrollEl, turn, callbacks);
    } else {
      renderRelationsTabView(this.centerScrollEl, turn, callbacks);
    }
  }

  private renderSampleAnswerBody(turn: AnswerView): void {
    const card = this.centerScrollEl.createDiv({ cls: "vs-dash-summary-card" });
    const cardTop = card.createDiv({ cls: "vs-dash-summary-top" });
    const badgeLabel =
      turn.grounding === "supported"
        ? "근거 확인"
        : turn.grounding === "partial"
          ? "부분 확인"
          : "근거 부족";
    cardTop.createSpan({
      cls: `vs-dash-status-badge is-${turn.grounding}`,
      text: `● ${badgeLabel}`,
    });
    if (turn.asOf) {
      cardTop.createSpan({
        cls: "vs-dash-asof",
        text: `${turn.asOf.replace(/-/g, ".")} 기준`,
      });
    }
    const conclusionText =
      turn.summary[0]?.text ?? turn.markdown ?? "답변 내용 없음";
    card.createDiv({ cls: "vs-dash-conclusion", text: conclusionText });

    const body = this.centerScrollEl.createDiv({ cls: "vs-dash-answer-body" });
    this.renderTextWithCitations(body, turn.markdown, turn.citations);

    if (turn.timeline.length > 0) {
      const section = this.centerScrollEl.createDiv({
        cls: "vs-dash-progress",
      });
      const sHead = section.createDiv({ cls: "vs-dash-progress-head" });
      sHead.createEl("h3", { text: "진행 경과" });
      sHead.createSpan({ cls: "vs-dash-muted", text: "최근 기록순" });
      for (const item of turn.timeline) {
        const row = section.createDiv({ cls: "vs-dash-progress-row" });
        row.createSpan({
          cls: "vs-dash-progress-date",
          text: item.date ? item.date.slice(5).replace("-", ".") : "날짜 미상",
        });
        row.createSpan({ cls: "vs-dash-progress-text", text: item.text });
        const refsWrap = row.createSpan({ cls: "vs-dash-ref-group" });
        for (const ref of item.refs) {
          this.createCitationButton(refsWrap, ref, turn.citations);
        }
      }
    }

    if (turn.warnings.length > 0) {
      const warnBox = this.centerScrollEl.createDiv({ cls: "vs-dash-warnings" });
      for (const w of turn.warnings) {
        warnBox.createDiv({ cls: "vs-dash-warning-item", text: `주의: ${w}` });
      }
    }
  }

  private renderTextWithCitations(
    container: HTMLElement,
    text: string,
    citations: SampleCitation[],
  ): void {
    const pattern = /\[(S[1-9][0-9]*)\]/g;
    let cursor = 0;
    for (const match of text.matchAll(pattern)) {
      const idx = match.index ?? 0;
      if (idx > cursor) {
        container.createSpan({ text: text.slice(cursor, idx) });
      }
      this.createCitationButton(container, match[1], citations);
      cursor = idx + match[0].length;
    }
    if (cursor < text.length) {
      container.createSpan({ text: text.slice(cursor) });
    }
  }

  private createCitationButton(
    container: HTMLElement,
    citationId: string,
    citations: SampleCitation[],
  ): HTMLButtonElement | null {
    const found = citations.find((c) => c.id === citationId);
    if (!found) {
      container.createSpan({ text: `[${citationId}]` });
      return null;
    }
    const num = citationIndex(citationId);
    const btn = container.createEl("button", {
      cls: `vs-dash-cite-btn${this.selectedCitationId === citationId ? " is-active" : ""}`,
      text: String(num || citationId),
      attr: {
        type: "button",
        "data-citation-id": citationId,
        "aria-label": `근거 ${num || citationId}: ${found.path} ${found.line}행`,
      },
    });
    btn.addEventListener("click", () => {
      this.openCitationPreview(citationId, btn);
    });
    return btn;
  }

  private renderSampleTimeline(turn: AnswerView): void {
    if (!turn.timeline.length) {
      this.centerScrollEl.createDiv({
        cls: "vs-dash-muted",
        text: "표시할 타임라인 항목이 없습니다.",
      });
      return;
    }
    const list = this.centerScrollEl.createDiv({ cls: "vs-dash-progress" });
    for (const item of turn.timeline) {
      const row = list.createDiv({ cls: "vs-dash-progress-row" });
      row.createSpan({
        cls: "vs-dash-progress-date",
        text: item.date ? item.date.replace(/-/g, ".") : "날짜 미상",
      });
      row.createSpan({ cls: "vs-dash-progress-text", text: item.text });
      for (const ref of item.refs) {
        this.createCitationButton(row, ref, turn.citations);
      }
    }
  }

  private renderSampleComparison(turn: AnswerView): void {
    if (!turn.comparison.length) {
      this.centerScrollEl.createDiv({
        cls: "vs-dash-muted",
        text: "비교할 항목이 없습니다.",
      });
      return;
    }
    const wrap = this.centerScrollEl.createDiv({ cls: "vs-dash-table-scroll" });
    const table = wrap.createEl("table", { cls: "vs-dash-table" });
    const thead = table.createEl("thead").createEl("tr");
    thead.createEl("th", { text: "대상" });
    thead.createEl("th", { text: "항목" });
    thead.createEl("th", { text: "내용" });
    thead.createEl("th", { text: "근거" });
    const tbody = table.createEl("tbody");
    for (const rowData of turn.comparison) {
      const tr = tbody.createEl("tr");
      tr.createEl("td", { text: rowData.subject });
      tr.createEl("td", { text: rowData.field });
      tr.createEl("td", { text: rowData.text });
      const refCell = tr.createEl("td");
      for (const ref of rowData.refs) {
        this.createCitationButton(refCell, ref, turn.citations);
      }
    }
  }

  private renderSampleNotes(turn: AnswerView): void {
    if (!turn.citations.length) {
      this.centerScrollEl.createDiv({
        cls: "vs-dash-muted",
        text: "관련 문서가 없습니다.",
      });
      return;
    }
    const list = this.centerScrollEl.createDiv({ cls: "vs-dash-note-list" });
    for (const citation of turn.citations) {
      const row = list.createEl("button", {
        cls: "vs-dash-note-card",
        attr: { type: "button" },
      });
      row.createDiv({
        cls: "vs-dash-note-title",
        text: fileDisplayName(citation.path),
      });
      row.createDiv({ cls: "vs-dash-muted", text: citation.path });
      row.addEventListener("click", () => {
        this.openCitationPreview(citation.id, row);
      });
    }
  }

  private renderSampleRelations(turn: AnswerView): void {
    if (!turn.relations.length) {
      this.centerScrollEl.createDiv({
        cls: "vs-dash-muted",
        text: "확인된 연결 관계가 없습니다.",
      });
      return;
    }
    const list = this.centerScrollEl.createDiv({ cls: "vs-dash-rel-list" });
    for (const edge of turn.relations) {
      const fromDoc = turn.citations.find((c) => c.id === edge.from);
      const toDoc = turn.citations.find((c) => c.id === edge.to);
      const row = list.createDiv({ cls: "vs-dash-rel-row" });
      row.createSpan({
        text: `${fromDoc ? fileDisplayName(fromDoc.path) : edge.from} → ${toDoc ? fileDisplayName(toDoc.path) : edge.to}`,
      });
      row.createSpan({
        cls: "vs-dash-rel-kind",
        text: edge.kind === "source" ? "출처" : "위키링크",
      });
    }
  }

  /** Open a citation in the right evidence pane WITHOUT moving center scroll. */
  openCitationPreview(citationId: string, invoker?: HTMLElement): void {
    if (this.centerScrollEl) {
      this.centerScrollTop = this.centerScrollEl.scrollTop || 0;
    }
    if (invoker) this.lastCitationInvoker = invoker;
    this.selectedCitationId = citationId;
    this.evidenceDrawerOpen = true;
    this.rootEl?.setAttribute("data-evidence-open", "true");
    this.renderRightPane();
    if (this.centerScrollEl) {
      this.centerScrollEl.scrollTop = this.centerScrollTop;
    }
  }

  /** Close the evidence preview/drawer and optionally restore focus. */
  closeEvidencePreview(restoreFocus = false): void {
    if (this.selectedCitationId) {
      this.selectedCitationId = null;
      if (this.layoutMode === "single-column") {
        this.evidenceDrawerOpen = false;
      }
    } else {
      this.evidenceDrawerOpen = false;
    }
    this.rootEl?.setAttribute(
      "data-evidence-open",
      this.isEvidenceOpen() ? "true" : "false",
    );
    this.renderRightPane();
    if (restoreFocus && this.lastCitationInvoker) {
      this.lastCitationInvoker.focus?.();
    }
  }

  private renderRightPane(): void {
    if (!this.rightPaneEl) return;
    this.rightPaneEl.empty();

    const turn = this.currentSampleTurn();
    const citations = turn?.citations ?? [];

    const head = this.rightPaneEl.createDiv({ cls: "vs-dash-right-head" });
    head.createEl("h3", { cls: "vs-dash-right-title", text: "근거 문서" });

    const selectedIdx = this.selectedCitationId
      ? citations.findIndex((c) => c.id === this.selectedCitationId)
      : -1;

    if (selectedIdx >= 0) {
      head.createSpan({
        cls: "vs-dash-cite-counter",
        text: `${selectedIdx + 1}/${citations.length}`,
      });
    } else if (citations.length > 0) {
      head.createSpan({
        cls: "vs-dash-cite-counter",
        text: `총 ${citations.length}`,
      });
    }

    const closeBtn = head.createEl("button", {
      cls: "vs-dash-icon-btn",
      text: "×",
      attr: { type: "button", "aria-label": "근거 미리보기 닫기" },
    });
    closeBtn.addEventListener("click", () => this.closeEvidencePreview(true));

    if (!citations.length) {
      this.rightPaneEl.createDiv({
        cls: "vs-dash-muted",
        text: "표시할 인용 근거가 없습니다.",
      });
      return;
    }

    if (selectedIdx < 0) {
      const list = this.rightPaneEl.createDiv({
        cls: "vs-dash-evidence-list",
      });
      citations.forEach((citation, idx) => {
        const card = list.createEl("button", {
          cls: "vs-dash-evidence-item",
          attr: { type: "button", "data-citation-id": citation.id },
        });
        card.createDiv({
          cls: "vs-dash-evidence-meta",
          text: `${idx + 1} · ${folderLabel(citation.path)}`,
        });
        card.createDiv({
          cls: "vs-dash-evidence-title",
          text: citation.headings[0] || fileDisplayName(citation.path),
        });
        card.createDiv({
          cls: "vs-dash-evidence-excerpt",
          text: citation.excerpt,
        });
        card.addEventListener("click", () => {
          this.openCitationPreview(citation.id, card);
        });
      });
      return;
    }

    const citation = citations[selectedIdx];
    const navBar = this.rightPaneEl.createDiv({ cls: "vs-dash-evidence-nav" });
    const backBtn = navBar.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "← 목록으로",
      attr: { type: "button" },
    });
    backBtn.addEventListener("click", () => {
      this.selectedCitationId = null;
      this.renderRightPane();
    });

    const prevBtn = navBar.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "이전",
      attr: { type: "button", "aria-label": "이전 근거" },
    });
    prevBtn.disabled = selectedIdx <= 0;
    prevBtn.addEventListener("click", () => {
      if (selectedIdx > 0) {
        this.openCitationPreview(citations[selectedIdx - 1].id);
      }
    });

    const nextBtn = navBar.createEl("button", {
      cls: "vs-dash-nav-mini",
      text: "다음",
      attr: { type: "button", "aria-label": "다음 근거" },
    });
    nextBtn.disabled = selectedIdx >= citations.length - 1;
    nextBtn.addEventListener("click", () => {
      if (selectedIdx < citations.length - 1) {
        this.openCitationPreview(citations[selectedIdx + 1].id);
      }
    });

    const docContent = this.isSampleMode
      ? SAMPLE_VAULT_DOCS[citation.path]
      : undefined;
    const dateLabel = docDateLabel(citation.path, docContent);

    const cacheKey = `${this.conversationId}:${turn?.turnId ?? ""}:${citation.id}`;
    const cachedPreview = this.previewCache.get(cacheKey);
    if (!this.isSampleMode && !cachedPreview && this.app?.vault) {
      const reqSeq = ++this.previewRequestSeq;
      void readVerifiedEvidence(
        this.app,
        citation,
        this.owner.settings.excludeGlobs || [],
      ).then((verified) => {
        if (this.previewRequestSeq !== reqSeq) return;
        this.previewCache.set(cacheKey, verified);
        if (this.selectedCitationId === citation.id) {
          this.renderRightPane();
        }
      });
      this.rightPaneEl.createDiv({
        cls: "vs-dash-muted",
        text: "근거 문서를 확인하는 중…",
      });
      return;
    }

    if (cachedPreview?.status === "excluded") {
      this.rightPaneEl.createDiv({
        cls: "vs-dash-warning-item",
        text: cachedPreview.warning || "제외된 문서이므로 미리보기를 표시하지 않습니다.",
      });
      return;
    }

    const meta = this.rightPaneEl.createDiv({ cls: "vs-dash-preview-meta" });
    meta.setText(
      dateLabel
        ? `${folderLabel(citation.path)} / ${dateLabel}`
        : folderLabel(citation.path),
    );
    this.rightPaneEl.createEl("h4", {
      cls: "vs-dash-preview-title",
      text: citation.headings[0] || fileDisplayName(citation.path),
    });

    const previewBody = this.rightPaneEl.createDiv({
      cls: "vs-dash-preview-body",
    });

    if (cachedPreview) {
      if (cachedPreview.warning) {
        previewBody.createDiv({
          cls: "vs-dash-warning-item",
          text: cachedPreview.warning,
        });
      }
      for (const ctxLine of cachedPreview.contextLines) {
        previewBody.createDiv({
          cls: ctxLine.highlighted
            ? "vs-dash-preview-line vs-dash-highlight"
            : "vs-dash-preview-line",
          text: ctxLine.text,
        });
      }
    } else if (docContent) {
      const lines = docContent.replace(/\r\n/g, "\n").split("\n");
      const targetIdx = Math.max(0, citation.line - 1);
      const start = Math.max(0, targetIdx - 2);
      const end = Math.min(lines.length, targetIdx + 3);
      for (let i = start; i < end; i++) {
        const lineText = lines[i];
        const isHighlighted = i === targetIdx;
        if (!lineText.trim() && !isHighlighted) continue;
        previewBody.createDiv({
          cls: isHighlighted
            ? "vs-dash-preview-line vs-dash-highlight"
            : "vs-dash-preview-line",
          text: lineText,
        });
      }
    }

    const resolvedLine =
      cachedPreview && cachedPreview.status === "changed"
        ? 1
        : (cachedPreview?.resolvedLine ?? Math.max(1, citation.line));
    if (cachedPreview?.status !== "missing") {
      const openBtn = this.rightPaneEl.createEl("button", {
        cls: "vs-dash-open-note-btn",
        text: "옵시디언 원문 열기",
        attr: { type: "button" },
      });
      openBtn.addEventListener("click", () => {
        void this.owner.openSearchResult(
          { path: citation.path, line: resolvedLine },
          true,
        );
      });
    }
  }
}
