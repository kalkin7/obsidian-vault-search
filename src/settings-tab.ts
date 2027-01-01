import { Notice, PluginSettingTab, Setting } from "obsidian";
import type VaultSearchPlugin from "./main";
import {
  DEFAULT_MOBILE_SNAPSHOT_FOLDER,
  GEMINI_EMBEDDING_DEFAULT_DIM,
  GEMINI_EMBEDDING_DEFAULT_MODEL,
  LLM_PROVIDER_DEFAULTS,
  MODEL_PROFILES,
  reasoningEffortLevels,
} from "./constants";
import { defaultLoadPolicy, isAutoPython } from "./settings";
import {
  agentIntegrationNotice,
  wrapperInstallNotice,
} from "./agent-integration";
import type { AgentIntegrationStatus } from "./agent-integration";
import { validateGeminiApiKey, validateProviderApiKey } from "./llm-secrets";
import type {
  BackendStatus,
  LLMProviderId,
  MobileExportStatus,
  VaultSearchSettings,
} from "./types";
import { chooseProviderModel } from "./model-catalog";
import { renderApiAgentSettings } from "./api-agent-settings";
import { renderMcpSettings } from "./mcp-settings";
import { renderSkillSettings } from "./skill-settings";

type SettingsTabId = "general" | "answer" | "agent" | "search";

type StatusTone = "good" | "mid" | "accent" | "bad";

export class VaultSearchSettingTab extends PluginSettingTab {
  private activeTab: SettingsTabId = "general";
  private providerModelSelections: Partial<Record<LLMProviderId, string>> = {};
  private modelSelectionOpSeq = 0;
  private latestModelSelectionOp: Partial<Record<LLMProviderId, number>> = {};
  private favoriteOpSeq = 0;
  private latestFavoriteOp: Record<string, number> = {};
  /** Status card created by display(); updated in place on backend events so
   *  the tab never re-renders (which would reset the scroll position) while
   *  the user is editing settings. */
  private statusEls: {
    root: HTMLElement;
    dot: HTMLElement;
    label: HTMLElement;
    files: HTMLElement;
    chunks: HTMLElement;
    extra: HTMLElement;
    warn: HTMLElement;
  } | null = null;
  private mobileExportEls: {
    root: HTMLElement;
    dot: HTMLElement;
    label: HTMLElement;
    progressWrap: HTMLElement;
    progressFill: HTMLElement;
    progressText: HTMLElement;
    detail: HTMLElement;
    warn: HTMLElement;
    syncBtn?: { setDisabled(disabled: boolean): unknown };
    compactBtn?: { setDisabled(disabled: boolean): unknown };
  } | null = null;
  private mobileExportPollTimer: ReturnType<typeof setInterval> | null = null;
  private mobileExportPollInFlight = false;

  constructor(private readonly owner: VaultSearchPlugin) {
    super(owner.app, owner);
  }

  hide(): void {
    this.stopMobileExportPolling();
  }

  /** Refresh only the status card (no full re-render). */
  updateBackendStatus(status: BackendStatus): void {
    const els = this.statusEls;
    if (!els || !els.root.isConnected) return;
    this.paintStatus(status);
  }

  /** Refresh only the Gemini mobile export status card (no full re-render). */
  updateMobileExportStatus(status: MobileExportStatus): void {
    const els = this.mobileExportEls;
    if (!els || els.root.isConnected === false) {
      this.stopMobileExportPolling();
      return;
    }
    this.paintMobileExportStatus(status);
    this.syncMobileExportPolling(status);
  }

  display(): void {
    this.stopMobileExportPolling();
    this.mobileExportEls = null;
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("vault-search-settings");

    const tabs = containerEl.createDiv({ cls: "vault-search-settings-tabs" });
    const panels = {
      general: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
      answer: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
      agent: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
      search: containerEl.createDiv({ cls: "vault-search-settings-panel" }),
    } satisfies Record<SettingsTabId, HTMLElement>;
    const labels: Record<SettingsTabId, string> = {
      general: "일반",
      answer: "AI 답변",
      agent: "API 에이전트",
      search: "검색·런타임",
    };
    const buttons = new Map<SettingsTabId, HTMLButtonElement>();
    const updateActive = () => {
      for (const tab of Object.keys(panels) as SettingsTabId[]) {
        panels[tab].toggleClass("is-active", tab === this.activeTab);
        buttons.get(tab)?.toggleClass("is-active", tab === this.activeTab);
      }
    };
    for (const tab of Object.keys(labels) as SettingsTabId[]) {
      const button = tabs.createEl("button", {
        text: labels[tab],
        cls: "vault-search-settings-tab",
        attr: { type: "button" },
      });
      button.addEventListener("click", () => {
        this.activeTab = tab;
        updateActive();
      });
      buttons.set(tab, button);
    }

    this.renderGeneral(panels.general);
    this.renderAnswer(panels.answer);
    this.renderAgent(panels.agent);
    this.renderSearch(panels.search);
    updateActive();
  }

  private renderGeneral(parent: HTMLElement): void {
    const status = this.owner.backend?.status || { state: "stopped" as const };
    if (this.owner.isMobileMode) {
      this.renderMobileGeneral(parent, status);
      return;
    }
    this.heading(parent, "인덱스");
    this.renderStatusCard(parent, status);

    new Setting(parent)
      .setName("전체 재구축")
      .setDesc("인덱스를 처음부터 다시 만듭니다.")
      .addButton((button) =>
        button
          .setButtonText("재구축...")
          .setWarning()
          .onClick(() => {
            void this.owner
              .rebuildAll()
              .catch((error) => this.showError(error));
          }),
      );

    new Setting(parent)
      .setName("서비스 제어")
      .setDesc(
        "설정 변경은 입력 후 자동으로 저장·적용됩니다 (약 1초). 모델은 이 볼트에서만 상주합니다.",
      )
      .addButton((button) =>
        button.setButtonText("시작").onClick(async () => {
          try {
            await this.owner.startBackend();
          } catch (error) {
            this.showError(error);
          }
        }),
      )
      .addButton((button) =>
        button.setButtonText("중지").onClick(() => {
          void this.owner.stopBackend().catch((error) => this.showError(error));
        }),
      );

    new Setting(parent)
      .setName("인덱스 관리")
      .setDesc("범위를 확인하거나 벡터만 다시 만듭니다.")
      .addButton((button) =>
        button.setButtonText("범위 미리보기").onClick(async () => {
          try {
            const result = await this.owner.previewScope();
            new Notice(`검색 대상: ${result.count}개 파일`);
          } catch (error) {
            this.showError(error);
          }
        }),
      )
      .addButton((button) =>
        button.setButtonText("정밀 대조").onClick(async () => {
          try {
            await this.owner.reconcile("strict");
          } catch (error) {
            this.showError(error);
          }
        }),
      )
      .addButton((button) =>
        button.setButtonText("벡터 재구축").onClick(async () => {
          try {
            await this.owner.rebuildVectors();
          } catch (error) {
            this.showError(error);
          }
        }),
      );

    const install = this.owner.backendInstall;
    const backendStateText = install.expected
      ? install.installed
        ? install.version === install.expected
          ? `설치됨 (v${install.version}, 최신)`
          : `설치됨 (v${install.version}) — 플러그인 v${install.expected}와 불일치`
        : "미설치"
      : "확인 중…";
    new Setting(parent)
      .setName("Python 백엔드")
      .setDesc(
        `현재 상태: ${backendStateText}. BRAT 설치는 main.js/manifest/styles.css만 넣으므로, 백엔드는 GitHub 릴리스에서 자동으로 받습니다. 이 버튼으로 다시 받거나 버전을 맞춥니다.`,
      )
      .addButton((button) =>
        button.setButtonText("백엔드 설치/복구").onClick(async () => {
          try {
            await this.owner.provisionBackend();
          } catch (error) {
            this.showError(error);
          }
        }),
      );

    this.renderMobileExportSection(parent);
  }

  private renderMobileGeneral(parent: HTMLElement, status: BackendStatus): void {
    const draft = this.owner.draftSettings;
    this.heading(parent, "모바일 검색 인덱스");
    this.renderStatusCard(parent, status);

    const mobileInfo = this.owner.getMobileBackendInfo?.() ?? null;
    const seekReason = mobileInfo?.seekReason ?? "missing";
    const seekReady = seekReason === "ready";
    const effectiveEngine: "seek" | "snapshot" =
      draft.mobileSearchBackend === "seek"
        ? "seek"
        : draft.mobileSearchBackend === "snapshot"
          ? "snapshot"
          : seekReady
            ? "seek"
            : "snapshot";

    new Setting(parent)
      .setName("모바일 검색 엔진")
      .setDesc(
        "자동 모드는 Seek 플러그인(searchForApi 지원)이 설치되어 있으면 온디바이스 Seek 인덱스를 사용하고, 없으면 모바일 스냅샷으로 폴백합니다.",
      )
      .addDropdown((dropdown) => {
        dropdown
          .addOption("auto", "자동 (Seek 우선, 없으면 스냅샷)")
          .addOption("seek", "Seek 플러그인 (온디바이스 · API 불필요)")
          .addOption("snapshot", "모바일 스냅샷 (Gemini / 키워드)")
          .setValue(draft.mobileSearchBackend || "auto")
          .onChange((value) => {
            draft.mobileSearchBackend = value as typeof draft.mobileSearchBackend;
            this.display();
          });
      });

    if (effectiveEngine === "seek") {
      if (seekReady) {
        new Setting(parent)
          .setName("Seek 브리지 활성")
          .setDesc(
            "Seek 플러그인의 온디바이스 인덱스를 직접 사용합니다. Gemini API 키나 데스크톱 스냅샷 내보내기가 필요하지 않으며, AI 답변 에이전트(vault_search·vault_read·vault_grep)가 그대로 동작합니다.",
          )
          .addButton((button) =>
            button
              .setButtonText("Seek 상태 새로고침")
              .setCta()
              .onClick(async () => {
                button.setDisabled(true);
                try {
                  await this.owner.reloadMobileSnapshot();
                  new Notice("Seek 인덱스 상태를 새로고침했습니다.");
                  this.display();
                } catch (error) {
                  this.showError(error);
                } finally {
                  button.setDisabled(false);
                }
              }),
          );
      } else {
        const reasonMsg =
          seekReason === "unsupported_version"
            ? "설치된 Seek 플러그인이 searchForApi를 지원하지 않습니다. 최신 Obsidian-Seek-knotes 빌드로 업데이트하거나, 검색 엔진을 '자동'/'모바일 스냅샷'으로 변경해 주세요."
            : "Seek 플러그인이 설치되어 있지 않거나 비활성화되어 있습니다. Seek를 활성화하거나, 검색 엔진을 '자동'/'모바일 스냅샷'으로 변경해 주세요.";
        parent.createEl("div", {
          cls: "vault-search-inline-warn is-visible",
          text: reasonMsg,
        });
      }
      return;
    }

    const hasGemini = Boolean(this.owner.getGeminiApiKey?.());
    new Setting(parent)
      .setName("검색 모드")
      .setDesc(
        hasGemini
          ? "Gemini API 키가 설정되어 키워드 + 시맨틱 하이브리드 검색이 활성화되어 있습니다."
          : "Gemini API 키가 없어 키워드 전용 모드로 동작합니다. 키를 입력하면 시맨틱 검색이 켜집니다.",
      );

    new Setting(parent)
      .setName("스냅샷 폴더")
      .setDesc(
        "데스크톱에서 내보낸 모바일 인덱스가 동기화되는 볼트 상대 경로입니다 (Remotely Save 호환, 숨김 폴더 사용 안 함).",
      )
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_MOBILE_SNAPSHOT_FOLDER)
          .setValue(draft.mobileSnapshotFolder)
          .onChange((value) => {
            draft.mobileSnapshotFolder =
              value.trim() || DEFAULT_MOBILE_SNAPSHOT_FOLDER;
          }),
      );

    new Setting(parent)
      .setName("인덱스 새로고침")
      .setDesc("동기화된 최신 Base/Delta 스냅샷을 메모리로 다시 불러옵니다.")
      .addButton((button) =>
        button
          .setButtonText("인덱스 다시 불러오기")
          .setCta()
          .onClick(async () => {
            button.setDisabled(true);
            try {
              await this.owner.reloadMobileSnapshot();
              new Notice("모바일 검색 인덱스를 다시 불러왔습니다.");
              this.display();
            } catch (error) {
              this.showError(error);
            } finally {
              button.setDisabled(false);
            }
          }),
      );

    this.renderGeminiKeySetting(parent);
  }

  private renderMobileExportSection(parent: HTMLElement): void {
    const draft = this.owner.draftSettings;
    this.heading(parent, "모바일 통합 패키지 (knotes-mobile/1 · Gemini)");

    new Setting(parent)
      .setName("모바일 패키지 자동 내보내기")
      .setDesc(
        "활성화하면 노트 변경 시 단일 knotes-mobile/1 패키지(9_System/knotes-mobile)를 Gemini 임베딩 API 캐시와 함께 자동 갱신합니다. Obsidian 모바일 앱과 knotes-dashboard PWA가 동일한 패키지를 공유합니다.",
      )
      .addToggle((toggle) =>
        toggle.setValue(draft.mobileExportEnabled).onChange((value) => {
          draft.mobileExportEnabled = value;
          this.display();
        }),
      );

    this.renderGeminiKeySetting(parent);

    new Setting(parent)
      .setName("패키지 저장 폴더")
      .setDesc(
        "Obsidian 모바일 앱과 knotes-dashboard PWA가 함께 읽는 통합 knotes-mobile/1 패키지 경로입니다 (기본: 9_System/knotes-mobile).",
      )
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_MOBILE_SNAPSHOT_FOLDER)
          .setValue(draft.mobileSnapshotFolder)
          .onChange((value) => {
            draft.mobileSnapshotFolder =
              value.trim() || DEFAULT_MOBILE_SNAPSHOT_FOLDER;
          }),
      );

    new Setting(parent)
      .setName("임베딩 모델 / 차원")
      .setDesc("모바일 시맨틱 검색과 동일한 모델·차원을 사용합니다.")
      .addText((text) =>
        text
          .setPlaceholder(GEMINI_EMBEDDING_DEFAULT_MODEL)
          .setValue(draft.mobileEmbeddingModel)
          .onChange((value) => {
            draft.mobileEmbeddingModel =
              value.trim() || GEMINI_EMBEDDING_DEFAULT_MODEL;
          }),
      )
      .addText((text) =>
        text
          .setPlaceholder(String(GEMINI_EMBEDDING_DEFAULT_DIM))
          .setValue(String(draft.mobileEmbeddingDim))
          .onChange((value) => {
            draft.mobileEmbeddingDim = this.positiveNumber(
              value,
              GEMINI_EMBEDDING_DEFAULT_DIM,
            );
          }),
      );

    const card = parent.createDiv({ cls: "vault-search-mobile-status-card" });
    const head = card.createDiv({ cls: "vault-search-mobile-status-head" });
    const dot = head.createEl("span", { cls: "vault-search-dot vault-search-dot-mid" });
    const label = head.createEl("span", {
      cls: "vault-search-status-label",
      text: "상태 확인 중…",
    });
    const progressWrap = card.createDiv({
      cls: "vault-search-mobile-progress-wrap",
    });
    const progressTrack = progressWrap.createDiv({
      cls: "vault-search-mobile-progress-track",
    });
    const progressFill = progressTrack.createDiv({
      cls: "vault-search-mobile-progress-fill",
    });
    const progressText = progressWrap.createDiv({
      cls: "vault-search-mobile-progress-text",
    });
    const detail = card.createDiv({
      cls: "vault-search-mobile-status-detail",
      text: "상태 확인 중…",
    });
    const warn = card.createDiv({ cls: "vault-search-inline-warn" });

    this.mobileExportEls = {
      root: card,
      dot,
      label,
      progressWrap,
      progressFill,
      progressText,
      detail,
      warn,
    };

    const formatSize = (bytes?: number) =>
      bytes && bytes > 0 ? ` · ${(bytes / (1024 * 1024)).toFixed(1)} MB` : "";

    const runManualExport = async (forceCompact: boolean) => {
      const base = this.owner.lastMobileExportStatus;
      this.updateMobileExportStatus({
        enabled: draft.mobileExportEnabled,
        state: "exporting",
        folder: draft.mobileSnapshotFolder,
        exported_folder: base?.exported_folder ?? null,
        embedding_model: draft.mobileEmbeddingModel,
        embedding_dim: draft.mobileEmbeddingDim,
        base_generation: base?.base_generation ?? null,
        delta_generation: base?.delta_generation ?? null,
        file_count: base?.file_count ?? 0,
        chunk_count: base?.chunk_count ?? 0,
        delta_chunk_count: base?.delta_chunk_count ?? 0,
        total_bytes: base?.total_bytes ?? 0,
        last_exported_at: base?.last_exported_at ?? null,
        last_error: null,
        has_api_key: base?.has_api_key ?? Boolean(this.owner.getGeminiApiKey?.()),
        progress_stage: "reading_db",
        progress_done: 0,
        progress_total: 0,
        cached_count: 0,
      });
      this.startMobileExportPolling();
      try {
        const info = await this.owner.exportMobileSnapshot(forceCompact);
        this.stopMobileExportPolling();
        this.updateMobileExportStatus(info);
        const prefix = forceCompact
          ? "모바일 Base 스냅샷 재생성 완료"
          : "모바일 스냅샷 동기화 완료";
        new Notice(
          `${prefix}: 파일 ${Number(info.file_count ?? 0).toLocaleString()}개, 청크 ${Number(info.chunk_count ?? 0).toLocaleString()}개${formatSize(info.total_bytes)}`,
          8000,
        );
      } catch (error) {
        this.stopMobileExportPolling();
        new Notice(
          `Vault Search 오류: ${error instanceof Error ? error.message : String(error)}`,
          8000,
        );
        void this.refreshMobileExportStatus();
      }
    };

    new Setting(parent)
      .setName("수동 동기화 / 복구")
      .setDesc("평소에는 자동으로 갱신됩니다. 즉시 동기화하거나 Base 스냅샷을 새로 압축할 때만 사용하세요.")
      .addButton((button) => {
        if (this.mobileExportEls) this.mobileExportEls.syncBtn = button;
        button.setButtonText("지금 동기화").onClick(() => runManualExport(false));
      })
      .addButton((button) => {
        if (this.mobileExportEls) this.mobileExportEls.compactBtn = button;
        button
          .setButtonText("전체 다시 내보내기")
          .onClick(() => runManualExport(true));
      });

    const cached = this.owner.lastMobileExportStatus;
    if (cached) {
      this.paintMobileExportStatus(cached);
      this.syncMobileExportPolling(cached);
    }

    if (typeof this.owner.getMobileExportStatus === "function") {
      void this.refreshMobileExportStatus();
    } else {
      label.setText("백엔드 대기 중");
      detail.setText("백엔드 실행 시 표시됩니다.");
    }
  }

  private async refreshMobileExportStatus(): Promise<void> {
    if (typeof this.owner.getMobileExportStatus !== "function") return;
    if (this.mobileExportPollInFlight) return;
    this.mobileExportPollInFlight = true;
    try {
      const info = await this.owner.getMobileExportStatus();
      const els = this.mobileExportEls;
      if (!els || els.root.isConnected === false) {
        this.stopMobileExportPolling();
        return;
      }
      this.paintMobileExportStatus(info);
      this.syncMobileExportPolling(info);
    } catch {
      const els = this.mobileExportEls;
      if (!els || els.root.isConnected === false) {
        this.stopMobileExportPolling();
        return;
      }
      els.dot.className = "vault-search-dot vault-search-dot-mid";
      els.label.setText("백엔드 대기 중");
      els.progressWrap.toggleClass("is-visible", false);
      els.detail.setText("백엔드 실행 시 표시됩니다.");
      els.syncBtn?.setDisabled(false);
      els.compactBtn?.setDisabled(false);
      this.stopMobileExportPolling();
    } finally {
      this.mobileExportPollInFlight = false;
    }
  }

  private syncMobileExportPolling(info: MobileExportStatus): void {
    const active = info.state === "scheduled" || info.state === "exporting";
    if (active && typeof this.owner.getMobileExportStatus === "function") {
      this.startMobileExportPolling();
    } else {
      this.stopMobileExportPolling();
    }
  }

  private startMobileExportPolling(): void {
    if (this.mobileExportPollTimer !== null) return;
    if (typeof this.owner.getMobileExportStatus !== "function") return;
    this.mobileExportPollTimer = setInterval(() => {
      const els = this.mobileExportEls;
      if (!els || els.root.isConnected === false) {
        this.stopMobileExportPolling();
        return;
      }
      void this.refreshMobileExportStatus();
    }, 1500);
  }

  private stopMobileExportPolling(): void {
    if (this.mobileExportPollTimer !== null) {
      clearInterval(this.mobileExportPollTimer);
      this.mobileExportPollTimer = null;
    }
  }

  private paintMobileExportStatus(info: MobileExportStatus): void {
    const els = this.mobileExportEls;
    if (!els) return;

    let tone: StatusTone = "mid";
    let label = "내보내기 전";
    if (info.state === "scheduled") {
      tone = "accent";
      label = "자동 내보내기 대기 중…";
    } else if (info.state === "exporting") {
      tone = "accent";
      if (info.progress_stage === "reading_db") {
        label = "로컬 인덱스 읽는 중…";
      } else if (info.progress_stage === "embedding") {
        label = "Gemini 임베딩 중…";
      } else if (info.progress_stage === "writing_snapshot") {
        label = "스냅샷 파일 저장 중…";
      } else {
        label = "모바일 스냅샷 내보내는 중…";
      }
    } else if (info.state === "error") {
      tone = "bad";
      label = "오류";
    } else if (!info.enabled) {
      tone = "mid";
      label = "비활성화됨";
    } else if (info.state === "ready") {
      tone = "good";
      label = "최신 (내보내기 완료)";
    } else if (!info.has_api_key) {
      tone = "mid";
      label = "Gemini API 키 필요";
    }

    els.dot.className = `vault-search-dot vault-search-dot-${tone}`;
    els.label.setText(label);

    const showProgress =
      info.state === "exporting" || info.state === "scheduled";
    els.progressWrap.toggleClass("is-visible", showProgress);

    const fillStyle = (els.progressFill as HTMLElement & {
      style?: { width: string };
    }).style;

    if (info.state === "exporting") {
      const total = Number(info.progress_total ?? 0);
      const done = Number(info.progress_done ?? 0);
      const cached = Number(info.cached_count ?? 0);
      if (info.progress_stage === "embedding" && total > 0) {
        const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
        els.progressFill.removeClass("is-indeterminate");
        if (fillStyle) fillStyle.width = `${pct}%`;
        els.progressFill.setAttribute?.("data-pct", String(pct));
        const cacheNote =
          cached > 0 ? ` · 캐시 ${cached.toLocaleString()}개 재사용` : "";
        els.progressText.setText(
          `${done.toLocaleString()} / ${total.toLocaleString()} 청크 (${pct}%)${cacheNote}`,
        );
      } else if (info.progress_stage === "writing_snapshot") {
        els.progressFill.removeClass("is-indeterminate");
        if (fillStyle) fillStyle.width = "100%";
        els.progressFill.setAttribute?.("data-pct", "100");
        els.progressText.setText("압축 및 분할 저장 중 (파일당 3.9 MB 이하)…");
      } else {
        els.progressFill.addClass("is-indeterminate");
        if (fillStyle) fillStyle.width = "";
        els.progressFill.setAttribute?.("data-pct", "");
        els.progressText.setText("로컬 검색 DB에서 청크를 읽는 중…");
      }
    } else if (info.state === "scheduled") {
      els.progressFill.addClass("is-indeterminate");
      if (fillStyle) fillStyle.width = "";
      els.progressFill.setAttribute?.("data-pct", "");
      if (
        typeof info.scheduled_for === "number" &&
        Number.isFinite(info.scheduled_for)
      ) {
        const remaining = Math.max(
          0,
          Math.ceil(info.scheduled_for - Date.now() / 1000),
        );
        els.progressText.setText(
          remaining > 0
            ? `약 ${remaining}초 후 자동 내보내기 시작 · '지금 동기화'로 즉시 실행 가능`
            : "곧 자동 내보내기 시작 · '지금 동기화'로 즉시 실행 가능",
        );
      } else {
        els.progressText.setText(
          "곧 자동 내보내기 시작 · '지금 동기화'로 즉시 실행 가능",
        );
      }
    } else {
      els.progressFill.removeClass("is-indeterminate");
      els.progressText.setText("");
    }

    const sizePart =
      info.total_bytes && info.total_bytes > 0
        ? ` · ${(info.total_bytes / (1024 * 1024)).toFixed(1)} MB`
        : "";
    const stamp = this.formatUpdatedAt(info.last_exported_at);
    const displayFolder =
      info.exported_folder ||
      info.folder ||
      this.owner.draftSettings.mobileSnapshotFolder;
    const fileCount = Number(info.file_count ?? 0);
    const chunkCount = Number(info.chunk_count ?? 0);
    const deltaChunkCount = Number(info.delta_chunk_count ?? 0);
    els.detail.setText(
      `파일 ${fileCount.toLocaleString()}개 · 청크 ${chunkCount.toLocaleString()}개 (delta ${deltaChunkCount.toLocaleString()}개)${sizePart}\n` +
        `저장 폴더: ${displayFolder} · Gemini 키: ${info.has_api_key ? "설정됨" : "없음"} · 마지막 내보내기: ${stamp}`,
    );

    const warnings: string[] = [];
    if (info.last_error) warnings.push(`오류: ${info.last_error}`);
    if (
      info.exported_folder &&
      info.folder &&
      info.exported_folder !== info.folder
    ) {
      warnings.push(
        `안내: 설정 폴더(${info.folder})와 마지막 내보내기 폴더(${info.exported_folder})가 다릅니다. 곧 새 폴더로 내보내거나 '지금 동기화'를 실행하세요.`,
      );
    }
    if (info.enabled && !info.has_api_key) {
      warnings.push(
        "안내: Gemini API 키를 저장해야 자동 내보내기가 실행됩니다.",
      );
    }
    els.warn.setText(warnings.join("\n"));
    els.warn.toggleClass("is-visible", warnings.length > 0);

    const exporting = info.state === "exporting";
    els.syncBtn?.setDisabled(exporting);
    els.compactBtn?.setDisabled(exporting);
  }

  private renderGeminiKeySetting(parent: HTMLElement): void {
    const savedGeminiKey = this.owner.getGeminiApiKey?.() ?? "";
    let inputEl: HTMLInputElement | null = null;
    new Setting(parent)
      .setName("Gemini API 키 (임베딩 전용)")
      .setDesc(
        savedGeminiKey
          ? "Obsidian 보안 저장소에 저장됨. 기기 간 동기화되지 않으므로 데스크톱과 모바일에 각각 입력해 주세요."
          : "x-goog-api-key 헤더로만 전송되며 data.json이나 볼트 파일에 기록되지 않습니다.",
      )
      .addText((text) => {
        text.inputEl.type = "password";
        text.setPlaceholder(
          savedGeminiKey ? "저장된 키를 교체하려면 입력" : "GEMINI_API_KEY 입력",
        );
        inputEl = text.inputEl;
        return text;
      })
      .addButton((button) =>
        button.setButtonText("테스트").onClick(async () => {
          const key = inputEl?.value.trim() || savedGeminiKey || "";
          if (!key) {
            new Notice("저장된 Gemini API 키가 없습니다.");
            return;
          }
          button.setDisabled(true);
          try {
            const probe = await validateGeminiApiKey(
              key,
              this.owner.draftSettings.mobileEmbeddingModel,
              this.owner.draftSettings.mobileEmbeddingDim,
            );
            if (probe.status === "valid") {
              new Notice("Gemini API 키 확인 완료: 정상 동작합니다.");
            } else if (probe.status === "invalid") {
              new Notice(`Gemini API 키 거부됨: ${probe.detail}`, 8000);
            } else {
              new Notice(
                `Gemini API 키 확인 보류 (${probe.status}): ${probe.detail}`,
                8000,
              );
            }
          } finally {
            button.setDisabled(false);
          }
        }),
      )
      .addButton((button) =>
        button
          .setButtonText("저장")
          .setCta()
          .onClick(async () => {
            const value = inputEl?.value.trim() || "";
            if (!value) {
              new Notice("저장할 Gemini API 키를 입력해 주세요.");
              return;
            }
            button.setDisabled(true);
            try {
              await this.owner.saveGeminiApiKey(value);
              new Notice("Gemini API 키를 보안 저장소에 저장했습니다.");
              this.display();
            } catch (error) {
              this.showError(error);
            } finally {
              button.setDisabled(false);
            }
          }),
      )
      .addButton((button) =>
        button.setButtonText("삭제").onClick(async () => {
          if (!savedGeminiKey) return;
          button.setDisabled(true);
          try {
            await this.owner.saveGeminiApiKey("");
            new Notice("Gemini API 키를 삭제했습니다.");
            this.display();
          } catch (error) {
            this.showError(error);
          } finally {
            button.setDisabled(false);
          }
        }),
      );
  }

  private renderAnswer(parent: HTMLElement): void {
    const draft = this.owner.draftSettings;
    this.heading(parent, "AI Vault 답변");

    new Setting(parent)
      .setName("답변 provider")
      .setDesc(
        "검색 근거만 provider에 전달합니다. API key는 플러그인에 저장하지 않고 sidecar가 환경변수에서 읽습니다.",
      )
      .addDropdown((dropdown) => {
        for (const [id, provider] of Object.entries(LLM_PROVIDER_DEFAULTS))
          dropdown.addOption(id, provider.name);
        dropdown.setValue(draft.answerProvider).onChange((value) => {
          const previousProvider = draft.answerProvider;
          this.providerModelSelections[previousProvider] = draft.answerModel;
          draft.answerProvider = value as typeof draft.answerProvider;
          // No presumptuous default: only a previously remembered selection
          // (or nothing) carries over when switching providers.
          draft.answerModel = chooseProviderModel(
            this.owner.getProviderModels(draft.answerProvider),
            this.providerModelSelections[draft.answerProvider],
            "",
          );
          this.providerModelSelections[draft.answerProvider] =
            draft.answerModel;
          if (
            draft.answerReasoningEffort !== "auto" &&
            !reasoningEffortLevels(
              draft.answerProvider,
              draft.answerModel,
            ).includes(draft.answerReasoningEffort)
          ) {
            draft.answerReasoningEffort = "auto";
          }
          this.display();
        });
      });
    const answerProvider = LLM_PROVIDER_DEFAULTS[draft.answerProvider];
    const savedApiKey = this.owner.getProviderApiKey(draft.answerProvider);
    let apiKeyInput: HTMLInputElement | null = null;
    new Setting(parent)
      .setName(`API 키 (${answerProvider.name})`)
      .setDesc(
        savedApiKey
          ? "Obsidian 보안 저장소에 저장됨. 테스트로 유효성을 확인할 수 있습니다."
          : "Obsidian 보안 저장소에 저장합니다",
      )
      .addText((text) => {
        text.inputEl.type = "password";
        text.setPlaceholder(
          savedApiKey
            ? "저장된 키를 교체하려면 입력"
            : `${answerProvider.env} 입력`,
        );
        apiKeyInput = text.inputEl;
        return text;
      })
      .addButton((button) =>
        button.setButtonText("테스트").onClick(async () => {
          const targetProvider = draft.answerProvider;
          const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
          const key = apiKeyInput?.value.trim() || savedApiKey || "";
          if (!key) {
            new Notice("저장된 키가 없습니다.");
            return;
          }
          button.setDisabled(true);
          try {
            const probe = await validateProviderApiKey(targetProvider, key);
            let message: string;
            if (probe.status === "valid") {
              message = `${targetProviderInfo.name} 키가 유효합니다.`;
            } else if (probe.status === "invalid") {
              message = `${targetProviderInfo.name}가 이 키를 거부했습니다. 키를 다시 확인해 주세요.`;
            } else if (probe.status === "rejected") {
              message = `${targetProviderInfo.name} 게이트웨이가 요청을 거부했습니다: ${probe.detail}. 키 자체는 유효할 수 있습니다(모델/리전/세션 설정 확인). 저장은 가능합니다.`;
            } else {
              message = `${targetProviderInfo.name} 키 인증을 확인할 수 없습니다 (네트워크/provider 상태). 저장은 가능합니다.`;
            }
            new Notice(message, 8000);
          } catch (error) {
            this.showError(error);
          } finally {
            button.setDisabled(false);
          }
        }),
      )
      .addButton((button) =>
        button
          .setButtonText("저장")
          .setCta()
          .onClick(async () => {
            const targetProvider = draft.answerProvider;
            const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
            const value = apiKeyInput?.value.trim() || "";
            if (!value) {
              new Notice("저장할 API 키를 입력해 주세요.");
              return;
            }
            try {
              await this.owner.saveProviderApiKey(targetProvider, value);
              new Notice(`${targetProviderInfo.name} API 키를 저장했습니다.`);
              this.display();
            } catch (error) {
              this.showError(error);
            }
          }),
      )
      .addButton((button) =>
        button.setButtonText("삭제").onClick(async () => {
          const targetProvider = draft.answerProvider;
          const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
          try {
            await this.owner.saveProviderApiKey(targetProvider, "");
            new Notice(`${targetProviderInfo.name} API 키를 삭제했습니다.`);
            this.display();
          } catch (error) {
            this.showError(error);
          }
        }),
      );
    const fetchedModels = this.owner.getProviderModels(draft.answerProvider);
    let modelOptions = fetchedModels;
    if (draft.answerModel && !modelOptions.includes(draft.answerModel)) {
      // Keep the stored current model visible even when it is not in the
      // fetched list (e.g. a snapshot the dated filter removed), so it can
      // still be selected or favorited.
      modelOptions = [draft.answerModel, ...modelOptions];
    }
    const favorites = Array.isArray(draft.favoriteAnswerModels)
      ? [...draft.favoriteAnswerModels]
      : [];
    const modelSetting = new Setting(parent)
      .setName("답변 모델")
      .setDesc(
        fetchedModels.length
          ? `${fetchedModels.length}개 모델을 확인했습니다. 모델을 클릭해 선택하고, ★로 즐겨찾기를 지정하세요. 즐겨찾기 모델은 모든 provider에서 모아져 AI Vault Search 패널의 모델 선택에 표시됩니다.`
          : `먼저 모델 최신화를 눌러 선택지를 가져오세요. 선택하기 전에는 모델이 지정되지 않습니다.`,
      )
      .setClass("vault-search-model-setting");
    const modelList = modelSetting.controlEl.createDiv({
      cls: "vault-search-model-list",
    });
    const renderModelList = () => {
      modelList.empty();
      if (!modelOptions.length) {
        modelList.createEl("div", {
          cls: "vault-search-model-empty",
          text: "선택된 모델이 없습니다. 위 목록에서 모델을 선택하세요.",
        });
      }
      for (const model of modelOptions) {
        const row = modelList.createDiv({ cls: "vault-search-model-row" });
        row.toggleClass("is-selected", model === draft.answerModel);
        const name = row.createEl("button", {
          cls: "vault-search-model-name",
          text: model,
          attr: { type: "button", title: model },
        });
        name.addEventListener("click", async () => {
          name.disabled = true;
          const targetProvider = draft.answerProvider;
          const targetModel = model;
          const prevModel = draft.answerModel;
          const prevSelection = this.providerModelSelections[targetProvider];
          const opId = ++this.modelSelectionOpSeq;
          this.latestModelSelectionOp[targetProvider] = opId;

          draft.answerModel = targetModel;
          this.providerModelSelections[targetProvider] = targetModel;
          renderModelList();
          try {
            await this.owner.setAnswerModel(targetProvider, targetModel, {
              notify: false,
            });
          } catch (error) {
            const isLatest =
              this.latestModelSelectionOp[targetProvider] === opId;
            const matchesDraft =
              draft.answerProvider === targetProvider &&
              draft.answerModel === targetModel;
            const matchesSelection =
              this.providerModelSelections[targetProvider] === targetModel;

            if (isLatest && matchesDraft && matchesSelection) {
              draft.answerModel = prevModel;
              this.providerModelSelections[targetProvider] = prevSelection;
              renderModelList();
            } else if (isLatest && matchesSelection) {
              this.providerModelSelections[targetProvider] = prevSelection;
            }
            this.showError(error);
          }
        });
        if (model === draft.answerModel && !fetchedModels.includes(model)) {
          row.createEl("span", {
            cls: "vault-search-model-current",
            text: "(현재 설정)",
          });
        }
        const starred = favorites.some(
          (favorite) =>
            favorite.provider === draft.answerProvider &&
            favorite.model === model,
        );
        const star = row.createEl("button", {
          cls: "vault-search-model-star",
          text: starred ? "★" : "☆",
          attr: {
            type: "button",
            "aria-label": starred ? "즐겨찾기에서 제거" : "즐겨찾기로 지정",
            title: starred ? "즐겨찾기에서 제거" : "즐겨찾기로 지정",
          },
        });
        star.toggleClass("is-favorite", starred);
        star.addEventListener("click", async () => {
          star.disabled = true;
          const targetProvider = draft.answerProvider;
          const targetModel = model;
          const opKey = `${targetProvider}::${targetModel}`;
          const opId = ++this.favoriteOpSeq;
          this.latestFavoriteOp[opKey] = opId;

          const prevFavorites = Array.isArray(draft.favoriteAnswerModels)
            ? draft.favoriteAnswerModels.map((f) => ({ ...f }))
            : [];
          const exists = prevFavorites.some(
            (f) => f.provider === targetProvider && f.model === targetModel,
          );
          const desiredFavorite = !exists;
          const optimisticFavorites = desiredFavorite
            ? [
                ...prevFavorites,
                { provider: targetProvider, model: targetModel },
              ]
            : prevFavorites.filter(
                (f) =>
                  !(f.provider === targetProvider && f.model === targetModel),
              );

          draft.favoriteAnswerModels = optimisticFavorites.map((f) => ({
            ...f,
          }));
          favorites.length = 0;
          favorites.push(...optimisticFavorites.map((f) => ({ ...f })));
          renderModelList();
          try {
            await this.owner.toggleFavoriteModel(
              targetProvider,
              targetModel,
              desiredFavorite,
            );
            const isLatest = this.latestFavoriteOp[opKey] === opId;
            if (isLatest) {
              const latestSaved = Array.isArray(
                this.owner.settings.favoriteAnswerModels,
              )
                ? this.owner.settings.favoriteAnswerModels.map((f) => ({
                    ...f,
                  }))
                : [];
              draft.favoriteAnswerModels = latestSaved.map((f) => ({ ...f }));
              favorites.length = 0;
              favorites.push(...latestSaved.map((f) => ({ ...f })));
              if (draft.answerProvider === targetProvider) {
                renderModelList();
              }
            }
          } catch (error) {
            const isLatest = this.latestFavoriteOp[opKey] === opId;
            const currentDraftFavs = draft.favoriteAnswerModels || [];
            const isOptimisticMatch =
              currentDraftFavs.length === optimisticFavorites.length &&
              optimisticFavorites.every((opt) =>
                currentDraftFavs.some(
                  (cur) =>
                    cur.provider === opt.provider && cur.model === opt.model,
                ),
              );

            if (isLatest && isOptimisticMatch) {
              draft.favoriteAnswerModels = prevFavorites.map((f) => ({
                ...f,
              }));
              favorites.length = 0;
              favorites.push(...prevFavorites.map((f) => ({ ...f })));
              if (draft.answerProvider === targetProvider) {
                renderModelList();
              }
            }
            this.showError(error);
          }
        });
      }
    };
    renderModelList();
    modelSetting.addButton((button) =>
      button.setButtonText("모델 최신화").onClick(async () => {
        button.setDisabled(true);
        const targetProvider = draft.answerProvider;
        const targetProviderInfo = LLM_PROVIDER_DEFAULTS[targetProvider];
        try {
          const models = await this.owner.fetchProviderModels(targetProvider);
          await this.owner.setProviderModels(targetProvider, models);
          this.providerModelSelections[targetProvider] =
            draft.answerProvider === targetProvider
              ? draft.answerModel
              : this.providerModelSelections[targetProvider] || "";
          new Notice(
            models.length
              ? `${targetProviderInfo.name}: 선택 가능한 모델 ${models.length}개를 확인했습니다.`
              : targetProvider === "openai"
                ? "OpenAI API가 선택 가능한 채팅 모델을 반환하지 않았습니다. API 키의 모델 권한을 확인해 주세요."
                : `${targetProviderInfo.name}: 선택 가능한 모델을 찾지 못했습니다. API 키의 모델 권한을 확인해 주세요.`,
          );
          if (draft.answerProvider === targetProvider) {
            this.display();
          }
        } catch (error) {
          this.showError(error);
        } finally {
          button.setDisabled(false);
        }
      }),
    );
    new Setting(parent)
      .setName("답변 context 문자 수")
      .setDesc("8,000~32,000자")
      .addText((text) =>
        text.setValue(String(draft.answerMaxContextChars)).onChange((value) => {
          draft.answerMaxContextChars = Math.max(
            8000,
            Math.min(
              32000,
              this.nonnegativeNumber(value, draft.answerMaxContextChars),
            ),
          );
        }),
      );
    new Setting(parent)
      .setName("답변 출력 토큰")
      .setDesc("128~8,000 토큰")
      .addText((text) =>
        text.setValue(String(draft.answerMaxOutputTokens)).onChange((value) => {
          draft.answerMaxOutputTokens = Math.max(
            128,
            Math.min(
              8000,
              this.nonnegativeNumber(value, draft.answerMaxOutputTokens),
            ),
          );
        }),
      );
    new Setting(parent)
      .setName("답변 timeout (초)")
      .setDesc("provider 요청 timeout은 최대 120초입니다.")
      .addText((text) =>
        text.setValue(String(draft.answerTimeoutSeconds)).onChange((value) => {
          draft.answerTimeoutSeconds = Math.max(
            5,
            Math.min(
              120,
              this.nonnegativeNumber(value, draft.answerTimeoutSeconds),
            ),
          );
        }),
      );
    new Setting(parent)
      .setName("딥 답변 조사 횟수")
      .setDesc(
        "1~30회. 한도에 도달하면 계속 조사할지 지금까지 모은 자료로 답변할지 묻습니다.",
      )
      .addText((text) =>
        text.setValue(String(draft.answerDeepMaxTurns)).onChange((value) => {
          draft.answerDeepMaxTurns = Math.max(
            1,
            Math.min(
              30,
              this.nonnegativeNumber(value, draft.answerDeepMaxTurns),
            ),
          );
        }),
      );
    new Setting(parent)
      .setName("턴당 도구 호출 수")
      .setDesc("1~16개. 한 조사 턴에서 실행할 최대 도구 호출 수입니다.")
      .addText((text) =>
        text
          .setValue(String(draft.answerDeepMaxToolCallsPerTurn))
          .onChange((value) => {
            draft.answerDeepMaxToolCallsPerTurn = Math.max(
              1,
              Math.min(
                16,
                this.nonnegativeNumber(
                  value,
                  draft.answerDeepMaxToolCallsPerTurn,
                ),
              ),
            );
          }),
      );

    this.heading(parent, "AI Vault 히스토리");
    new Setting(parent)
      .setName("히스토리 폴더")
      .setDesc(
        "대화가 마크다운 노트로 저장되는 볼트 내 경로입니다. 노트는 언제든 직접 읽고 편집할 수 있습니다. 참고: 히스토리 노트도 검색 인덱스에 포함될 수 있으므로 제외하려면 제외 목록에 이 폴더를 추가하세요.",
      )
      .addText((text) =>
        text
          .setPlaceholder("AI Vault Search/history")
          .setValue(draft.historyFolder)
          .onChange((value) => {
            draft.historyFolder = value.trim() || "AI Vault Search/history";
          }),
      );
    new Setting(parent)
      .setName("자동 저장")
      .setDesc("답변이 완료될 때마다 현재 대화를 히스토리에 자동 저장합니다.")
      .addToggle((toggle) =>
        toggle.setValue(draft.historyAutosave).onChange((value) => {
          draft.historyAutosave = value;
        }),
      );
    new Setting(parent)
      .setName("최대 보존 개수")
      .setDesc("보관할 히스토리 노트 수입니다. 0이면 무제한으로 보관합니다.")
      .addText((text) =>
        text.setValue(String(draft.historyMaxEntries)).onChange((value) => {
          draft.historyMaxEntries = this.nonnegativeNumber(
            value,
            draft.historyMaxEntries,
          );
        }),
      );
  }

  private renderAgent(parent: HTMLElement): void {
    const draft = this.owner.draftSettings;
    if (this.owner.isMobileMode) {
      parent.createEl("div", {
        cls: "vault-search-setting-hint",
        text: "모바일에서는 프로젝트 규칙(AGENTS.md 스냅샷)을 사용할 수 있습니다. 로컬 stdio MCP 서버, 스킬, CLI 에이전트 통합은 데스크톱 전용입니다.",
      });
      renderApiAgentSettings(parent, this.owner, draft);
      return;
    }
    const agent = this.owner.agentIntegration;
    new Setting(parent)
      .setName("에이전트 통합")
      .setDesc(
        "AI 에이전트(Claude Code, Codex, Antigravity, OpenCode 등)가 이 볼트에서 vault-search를 사용하도록 돕습니다. " +
          "규칙 파일을 별도 시스템으로 관리한다면 '래퍼 설치/갱신'으로 search.ps1만 설치하고, '규칙 복사'로 규칙 내용을 클립보드에 복사해 직접 추가하세요. " +
          "'직접 설치'는 볼트의 AGENTS.md, CLAUDE.md, 스킬, 래퍼를 한 번에 설치합니다(기존 검색 지시가 있으면 자동으로 건너뜀). " +
          (agent ? this.agentStatusText(agent) : "상태 확인 중…"),
      )
      .addButton((button) =>
        button
          .setButtonText("래퍼 설치/갱신")
          .setTooltip("규칙 파일은 건드리지 않고 search.ps1만 설치/갱신합니다.")
          .setCta()
          .onClick(async () => {
            try {
              const result = await this.owner.runSearchWrapperInstall();
              new Notice(wrapperInstallNotice(result), 8000);
            } catch (error) {
              this.showError(error);
            }
          }),
      )
      .addButton((button) =>
        button
          .setButtonText("규칙 복사")
          .setTooltip(
            "AGENTS.md/CLAUDE.md에 수동으로 넣을 수 있도록 마커 없는 규칙 마크다운을 복사합니다.",
          )
          .onClick(async () => {
            try {
              await this.owner.copyAgentIntegrationRules();
            } catch (error) {
              this.showError(error);
            }
          }),
      )
      .addButton((button) =>
        button
          .setButtonText("직접 설치")
          .setTooltip(
            "AGENTS.md, CLAUDE.md, 스킬, 래퍼를 볼트에 직접 설치/갱신합니다.",
          )
          .onClick(async () => {
            try {
              const result = await this.owner.runAgentIntegrationInstall();
              new Notice(agentIntegrationNotice(result), 8000);
            } catch (error) {
              this.showError(error);
            }
          }),
      );

    renderApiAgentSettings(parent, this.owner, draft);
    renderMcpSettings(parent, this.owner, draft);
    renderSkillSettings(parent, this.owner, draft);
  }

  private renderSearch(parent: HTMLElement): void {
    const draft = this.owner.draftSettings;
    if (this.owner.isMobileMode) {
      this.renderMobileSearchSettings(parent);
      return;
    }
    const status = this.owner.backend?.status || { state: "stopped" as const };

    this.heading(parent, "Compute");
    const device = new Setting(parent)
      .setName("연산")
      .setDesc(
        "이 기기에서 임베딩 모델이 실행되는 방식입니다. 자동은 GPU와 검증된 CUDA 런타임이 있으면 GPU를, 없으면 CPU를 사용합니다. 보통은 바꿀 필요가 없습니다.",
      );
    this.addSegmented(
      device,
      [
        { value: "auto", label: "자동" },
        { value: "cpu", label: "CPU" },
        { value: "cuda", label: "CUDA" },
      ],
      draft.device,
      (value) => {
        draft.device = value as typeof draft.device;
        this.display();
      },
    );

    const engine = new Setting(parent)
      .setName("임베딩 백엔드")
      .setDesc(
        "ONNX Runtime(기본): 직접 ONNX 경로로 시작이 빠르고 유휴 시 VRAM/RAM을 해제합니다. GPU가 있으면 TensorRT/CUDA를, 없으면 CPU를 자동 사용합니다. PyTorch: 벌크 인덱싱이 가장 빠르지만 시작이 느립니다. 백엔드를 바꾸면 시작 정책 기본값도 함께 조정됩니다.",
      );
    this.addSegmented(
      engine,
      [
        { value: "onnx", label: "ONNX Runtime" },
        { value: "pytorch", label: "PyTorch" },
      ],
      draft.engine,
      (value) => {
        const previous = draft.engine;
        draft.engine = value as typeof draft.engine;
        if (draft.loadPolicy === defaultLoadPolicy(previous)) {
          draft.loadPolicy = defaultLoadPolicy(draft.engine);
        }
        this.display();
      },
    );

    const caps = status.capabilities;
    if (
      draft.engine === "onnx" &&
      caps &&
      caps.derived_model_available === false
    ) {
      new Setting(parent)
        .setName("ONNX 파생 모델 준비")
        .setDesc(
          caps.model_available === false
            ? `${draft.modelId} 모델 스냅샷(또는 ONNX 파일)이 로컬에 없습니다. 먼저 모델을 내려받아 주세요.`
            : draft.modelId === "jinaai/jina-embeddings-v5-text-nano-retrieval"
              ? "로컬 스냅샷에 onnx/model.onnx가 없습니다. 모델 ONNX 파일을 내려받은 뒤 다시 확인하세요."
              : "로컬 스냅샷에 파생 풀링 그래프(onnx/model-pooled-normalized.onnx)가 없습니다. 생성을 실행하면 ONNX 엔진을 사용할 수 있습니다.",
        )
        .addButton((button) => {
          button.setButtonText("파생 모델 생성").setCta();
          if (caps.model_available === false) button.setDisabled(true);
          button.onClick(async () => {
            try {
              await this.owner.provisionOnnx();
            } catch (error) {
              this.showError(error);
            }
          });
        });
    }
    // Options are gated on capabilities only once the backend has reported
    // them; unknown (service stopped / not started yet) keeps every choice so
    // the user can pick one. The saved value is always present and selected:
    // falling back to "auto" here would silently misrepresent the stored
    // provider after a restart and make it look like the choice was reset.
    const providerOptions: Array<[string, string]> = [["auto", "자동"]];
    if (caps?.cuda_available !== false) providerOptions.push(["cuda", "CUDA"]);
    if (caps?.tensorrt_available !== false)
      providerOptions.push(["tensorrt", "TensorRT"]);
    const providerLabels: Record<string, string> = {
      auto: "자동",
      cuda: "CUDA",
      tensorrt: "TensorRT",
    };
    const providerValue = draft.provider;
    if (!providerOptions.some(([value]) => value === providerValue)) {
      const label = providerLabels[providerValue] || providerValue;
      const rejectedByCaps =
        caps !== undefined &&
        ((providerValue === "cuda" && caps.cuda_available === false) ||
          (providerValue === "tensorrt" && caps.tensorrt_available === false));
      providerOptions.push([
        providerValue,
        rejectedByCaps ? `${label} (현재 런타임에서 사용 불가)` : label,
      ]);
    }
    const supported = caps
      ? [caps.cuda_available && "CUDA", caps.tensorrt_available && "TensorRT"]
          .filter(Boolean)
          .join(", ") || "CPU만"
      : "서비스 시작 후 확인";
    new Setting(parent)
      .setName("ONNX 실행 제공자 (provider)")
      .setDesc(
        `CUDA 실행 시에만 적용됩니다 (device=cuda 또는 auto가 CUDA로 해석될 때). 이 머신 지원: ${supported}. auto는 TensorRT가 설치되어 있으면 우선하고, 아니면 CUDA로 폴백합니다.`,
      )
      .addDropdown((dropdown) => {
        for (const [value, label] of providerOptions)
          dropdown.addOption(value, label);
        dropdown
          .setValue(providerValue)
          .setDisabled(draft.engine !== "onnx" || draft.device === "cpu")
          .onChange((value) => {
            draft.provider = value as typeof draft.provider;
          });
      });
    const cudaInstalled = caps?.cuda_available === true;
    new Setting(parent)
      .setName("CUDA 런타임")
      .setDesc(
        cudaInstalled
          ? "CUDA 런타임이 설치되어 사용 가능합니다. 재설치가 필요하면 런타임 폴더를 정리한 뒤 다시 설치하세요."
          : "NVIDIA GPU용 PyTorch와 onnxruntime-gpu를 별도 설치합니다. 수 GB 다운로드와 벡터 재구축으로 수 분 이상 걸릴 수 있습니다.",
      )
      .addButton((button) => {
        button
          .setButtonText(
            cudaInstalled ? "CUDA 런타임 설치됨" : "CUDA 런타임 설치",
          )
          .setDisabled(cudaInstalled)
          .onClick(async () => {
            try {
              await this.owner.installCudaRuntime();
            } catch (error) {
              this.showError(error);
            }
          });
      });

    this.heading(parent, "시작·모델");
    new Setting(parent)
      .setName("시작 정책")
      .setDesc(
        "기본값은 엔진에 따라 자동 조정됩니다: ONNX는 첫 검색 시 로드, PyTorch는 볼트 열 때 로드. 여기서 직접 선택하면 그 값이 유지됩니다.",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("vault-open", "볼트를 열 때 모델 로드")
          .addOption("first-search", "첫 검색 때 모델 로드")
          .addOption("manual", "수동 시작")
          .setValue(draft.loadPolicy)
          .onChange((value) => {
            draft.loadPolicy = value as typeof draft.loadPolicy;
            this.display();
          }),
      );
    new Setting(parent)
      .setName("유휴 모델 언로드 (초)")
      .setDesc(
        "기본값 300초. 0이면 비활성(로드 후 상주). 검색이 없으면 이 시간 후 모델을 언로드합니다. ONNX 엔진은 ORT 세션을 해제해 VRAM/RAM을 반환하고, 다음 검색 시 다시 로드합니다. PyTorch 엔진은 참조를 해제하되 CUDA 캐시로 VRAM 일부가 남을 수 있습니다.",
      )
      .addText((text) =>
        text
          .setValue(String(draft.modelIdleTimeoutSeconds))
          .onChange((value) => {
            draft.modelIdleTimeoutSeconds = this.nonnegativeNumber(
              value,
              draft.modelIdleTimeoutSeconds,
            );
          }),
      );
    const autoPython = isAutoPython(draft.pythonExecutable);
    new Setting(parent)
      .setName("Python 실행 파일")
      .setDesc(
        "비워두면(또는 python) 관리형 런타임(venv)을 자동으로 찾아 설정합니다. 직접 입력하면 그 Python을 사용합니다. " +
          (autoPython ? "현재: 자동 선택" : `현재: ${draft.pythonExecutable}`),
      )
      .addText((text) =>
        text
          .setValue(autoPython ? "" : draft.pythonExecutable)
          .setPlaceholder("자동 (관리형 venv 우선)")
          .onChange((value) => {
            draft.pythonExecutable = value.trim() || "python";
          }),
      );

    new Setting(parent).setName("임베딩 모델").addDropdown((dropdown) => {
      for (const [id, profile] of Object.entries(MODEL_PROFILES))
        dropdown.addOption(id, profile.name);
      dropdown.setValue(draft.modelProfile).onChange((id) => {
        const profile = MODEL_PROFILES[id];
        draft.modelProfile = id;
        if (id !== "custom" && profile) {
          draft.modelId = profile.modelId;
          draft.queryPrefix = profile.queryPrefix;
          draft.documentPrefix = profile.documentPrefix;
        }
        this.display();
      });
    });
    new Setting(parent)
      .setName("모델 ID")
      .setDesc(
        MODEL_PROFILES[draft.modelProfile]?.note ||
          "Sentence Transformers 모델 ID",
      )
      .addText((text) =>
        text.setValue(draft.modelId).onChange((value) => {
          draft.modelId = value.trim();
        }),
      );
    new Setting(parent).setName("임베딩 정규화").addToggle((toggle) =>
      toggle.setValue(draft.normalizeEmbeddings).onChange((value) => {
        draft.normalizeEmbeddings = value;
      }),
    );
    new Setting(parent).setName("Query prefix").addText((text) =>
      text.setValue(draft.queryPrefix).onChange((value) => {
        draft.queryPrefix = value;
      }),
    );
    new Setting(parent).setName("Document prefix").addText((text) =>
      text.setValue(draft.documentPrefix).onChange((value) => {
        draft.documentPrefix = value;
      }),
    );

    this.heading(parent, "인덱스 범위");
    new Setting(parent)
      .setName("Include globs")
      .setDesc("볼트 상대 경로, 한 줄에 하나")
      .setClass("vault-search-textarea")
      .addTextArea((area) => {
        area.setValue(draft.includeGlobs.join("\n"));
        area.inputEl.rows = 7;
        area.onChange((value) => {
          draft.includeGlobs = this.lines(value);
        });
      });
    new Setting(parent)
      .setName("Exclude globs")
      .setDesc("볼트 상대 경로, 한 줄에 하나")
      .setClass("vault-search-textarea")
      .addTextArea((area) => {
        area.setValue(draft.excludeGlobs.join("\n"));
        area.inputEl.rows = 7;
        area.onChange((value) => {
          draft.excludeGlobs = this.lines(value);
        });
      });
    new Setting(parent)
      .setName("Obsidian 제외 파일 설정 반영")
      .setDesc(
        "Obsidian의 '파일 및 링크 → 제외된 파일' 목록을 백엔드 excludeGlobs에 자동 병합합니다.",
      )
      .addToggle((toggle) =>
        toggle.setValue(draft.honorIgnoredFolders).onChange((value) => {
          draft.honorIgnoredFolders = value;
        }),
      );
    new Setting(parent)
      .setName("Obsidian Bases (.base) 인덱싱")
      .setDesc(
        ".base 파일의 뷰 이름과 필터 키워드를 가상 문서로 인덱싱하여 검색 대상에 포함합니다.",
      )
      .addToggle((toggle) =>
        toggle.setValue(draft.indexBases).onChange((value) => {
          draft.indexBases = value;
        }),
      );
    new Setting(parent)
      .setName("위키 폴더")
      .setDesc(
        "타임라인/관계 검색에서 sources 참조를 따라가는 위키 폴더 목록입니다 (볼트 상대 경로, 한 줄에 하나). " +
          "기본값(5_Wiki/…)은 K_Notes 배치입니다. 위키가 다른 폴더에 있으면 여기서 지정하고, 위키가 없으면 비워 두면 확장이 동작하지 않습니다.",
      )
      .setClass("vault-search-textarea")
      .addTextArea((area) => {
        area.setValue(draft.wikiFolders.join("\n"));
        area.inputEl.rows = 4;
        area.onChange((value) => {
          draft.wikiFolders = this.lines(value);
        });
      });

    this.heading(parent, "검색");
    this.numericFields(
      parent,
      "청크 크기 / 오버랩",
      "값을 변경하면 전체 인덱스 재구축이 필요합니다.",
      [
        {
          label: "크기",
          value: draft.chunkChars,
          set: (v) => {
            draft.chunkChars = v;
          },
        },
        {
          label: "오버랩",
          value: draft.chunkOverlap,
          allowZero: true,
          set: (v) => {
            draft.chunkOverlap = v;
          },
        },
      ],
    );
    new Setting(parent)
      .setName("청킹 전략")
      .setDesc(
        "Markdown 구조 인식 전략을 포함해 변경 시 전체 인덱스 재구축이 필요합니다.",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("paragraph-v1", "문단 기반 (기본값)")
          .addOption("markdown-v2", "Markdown 구조 인식")
          .setValue(draft.chunkingStrategy)
          .onChange((value) => {
            draft.chunkingStrategy = value as typeof draft.chunkingStrategy;
            this.display();
          }),
      );
    this.numericFields(
      parent,
      "BM25 / 벡터 / 최종 후보 / RRF k",
      "검색이 '후보를 넓게 모아 융합한 뒤 최종 결과만 반환'하는 너비를 조정합니다. " +
        "기본값 80 / 80 / 40은 K_Notes 골드셋 기준 recall@40 0.856으로 측정해 정한 값입니다.",
      [
        {
          label: "BM25",
          value: draft.bm25TopK,
          set: (v) => {
            draft.bm25TopK = v;
          },
        },
        {
          label: "벡터",
          value: draft.vectorTopK,
          set: (v) => {
            draft.vectorTopK = v;
          },
        },
        {
          label: "최종",
          value: draft.finalTopK,
          set: (v) => {
            draft.finalTopK = v;
          },
        },
        {
          label: "RRF k",
          value: draft.rrfK,
          set: (v) => {
            draft.rrfK = v;
          },
        },
      ],
    );
    parent.createEl("div", {
      cls: "vault-search-setting-hint",
      text:
        "• bm25TopK: 키워드(BM25)로 뽑는 후보 청크 수. 넓히면 정확한 단어가 흩어진 파일도 놓치지 않지만, " +
        "잡음이 늘 수 있습니다.\n" +
        "• vectorTopK: 의미(임베딩) 유사도로 뽑는 후보 청크 수. 넓히면 표현이 달라도 관련된 파일이 회수됩니다.\n" +
        "• finalTopK: 최종 반환 결과 수. 에이전트가 넓게 조사할 때는 40개 정도가 적당합니다.\n" +
        "• rrfK: 여러 채널 결과를 융합할 때 순위 점수를 평탄화하는 상수입니다. " +
        "결과가 한 채널에 치우치면 이 값을 줄여 보세요.\n" +
        "바꾸면 실행 중 서비스에 즉시 반영되며, 결과가 이상하면 기본값으로 되돌리면 됩니다.",
    });
    this.numericFields(
      parent,
      "검색 다양성 / 제목 가중치",
      "파일당 최대 청크 수와 파일명·경로·헤딩 RRF 가중치입니다. 기본값은 1 / 1.0입니다.",
      [
        {
          label: "파일당 청크",
          value: draft.maxChunksPerFile,
          set: (v) => {
            draft.maxChunksPerFile = v;
          },
        },
        {
          label: "제목 가중치",
          value: draft.titleRrfWeight,
          allowZero: true,
          set: (v) => {
            draft.titleRrfWeight = v;
          },
        },
      ],
    );
    parent.createEl("div", {
      cls: "vault-search-setting-hint",
      text:
        "• maxChunksPerFile: 한 파일이 최종 결과에서 차지할 수 있는 청크 수. 1이면 각 파일은 결과 1개로 제한되어 " +
        "다른 파일도 볼 수 있습니다. 한 파일의 여러 구절을 보려면 늘려 보세요.\n" +
        "• titleRrfWeight: 파일명·경로·헤딩 매치가 결과 순위에 미치는 가중치. 파일 제목을 중요하게 여기려면 올리세요.",
    });
    new Setting(parent)
      .setName("접두사 검색 폴백")
      .setDesc(
        "정확 BM25 결과가 없을 때 토큰 접두사 검색으로 한 번 더 찾습니다.",
      )
      .addToggle((toggle) =>
        toggle.setValue(draft.prefixFallback).onChange((value) => {
          draft.prefixFallback = value;
        }),
      );
    this.renderRecencySettings(parent, draft);
    new Setting(parent).setName("동기화 debounce (ms)").addText((text) =>
      text.setValue(String(draft.syncDebounceMs)).onChange((value) => {
        draft.syncDebounceMs = this.positiveNumber(value, draft.syncDebounceMs);
      }),
    );
    new Setting(parent).setName("자동 증분 동기화").addToggle((toggle) =>
      toggle.setValue(draft.autoSync).onChange((value) => {
        draft.autoSync = value;
      }),
    );
    new Setting(parent).setName("시작 시 전체 대조").addToggle((toggle) =>
      toggle.setValue(draft.startupReconcile).onChange((value) => {
        draft.startupReconcile = value;
      }),
    );
  }

  private renderMobileSearchSettings(parent: HTMLElement): void {
    const draft = this.owner.draftSettings;
    this.heading(parent, "모바일 검색 튜닝");
    new Setting(parent)
      .setName("위키 폴더")
      .setDesc(
        "타임라인/관계 검색에서 sources 참조를 따라가는 위키 폴더 목록입니다 (볼트 상대 경로, 한 줄에 하나).",
      )
      .setClass("vault-search-textarea")
      .addTextArea((area) => {
        area.setValue(draft.wikiFolders.join("\n"));
        area.inputEl.rows = 4;
        area.onChange((value) => {
          draft.wikiFolders = this.lines(value);
        });
      });
    this.numericFields(
      parent,
      "BM25 / 벡터 / 최종 후보 / RRF k",
      "모바일 하이브리드 RRF 검색의 후보 폭과 융합 상수를 조정합니다.",
      [
        {
          label: "BM25",
          value: draft.bm25TopK,
          set: (v) => {
            draft.bm25TopK = v;
          },
        },
        {
          label: "벡터",
          value: draft.vectorTopK,
          set: (v) => {
            draft.vectorTopK = v;
          },
        },
        {
          label: "최종",
          value: draft.finalTopK,
          set: (v) => {
            draft.finalTopK = v;
          },
        },
        {
          label: "RRF k",
          value: draft.rrfK,
          set: (v) => {
            draft.rrfK = v;
          },
        },
      ],
    );
    this.numericFields(
      parent,
      "검색 다양성 / 제목 가중치",
      "파일당 최대 청크 수와 파일명·경로·헤딩 RRF 가중치입니다.",
      [
        {
          label: "파일당 청크",
          value: draft.maxChunksPerFile,
          set: (v) => {
            draft.maxChunksPerFile = v;
          },
        },
        {
          label: "제목 가중치",
          value: draft.titleRrfWeight,
          allowZero: true,
          set: (v) => {
            draft.titleRrfWeight = v;
          },
        },
      ],
    );
    new Setting(parent)
      .setName("접두사 검색 폴백")
      .setDesc("정확 BM25 결과가 없을 때 토큰 접두사 검색으로 한 번 더 찾습니다.")
      .addToggle((toggle) =>
        toggle.setValue(draft.prefixFallback).onChange((value) => {
          draft.prefixFallback = value;
        }),
      );
  }

  private renderRecencySettings(
    parent: HTMLElement,
    draft: VaultSearchSettings,
  ): void {
    new Setting(parent)
      .setName("최신 문서 가중치")
      .setDesc(
        "재인덱싱 없이 최신 문서에 부드러운 가점을 부여합니다. 기본값은 끔입니다.",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOption("off", "끔 (기본)")
          .addOption("default", "기본 (반감기 180일, +4%)")
          .addOption("high", "강함 (반감기 90일, +10%)")
          .setValue(draft.recencyMode)
          .onChange((value) => {
            draft.recencyMode = value as VaultSearchSettings["recencyMode"];
          }),
      );
    new Setting(parent)
      .setName("최신성 기준 날짜")
      .setDesc("수정 시각 또는 프론트매터 생성/날짜 속성을 기준으로 계산합니다.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("modified", "파일 수정 시각")
          .addOption("created", "프론트매터 날짜 속성")
          .setValue(draft.recencyDateField)
          .onChange((value) => {
            draft.recencyDateField =
              value as VaultSearchSettings["recencyDateField"];
          }),
      );
    new Setting(parent)
      .setName("프론트매터 날짜 속성명")
      .setDesc("기준 날짜가 프론트매터일 때 우선 참조할 속성 이름입니다 (기본: created).")
      .addText((text) =>
        text
          .setPlaceholder("created")
          .setValue(draft.recencyCreatedProp)
          .onChange((value) => {
            draft.recencyCreatedProp = value.trim() || "created";
          }),
      );
    new Setting(parent)
      .setName("별칭 동의어 확장")
      .setDesc(
        "노트 별칭(aliases)이 유일하고 빈도가 낮은(10% 이하) 경우 검색어를 확장합니다. 다문서 재현율 향상에 유리하며 기본값은 끔(선택)입니다.",
      )
      .addToggle((toggle) =>
        toggle.setValue(draft.synonymExpansion).onChange((value) => {
          draft.synonymExpansion = value;
        }),
      );
  }

  private renderStatusCard(parent: HTMLElement, status: BackendStatus): void {
    const card = parent.createDiv({ cls: "vault-search-status-card" });
    const health = card.createDiv({ cls: "vault-search-status-health" });
    const dot = health.createEl("span", { cls: "vault-search-dot" });
    const label = health.createEl("span", { cls: "vault-search-status-label" });
    card.createDiv({ cls: "vault-search-status-sep" });
    const files = this.statusMetric(card, "파일");
    const chunks = this.statusMetric(card, "청크");
    const extra = card.createDiv({
      cls: "vault-search-status-metric vault-search-status-last",
    });
    extra.createEl("div", {
      cls: "vault-search-status-mlabel",
      text: "마지막 업데이트",
    });
    const extraValue = extra.createEl("div", {
      cls: "vault-search-status-value vault-search-status-stamp",
    });
    const warn = parent.createDiv({ cls: "vault-search-inline-warn" });
    this.statusEls = {
      root: card,
      dot,
      label,
      files,
      chunks,
      extra: extraValue,
      warn,
    };
    this.paintStatus(status);
  }

  private statusMetric(parent: HTMLElement, caption: string): HTMLElement {
    const metric = parent.createDiv({ cls: "vault-search-status-metric" });
    const value = metric.createDiv({ cls: "vault-search-status-value" });
    metric.createDiv({ cls: "vault-search-status-mlabel", text: caption });
    return value;
  }

  private paintStatus(status: BackendStatus): void {
    const els = this.statusEls;
    if (!els) return;
    const health = this.statusHealth(status);
    els.dot.className = `vault-search-dot vault-search-dot-${health.tone}`;
    els.label.setText(health.label);
    els.root.toggleClass("vault-search-error", Boolean(status.error));

    if (status.count_available === false) {
      els.files.setText("—");
      els.chunks.setText("—");
    } else {
      els.files.setText(
        status.files === undefined ? "…" : status.files.toLocaleString(),
      );
      els.chunks.setText(
        status.chunks === undefined ? "…" : status.chunks.toLocaleString(),
      );
    }

    els.extra.setText(
      status.progress || this.formatUpdatedAt(status.last_updated_at),
    );

    const warnings = [
      status.error ? `오류: ${status.error}` : "",
      status.pending_recovery_required
        ? `복구 재시도 필요: ${status.pending_recovery_warning || "pending path journal"}`
        : "",
      status.index_rebuild_required
        ? `인덱스 호환성 문제: ${status.recommended_action === "rebuild_vectors" ? "벡터 재구축 필요" : "전체 재구축 필요"}`
        : "",
      this.owner.runtimeWarning || "",
    ].filter(Boolean);
    els.warn.setText(warnings.join("\n"));
    els.warn.toggleClass("is-visible", warnings.length > 0);
  }

  private statusHealth(status: BackendStatus): {
    tone: StatusTone;
    label: string;
  } {
    if (status.error || status.state === "error") {
      return { tone: "bad", label: "오류" };
    }
    switch (status.state) {
      case "ready":
      case "idle":
        if (status.files === 0) return { tone: "mid", label: "인덱스 없음" };
        return { tone: "good", label: "최신" };
      case "ready_no_index":
        return { tone: "mid", label: "인덱스 없음" };
      case "starting":
      case "loading_model":
        return { tone: "accent", label: "시작 중…" };
      case "syncing":
        return { tone: "accent", label: "동기화 중…" };
      case "reconciling":
        return { tone: "accent", label: "대조 중…" };
      case "rebuilding":
      case "rebuilding_vectors":
        return { tone: "accent", label: "재구축 중…" };
      case "stopped":
      default:
        return { tone: "mid", label: "중지됨" };
    }
  }

  private heading(parent: HTMLElement, name: string): void {
    new Setting(parent).setName(name).setHeading();
  }

  private addSegmented(
    setting: Setting,
    opts: Array<{ value: string; label: string }>,
    selected: string,
    onPick: (value: string) => void,
  ): void {
    const seg = setting.controlEl.createDiv({ cls: "vault-search-seg" });
    for (const option of opts) {
      const button = seg.createEl("button", {
        cls: "vault-search-seg-opt",
        text: option.label,
        attr: { type: "button" },
      });
      if (option.value === selected) button.addClass("is-active");
      button.addEventListener("click", () => onPick(option.value));
    }
  }

  /** Render a numeric row as labeled horizontal fields (label above each
   *  input) laid out BELOW the setting name/description across the full width,
   *  instead of squeezing several fields into the right control column (which
   *  runs out of space for 4+ fields). */
  private numericFields(
    parent: HTMLElement,
    name: string,
    desc: string,
    fields: Array<{
      label: string;
      value: number;
      set: (value: number) => void;
      allowZero?: boolean;
    }>,
  ): void {
    const setting = new Setting(parent)
      .setName(name)
      .setDesc(desc)
      .setClass("vault-search-fields-below");
    const control = setting.controlEl;
    control.addClass("vault-search-num-fields");
    for (const field of fields) {
      const group = control.createDiv({ cls: "vault-search-num-field" });
      group.createEl("span", {
        text: field.label,
        cls: "vault-search-num-field-label",
      });
      const input = group.createEl("input", {
        type: "text",
        cls: "vault-search-num-field-input",
        value: String(field.value),
      });
      input.addEventListener("input", () => {
        const parsed = Number(input.value);
        const valid =
          Number.isFinite(parsed) &&
          (field.allowZero ? parsed >= 0 : parsed > 0);
        if (valid) field.set(parsed);
      });
    }
  }

  private lines(value: string): string[] {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/\\/g, "/"))
      .filter(Boolean);
  }

  private formatUpdatedAt(epoch: number | null | undefined): string {
    if (epoch == null || !Number.isFinite(epoch) || epoch <= 0) return "없음";
    const d = new Date(epoch * 1000);
    if (Number.isNaN(d.getTime())) return "없음";
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  private agentStatusText(agent: AgentIntegrationStatus): string {
    const agents =
      agent.agentsFile === "absent"
        ? "AGENTS.md: 없음"
        : agent.agentsFile === "managed"
          ? "AGENTS.md: 관리 블록 있음"
          : agent.agentsFile === "conflict"
            ? "AGENTS.md: 기존 검색 지시 있음 (자동 통합 안 함)"
            : "AGENTS.md: 기존 파일 있음";
    const claude =
      agent.claudeFile === "absent"
        ? "CLAUDE.md: 없음"
        : agent.claudeFile === "managed"
          ? "CLAUDE.md: 관리 블록 있음"
          : agent.claudeFile === "conflict"
            ? "CLAUDE.md: 기존 검색 지시 있음 (자동 통합 안 함)"
            : "CLAUDE.md: 기존 파일 있음";
    const wrapper = agent.wrapper ? "래퍼: 설치됨" : "래퍼: 없음";
    const skill =
      agent.skill === "absent"
        ? "스킬(Claude): 없음"
        : agent.skill === "managed"
          ? "스킬(Claude): 관리됨"
          : "스킬(Claude): 기존 파일";
    const agentsSkill = agent.agentsSkill
      ? "스킬(Codex/Antigravity/OpenCode): 설치됨"
      : "스킬(Codex/Antigravity/OpenCode): 없음";
    return `현재 상태 — ${agents} / ${claude} / ${wrapper} / ${skill} / ${agentsSkill}`;
  }

  private positiveNumber(value: string, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  private nonnegativeNumber(value: string, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  }

  private showError(error: unknown): void {
    new Notice(
      `Vault Search 오류: ${error instanceof Error ? error.message : String(error)}`,
      8000,
    );
    this.display();
  }
}
