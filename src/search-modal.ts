import { Modal } from "obsidian";
import { SearchSession, type SearchSessionState } from "./search-session";
import { SearchResultView, type SearchResultLocation } from "./search-result-view";
import type { ISearchBackend } from "./backend-interface";
import type { BackendStatus, SearchResult } from "./types";
import { SearchApi } from "./search-api";
import {
  copyMarkdownToClipboard,
  createNoteFromMarkdown,
  formatSearchResultsMarkdown,
  insertMarkdownToActiveNote,
} from "./note-actions";
import {
  FILTER_HINT_CHIPS,
  applyFilterSuggestion,
  collectFilterVocabulary,
  getFilterSuggestions,
  type FilterSuggestion,
} from "./search-filter-hints";

export interface SearchModalOwner {
  app: Modal["app"];
  backend: ISearchBackend;
  isMobileMode?: boolean;
  ensureSearchStarted(): Promise<void>;
  openSearchResult(location: SearchResultLocation): Promise<void>;
  openSearchSettings(): void;
  searchModalClosed(modal: VaultSearchModal): void;
}

export class VaultSearchModal extends Modal {
  private inputEl!: HTMLInputElement;
  private suggestionsEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private actionsBarEl!: HTMLElement;
  private resultsEl!: HTMLElement;
  private resultView!: SearchResultView;
  private session!: SearchSession;
  private searchApi!: SearchApi;
  private filterVocab: { tags: string[]; folders: string[] } = { tags: [], folders: [] };
  private activeSuggestions: FilterSuggestion[] = [];
  private activeSuggestionIndex = -1;

  constructor(private readonly owner: SearchModalOwner, private readonly initialQuery = "") {
    super(owner.app);
  }

  onOpen(): void {
    this.modalEl.addClass("vault-search-modal");
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "Vault Search" });
    this.inputEl = this.contentEl.createEl("input", {
      cls: "vault-search-input",
      attr: {
        type: "search",
        placeholder: "볼트 검색 (#태그, path:폴더, [속성:값], after:YYYY-MM-DD, -제외어)",
        "aria-label": "Vault Search query",
      },
    });
    this.filterVocab = collectFilterVocabulary(this.owner.app);
    this.suggestionsEl = this.contentEl.createDiv({ cls: "vault-search-filter-suggestions" });
    this.renderFilterHintBar();
    this.statusEl = this.contentEl.createDiv({ cls: "vault-search-modal-status" });
    this.actionsBarEl = this.contentEl.createDiv({ cls: "vault-search-modal-actions" });
    this.resultsEl = this.contentEl.createDiv({ cls: "vault-search-results" });
    this.resultView = new SearchResultView(this.resultsEl,
      location => this.owner.openSearchResult(location));
    this.searchApi = new SearchApi(this.owner);
    this.session = new SearchSession(query => this.searchApi.search(query), state => this.renderState(state));
    this.inputEl.addEventListener("input", () => {
      this.refreshFilterSuggestions();
      this.session.setQuery(this.inputEl.value);
    });
    this.inputEl.addEventListener("keydown", (event) => this.handleInputKeydown(event));
    this.inputEl.value = this.initialQuery;
    this.renderBackendStatus(this.owner.backend.status);
    this.session.setQuery(this.initialQuery);
    this.inputEl.focus();
    this.inputEl.setSelectionRange(this.inputEl.value.length, this.inputEl.value.length);
  }

  private renderFilterHintBar(): void {
    const bar = this.contentEl.createDiv({ cls: "vault-search-filter-hints" });
    for (const chip of FILTER_HINT_CHIPS) {
      const btn = bar.createEl("button", {
        text: chip.label,
        cls: "vault-search-filter-chip",
        attr: { type: "button", title: chip.description },
      });
      btn.addEventListener("click", () => {
        const cur = this.inputEl.value;
        const spacer = cur && !cur.endsWith(" ") ? " " : "";
        this.inputEl.value = `${cur}${spacer}${chip.insert}`;
        const end = this.inputEl.value.length;
        this.inputEl.focus();
        this.inputEl.setSelectionRange(end, end);
        this.refreshFilterSuggestions();
        this.session.setQuery(this.inputEl.value);
      });
    }
  }

  private refreshFilterSuggestions(): void {
    const caret = this.inputEl.selectionStart ?? this.inputEl.value.length;
    this.activeSuggestions = getFilterSuggestions(
      this.inputEl.value,
      caret,
      this.filterVocab,
    );
    this.activeSuggestionIndex = -1;
    this.renderFilterSuggestions();
  }

  private renderFilterSuggestions(): void {
    this.suggestionsEl.empty();
    if (this.activeSuggestions.length === 0) return;
    this.activeSuggestions.forEach((suggestion, index) => {
      const item = this.suggestionsEl.createEl("button", {
        text: suggestion.label,
        cls:
          index === this.activeSuggestionIndex
            ? "vault-search-filter-suggestion is-active"
            : "vault-search-filter-suggestion",
        attr: { type: "button" },
      });
      item.addEventListener("mousedown", (event) => {
        event.preventDefault();
        this.pickSuggestion(suggestion);
      });
    });
  }

  private pickSuggestion(suggestion: FilterSuggestion): void {
    const next = applyFilterSuggestion(this.inputEl.value, suggestion);
    this.inputEl.value = next.value;
    this.inputEl.focus();
    this.inputEl.setSelectionRange(next.caret, next.caret);
    this.activeSuggestions = [];
    this.activeSuggestionIndex = -1;
    this.renderFilterSuggestions();
    this.session.setQuery(this.inputEl.value);
  }

  private handleInputKeydown(event: KeyboardEvent): void {
    if (
      event.isComposing ||
      event.keyCode === 229 ||
      this.activeSuggestions.length === 0
    ) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.activeSuggestionIndex =
        (this.activeSuggestionIndex + 1) % this.activeSuggestions.length;
      this.renderFilterSuggestions();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      this.activeSuggestionIndex =
        this.activeSuggestionIndex <= 0
          ? this.activeSuggestions.length - 1
          : this.activeSuggestionIndex - 1;
      this.renderFilterSuggestions();
    } else if (event.key === "Tab") {
      const idx =
        this.activeSuggestionIndex >= 0 ? this.activeSuggestionIndex : 0;
      const picked = this.activeSuggestions[idx];
      if (picked) {
        event.preventDefault();
        this.pickSuggestion(picked);
      }
    } else if (event.key === "Enter") {
      if (this.activeSuggestionIndex >= 0) {
        const picked = this.activeSuggestions[this.activeSuggestionIndex];
        if (picked) {
          event.preventDefault();
          this.pickSuggestion(picked);
        }
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.activeSuggestions = [];
      this.activeSuggestionIndex = -1;
      this.renderFilterSuggestions();
    }
  }

  onClose(): void {
    this.session?.dispose();
    this.contentEl.empty();
    this.owner.searchModalClosed(this);
  }

  updateBackendStatus(status: BackendStatus): void {
    if (this.statusEl) this.renderBackendStatus(status);
  }

  private renderState(state: SearchSessionState): void {
    if (state.kind === "idle") {
      this.actionsBarEl.empty();
      this.resultsEl.empty();
      return;
    }
    if (state.kind === "loading") {
      this.actionsBarEl.empty();
      this.resultsEl.empty();
      this.resultsEl.createDiv({ cls: "vault-search-empty", text: "검색 중…" });
      return;
    }
    if (state.kind === "results") {
      this.renderActionsBar(state.results);
      this.resultView.render(state.results);
      return;
    }
    this.actionsBarEl.empty();
    this.resultsEl.empty();
    const unavailable = this.resultsEl.createDiv({ cls: "vault-search-unavailable" });
    unavailable.createDiv({ text: `검색 서비스를 사용할 수 없습니다: ${state.message}` });
    const button = unavailable.createEl("button", { text: "설정 열기" });
    button.addEventListener("click", () => this.owner.openSearchSettings());
  }

  private renderActionsBar(results: SearchResult[]): void {
    this.actionsBarEl.empty();
    if (results.length === 0) return;

    const countSpan = this.actionsBarEl.createSpan({
      cls: "vault-search-modal-count",
      text: `${results.length}개 결과`,
    });
    void countSpan;

    const buttons = this.actionsBarEl.createDiv({
      cls: "vault-search-modal-action-buttons",
    });

    const copyBtn = buttons.createEl("button", {
      text: "복사",
      cls: "vault-search-action-btn vault-search-action-copy",
      attr: { type: "button", "aria-label": "검색 결과 마크다운 복사" },
    });
    copyBtn.addEventListener("click", () => {
      const query = this.inputEl.value.trim() || "검색 결과";
      const md = formatSearchResultsMarkdown(query, results);
      void copyMarkdownToClipboard(md, (ok) => {
        copyBtn.setText(ok ? "복사됨 ✓" : "복사 실패");
        globalThis.setTimeout(() => copyBtn.setText("복사"), 1500);
      });
    });

    const newNoteBtn = buttons.createEl("button", {
      text: "새 노트",
      cls: "vault-search-action-btn vault-search-action-new-note",
      attr: { type: "button", "aria-label": "검색 결과를 새 노트로 생성" },
    });
    newNoteBtn.addEventListener("click", () => {
      void (async () => {
        const query = this.inputEl.value.trim() || "검색 결과";
        const md = formatSearchResultsMarkdown(query, results);
        const file = await createNoteFromMarkdown(this.owner.app, {
          title: `검색 - ${query}`,
          content: md,
        });
        if (file) {
          this.close();
        }
      })();
    });

    const insertBtn = buttons.createEl("button", {
      text: "현재 노트에 삽입",
      cls: "vault-search-action-btn vault-search-action-insert",
      attr: { type: "button", "aria-label": "현재 열려 있는 노트에 결과 목록 추가" },
    });
    insertBtn.addEventListener("click", () => {
      const query = this.inputEl.value.trim() || "검색 결과";
      const md = formatSearchResultsMarkdown(query, results);
      const inserted = insertMarkdownToActiveNote(this.owner.app, md);
      if (inserted) {
        this.close();
      }
    });
  }

  private renderBackendStatus(status: BackendStatus): void {
    this.statusEl.removeClass("vault-search-error");
    if (status.state === "idle") {
      this.statusEl.setText("모델 대기 중 · 검색 시 모델을 로드합니다.");
    } else if (status.state === "loading_model" || status.state === "starting") {
      this.statusEl.setText("검색 모델을 로드하고 있습니다…");
    } else if (status.state === "error") {
      this.statusEl.setText(status.error || "검색 서비스를 사용할 수 없습니다.");
      this.statusEl.addClass("vault-search-error");
    } else if (status.state === "stopped") {
      this.statusEl.setText("검색 서비스가 중지되어 있습니다.");
    } else if (status.state === "ready_no_index" && this.owner.isMobileMode) {
      this.statusEl.setText(
        status.device === "seek-bridge"
          ? "Seek 인덱스가 아직 비어 있습니다. Seek에서 인덱스를 구축하거나 동기화해 주세요."
          : "모바일 인덱스가 아직 동기화되지 않았습니다. 데스크톱에서 모바일 스냅샷 내보내기를 켜고 동기화해 주세요.",
      );
      this.statusEl.addClass("vault-search-error");
    } else if (
      status.state === "ready" &&
      this.owner.isMobileMode &&
      status.device === "lexical-only"
    ) {
      this.statusEl.setText(
        "키워드 전용 모드 (Gemini API 키를 설정하면 시맨틱 하이브리드 검색이 활성화됩니다)",
      );
    } else {
      this.statusEl.setText("");
    }
  }
}
