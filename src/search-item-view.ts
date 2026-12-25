import {
  ItemView,
  Notice,
  setIcon,
  type IconName,
  type ViewStateResult,
  type WorkspaceLeaf,
} from "obsidian";
import { BackendCallError } from "./backend-interface";
import { AnswerRenderer, toNoteMarkdown } from "./answer-renderer";
import {
  AnswerSession,
  type AnswerConversationMessage,
  type AnswerDecision,
  type AnswerStatusResponse,
  type AnswerTransport,
} from "./answer-session";
import {
  isTurnBudgetCall,
  renderToolApprovalCard,
  renderTurnBudgetCard,
  renderToolRunning,
  renderToolActivity,
} from "./tool-approval-renderer";
import {
  copyMarkdownToClipboard,
  createNoteFromMarkdown,
  insertMarkdownToActiveNote,
} from "./note-actions";
import {
  SearchResultView,
  type SearchResultLocation,
} from "./search-result-view";
import type {
  AnswerEvidence,
  AnswerResult,
  AnswerStartResponse,
  AnswerState,
  BackendStatus,
  Citation,
  FavoriteAnswerModel,
  LLMProviderId,
  PendingToolCall,
  ToolActivityEntry,
  VaultSearchSettings,
} from "./types";
import { VIEW_TYPE_VAULT_AI_SEARCH } from "./constants";
import { ICON_HISTORY, ICON_LIGHTNING } from "./icons";
import {
  deleteHistory,
  historyTitle,
  listHistory,
  loadHistory,
  saveHistory,
  type HistoryMessage,
  type HistoryMeta,
  type HistorySession,
} from "./history";

const ANSWER_TRANSPORT_MARGIN_MS = 2_000;
/** Textarea auto-grow cap; past this the box scrolls instead. */
const INPUT_MAX_HEIGHT = 200;

/** Merge citations into a session-wide map: the last definition of an id
 *  wins, first-seen order preserved. Answers reuse [S#] ids across turns, so
 *  history saves one merged list per session (fresh saves previously stored
 *  no citations at all). */
function mergeCitations(
  current: Citation[] | null,
  next: Citation[],
): Citation[] {
  if (!next.length) return current ?? [];
  if (!current?.length) return [...next];
  const merged = new Map<string, Citation>();
  for (const citation of current) merged.set(citation.id, citation);
  for (const citation of next) merged.set(citation.id, citation);
  return [...merged.values()];
}

/** Fixed sample answer for the "렌더링 샘플 미리보기" command — a numbered
 *  list with nested bullets, a task-list section and citations, so list and
 *  checkbox rendering can be checked deterministically without the model. */
const SAMPLE_ANSWER = [
  "## 5. 현재 운영 이슈",
  "",
  "2026년 7월 기준 설치 이후의 주된 과제는 다음과 같습니다. [S1]",
  "",
  "1. 일반 차량 불법주차",
  "   - 지상 충전소 앞 일반차량 주차 단속을 계속하고 있습니다. [S2]",
  "   - 전기차만 지상 충전소에 들어올 수 있도록 하는 방안이 검토됐습니다.",
  "1. 후문 주변 주차관리",
  "   - 후문 충전소 주변의 임시주차구역 설정을 검토 중입니다.",
  "1. 공사 마무리",
  "   - 2026년 7월 9일 기준 충전소 공사 관련 폐자재 정리 필요사항이 확인됐습니다.",
  "1. 보험",
  "   - 사고배상책임보험 가입을 확인했습니다. [S3]",
  "",
  "### 체크리스트",
  "",
  "- [ ] 정기 점검 일정 확정",
  "- [x] 주민 공지 배포",
  "- [ ] 보험 증권 재확인",
].join("\n");

const SAMPLE_CITATIONS: Citation[] = [
  {
    id: "S1",
    file_path: "5_Wiki/issues/apt/전기차_충전소_운영_현황.md",
    start_line: 12,
    heading_path: ["요약"],
    rank: 1,
    score: 0.05,
  },
  {
    id: "S2",
    file_path: "5_Wiki/issues/apt/전기차_충전소_주차_관리.md",
    start_line: 8,
    heading_path: ["현재 상태"],
    rank: 2,
    score: 0.04,
  },
  {
    id: "S3",
    file_path: "5_Wiki/issues/apt/전기차_충전소_보험.md",
    start_line: 5,
    heading_path: ["보험"],
    rank: 3,
    score: 0.03,
  },
];

export interface SearchItemViewOwner {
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
  toggleFavoriteModel(
    provider: LLMProviderId,
    model: string,
    desiredFavorite?: boolean,
  ): Promise<void>;
  registerAiView(view: VaultSearchItemView): void;
  unregisterAiView(view: VaultSearchItemView): void;
}

export class VaultSearchItemView extends ItemView {
  private readonly listeners: Array<() => void> = [];
  private inputEl!: HTMLTextAreaElement;
  private statusEl!: HTMLElement;
  private answerEl!: HTMLElement;
  private providerEl!: HTMLElement;
  private session!: AnswerSession;
  private modelSelect!: HTMLSelectElement;
  private effortSelect!: HTMLSelectElement;
  private pendingEl: HTMLElement | null = null;
  private lastQuery = "";
  private historyButton!: HTMLButtonElement;
  private historyPopover: HTMLElement | null = null;
  /** Full transcript of the current panel session (raw [S#] markers) — the
   *  source for history saves. Reset on 지우기 / history load. */
  private transcript: HistoryMessage[] = [];
  private sessionCreated = "";
  private sessionTitle = "";
  private lastCitations: Citation[] | null = null;
  /** Safe tool-activity metadata of the latest answer (history saves this —
   *  raw arguments/results never reach the transcript). */
  private lastToolActivity: ToolActivityEntry[] = [];
  private lastGroundingKind: AnswerResult["groundingKind"];

  /** Close the history popover when clicking anywhere outside it. */
  private readonly onDocClick = (event: MouseEvent): void => {
    const target = event.target as Node | null;
    if (target && this.historyButton?.contains(target)) return;
    if (this.historyPopover && !this.historyPopover.contains(target)) {
      this.hideHistoryPopover();
    }
  };

  constructor(
    viewLeaf: WorkspaceLeaf,
    private readonly owner: SearchItemViewOwner,
  ) {
    super(viewLeaf);
  }

  getViewType(): string {
    return VIEW_TYPE_VAULT_AI_SEARCH;
  }

  getDisplayText(): string {
    return "AI Vault Search";
  }

  getIcon(): IconName {
    return ICON_LIGHTNING;
  }

  getState(): Record<string, unknown> {
    // The panel's conversation is session-scoped and the input is cleared on
    // reopen, so there is nothing meaningful to persist across restarts.
    return {};
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    await super.setState(state, result);
  }

  protected async onOpen(): Promise<void> {
    this.owner.registerAiView(this);
    this.contentEl.empty();
    this.contentEl.addClass("vault-ai-search-view");
    const header = this.contentEl.createDiv({ cls: "vault-ai-search-header" });
    header.createEl("h2", { text: "AI Vault Search" });
    this.providerEl = header.createDiv({ cls: "vault-ai-search-provider" });
    this.historyButton = header.createEl("button", {
      cls: "vault-ai-search-history-button",
      attr: { type: "button", "aria-label": "AI Vault Search 히스토리" },
    });
    setIcon(this.historyButton, ICON_HISTORY);
    this.historyButton.addEventListener("click", () => {
      void this.toggleHistoryPopover();
    });
    document.addEventListener("mousedown", this.onDocClick, true);
    this.statusEl = this.contentEl.createDiv({ cls: "vault-ai-search-status" });
    this.answerEl = this.contentEl.createDiv({ cls: "vault-ai-search-answer" });
    this.session = new AnswerSession(this.buildTransport(), (state) =>
      this.renderAnswerState(state),
    );
    const footer = this.contentEl.createDiv({ cls: "vault-ai-search-footer" });
    this.inputEl = footer.createEl("textarea", {
      cls: "vault-ai-search-input",
      attr: {
        rows: "2",
        placeholder: "볼트에 질문하기…",
        title: "Enter: 전송 · Shift+Enter: 줄바꿈",
        "aria-label": "AI Vault Search query",
      },
    });
    const composerBar = footer.createDiv({
      cls: "vault-ai-search-composer-bar",
    });
    composerBar.createEl("span", {
      text: "모델",
      cls: "vault-ai-search-model-label",
    });
    this.modelSelect = composerBar.createEl("select", {
      cls: "vault-ai-search-model-select",
      attr: { "aria-label": "답변 모델 (즐겨찾기)" },
    });
    composerBar.createEl("span", {
      text: "추론",
      cls: "vault-ai-search-model-label",
    });
    this.effortSelect = composerBar.createEl("select", {
      cls: "vault-ai-search-model-select vault-ai-search-effort-select",
      attr: { "aria-label": "추론 강도 (reasoning effort)" },
    });
    const onEffortChange = async () => {
      const value = this.effortSelect.value;
      if (value) {
        this.effortSelect.disabled = true;
        try {
          await this.owner.setAnswerReasoningEffort(value);
        } catch (error) {
          new Notice(
            `추론 강도 설정 실패: ${error instanceof Error ? error.message : String(error)}`,
            8000,
          );
          this.refreshModelSelector();
        } finally {
          this.effortSelect.disabled = false;
        }
      }
    };
    this.effortSelect.addEventListener("change", onEffortChange);
    this.listeners.push(() =>
      this.effortSelect.removeEventListener("change", onEffortChange),
    );
    composerBar.createEl("span", {
      text: "Enter: 전송 · Shift+Enter: 줄바꿈",
      cls: "vault-ai-search-composer-hint",
    });
    const spacer = composerBar.createDiv({
      cls: "vault-ai-search-composer-spacer",
    });
    const submit = composerBar.createEl("button", {
      text: "질문",
      cls: "mod-cta",
      attr: { type: "button" },
    });
    const clear = composerBar.createEl("button", {
      text: "지우기",
      attr: { type: "button" },
    });
    const submitQuery = () => {
      const query = this.inputEl.value;
      if (query.trim().length < 2) return;
      if (!this.owner.settings.answerModel) {
        new Notice("답변 모델을 먼저 선택해 주세요. (설정에서 ★로 지정)");
        return;
      }
      this.submitQuestion(query);
      this.inputEl.value = "";
      this.autoGrowInput();
    };
    submit.addEventListener("click", submitQuery);
    this.listeners.push(() => submit.removeEventListener("click", submitQuery));
    const onKeyDown = (event: KeyboardEvent) => {
      // Enter sends; Shift+Enter inserts a newline (textarea default).
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        submitQuery();
      }
    };
    this.inputEl.addEventListener("keydown", onKeyDown);
    this.listeners.push(() =>
      this.inputEl.removeEventListener("keydown", onKeyDown),
    );
    const onInput = () => this.autoGrowInput();
    this.inputEl.addEventListener("input", onInput);
    this.listeners.push(() =>
      this.inputEl.removeEventListener("input", onInput),
    );
    const clearQuery = () => {
      this.lastQuery = "";
      this.inputEl.value = "";
      this.autoGrowInput();
      this.session.clear();
      this.answerEl.empty();
      this.pendingEl = null;
      this.transcript = [];
      this.sessionCreated = "";
      this.sessionTitle = "";
      this.lastCitations = null;
      this.lastToolActivity = [];
      this.lastGroundingKind = undefined;
      this.hideHistoryPopover();
    };
    clear.addEventListener("click", clearQuery);
    this.listeners.push(() => clear.removeEventListener("click", clearQuery));
    void spacer;
    const onModelChange = async () => {
      const [provider, model] = this.modelSelect.value.split("::", 2);
      if (provider && model) {
        this.modelSelect.disabled = true;
        try {
          await this.owner.setAnswerModel(provider as LLMProviderId, model);
        } catch (error) {
          new Notice(
            `모델 변경 실패: ${error instanceof Error ? error.message : String(error)}`,
            8000,
          );
          this.refreshModelSelector();
        } finally {
          this.modelSelect.disabled = false;
        }
      }
    };
    this.modelSelect.addEventListener("change", onModelChange);
    this.listeners.push(() =>
      this.modelSelect.removeEventListener("change", onModelChange),
    );
    // Start with a clean input on reopen — the conversation is session-scoped
    // and a stale query in an empty chat is confusing.
    this.inputEl.value = "";
    this.autoGrowInput();
    this.refreshModelSelector();
    this.renderBackendStatus(this.owner.backend.status);
    this.inputEl.focus();
  }

  protected async onClose(): Promise<void> {
    this.session?.dispose();
    document.removeEventListener("mousedown", this.onDocClick, true);
    this.hideHistoryPopover();
    for (const remove of this.listeners.splice(0)) remove();
    this.owner.unregisterAiView(this);
    this.contentEl.empty();
  }

  updateBackendStatus(status: BackendStatus): void {
    if (this.statusEl) this.renderBackendStatus(status);
  }

  /** Re-populate the footer model selector from the owner's favorite list
   *  (called on open and whenever settings/models change externally). No
   *  model is presumed: with nothing chosen and no usable favorites the
   *  selector shows a placeholder and the header says 모델 미선택. */
  refreshModelSelector(): void {
    if (!this.modelSelect) return;
    const options = this.owner.getAnswerModelOptions();
    const currentProvider = this.owner.settings.answerProvider;
    const current = this.owner.settings.answerModel;
    const favorites = this.owner.settings.favoriteAnswerModels || [];
    this.modelSelect.empty();
    if (options.length) {
      for (const option of options) {
        const crossProvider = option.provider !== currentProvider;
        const isCurrent =
          option.provider === currentProvider && option.model === current;
        const isFavorite = favorites.some(
          (favorite) =>
            favorite.provider === option.provider &&
            favorite.model === option.model,
        );
        let text = option.model;
        if (crossProvider) text = `${option.model} (${option.provider})`;
        else if (isCurrent && !isFavorite) text = `${option.model} (현재 설정)`;
        this.modelSelect.createEl("option", {
          text,
          value: `${option.provider}::${option.model}`,
        });
      }
      this.modelSelect.value = `${currentProvider}::${current}`;
    } else {
      this.modelSelect.createEl("option", {
        text: "— 모델을 선택하세요 —",
        value: "",
      });
      this.modelSelect.value = "";
    }
    this.modelSelect.title =
      "답변 모델 — 설정에서 ★로 지정한 즐겨찾기입니다. (현재 설정)은 즐겨찾기가 아닌 지금 선택된 모델입니다.";
    if (this.effortSelect) {
      const effortOptions = this.owner.getAnswerReasoningEffortOptions();
      const currentEffort = this.owner.settings.answerReasoningEffort;
      this.effortSelect.empty();
      for (const level of effortOptions) {
        this.effortSelect.createEl("option", {
          text: level === "auto" ? "자동" : level,
          value: level,
        });
      }
      this.effortSelect.value = effortOptions.includes(currentEffort)
        ? currentEffort
        : "auto";
      this.effortSelect.title =
        "추론 강도 — 모델별 지원 범위에 맞춰 표시됩니다. none은 즉답, high/max는 깊은 추론.";
    }
    if (this.providerEl) {
      this.providerEl.setText(
        this.owner.settings.answerModel
          ? `${this.owner.settings.answerProvider} · ${this.owner.settings.answerModel}`
          : "모델 미선택",
      );
    }
  }

  private autoGrowInput(): void {
    const el = this.inputEl;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight + 2, INPUT_MAX_HEIGHT);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > INPUT_MAX_HEIGHT ? "auto" : "hidden";
  }

  /** Stateful answer transport over the loopback protocol. `answer_start`
   *  may hit MODEL_LOADING on a lazy sidecar — retry once after ensuring the
   *  model actually started (same behavior as the legacy one-shot path). */
  private buildTransport(): AnswerTransport {
    const timeoutMs =
      this.owner.settings.answerTimeoutSeconds * 1000 * 12 +
      ANSWER_TRANSPORT_MARGIN_MS;
    const startOnce = async (
      params: Record<string, unknown>,
    ): Promise<AnswerStartResponse> =>
      this.owner.backend.call<AnswerStartResponse>(
        "answer_start",
        params,
        timeoutMs,
      );
    return {
      start: async (params) => {
        await this.owner.ensureSearchStarted();
        try {
          return await startOnce({ ...params });
        } catch (error) {
          if (
            error instanceof BackendCallError &&
            error.code === "MODEL_LOADING"
          ) {
            await this.owner.ensureSearchStarted();
            return await startOnce({ ...params });
          }
          throw error;
        }
      },
      continue: (runId, decisions) =>
        this.owner.backend.call<AnswerStartResponse>(
          "answer_continue",
          { run_id: runId, decisions },
          timeoutMs,
        ),
      cancel: (runId) =>
        this.owner.backend.call("answer_cancel", { run_id: runId }, 5_000),
      status: (runId) =>
        this.owner.backend.call<AnswerStatusResponse>(
          "answer_status",
          { run_id: runId },
          5_000,
        ),
    };
  }

  private renderAnswerState(state: AnswerState): void {
    if (state.kind === "idle") {
      this.statusEl?.setText("");
      return;
    }
    if (state.kind === "retrieving") {
      this.setPending("볼트 근거를 찾는 중…");
      return;
    }
    if (state.kind === "answering") {
      this.setPending("답변을 작성하는 중…");
      return;
    }
    if (state.kind === "tool-approval") {
      this.clearPending();
      this.renderApprovalCards(state.runId, state.calls);
      return;
    }
    if (state.kind === "tool-running") {
      this.clearPending();
      this.pendingEl = renderToolRunning(this.answerEl, state.calls, () => {
        this.clearPending();
        if (this.transcript.at(-1)?.role === "user") {
          this.transcript.pop();
        }
        void this.session.cancelActive();
        this.appendCancelledNotice();
      });
      this.scrollToBottom();
      return;
    }
    if (state.kind === "answer") {
      this.renderAnswer(state.result);
      return;
    }
    this.renderUnavailable(state);
  }

  private disablePendingApprovalCards(): void {
    if (typeof this.answerEl?.querySelectorAll !== "function") return;
    for (const btn of Array.from(
      this.answerEl.querySelectorAll(".vault-tool-approval button"),
    )) {
      (btn as HTMLButtonElement).disabled = true;
    }
  }

  private submitQuestion(rawQuery: string): void {
    const query = rawQuery.trim();
    if (query.length < 2) return;
    this.lastQuery = query;
    // A previous in-flight answer may still have a pending block, open
    // approval cards, or trailing unanswered user turn in the transcript; clean
    // up before starting the new turn so stale cards cannot cancel the new run
    // and the alternating user/assistant contract stays intact.
    this.clearPending();
    this.disablePendingApprovalCards();
    if (this.transcript.at(-1)?.role === "user") {
      this.transcript.pop();
    }
    this.appendUserMessage(query);
    this.transcript.push({ role: "user", content: query });
    this.pendingEl = null;
    this.session.submit(query);
  }

  private renderApprovalCards(runId: string, calls: PendingToolCall[]): void {
    const budgetCalls = calls.filter((call) => isTurnBudgetCall(call));
    const toolCalls = calls.filter((call) => !isTurnBudgetCall(call));
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant",
    });
    const handleCancel = () => {
      if (this.session.activeRun !== runId) return;
      this.clearPending();
      if (this.transcript.at(-1)?.role === "user") {
        this.transcript.pop();
      }
      void this.session.cancelActive();
      this.appendCancelledNotice();
    };
    if (budgetCalls.length) {
      block.createDiv({
        cls: "vault-ai-search-thought",
        text: "조사 한도 도달",
      });
      for (const call of budgetCalls) {
        renderTurnBudgetCard(block, call, {
          onDecide: (decision) => {
            if (this.session.activeRun !== runId) return;
            this.session.decide([decision]);
          },
          onCancel: handleCancel,
        });
      }
    }
    if (toolCalls.length) {
      block.createDiv({
        cls: "vault-ai-search-thought",
        text:
          toolCalls.length > 1
            ? `도구 실행 승인 대기 (${toolCalls.length}건 — 모두 선택 후 실행)`
            : "도구 실행 승인 대기",
      });
      const collected = new Map<string, AnswerDecision>();
      for (const call of toolCalls) {
        renderToolApprovalCard(block, call, {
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
    this.scrollToBottom();
  }

  private appendCancelledNotice(): void {
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant",
    });
    block
      .createDiv({ cls: "vault-ai-search-thought" })
      .setText("도구 실행이 취소되었습니다.");
    this.scrollToBottom();
  }

  private appendUserMessage(text: string): void {
    const bubble = this.answerEl.createDiv({ cls: "vault-ai-search-user" });
    bubble.setText(text);
    this.scrollToBottom();
  }

  private setPending(text: string): void {
    if (!this.pendingEl) {
      this.pendingEl = this.answerEl.createDiv({
        cls: "vault-ai-search-assistant",
      });
      this.pendingEl.createDiv({ cls: "vault-ai-search-thinking" });
    }
    const label = this.pendingEl.querySelector(
      ".vault-ai-search-thinking",
    ) as HTMLElement | null;
    if (label) label.setText(text);
    this.scrollToBottom();
  }

  private clearPending(): void {
    if (this.pendingEl) {
      this.pendingEl.remove();
      this.pendingEl = null;
    }
  }

  private renderMessageEvidence(
    block: HTMLElement,
    evidence: AnswerEvidence[],
  ): void {
    const details = block.createEl("details", {
      cls: "vault-ai-search-evidence",
    });
    details.createEl("summary", {
      text: `근거 펼치기 (${evidence.length})`,
    });
    const list = details.createDiv({ cls: "vault-ai-search-source-list" });
    const view = new SearchResultView(list, (location) =>
      this.owner.openSearchResult(location, true),
    );
    view.render(evidence);
  }

  private scrollToBottom(): void {
    this.answerEl.scrollTop = this.answerEl.scrollHeight;
  }

  private renderUnavailable(
    state: Extract<AnswerState, { kind: "unavailable" }>,
  ): void {
    this.clearPending();
    // The failed question never got an answer — drop it from the saved
    // transcript so the backend contract (alternating user/assistant turns)
    // holds on restore + continue.
    if (this.transcript.at(-1)?.role === "user") {
      this.transcript.pop();
    }
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant",
    });
    const meta = block.createDiv({ cls: "vault-ai-search-thought" });
    meta.setText("답변을 사용할 수 없습니다");
    meta.addClass("vault-search-error");
    const code = state.code || "";
    const message =
      code === "LLM_AUTH_FAILED"
        ? "API 키가 유효하지 않습니다. 설정에서 프로바이더 API 키를 다시 확인해 주세요."
        : code === "LOCAL_BACKEND_UNAVAILABLE" ||
            code === "LOCAL_BACKEND_TIMEOUT" ||
            code.startsWith("LOCAL_BACKEND")
          ? "로컬 검색 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요."
          : code === "LLM_PROVIDER_UNAVAILABLE"
            ? "AI 프로바이더에 일시적으로 연결할 수 없습니다. 잠시 후 다시 시도해 주세요."
            : code === "LLM_TIMEOUT"
              ? "AI 프로바이더 응답 시간이 초과되었습니다. 다시 시도해 주세요."
              : code === "LLM_BAD_RESPONSE"
                ? "AI 프로바이더 응답을 처리할 수 없습니다."
                : code === "RUN_EXPIRED" || code === "RUN_NOT_FOUND"
                  ? "이전 실행이 만료되었습니다. 다시 질문해 주세요."
                  : state.message && !/read ECONNRESET/i.test(state.message)
                    ? state.message
                    : "일시적인 연결 오류가 발생했습니다. 다시 시도해 주세요.";
    block.createDiv({ cls: "vault-ai-search-answer-body" }).setText(message);
    if (state.evidence?.length) {
      this.renderMessageEvidence(block, state.evidence);
    }
    const failedQuery = this.lastQuery;
    const retry = block.createEl("button", {
      text: "다시 시도",
      attr: { type: "button" },
    });
    retry.addEventListener("click", () => this.submitQuestion(failedQuery));
    this.scrollToBottom();
  }

  private renderAnswer(result: AnswerResult): void {
    this.statusEl?.removeClass("vault-search-error");
    this.clearPending();
    this.transcript.push({ role: "assistant", content: result.answer });
    // Answers reuse [S#] ids across turns; keep one merged session map so
    // history saves real citations (fresh saves previously stored none).
    this.lastCitations = mergeCitations(this.lastCitations, result.citations);
    if (result.toolActivity?.length) {
      this.lastToolActivity = [
        ...this.lastToolActivity,
        ...result.toolActivity,
      ];
    }
    if (result.groundingKind) {
      this.lastGroundingKind = result.groundingKind;
    }
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant",
    });
    const deep = result.diagnostics.deep
      ? ` · 조사 ${result.diagnostics.turns ?? 0}턴`
      : "";
    const meta = block.createDiv({ cls: "vault-ai-search-thought" });
    const groundingLabel =
      result.groundingKind === "tool"
        ? " · 도구 근거"
        : result.groundingKind === "mixed"
          ? " · 볼트+도구 근거"
          : "";
    meta.setText(
      `${result.provider} · ${result.model}${result.grounded ? " · 근거 있음" : " · 근거 부족"}${groundingLabel}${deep}`,
    );
    const body = block.createDiv({ cls: "vault-ai-search-answer-body" });
    const renderer = new AnswerRenderer(body, {
      openCitation: (location) => this.owner.openSearchResult(location, true),
    });
    // Toolbar actions for the note-ready version: [S#] citations become
    // working wikilinks to the vault files and a 근거 list is appended.
    const noteMarkdown = toNoteMarkdown(result.answer, result.citations);
    renderer.render(result.answer, result.citations, {
      onCopy: () => this.copyAnswer(noteMarkdown),
      onCreateNote: () =>
        this.createAnswerNote(this.lastQuery || "AI 검색 답변", noteMarkdown),
      onInsertToActive: () => this.insertAnswerToActive(noteMarkdown),
    });
    if (result.toolActivity?.length) {
      renderToolActivity(block, result.toolActivity);
    }
    if (result.evidence.length) {
      this.renderMessageEvidence(block, result.evidence);
    }
    if (this.owner.settings.historyAutosave) {
      void this.saveCurrentSession().catch((error) => {
        new Notice(`히스토리 저장 실패: ${String(error)}`, 8000);
      });
    }
    this.scrollToBottom();
  }

  // -------------------------------------------------------------------------
  // History
  // -------------------------------------------------------------------------

  private async toggleHistoryPopover(): Promise<void> {
    if (this.historyPopover) {
      this.hideHistoryPopover();
      return;
    }
    this.historyPopover = this.contentEl.createDiv({
      cls: "vault-ai-search-history-popover",
    });
    await this.renderHistoryList();
  }

  private hideHistoryPopover(): void {
    this.historyPopover?.remove();
    this.historyPopover = null;
  }

  private async renderHistoryList(): Promise<void> {
    const popover = this.historyPopover;
    if (!popover) return;
    popover.empty();
    const head = popover.createDiv({ cls: "vault-ai-search-history-head" });
    head.createEl("span", { text: "히스토리" });
    const saveNow = head.createEl("button", {
      text: "지금 저장",
      cls: "vault-ai-search-history-save",
      attr: { type: "button" },
    });
    saveNow.addEventListener("click", () => {
      void (async () => {
        try {
          const saved = await this.saveCurrentSession(true);
          this.hideHistoryPopover();
          if (saved) new Notice("히스토리에 저장했습니다.");
        } catch (error) {
          new Notice(`히스토리 저장 실패: ${String(error)}`, 8000);
        }
      })();
    });
    const metas = await listHistory(
      this.app.vault,
      this.owner.settings.historyFolder,
    );
    if (metas.length === 0) {
      popover.createDiv({
        cls: "vault-ai-search-history-empty",
        text: "저장된 히스토리가 없습니다. 답변이 완료되면 자동으로 저장됩니다.",
      });
      return;
    }
    for (const meta of metas) {
      const row = popover.createDiv({ cls: "vault-ai-search-history-item" });
      const info = row.createDiv({ cls: "vault-ai-search-history-info" });
      info.createDiv({
        cls: "vault-ai-search-history-title",
        text: meta.title,
      });
      info.createDiv({
        cls: "vault-ai-search-history-meta",
        text: `${this.formatHistoryDate(meta.created)} · ${meta.model} · ${meta.messageCount}개 메시지`,
      });
      row.addEventListener("click", () => {
        void this.loadSessionFromHistory(meta);
      });
      const del = row.createEl("button", {
        cls: "vault-ai-search-history-delete",
        attr: { type: "button", "aria-label": "삭제" },
      });
      del.setText("🗑");
      del.addEventListener("click", (event) => {
        event.stopPropagation();
        void this.deleteSessionFromHistory(meta);
      });
    }
  }

  private formatHistoryDate(created: string): string {
    const date = new Date(created);
    if (Number.isNaN(date.getTime())) return created;
    const pad = (n: number) => String(n).padStart(2, "0");
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    const sameDay = date.toDateString() === new Date().toDateString();
    return sameDay
      ? `오늘 ${time}`
      : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`;
  }

  private async loadSessionFromHistory(meta: HistoryMeta): Promise<void> {
    const session = await loadHistory(this.app.vault, meta.file);
    if (!session) {
      new Notice("히스토리를 읽을 수 없습니다.");
      return;
    }
    this.restoreSession(session);
  }

  private restoreSession(session: HistorySession): void {
    this.clearPending();
    this.answerEl.empty();
    this.pendingEl = null;
    // Never restore an unanswered trailing question (backend contract).
    const messages =
      session.messages.at(-1)?.role === "user"
        ? session.messages.slice(0, -1)
        : session.messages;
    this.transcript = messages.map((message) => ({ ...message }));
    this.sessionCreated = session.created;
    this.sessionTitle = session.title;
    this.lastCitations = session.citations;
    this.lastToolActivity = session.toolActivity
      ? [...session.toolActivity]
      : [];
    this.lastGroundingKind = session.groundingKind;
    for (const message of messages) {
      if (message.role === "user") {
        this.appendUserMessage(message.content);
      } else {
        const block = this.answerEl.createDiv({
          cls: "vault-ai-search-assistant",
        });
        const meta = block.createDiv({ cls: "vault-ai-search-thought" });
        meta.setText(`${session.provider} · ${session.model} · 히스토리`);
        const body = block.createDiv({ cls: "vault-ai-search-answer-body" });
        const renderer = new AnswerRenderer(body, {
          openCitation: (location) =>
            this.owner.openSearchResult(location, true),
        });
        const noteMarkdown = toNoteMarkdown(message.content, session.citations);
        renderer.render(message.content, session.citations, {
          onCopy: () => this.copyAnswer(noteMarkdown),
          onCreateNote: () =>
            this.createAnswerNote(
              session.title || "AI 검색 답변",
              noteMarkdown,
            ),
          onInsertToActive: () => this.insertAnswerToActive(noteMarkdown),
        });
      }
    }
    this.session.restore(messages);
    this.lastQuery = "";
    this.hideHistoryPopover();
    this.scrollToBottom();
  }

  private async deleteSessionFromHistory(meta: HistoryMeta): Promise<void> {
    await deleteHistory(this.app.vault, meta.file);
    await this.renderHistoryList();
  }

  /** Snapshot the current panel conversation and write it to the history
   *  folder. `manual` shows a notice when there is nothing to save yet.
   *  Returns whether a note was actually written. */
  private async saveCurrentSession(manual = false): Promise<boolean> {
    // Never persist an unanswered trailing question (backend contract).
    const messages =
      this.transcript.at(-1)?.role === "user"
        ? this.transcript.slice(0, -1)
        : this.transcript;
    if (messages.length === 0) {
      if (manual) new Notice("저장할 대화가 없습니다.");
      return false;
    }
    if (!this.sessionCreated) {
      this.sessionCreated = new Date().toISOString();
    }
    if (!this.sessionTitle) {
      const first = messages.find((message) => message.role === "user");
      this.sessionTitle = first ? historyTitle(first.content) : "대화";
    }
    const settings = this.owner.settings;
    const session: HistorySession = {
      title: this.sessionTitle,
      created: this.sessionCreated,
      provider: settings.answerProvider,
      model: settings.answerModel,
      reasoningEffort: settings.answerReasoningEffort,
      messages,
      citations: this.lastCitations ?? [],
      toolActivity: this.lastToolActivity.length
        ? this.lastToolActivity
        : undefined,
      groundingKind: this.lastGroundingKind,
    };
    await saveHistory(
      this.app.vault,
      settings.historyFolder,
      session,
      settings.historyMaxEntries,
    );
    return true;
  }

  /** Dev/diagnostic: render a fixed sample answer (mixed numbered list with
   *  nested bullets and citations) so the panel's list rendering can be
   *  checked deterministically without the model. Command:
   *  "AI Vault Search: 목록 렌더링 샘플 미리보기". */
  renderSample(): void {
    // Invalidate any in-flight answer and clear the session context so the
    // sample never mixes with a live conversation.
    this.session.clear();
    this.clearPending();
    this.answerEl.empty();
    this.pendingEl = null;
    this.transcript = [];
    this.sessionCreated = "";
    this.sessionTitle = "";
    this.lastCitations = null;
    this.lastToolActivity = [];
    this.lastGroundingKind = undefined;
    this.lastQuery = "";
    const block = this.answerEl.createDiv({
      cls: "vault-ai-search-assistant",
    });
    const meta = block.createDiv({ cls: "vault-ai-search-thought" });
    meta.setText("렌더링 샘플 · 고정 텍스트 (모델 미사용)");
    const body = block.createDiv({ cls: "vault-ai-search-answer-body" });
    const renderer = new AnswerRenderer(body, {
      openCitation: (location) => this.owner.openSearchResult(location, true),
    });
    const sampleMarkdown = toNoteMarkdown(SAMPLE_ANSWER, SAMPLE_CITATIONS);
    renderer.render(SAMPLE_ANSWER, SAMPLE_CITATIONS, {
      onCopy: () => this.copyAnswer(sampleMarkdown),
      onCreateNote: () => this.createAnswerNote("AI 검색 샘플", sampleMarkdown),
      onInsertToActive: () => this.insertAnswerToActive(sampleMarkdown),
    });
    this.scrollToBottom();
  }

  private renderBackendStatus(status: BackendStatus): void {
    this.statusEl.removeClass("vault-search-error");
    if (status.state === "error") {
      this.statusEl.setText(
        status.error || "검색 서비스를 사용할 수 없습니다.",
      );
      this.statusEl.addClass("vault-search-error");
    } else if (status.state === "idle") {
      this.statusEl.setText("모델 대기 중 · 질문 시 모델을 로드합니다.");
    } else if (
      status.state === "starting" ||
      status.state === "loading_model"
    ) {
      this.statusEl.setText("검색 모델을 로드하고 있습니다…");
    } else if (status.state === "ready_no_index" && this.owner.isMobileMode) {
      this.statusEl.setText(
        status.device === "seek-bridge"
          ? "Seek 인덱스가 아직 비어 있습니다. Seek에서 인덱스를 구축하거나 동기화해 주세요."
          : "모바일 인덱스가 아직 동기화되지 않았습니다. 데스크톱에서 모바일 스냅샷 내보내기를 켜고 동기화해 주세요.",
      );
    } else if (
      status.state === "ready" &&
      this.owner.isMobileMode &&
      status.device === "lexical-only"
    ) {
      this.statusEl.setText(
        "키워드 전용 모드 (Gemini 키 미설정 · 시맨틱 검색 비활성)",
      );
    } else if (status.state === "ready") {
      this.statusEl.setText("");
    }
  }

  private copyAnswer(text: string): Promise<boolean> {
    return copyMarkdownToClipboard(
      text,
      (ok) =>
        new Notice(ok ? "답변을 복사했습니다." : "답변 복사에 실패했습니다."),
    );
  }

  private async createAnswerNote(
    title: string,
    markdown: string,
  ): Promise<boolean> {
    const file = await createNoteFromMarkdown(this.app, {
      title,
      content: markdown,
    });
    return Boolean(file);
  }

  private insertAnswerToActive(markdown: string): boolean {
    return insertMarkdownToActiveNote(this.app, markdown);
  }
}
