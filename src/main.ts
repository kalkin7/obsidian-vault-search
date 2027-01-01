import { FileSystemAdapter, Notice, Platform, Plugin, requestUrl, TFile } from "obsidian";
import { createUuid, sha256Hex } from "./sha256";
import { getNodePath } from "./node-compat";
import type { ISearchBackend } from "./backend-interface";
import { MobileBackendManager } from "./mobile/mobile-backend";
import {
  agentIntegrationNotice,
  agentIntegrationStatus,
  buildAgentsRuleMarkdown,
  installAgentIntegration,
  installSearchWrapper,
  wrapperInstallNotice,
  type AgentIntegrationResult,
  type AgentIntegrationStatus,
  type WrapperInstallResult,
} from "./agent-integration";
import { BackendManager } from "./backend-manager";
import { mergeExcludeGlobs } from "./ignore-filters";
import {
  DEFAULT_SETTINGS,
  LLM_CLIENT_USER_AGENT,
  LLM_MODEL_ENDPOINTS,
  LLM_PROVIDER_DEFAULTS,
  MAX_MCP_URL_CHARS,
  migrateModelId,
  reasoningEffortLevels,
  VIEW_TYPE_VAULT_AI_SEARCH,
  VIEW_TYPE_WIKI_DASHBOARD,
} from "./constants";
import { McpServerEditorModal } from "./mcp-server-modal";
import {
  cloneMcpServers,
  McpTransactionCoordinator,
} from "./mcp-transaction-coordinator";
import { VaultSearchSettingTab } from "./settings-tab";
import {
  cloneSettings,
  defaultLoadPolicy,
  hotConfig,
  isAutoPython,
  migrateSettings,
  settingsImpact,
} from "./settings";
import type {
  BackendInstallState,
  BackendStatus,
  McpServerSettings,
  PythonRuntimeInfo,
  VaultSearchSettings,
} from "./types";
import { VaultEventQueue } from "./vault-event-queue";
import { VaultSearchModal } from "./search-modal";
import type { SearchResultLocation } from "./search-result-view";
import { selectedTextQuery } from "./search-session";
import { confirmRuntimeInstall } from "./runtime-install-modal";
import { selectRuntime } from "./runtime-selection";
import { VaultSearchItemView } from "./search-item-view";
import {
  WikiDashboardView,
  type AiStatusViewSubscriber,
} from "./dashboard/dashboard-view";
import {
  KNOTES_MOBILE_PACKAGE_ROOT,
  classifyExportPath,
  previewKnotesExport,
} from "./knotes-export/exporter";
import { publishVaultToKnotesMobile, type KnotesEmbedChunksFn } from "./knotes-export/publisher";
import {
  KNOTES_GEMINI_MODEL_ID,
  KNOTES_GEMINI_VECTOR_DIM,
  KNOTES_MOBILE_SCHEMA,
} from "./knotes-export/reader";
import {
  getEffectiveExcludeGlobs,
  loadLlmWikiExcludePatterns,
} from "./dashboard/wiki-index";
import {
  createSessionId,
  getGeminiApiKey,
  getProviderSecret,
  hasSecretStorage,
  providerEnvironment,
  setGeminiApiKey,
  setProviderSecret,
  validateGeminiApiKey,
  validateProviderApiKey,
} from "./llm-secrets";
import {
  buildMcpSecretPayload,
  deleteMcpHttpUrl,
  deleteMcpSecret,
  deleteServerSecrets,
  getMcpHttpUrl,
  getMcpSecret,
  hasMcpEnvSecret,
  hasMcpHttpUrl,
  migrateMcpHttpUrls,
  setMcpHttpUrl,
  setMcpSecret,
} from "./mcp-secrets";
import { toSafeOrigin } from "./mcp-server-form";
import type {
  FavoriteAnswerModel,
  LLMProviderId,
  McpStatusResponse,
  McpToolPolicy,
  MobileExportStatus,
  SkillsStatusResponse,
} from "./types";
import { normalizeProviderModels } from "./model-catalog";
import { copyMarkdownToClipboard } from "./note-actions";
import { ICON_LIGHTNING, registerLightningIcon } from "./icons";

const PROVIDER_IDS = Object.keys(LLM_PROVIDER_DEFAULTS) as LLMProviderId[];

/** Normalize the stored favorite list. Accepts the legacy flat string[]
 *  shape (v0.1.16), attributing each model to the current provider, plus the
 *  { provider, model } shape saved since. */
function normalizeFavoriteModels(
  raw: unknown[],
  fallbackProvider: LLMProviderId,
): FavoriteAnswerModel[] {
  const seen = new Set<string>();
  const out: FavoriteAnswerModel[] = [];
  for (const entry of raw) {
    let provider = fallbackProvider;
    let model = "";
    if (typeof entry === "string") {
      model = entry.trim();
    } else if (entry && typeof entry === "object") {
      const value = entry as { provider?: unknown; model?: unknown };
      model = typeof value.model === "string" ? value.model.trim() : "";
      if (PROVIDER_IDS.includes(value.provider as LLMProviderId)) {
        provider = value.provider as LLMProviderId;
      }
    }
    if (!model) continue;
    model = migrateModelId(model, provider);
    const key = `${provider}::${model}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ provider, model });
    }
  }
  return out;
}

function isObsidianMobilePlatform(): boolean {
  try {
    return Boolean(Platform?.isMobile);
  } catch {
    return false;
  }
}

export default class VaultSearchPlugin extends Plugin {
  declare settings: VaultSearchSettings;
  draftSettings!: VaultSearchSettings;
  backend!: ISearchBackend;
  desktopBackend: BackendManager | null = null;
  mobileBackend: MobileBackendManager | null = null;
  isMobileMode = false;
  private queue!: VaultEventQueue;
  settingTab!: VaultSearchSettingTab;
  private startupPrepared = false;
  private startupInProgress = false;
  private startupConfigSanitized = false;
  private searchModal: VaultSearchModal | null = null;
  private readonly aiSearchViews = new Set<VaultSearchItemView>();
  private readonly dashboardViews = new Set<AiStatusViewSubscriber>();
  /** Unified FIFO serialization boundary for debounced settings applies, manual applies, and transactions. */
  private settingsQueue: Promise<void> = Promise.resolve();
  /** Debounce handle for auto-applying settings-tab edits. */
  private draftApplyTimer: number | null = null;
  /** Backing state of the stable draft proxy (identity never changes, so
   *  controls bound to the proxy keep working after an auto-apply). */
  private draftTarget!: VaultSearchSettings;
  /** Set when a draft edit lands while an apply is in flight — a follow-up
   *  apply is then scheduled so the edit is never dropped. */
  private draftDirty = false;
  private readonly providerModels: Partial<Record<LLMProviderId, string[]>> =
    {};
  runtimeSummary = "런타임: 확인 전";
  runtimeWarning: string | null = null;
  /** Install state of the plugin-side Python backend folder, shown in the
   *  settings tab. Refreshed on load and after (re)provisioning. */
  backendInstall: BackendInstallState = {
    installed: false,
    version: null,
    expected: "",
  };
  /** Installed state of the agent integration (AGENTS.md block + wrapper + skill). */
  agentIntegration: AgentIntegrationStatus | null = null;
  lastMobileExportStatus: MobileExportStatus | null = null;
  private manualMobileExportInFlight = false;
  private mobileAutoPublishTimer: ReturnType<typeof setTimeout> | null = null;
  private knotesMobilePublishInFlight = false;
  private _unloaded = false;
  private _agentIntegrationTask: Promise<void> | null = null;

  async onload(): Promise<void> {
    registerLightningIcon();
    await this.loadSettings();
    const adapter = this.app.vault.adapter;
    this.isMobileMode =
      isObsidianMobilePlatform() || !(adapter instanceof FileSystemAdapter);

    if (this.isMobileMode) {
      this.mobileBackend = new MobileBackendManager(
        this.app,
        () => this.settings,
        () => this.getGeminiApiKey(),
        (provider) => this.getProviderApiKey(provider),
        (status) => this.handleStatus(status),
      );
      this.backend = this.mobileBackend;
      this.initDraft(this.settings);
      this.settingTab = new VaultSearchSettingTab(this);
      this.addSettingTab(this.settingTab);
      this.registerView(
        VIEW_TYPE_VAULT_AI_SEARCH,
        (leaf) => new VaultSearchItemView(leaf, this),
      );
      this.addRibbonIcon(ICON_LIGHTNING, "Open AI Vault Search", () => {
        void this.openAiSearchPanel();
      });
      this.registerMobileCommands();
      this.app.workspace.onLayoutReady(() => {
        void this.mobileBackend?.ensureStarted().catch(() => undefined);
      });
      return;
    }

    const path = getNodePath();
    const vaultPath = (adapter as FileSystemAdapter).getBasePath();
    const pluginDir = path.join(
      vaultPath,
      this.app.vault.configDir,
      "plugins",
      this.manifest.id,
    );
    const desktop = new BackendManager(
      vaultPath,
      pluginDir,
      () => this.effectiveBackendSettings(this.settings),
      (status) => this.handleStatus(status),
      this.manifest.version,
      () => providerEnvironment(this.app),
      (options) =>
        buildMcpSecretPayload(
          this.app,
          this.settings.mcpServers || [],
          options,
        ),
      (mobileStatus) => this.handleMobileExportStatus(mobileStatus),
    );
    this.desktopBackend = desktop;
    this.backend = desktop;
    // Atomically ensure service-config.json exists in sanitized form (safe origins only)
    try {
      await desktop.persistServiceConfig();
      this.startupConfigSanitized = true;
    } catch {
      this.startupConfigSanitized = false;
      console.warn(
        "[vault-search] Failed to write sanitized service-config during startup (SERVICE_CONFIG_WRITE_FAILED)",
      );
      new Notice(
        "Vault Search 초기화 실패: SERVICE_CONFIG_WRITE_FAILED",
        10000,
      );
    }
    const machinePython = await desktop.readMachinePython();
    if (machinePython) this.settings.pythonExecutable = machinePython;
    else await desktop.writeMachinePython(this.settings.pythonExecutable);
    await this.refreshBackendInstall();
    this.initDraft(this.settings);
    this.queue = new VaultEventQueue(
      () => this.settings.syncDebounceMs,
      async (changed, deleted) => {
        if (!this.settings.autoSync) return true;
        if (!this.isReady()) return false;
        await this.backend.call("sync_paths", { changed, deleted }, 120_000);
        this.scheduleUnifiedMobilePublish();
        return true;
      },
    );

    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (file instanceof TFile && !this.isMobileSnapshotPath(file.path)) {
          this.queue.markChanged(file.path);
        }
      }),
    );
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof TFile && !this.isMobileSnapshotPath(file.path)) {
          this.queue.markChanged(file.path);
        }
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file instanceof TFile && !this.isMobileSnapshotPath(file.path)) {
          this.queue.markDeleted(file.path);
        }
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (file instanceof TFile) {
          if (!this.isMobileSnapshotPath(oldPath)) {
            this.queue.markDeleted(oldPath);
          }
          if (!this.isMobileSnapshotPath(file.path)) {
            this.queue.markChanged(file.path);
          }
        }
      }),
    );

    this.settingTab = new VaultSearchSettingTab(this);
    this.addSettingTab(this.settingTab);
    this.registerView(
      VIEW_TYPE_VAULT_AI_SEARCH,
      (leaf) => new VaultSearchItemView(leaf, this),
    );
    this.registerView(
      VIEW_TYPE_WIKI_DASHBOARD,
      (leaf) => new WikiDashboardView(leaf, this),
    );
    const ribbonIcon = this.addRibbonIcon(
      ICON_LIGHTNING,
      "Open AI Vault Search",
      () => {
        void this.openAiSearchPanel();
      },
    );
    void ribbonIcon;
    this.registerCommands();
    this._agentIntegrationTask = this.refreshAgentIntegration().catch((e) => {
      console.warn("[vault-search] refreshAgentIntegration failed", e);
    });

    this.app.workspace.onLayoutReady(() => {
      if (!this.startupConfigSanitized) {
        return;
      }
      if (this.settings.loadPolicy === "vault-open") {
        void this.startBackend().catch(
          (error) =>
            new Notice(
              `Vault Search 시작 실패: ${this.errorMessage(error)}`,
              10000,
            ),
        );
      } else if (this.settings.loadPolicy === "first-search") {
        void this.startLazyBackend().catch(
          (error) =>
            new Notice(
              `Vault Search 대기 서비스 시작 실패: ${this.errorMessage(error)}`,
              10000,
            ),
        );
      }
    });
  }

  onunload(): void {
    this._unloaded = true;
    this.settingTab?.hide();
    if (this.draftApplyTimer !== null) clearTimeout(this.draftApplyTimer);
    if (this.mobileAutoPublishTimer !== null) {
      clearTimeout(this.mobileAutoPublishTimer);
      this.mobileAutoPublishTimer = null;
    }
    this.queue?.dispose();
    this.clearRecoveryTimers();
    // Plugin unload must not kill a standalone daemon started by the CLI; it
    // only detaches from it (heartbeat stops, process survives).
    if (this.backend) void this.backend.stop(true);
  }

  private effectiveBackendSettings(
    settings: VaultSearchSettings,
  ): VaultSearchSettings {
    if (!settings.honorIgnoredFolders) return settings;
    return {
      ...settings,
      excludeGlobs: mergeExcludeGlobs(
        this.app,
        settings.excludeGlobs || [],
        true,
      ),
    };
  }

  private clearRecoveryTimers(): void {
    // No direct timers here, but ensure any pending agent integration task does not touch UI
  }

  async loadSettings(): Promise<void> {
    const loaded =
      (await this.loadData()) as Partial<VaultSearchSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...(loaded || {}) };
    this.settings.includeGlobs = loaded?.includeGlobs || [
      ...DEFAULT_SETTINGS.includeGlobs,
    ];
    this.settings.excludeGlobs = loaded?.excludeGlobs || [
      ...DEFAULT_SETTINGS.excludeGlobs,
    ];
    if (!(this.settings.answerProvider in LLM_PROVIDER_DEFAULTS))
      this.settings.answerProvider = DEFAULT_SETTINGS.answerProvider;
    const rawFavorites = loaded?.favoriteAnswerModels;
    this.settings.favoriteAnswerModels = Array.isArray(rawFavorites)
      ? normalizeFavoriteModels(rawFavorites, this.settings.answerProvider)
      : [];
    // Restore the fetched model lists so the settings model list and its
    // stars survive restarts without re-running "모델 최신화".
    const fetched = this.settings.fetchedProviderModels || {};
    for (const provider of Object.keys(fetched) as LLMProviderId[]) {
      const models = fetched[provider];
      if (Array.isArray(models)) {
        this.providerModels[provider] = models.filter(
          (model): model is string => typeof model === "string",
        );
      }
    }
    if (
      !["auto", "seek", "snapshot"].includes(
        String(this.settings.mobileSearchBackend),
      )
    ) {
      this.settings.mobileSearchBackend = "auto";
    }
    let folderMigrated = false;
    const rawMobFolder = String(this.settings.mobileSnapshotFolder || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+|\/+$/g, "");
    if (rawMobFolder !== KNOTES_MOBILE_PACKAGE_ROOT) {
      this.settings.mobileSnapshotFolder = KNOTES_MOBILE_PACKAGE_ROOT;
      folderMigrated = true;
    }
    if (!["off", "default", "high"].includes(String(this.settings.recencyMode))) {
      this.settings.recencyMode = "off";
    }
    if (
      !["modified", "created"].includes(String(this.settings.recencyDateField))
    ) {
      this.settings.recencyDateField = "modified";
    }
    if (typeof this.settings.recencyCreatedProp !== "string" || !this.settings.recencyCreatedProp.trim()) {
      this.settings.recencyCreatedProp = "created";
    }
    this.settings.answerModel = migrateModelId(
      String(this.settings.answerModel || DEFAULT_SETTINGS.answerModel),
      this.settings.answerProvider,
    );
    if (
      !["auto", "none", "low", "medium", "high", "xhigh", "max"].includes(
        this.settings.answerReasoningEffort,
      )
    ) {
      this.settings.answerReasoningEffort = "auto";
    }
    this.settings.answerMaxContextChars = Math.max(
      8000,
      Math.min(
        32000,
        Number(this.settings.answerMaxContextChars) ||
          DEFAULT_SETTINGS.answerMaxContextChars,
      ),
    );
    this.settings.answerMaxOutputTokens = Math.max(
      128,
      Math.min(
        8000,
        Number(this.settings.answerMaxOutputTokens) ||
          DEFAULT_SETTINGS.answerMaxOutputTokens,
      ),
    );
    this.settings.answerTimeoutSeconds = Math.max(
      5,
      Math.min(
        120,
        Number(this.settings.answerTimeoutSeconds) ||
          DEFAULT_SETTINGS.answerTimeoutSeconds,
      ),
    );
    this.settings.answerDeepMaxTurns = Math.max(
      1,
      Math.min(
        30,
        Number(this.settings.answerDeepMaxTurns) ||
          DEFAULT_SETTINGS.answerDeepMaxTurns,
      ),
    );
    this.settings.answerDeepMaxToolCallsPerTurn = Math.max(
      1,
      Math.min(
        16,
        Number(this.settings.answerDeepMaxToolCallsPerTurn) ||
          DEFAULT_SETTINGS.answerDeepMaxToolCallsPerTurn,
      ),
    );
    const mcpMigration = migrateMcpHttpUrls(this.app, this.settings);
    const failedIds = new Set(mcpMigration.failedServers.map((s) => s.id));
    if (mcpMigration.failedServers.length > 0) {
      new Notice(
        `일부 원격 MCP 서버(${mcpMigration.failedServers.length}개)의 URL 보안 저장소 이전에 실패하여 해당 서버가 비활성화되었습니다. 설정을 확인해 주세요.`,
        8000,
      );
    }
    if (mcpMigration.migratedCount > 0) {
      new Notice(
        "원격 MCP 서버 URL이 보안 저장소로 안전하게 이전되었습니다. 보안을 위해 원격 서비스의 토큰을 재발급(회전)하는 것을 권장합니다.",
        8000,
      );
    }
    const migrated =
      migrateSettings(this.settings) || mcpMigration.changed || folderMigrated;
    if (loaded?.loadPolicy === undefined) {
      this.settings.loadPolicy = defaultLoadPolicy(this.settings.engine);
    }
    this.normalizeAgentSettings(failedIds);
    this.initDraft(this.settings);
    if (migrated || loaded?.loadPolicy === undefined) {
      await this.saveSettings();
    }
  }

  private getDesktopBackend(): BackendManager | null {
    if (this.desktopBackend) return this.desktopBackend;
    if (!this.isMobileMode && this.backend) {
      return this.backend as unknown as BackendManager;
    }
    return null;
  }

  private requireDesktop(): BackendManager {
    const desktop = this.getDesktopBackend();
    if (!desktop) {
      throw new Error("이 기능은 데스크톱에서만 사용할 수 있습니다.");
    }
    return desktop;
  }

  /** Refresh the settings-tab backend install state (installed / version
   *  match). Called on load and after backend (re)provisioning. */
  async refreshBackendInstall(): Promise<void> {
    this.backendInstall = {
      installed: false,
      version: null,
      expected: this.manifest.version,
    };
    const desktop = this.getDesktopBackend();
    if (!desktop) return;
    const version = await desktop.backendVersion();
    if (version !== null) {
      this.backendInstall = {
        installed: true,
        version,
        expected: this.manifest.version,
      };
    }
  }

  async saveSettings(): Promise<void> {
    const { pythonExecutable, ...portable } = this.settings;
    await this.saveData(portable);
    const desktop = this.getDesktopBackend();
    if (desktop) {
      await desktop.writeMachinePython(pythonExecutable);
      // Keep service-config.json in sync with hot changes (model / reasoning
      // effort / provider switches) so a sidecar restart does not reload a
      // stale provider/model from the last spawn.
      await desktop.persistServiceConfig();
    }
  }

  getGeminiApiKey(): string {
    return getGeminiApiKey(this.app);
  }

  async saveGeminiApiKey(value: string): Promise<void> {
    return this.enqueueSettingsLock(async () => {
      if (!hasSecretStorage(this.app)) {
        throw new Error(
          "Obsidian 1.11.4 이상에서만 API 키를 보안 저장할 수 있습니다.",
        );
      }
      const secret = value.trim();
      if (!secret) {
        setGeminiApiKey(this.app, "");
        const desktop = this.getDesktopBackend();
        if (desktop && desktop.status.state !== "stopped") {
          await desktop.sendLlmSecrets().catch(() => undefined);
          await desktop.restart();
        }
        if (this.mobileBackend) {
          await this.mobileBackend.ensureStarted().catch(() => undefined);
        }
        return;
      }
      const probe = await validateGeminiApiKey(
        secret,
        this.settings.mobileEmbeddingModel,
        this.settings.mobileEmbeddingDim,
      );
      if (probe.status === "invalid") {
        throw new Error(
          `Gemini가 이 API 키를 거부했습니다.${probe.detail ? ` (${probe.detail})` : ""}`,
        );
      }
      setGeminiApiKey(this.app, secret);
      const desktop = this.getDesktopBackend();
      if (desktop && desktop.status.state !== "stopped") {
        await desktop.sendLlmSecrets().catch(() => undefined);
        await desktop.restart();
      }
      if (this.mobileBackend) {
        await this.mobileBackend.ensureStarted().catch(() => undefined);
      }
    });
  }

  private handleMobileExportStatus(status: MobileExportStatus): void {
    const prevState = this.lastMobileExportStatus?.state ?? null;
    this.lastMobileExportStatus = status;
    this.settingTab?.updateMobileExportStatus(status);
    if (!this.manualMobileExportInFlight && prevState === "exporting") {
      if (status.state === "ready") {
        const sizeText =
          status.total_bytes && status.total_bytes > 0
            ? ` · ${(status.total_bytes / (1024 * 1024)).toFixed(1)} MB`
            : "";
        new Notice(
          `모바일 스냅샷 내보내기 완료: 파일 ${Number(status.file_count ?? 0).toLocaleString()}개 · 청크 ${Number(status.chunk_count ?? 0).toLocaleString()}개${sizeText}`,
          8000,
        );
      } else if (status.state === "error" && status.last_error) {
        new Notice(`모바일 스냅샷 내보내기 실패: ${status.last_error}`, 10000);
      }
    }
  }

  private scheduleUnifiedMobilePublish(): void {
    if (this.isMobileMode || this._unloaded) return;
    if (!this.settings.mobileExportEnabled || !getGeminiApiKey(this.app)) {
      return;
    }
    if (this.mobileAutoPublishTimer !== null) {
      clearTimeout(this.mobileAutoPublishTimer);
    }
    const delayMs =
      Math.max(5, Number(this.settings.mobileExportAutoDebounceSeconds) || 45) *
      1000;
    this.mobileAutoPublishTimer = setTimeout(() => {
      this.mobileAutoPublishTimer = null;
      if (
        this._unloaded ||
        this.knotesMobilePublishInFlight ||
        !this.settings.mobileExportEnabled
      ) {
        return;
      }
      void this.runUnifiedMobilePublish({ isBackground: true }).catch(
        (error) => {
          console.warn("[knotes-mobile-auto-publish]", error);
        },
      );
    }, delayMs);
  }

  private async runUnifiedMobilePublish(options?: {
    isBackground?: boolean;
  }): Promise<{
    status: MobileExportStatus;
    result: Awaited<ReturnType<typeof publishVaultToKnotesMobile>>;
    hasGeminiKey: boolean;
  }> {
    if (this.knotesMobilePublishInFlight) {
      throw new Error("K_Notes Mobile 패키지 발행이 이미 진행 중입니다.");
    }
    if (this.mobileAutoPublishTimer !== null) {
      clearTimeout(this.mobileAutoPublishTimer);
      this.mobileAutoPublishTimer = null;
    }
    const isManual = !options?.isBackground;
    this.knotesMobilePublishInFlight = true;
    if (isManual) {
      this.manualMobileExportInFlight = true;
    }
    const hasGeminiKey = Boolean(getGeminiApiKey(this.app));
    const allowExternalEmbedding =
      hasGeminiKey && this.settings.mobileExportEnabled;
    const embedChunks: KnotesEmbedChunksFn | null = allowExternalEmbedding
      ? async (texts, model, dim) => {
          const resp = await this.requireDesktop().call<{
            cached_count: number;
            embedded_count: number;
            items: Array<{ scale: number; vector_b64: string }>;
          }>("knotes_embed_chunks", { texts, model, dim }, 120_000);
          return {
            cachedCount: resp.cached_count,
            embeddedCount: resp.embedded_count,
            items: resp.items.map((item) => {
              const raw = atob(item.vector_b64);
              const bytes = new Int8Array(raw.length);
              for (let i = 0; i < raw.length; i++) {
                bytes[i] =
                  raw.charCodeAt(i) > 127
                    ? raw.charCodeAt(i) - 256
                    : raw.charCodeAt(i);
              }
              return { vector: bytes, scale: item.scale };
            }),
          };
        }
      : null;

    const emitProgress = (
      stage: "reading_db" | "embedding" | "writing_snapshot",
      done: number,
      total: number,
      cachedCount: number,
    ) => {
      const prev = this.lastMobileExportStatus;
      this.handleMobileExportStatus({
        enabled: this.settings.mobileExportEnabled,
        state: "exporting",
        folder: KNOTES_MOBILE_PACKAGE_ROOT,
        exported_folder: prev?.exported_folder ?? KNOTES_MOBILE_PACKAGE_ROOT,
        embedding_model: KNOTES_GEMINI_MODEL_ID,
        embedding_dim: KNOTES_GEMINI_VECTOR_DIM,
        base_generation: prev?.base_generation ?? null,
        delta_generation: null,
        file_count: prev?.file_count ?? 0,
        chunk_count: prev?.chunk_count ?? 0,
        delta_chunk_count: 0,
        total_bytes: prev?.total_bytes ?? 0,
        last_exported_at: prev?.last_exported_at ?? null,
        last_error: null,
        has_api_key: hasGeminiKey,
        progress_stage: stage,
        progress_done: done,
        progress_total: total,
        cached_count: cachedCount,
      });
    };

    try {
      emitProgress("reading_db", 0, 0, 0);
      if (allowExternalEmbedding && this.desktopBackend) {
        const st = this.desktopBackend.status.state;
        if (st === "stopped" || st === "error") {
          await this.startLazyBackend();
        } else if (st === "starting") {
          await this.desktopBackend.waitUntilAvailable();
        }
      }
      const result = await publishVaultToKnotesMobile(this.app, {
        exporterVersion: this.manifest.version,
        excludeGlobs: this.settings.excludeGlobs,
        allowExternalEmbedding,
        allowLexicalFallback: !allowExternalEmbedding,
        embedChunks,
        onProgress: (p) =>
          emitProgress(p.stage, p.done, p.total, p.cachedCount),
      });
      console.info("[knotes-mobile-publish]", result);
      if (!result.ok) {
        const errStatus: MobileExportStatus = {
          enabled: this.settings.mobileExportEnabled,
          state: "error",
          folder: KNOTES_MOBILE_PACKAGE_ROOT,
          exported_folder:
            this.lastMobileExportStatus?.exported_folder ??
            KNOTES_MOBILE_PACKAGE_ROOT,
          embedding_model: KNOTES_GEMINI_MODEL_ID,
          embedding_dim: KNOTES_GEMINI_VECTOR_DIM,
          base_generation: this.lastMobileExportStatus?.base_generation ?? null,
          delta_generation: null,
          file_count: this.lastMobileExportStatus?.file_count ?? 0,
          chunk_count: this.lastMobileExportStatus?.chunk_count ?? 0,
          delta_chunk_count: 0,
          total_bytes: this.lastMobileExportStatus?.total_bytes ?? 0,
          last_exported_at:
            this.lastMobileExportStatus?.last_exported_at ?? null,
          last_error: result.reason ?? "EXPORT_BLOCKED",
          has_api_key: hasGeminiKey,
          progress_stage: null,
          progress_done: 0,
          progress_total: 0,
          cached_count: result.cachedChunks,
        };
        this.handleMobileExportStatus(errStatus);
        return { status: errStatus, result, hasGeminiKey };
      }
      const p = result.preview!;
      const okStatus: MobileExportStatus = {
        enabled: this.settings.mobileExportEnabled,
        state: "ready",
        folder: KNOTES_MOBILE_PACKAGE_ROOT,
        exported_folder: result.exportedFolder ?? KNOTES_MOBILE_PACKAGE_ROOT,
        embedding_model: KNOTES_GEMINI_MODEL_ID,
        embedding_dim: KNOTES_GEMINI_VECTOR_DIM,
        base_generation: result.releaseId,
        delta_generation: null,
        file_count: p.eligibleDocs,
        chunk_count: p.vectorChunks + p.lexicalOnlyChunks,
        delta_chunk_count: 0,
        total_bytes: result.totalBytes ?? 0,
        last_exported_at: Date.now() / 1000,
        last_error: null,
        has_api_key: hasGeminiKey,
        progress_stage: null,
        progress_done: 0,
        progress_total: 0,
        cached_count: result.cachedChunks,
      };
      this.handleMobileExportStatus(okStatus);
      return { status: okStatus, result, hasGeminiKey };
    } catch (error) {
      const prev = this.lastMobileExportStatus;
      const errStatus: MobileExportStatus = {
        enabled: this.settings.mobileExportEnabled,
        state: "error",
        folder: KNOTES_MOBILE_PACKAGE_ROOT,
        exported_folder: prev?.exported_folder ?? KNOTES_MOBILE_PACKAGE_ROOT,
        embedding_model: KNOTES_GEMINI_MODEL_ID,
        embedding_dim: KNOTES_GEMINI_VECTOR_DIM,
        base_generation: prev?.base_generation ?? null,
        delta_generation: null,
        file_count: prev?.file_count ?? 0,
        chunk_count: prev?.chunk_count ?? 0,
        delta_chunk_count: 0,
        total_bytes: prev?.total_bytes ?? 0,
        last_exported_at: prev?.last_exported_at ?? null,
        last_error: this.errorMessage(error),
        has_api_key: hasGeminiKey,
        progress_stage: null,
        progress_done: 0,
        progress_total: 0,
        cached_count: 0,
      };
      this.handleMobileExportStatus(errStatus);
      if (options?.isBackground) {
        return {
          status: errStatus,
          result: {
            ok: false,
            releaseId: null,
            vectorMode: "blocked",
            preview: null,
            cachedChunks: 0,
            embeddedChunks: 0,
            reason: this.errorMessage(error),
          },
          hasGeminiKey,
        };
      }
      throw error;
    } finally {
      this.knotesMobilePublishInFlight = false;
      if (isManual) {
        this.manualMobileExportInFlight = false;
      }
    }
  }

  async getMobileExportStatus(): Promise<MobileExportStatus> {
    const hasKey = Boolean(getGeminiApiKey(this.app));
    if (this.lastMobileExportStatus?.state === "exporting") {
      return {
        ...this.lastMobileExportStatus,
        enabled: this.settings.mobileExportEnabled,
        has_api_key: hasKey,
      };
    }
    const adapter = this.app?.vault?.adapter as unknown as {
      exists?: (p: string) => Promise<boolean>;
      readBinary?: (p: string) => Promise<ArrayBuffer>;
    };
    const ptrPath = `${KNOTES_MOBILE_PACKAGE_ROOT}/current.json`;
    try {
      if (
        typeof adapter?.exists === "function" &&
        typeof adapter?.readBinary === "function" &&
        (await adapter.exists(ptrPath))
      ) {
        const ptr = JSON.parse(
          new TextDecoder().decode(
            new Uint8Array(await adapter.readBinary(ptrPath)),
          ),
        ) as { schema?: unknown; releaseId?: unknown; manifestPath?: unknown };
        const releaseId =
          typeof ptr?.releaseId === "string" ? ptr.releaseId : "";
        const expectedManifestPath = `releases/${releaseId}/manifest.json`;
        if (
          ptr &&
          typeof ptr === "object" &&
          ptr.schema === KNOTES_MOBILE_SCHEMA &&
          /^[A-Za-z0-9_-]+$/.test(releaseId) &&
          ptr.manifestPath === expectedManifestPath
        ) {
          const mPath = `${KNOTES_MOBILE_PACKAGE_ROOT}/${expectedManifestPath}`;
          if (await adapter.exists(mPath)) {
            const manifest = JSON.parse(
              new TextDecoder().decode(
                new Uint8Array(await adapter.readBinary(mPath)),
              ),
            ) as {
              createdAt?: string;
              model?: { modelId?: string; dim?: number };
              counts?: { docs?: number; chunks?: number; vectors?: number };
              files?: Array<{ bytes?: number }>;
            };
            const totalBytes = (manifest.files || []).reduce(
              (acc, f) => acc + (Number(f.bytes) || 0),
              0,
            );
            const parsedTs = manifest.createdAt
              ? Date.parse(manifest.createdAt) / 1000
              : null;
            const liveStatus: MobileExportStatus = {
              enabled: this.settings.mobileExportEnabled,
              state: "ready",
              folder: KNOTES_MOBILE_PACKAGE_ROOT,
              exported_folder: KNOTES_MOBILE_PACKAGE_ROOT,
              embedding_model:
                manifest.model?.modelId || KNOTES_GEMINI_MODEL_ID,
              embedding_dim:
                manifest.model?.dim || KNOTES_GEMINI_VECTOR_DIM,
              base_generation: releaseId,
              delta_generation: null,
              file_count: manifest.counts?.docs ?? 0,
              chunk_count: manifest.counts?.chunks ?? 0,
              delta_chunk_count: 0,
              total_bytes: totalBytes,
              last_exported_at: Number.isFinite(parsedTs) ? parsedTs : null,
              last_error: null,
              has_api_key: hasKey,
              progress_stage: null,
              progress_done: 0,
              progress_total: 0,
              cached_count: 0,
            };
            this.lastMobileExportStatus = liveStatus;
            return liveStatus;
          }
        }
      }
    } catch {
      // Fall through to idle status
    }
    const idle: MobileExportStatus = {
      enabled: this.settings.mobileExportEnabled,
      state:
        this.lastMobileExportStatus?.state === "error" ? "error" : "idle",
      folder: KNOTES_MOBILE_PACKAGE_ROOT,
      exported_folder: null,
      embedding_model: KNOTES_GEMINI_MODEL_ID,
      embedding_dim: KNOTES_GEMINI_VECTOR_DIM,
      base_generation: null,
      delta_generation: null,
      file_count: 0,
      chunk_count: 0,
      delta_chunk_count: 0,
      total_bytes: 0,
      last_exported_at: null,
      last_error: this.lastMobileExportStatus?.last_error ?? null,
      has_api_key: hasKey,
      progress_stage: null,
      progress_done: 0,
      progress_total: 0,
      cached_count: 0,
    };
    this.lastMobileExportStatus = idle;
    return idle;
  }

  private isMobileSnapshotPath(filePath: string): boolean {
    const norm = filePath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (
      norm === KNOTES_MOBILE_PACKAGE_ROOT ||
      norm.startsWith(`${KNOTES_MOBILE_PACKAGE_ROOT}/`)
    ) {
      return true;
    }
    const folder = (this.settings?.mobileSnapshotFolder || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+|\/+$/g, "");
    if (!folder) return false;
    return norm === folder || norm.startsWith(`${folder}/`);
  }

  async exportMobileSnapshot(_forceCompact = false): Promise<MobileExportStatus> {
    await this.applyDraftSettings();
    const { status, result } = await this.runUnifiedMobilePublish({
      isBackground: false,
    });
    if (!result.ok) {
      throw new Error(result.reason ?? "모바일 패키지 발행 중단");
    }
    return status;
  }

  async reloadMobileSnapshot(): Promise<void> {
    if (!this.mobileBackend) return;
    await this.applyDraftSettings();
    await this.mobileBackend.reloadSnapshot();
  }

  getMobileBackendInfo(): {
    engine: "seek" | "snapshot";
    seekReason: "ready" | "missing" | "unsupported_version";
  } | null {
    if (!this.mobileBackend) return null;
    const avail = this.mobileBackend.seekAvailability();
    return {
      engine: this.mobileBackend.activeEngine,
      seekReason: avail.reason,
    };
  }

  getProviderApiKey(provider: LLMProviderId): string {
    return getProviderSecret(this.app, provider);
  }

  async saveProviderApiKey(
    provider: LLMProviderId,
    value: string,
  ): Promise<void> {
    return this.enqueueSettingsLock(() =>
      this.saveProviderApiKeyUnlocked(provider, value),
    );
  }

  private async saveProviderApiKeyUnlocked(
    provider: LLMProviderId,
    value: string,
  ): Promise<void> {
    if (!hasSecretStorage(this.app)) {
      throw new Error(
        "Obsidian 1.11.4 이상에서만 API 키를 보안 저장할 수 있습니다.",
      );
    }
    const secret = value.trim();
    if (!secret) {
      // Empty value = delete (the settings Delete button): clear the stored
      // secret and sync/restart the sidecar so the cleared key takes effect.
      setProviderSecret(this.app, provider, "");
      const desktop = this.getDesktopBackend();
      if (desktop && desktop.status.state !== "stopped") {
        await desktop.sendLlmSecrets().catch(() => undefined);
        await desktop.restart();
      }
      return;
    }
    // Probe the real chat endpoint before saving: the models endpoint does
    // not validate keys, so a definitive 401/403 here is the only reliable
    // way to catch a wrong or expired key at save time. A non-auth gateway
    // refusal (retired model, region block) must not block saving.
    const probe = await validateProviderApiKey(provider, secret);
    if (probe.status === "invalid") {
      throw new Error(
        `${LLM_PROVIDER_DEFAULTS[provider].name}가 이 API 키를 거부했습니다. ` +
          "키를 다시 복사하거나 provider 콘솔에서 구독/키 상태를 확인해 주세요.",
      );
    }
    setProviderSecret(this.app, provider, secret);
    const desktop = this.getDesktopBackend();
    if (desktop && desktop.status.state !== "stopped") {
      await desktop.sendLlmSecrets().catch(() => undefined);
      await desktop.restart();
    }
  }

  async fetchProviderModels(provider: LLMProviderId): Promise<string[]> {
    const apiKey = getProviderSecret(this.app, provider);
    if (!apiKey) throw new Error("먼저 이 provider의 API 키를 저장해 주세요.");
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      "User-Agent": LLM_CLIENT_USER_AGENT,
    };
    if (provider === "command-code") {
      headers["CommandCode-Session-Id"] = createSessionId();
    }
    const response = await requestUrl({
      url: LLM_MODEL_ENDPOINTS[provider],
      method: "GET",
      headers,
    });
    const data = response.json?.data;
    if (!Array.isArray(data))
      throw new Error("provider가 모델 목록을 반환하지 않았습니다.");
    return normalizeProviderModels(provider, data);
  }

  getProviderModels(provider: LLMProviderId): string[] {
    return this.providerModels[provider] || [];
  }

  /** Cache of fetched model lists per provider (shared by settings + view).
   *  Persists to data.json so restarts keep the list and its stars. */
  async setProviderModels(
    provider: LLMProviderId,
    models: string[],
  ): Promise<void> {
    return this.enqueueSettingsLock(() =>
      this.setProviderModelsUnlocked(provider, models),
    );
  }

  private async setProviderModelsUnlocked(
    provider: LLMProviderId,
    models: string[],
  ): Promise<void> {
    const previousMemory = this.providerModels[provider];
    const previousSettings = this.settings.fetchedProviderModels;
    const previousDraft = this.draftSettings.fetchedProviderModels;

    this.providerModels[provider] = models;
    this.settings.fetchedProviderModels = {
      ...this.settings.fetchedProviderModels,
      [provider]: models,
    };
    this.draftSettings.fetchedProviderModels = {
      ...this.draftSettings.fetchedProviderModels,
      [provider]: models,
    };
    try {
      await this.saveSettings();
    } catch (err) {
      if (previousMemory === undefined) {
        delete this.providerModels[provider];
      } else {
        this.providerModels[provider] = previousMemory;
      }
      this.settings.fetchedProviderModels = previousSettings;
      this.draftSettings.fetchedProviderModels = previousDraft;
      throw err;
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
    this.dashboardViews?.forEach((view) => view.refreshModelSelector());
  }

  /** Models the AI search footer offers: the chosen model (if any) plus
   *  favorites from ALL providers that have an API key configured — models of
   *  a provider without a key are never offered, and nothing is presumed:
   *  with no choice and no favorites the selector stays empty. Selecting a
   *  cross-provider favorite also switches the provider. */
  getAnswerModelOptions(): FavoriteAnswerModel[] {
    const favorites = (this.settings.favoriteAnswerModels || []).filter(
      (favorite) => favorite?.model && this.hasProviderKey(favorite.provider),
    );
    const currentProvider = this.settings.answerProvider;
    const options: FavoriteAnswerModel[] = [];
    const seen = new Set<string>();
    const push = (provider: LLMProviderId, model: string) => {
      const key = `${provider}::${model}`;
      if (!seen.has(key)) {
        seen.add(key);
        options.push({ provider, model });
      }
    };
    if (this.settings.answerModel) {
      push(currentProvider, this.settings.answerModel);
    }
    for (const favorite of favorites) {
      push(favorite.provider, favorite.model);
    }
    if (favorites.length) return options;
    if (options.length) return options;
    // No choice and no favorites: fall back to the fetched list of the
    // current provider (only when its key is present) so the selector is not
    // permanently empty before favorites exist.
    if (this.hasProviderKey(currentProvider)) {
      for (const model of this.providerModels[currentProvider] || []) {
        push(currentProvider, model);
      }
    }
    return options;
  }

  private hasProviderKey(provider: LLMProviderId): boolean {
    return Boolean(getProviderSecret(this.app, provider));
  }

  /** Change the answer provider/model (hot — no restart; the backend picks
   *  it up on the next answer request). Persists immediately so a plugin
   *  update/reload never loses the choice. */
  async setAnswerModel(
    provider: LLMProviderId,
    model: string,
    options?: { notify?: boolean },
  ): Promise<void> {
    return this.enqueueSettingsLock(() =>
      this.setAnswerModelUnlocked(provider, model, options),
    );
  }

  private async setAnswerModelUnlocked(
    provider: LLMProviderId,
    model: string,
    options?: { notify?: boolean },
  ): Promise<void> {
    const value = model.trim();
    const previous = this.settings.answerModel;
    const previousProvider = this.settings.answerProvider;
    const previousReasoning = this.settings.answerReasoningEffort;
    const previousDraftModel = this.draftSettings.answerModel;
    const previousDraftProvider = this.draftSettings.answerProvider;
    const previousDraftReasoning = this.draftSettings.answerReasoningEffort;

    if (!value || (value === previous && provider === previousProvider)) return;
    this.settings.answerProvider = provider;
    this.settings.answerModel = value;
    // The reasoning effort must stay valid for the newly selected model:
    // reset to auto when the stored level is not in the new model's set, so
    // an unsupported value (e.g. xhigh after switching to deepseek-v4-flash)
    // is never sent to the provider.
    const effort = this.settings.answerReasoningEffort;
    if (
      effort !== "auto" &&
      !reasoningEffortLevels(provider, value).includes(effort)
    ) {
      this.settings.answerReasoningEffort = "auto";
      this.draftSettings.answerReasoningEffort = "auto";
    }
    // Keep the settings draft in sync so a later "설정 적용" does not
    // overwrite this hot change with a stale draft value.
    this.draftSettings.answerProvider = provider;
    this.draftSettings.answerModel = value;
    try {
      await this.saveSettings();
    } catch (err) {
      this.settings.answerProvider = previousProvider;
      this.settings.answerModel = previous;
      this.settings.answerReasoningEffort = previousReasoning;
      this.draftSettings.answerProvider = previousDraftProvider;
      this.draftSettings.answerModel = previousDraftModel;
      this.draftSettings.answerReasoningEffort = previousDraftReasoning;
      throw err;
    }
    const desktop = this.getDesktopBackend();
    if (desktop && desktop.status.state !== "stopped") {
      await desktop
        .call("apply_search_config", hotConfig(this.effectiveBackendSettings(this.settings)), 30_000)
        .catch(() => undefined);
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
    this.dashboardViews?.forEach((view) => view.refreshModelSelector());
    if (options?.notify ?? true) {
      new Notice(
        provider === previousProvider
          ? `답변 모델을 ${value}(으)로 변경했습니다.`
          : `답변 provider를 ${provider}로 전환하고 모델을 ${value}(으)로 변경했습니다.`,
      );
    }
  }

  /** Reasoning levels the current answer model supports (with auto). */
  getAnswerReasoningEffortOptions(): string[] {
    return [
      "auto",
      ...reasoningEffortLevels(
        this.settings.answerProvider,
        this.settings.answerModel,
      ),
    ];
  }

  /** Change the reasoning effort from the panel composer (hot, persists). */
  async setAnswerReasoningEffort(effort: string): Promise<void> {
    return this.enqueueSettingsLock(() =>
      this.setAnswerReasoningEffortUnlocked(effort),
    );
  }

  private async setAnswerReasoningEffortUnlocked(
    effort: string,
  ): Promise<void> {
    const value = effort.trim();
    const valid = [
      "auto",
      "none",
      "low",
      "medium",
      "high",
      "xhigh",
      "max",
    ].includes(value);
    if (!valid || value === this.settings.answerReasoningEffort) return;
    const previousSettings = this.settings.answerReasoningEffort;
    const previousDraft = this.draftSettings.answerReasoningEffort;

    this.settings.answerReasoningEffort =
      value as VaultSearchSettings["answerReasoningEffort"];
    this.draftSettings.answerReasoningEffort =
      this.settings.answerReasoningEffort;
    try {
      await this.saveSettings();
    } catch (err) {
      this.settings.answerReasoningEffort = previousSettings;
      this.draftSettings.answerReasoningEffort = previousDraft;
      throw err;
    }
    const desktop = this.getDesktopBackend();
    if (desktop && desktop.status.state !== "stopped") {
      await desktop
        .call("apply_search_config", hotConfig(this.effectiveBackendSettings(this.settings)), 30_000)
        .catch(() => undefined);
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
    this.dashboardViews?.forEach((view) => view.refreshModelSelector());
  }

  /** Star/unstar a model from the settings list. Persists immediately (hot)
   *  so favorites survive plugin updates; cross-provider favorites are all
   *  offered in the AI search footer selector. */
  async toggleFavoriteModel(
    provider: LLMProviderId,
    model: string,
    desiredFavorite?: boolean,
  ): Promise<void> {
    return this.enqueueSettingsLock(() =>
      this.toggleFavoriteModelUnlocked(provider, model, desiredFavorite),
    );
  }

  async setFavoriteModel(
    provider: LLMProviderId,
    model: string,
    desiredFavorite: boolean,
  ): Promise<void> {
    return this.enqueueSettingsLock(() =>
      this.toggleFavoriteModelUnlocked(provider, model, desiredFavorite),
    );
  }

  private async toggleFavoriteModelUnlocked(
    provider: LLMProviderId,
    model: string,
    desiredFavorite?: boolean,
  ): Promise<void> {
    const currentFavorites = this.settings.favoriteAnswerModels || [];
    const isFavorite = currentFavorites.some(
      (favorite) => favorite.provider === provider && favorite.model === model,
    );
    const targetFavorite =
      desiredFavorite === undefined ? !isFavorite : desiredFavorite;

    if (isFavorite === targetFavorite) {
      if (this.draftSettings.favoriteAnswerModels) {
        const draftHasIt = (this.draftSettings.favoriteAnswerModels || []).some(
          (f) => f.provider === provider && f.model === model,
        );
        if (draftHasIt !== targetFavorite) {
          this.draftSettings.favoriteAnswerModels = currentFavorites.map(
            (f) => ({ ...f }),
          );
        }
      }
      return;
    }

    const previousSettings = this.settings.favoriteAnswerModels;
    const previousDraft = this.draftSettings.favoriteAnswerModels;

    const favorites = currentFavorites.map((favorite) => ({ ...favorite }));
    const index = favorites.findIndex(
      (favorite) => favorite.provider === provider && favorite.model === model,
    );
    if (targetFavorite) {
      if (index < 0) favorites.push({ provider, model });
    } else if (index >= 0) favorites.splice(index, 1);
    this.settings.favoriteAnswerModels = favorites;
    this.draftSettings.favoriteAnswerModels = favorites.map((favorite) => ({
      ...favorite,
    }));
    try {
      await this.saveSettings();
    } catch (err) {
      this.settings.favoriteAnswerModels = previousSettings;
      this.draftSettings.favoriteAnswerModels = previousDraft;
      throw err;
    }
    const desktop = this.getDesktopBackend();
    if (desktop && desktop.status.state !== "stopped") {
      await desktop
        .call("apply_search_config", hotConfig(this.effectiveBackendSettings(this.settings)), 30_000)
        .catch(() => undefined);
    }
    for (const view of this.aiSearchViews) view.refreshModelSelector();
    this.dashboardViews?.forEach((view) => view.refreshModelSelector());
  }

  /** Create the single stable draft proxy the settings tab edits. Any later
   *  change schedules a debounced auto-apply — the settings tab has no save
   *  button; edits persist on their own (~0.7 s after the last keystroke). */
  private initDraft(settings: VaultSearchSettings): void {
    this.draftTarget = cloneSettings(settings);
    this.draftSettings = new Proxy(this.draftTarget, {
      set: (target, property, value) => {
        const applied = Reflect.set(target, property, value);
        if (applied) {
          this.draftDirty = true;
          this.scheduleDraftApply();
        }
        return applied;
      },
    });
  }

  /** Mutate the draft backing state in-place to the given settings and cancel
   *  any pending debounced auto-apply timer. Proxy identity remains unchanged. */
  restoreDraftInPlace(settings: VaultSearchSettings): void {
    this.cancelPendingDraftApply();
    this.syncDraftTo(settings);
  }

  /** Mutate the draft MCP servers slice in-place to the given server list. */
  restoreMcpServersInPlace(servers: McpServerSettings[]): void {
    this.draftTarget.mcpServers = cloneMcpServers(servers);
  }

  /** Cancel any scheduled auto-apply timer so stale keystrokes are not applied early. */
  cancelPendingDraftApply(): void {
    if (this.draftApplyTimer !== null) {
      clearTimeout(this.draftApplyTimer);
      this.draftApplyTimer = null;
    }
  }

  private async enqueueSettingsLock<T>(action: () => Promise<T>): Promise<T> {
    const prevQueue = this.settingsQueue;
    let releaseLock!: () => void;
    this.settingsQueue = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    await prevQueue.catch(() => undefined);
    try {
      return await action();
    } finally {
      releaseLock();
    }
  }

  /** Serialize transactional updates against concurrent settings auto-applies. */
  async withTransactionLock<T>(action: () => Promise<T>): Promise<T> {
    this.cancelPendingDraftApply();
    return this.enqueueSettingsLock(async () => {
      this.cancelPendingDraftApply();
      try {
        return await action();
      } finally {
        if (this.draftDirty) {
          this.scheduleDraftApply();
        }
      }
    });
  }

  /** Replace the draft's contents with the given settings WITHOUT scheduling
   *  an auto-apply (used after a successful apply). The proxy identity stays
   *  the same, so settings controls bound to it keep receiving edits. */
  private syncDraftTo(settings: VaultSearchSettings): void {
    for (const key of Object.keys(this.draftTarget) as Array<
      keyof VaultSearchSettings
    >) {
      if (!(key in settings)) {
        delete (this.draftTarget as any)[key];
      }
    }
    Object.assign(this.draftTarget, cloneSettings(settings));
  }

  /** Debounced auto-apply for draft edits (batches text-field keystrokes). */
  scheduleDraftApply(): void {
    if (this.draftApplyTimer !== null) clearTimeout(this.draftApplyTimer);
    this.draftApplyTimer = window.setTimeout(() => {
      this.draftApplyTimer = null;
      void this.applyDraftSettings().catch((error) => {
        new Notice(`설정 적용 실패: ${this.errorMessage(error)}`, 8000);
      });
    }, 700);
  }

  async applyDraftSettings(options?: { unlocked?: boolean }): Promise<void> {
    if (options?.unlocked) {
      return this.applyDraftSettingsUnlocked();
    }
    return this.enqueueSettingsLock(async () => {
      this.cancelPendingDraftApply();
      await this.applyDraftSettingsUnlocked();
      if (this.draftDirty) {
        this.scheduleDraftApply();
      }
    });
  }

  async applyDraftSettingsUnlocked(): Promise<void> {
    return this.applyDraftSettingsInternal();
  }

  private async applyDraftSettingsInternal(): Promise<void> {
    this.draftDirty = false;
    const previous = cloneSettings(this.settings);
    const next = cloneSettings(this.draftSettings);
    const impact = settingsImpact(previous, next);
    if (impact === "none") return;
    const desktop = this.getDesktopBackend();
    if (this.isMobileMode || !desktop) {
      this.settings = next;
      await this.saveSettings();
      if (!this.draftDirty) {
        this.syncDraftTo(this.settings);
      }
      if (
        previous.mobileSnapshotFolder !== next.mobileSnapshotFolder ||
        previous.mobileSearchBackend !== next.mobileSearchBackend
      ) {
        await this.mobileBackend?.reloadSnapshot().catch(() => undefined);
      }
      for (const view of this.aiSearchViews) view.refreshModelSelector();
      this.dashboardViews?.forEach((view) => view.refreshModelSelector());
      return;
    }
    if (
      previous.device !== next.device ||
      previous.engine !== next.engine ||
      previous.pythonExecutable !== next.pythonExecutable
    ) {
      await this.prepareRuntime(next, true);
    }
    const previousWasRunning = desktop.status.state !== "stopped";

    try {
      if (impact === "all" || impact === "vectors" || impact === "restart") {
        await desktop.stop();
        this.settings = next;
        await this.saveSettings();
        await desktop.start(false);
        await desktop.waitUntilReady();
        if (impact === "all")
          await desktop.call("rebuild_all", {}, 3_600_000);
        if (impact === "vectors")
          await desktop.call("rebuild_vectors", {}, 3_600_000);
        if (!previousWasRunning && this.settings.loadPolicy === "manual")
          await desktop.stop();
      } else {
        this.settings = next;
        await this.saveSettings();
        // Hot settings must reach a live backend even before the model loads
        // (lazy sidecar): the service applies them without the model. Scope
        // changes additionally need a ready index to reconcile.
        if (desktop.status.state !== "stopped") {
          await desktop.call(
            "apply_search_config",
            hotConfig(this.effectiveBackendSettings(next)),
          );
          if (impact === "scope" && this.isReady())
            await desktop.call("reconcile", { mode: "fast" }, 600_000);
        }
      }
      if (!this.draftDirty) {
        this.syncDraftTo(this.settings);
      }
      if (previous.mobileExportEnabled && !next.mobileExportEnabled) {
        if (this.mobileAutoPublishTimer !== null) {
          clearTimeout(this.mobileAutoPublishTimer);
          this.mobileAutoPublishTimer = null;
        }
      } else if (!previous.mobileExportEnabled && next.mobileExportEnabled) {
        this.scheduleUnifiedMobilePublish();
      }
      if (impact === "all" || impact === "vectors" || impact === "restart") {
        new Notice(
          impact === "all"
            ? "설정을 적용하고 전체 인덱스를 재구축했습니다."
            : impact === "vectors"
              ? "설정을 적용하고 벡터 인덱스를 재구축했습니다."
              : "설정을 적용하고 서비스를 재시작했습니다.",
        );
      }
    } catch (error) {
      await desktop.stop().catch(() => undefined);
      this.settings = previous;
      await this.saveSettings();
      if (!this.draftDirty) {
        this.syncDraftTo(previous);
      }
      if (previousWasRunning) {
        await desktop.start(false);
        await desktop.waitUntilReady();
      }
      if (this.draftDirty) this.scheduleDraftApply();
      throw error;
    } finally {
      // No full settings-tab re-render here: auto-apply fires while the user
      // is typing, and a re-render resets the scroll position. The status
      // line refreshes in place via backend status events; the panel model
      // selector is the only part that must rebuild.
      for (const view of this.aiSearchViews) view.refreshModelSelector();
      this.dashboardViews?.forEach((view) => view.refreshModelSelector());
    }
  }

  async ensureSanitizedConfig(): Promise<void> {
    const desktop = this.getDesktopBackend();
    if (this.isMobileMode || !desktop) return;
    if (!this.startupConfigSanitized) {
      try {
        await desktop.persistServiceConfig();
        this.startupConfigSanitized = true;
      } catch {
        new Notice(
          "Vault Search 시작 실패: SERVICE_CONFIG_WRITE_FAILED",
          10000,
        );
        throw new Error("SERVICE_CONFIG_WRITE_FAILED");
      }
    }
  }

  async startBackend(): Promise<void> {
    const desktop = this.requireDesktop();
    await this.ensureSanitizedConfig();
    // If a sidecar is already live (plugin reload, previous Start), attach
    // instead of inspecting Python and killing the process. That hang is
    // what left the Start button spinning.
    await desktop.start(false);
    const state = desktop.status.state;
    if (state === "stopped" || state === "error" || state === "starting") {
      await this.prepareRuntime(this.settings, false);
      await desktop.start(false);
    }
    this.settingTab?.display();
    void desktop
      .ensureStarted()
      .then(() => this.completeStartup())
      .catch(
        (error) =>
          new Notice(
            `Vault Search 시작 실패: ${this.errorMessage(error)}`,
            10000,
          ),
      );
  }

  async installCudaRuntime(): Promise<void> {
    return this.enqueueSettingsLock(async () => {
      this.cancelPendingDraftApply();
      await this.installCudaRuntimeInternal();
      if (this.draftDirty) {
        this.scheduleDraftApply();
      }
    });
  }

  private async installCudaRuntimeInternal(): Promise<void> {
    const desktop = this.requireDesktop();
    // A usable runtime already proves CUDA availability, and nvidia-smi may be
    // absent from PATH even when the driver works — so validate existing
    // runtimes first and only require the GPU probe when an install is needed.
    const current = await desktop.inspectPython(
      this.settings.pythonExecutable,
    );
    const cuda = await desktop.managedRuntime("cuda");
    if (current?.cudaAvailable || cuda?.cudaAvailable) {
      new Notice(
        current?.cudaAvailable
          ? "현재 런타임이 이미 CUDA를 사용 중입니다."
          : "설치된 CUDA 런타임이 이미 사용 가능합니다.",
        8000,
      );
      this.settingTab?.display();
      return;
    }
    if (!(await desktop.hasNvidiaGpu())) {
      throw new Error("NVIDIA GPU 또는 드라이버를 찾을 수 없습니다.");
    }
    if (!(await confirmRuntimeInstall(this.app, true))) return;
    const cpu = await desktop.managedRuntime("cpu");
    const basePython =
      current?.baseExecutable || cpu?.baseExecutable || "python";
    new Notice(
      "CUDA 런타임을 설치하고 있습니다. 수 분 이상 걸릴 수 있습니다.",
      10000,
    );
    const installed = await desktop.installManagedRuntime(
      "cuda",
      basePython,
      (text) => {
        if (text)
          this.runtimeSummary = `CUDA 설치 중: ${text.split(/\r?\n/).at(-1)}`;
      },
    );
    this.runtimeSummary = `런타임: CUDA ${installed.cudaBuild || ""} / ${installed.deviceName || "GPU"}`;
    this.runtimeWarning = null;
    if (this.settings.device === "cpu") {
      const active = current || cpu;
      this.runtimeSummary = active
        ? `런타임: CPU / PyTorch ${active.torchVersion} (CUDA 런타임 설치됨)`
        : "런타임: CPU (CUDA 런타임 설치됨)";
      new Notice(
        "CUDA 런타임을 설치했습니다. 현재 CPU 명시 설정은 유지됩니다.",
        10000,
      );
      this.settingTab?.display();
      return;
    }
    const previous = cloneSettings(this.settings);
    const wasRunning = desktop.status.state !== "stopped";
    try {
      if (wasRunning) await desktop.stop();
      this.settings.pythonExecutable = installed.pythonExecutable;
      this.draftSettings.pythonExecutable = installed.pythonExecutable;
      if (wasRunning) {
        await desktop.start(false);
        await desktop.waitUntilReady();
        await desktop.call("rebuild_vectors", {}, 3_600_000);
      }
      await this.saveSettings();
    } catch (error) {
      await desktop.stop().catch(() => undefined);
      this.settings = previous;
      this.syncDraftTo(previous);
      await this.saveSettings();
      if (wasRunning) {
        await desktop.start(false);
        await desktop.waitUntilReady();
      }
      throw error;
    }
    new Notice("CUDA 런타임 설치와 적용을 완료했습니다.", 10000);
    this.settingTab?.display();
  }

  async startLazyBackend(): Promise<void> {
    const desktop = this.requireDesktop();
    await this.ensureSanitizedConfig();
    await this.prepareRuntime(this.settings, false);
    await desktop.start(true);
    await desktop.waitUntilAvailable();
    this.settingTab?.display();
  }

  async ensureSearchStarted(): Promise<void> {
    const desktop = this.getDesktopBackend();
    if (this.isMobileMode || !desktop) {
      await this.backend.ensureStarted();
      return;
    }
    await this.ensureSanitizedConfig();
    if (
      desktop.status.state === "stopped" ||
      desktop.status.state === "error"
    ) {
      await this.prepareRuntime(this.settings, false);
    }
    await desktop.ensureStarted();
  }

  async provisionOnnx(): Promise<void> {
    const desktop = this.requireDesktop();
    await this.ensureSanitizedConfig();
    if (desktop.status.state === "stopped") {
      await this.prepareRuntime(this.settings, false);
      await desktop.start(false);
      try {
        await desktop.waitUntilAvailable();
      } catch {
        /* sidecar may be in error state until the derived graph exists */
      }
    }
    const result = await desktop.call<{
      provisioned: boolean;
      path?: string;
    }>("provision_onnx", {}, 600_000);
    if (!result.provisioned) throw new Error("ONNX 파생 모델 생성 실패");
    new Notice("ONNX 파생 모델을 생성했습니다. 서비스를 재시작합니다.", 8000);
    await this.restartBackend();
  }

  async provisionBackend(): Promise<void> {
    const desktop = this.requireDesktop();
    await this.ensureSanitizedConfig();
    await desktop.stop();
    await desktop.ensureBackendProvisioned({ force: true });
    await this.refreshBackendInstall();
    new Notice("Python 백엔드를 설치했습니다. 서비스를 재시작합니다.", 8000);
    await this.restartBackend();
  }

  async stopBackend(): Promise<void> {
    this.startupPrepared = false;
    await this.backend.stop();
    this.settingTab?.display();
  }
  async restartBackend(): Promise<void> {
    const desktop = this.requireDesktop();
    this.startupPrepared = false;
    await this.ensureSanitizedConfig();
    await this.prepareRuntime(this.settings, false);
    await desktop.restart();
    await this.completeStartup();
    this.settingTab?.display();
    new Notice("Vault Search Service를 재시작했습니다.");
  }

  async previewScope(): Promise<{ count: number; sample: string[] }> {
    await this.ensureSearchStarted();
    return this.backend.call("preview_scope", {}, 120_000);
  }

  async reconcile(mode: "fast" | "strict" = "strict"): Promise<void> {
    await this.ensureSearchStarted();
    const result = await this.backend.call<Record<string, unknown>>(
      "reconcile",
      { mode },
      600_000,
    );
    new Notice(
      result.rebuild_required
        ? `재구축 필요: ${result.reason}`
        : "인덱스 증분 대조를 완료했습니다.",
      8000,
    );
    this.settingTab?.display();
  }

  async rebuildAll(): Promise<void> {
    await this.ensureSearchStarted();
    new Notice("전체 인덱스 재구축을 시작합니다. 백그라운드에서 진행됩니다.");
    void this.backend
      .call<{ files: number; chunks: number }>("rebuild_all", {}, 3_600_000)
      .then((result) => {
        new Notice(
          `전체 재구축 완료: 파일 ${result.files}개, 청크 ${result.chunks}개`,
          10000,
        );
        this.settingTab?.display();
      })
      .catch(
        (error) =>
          new Notice(
            `Vault Search 재구축 실패: ${this.errorMessage(error)}`,
            10000,
          ),
      );
  }

  async rebuildVectors(): Promise<void> {
    await this.ensureSearchStarted();
    new Notice("벡터 인덱스 재구축을 시작합니다.");
    const result = await this.backend.call<{ chunks: number }>(
      "rebuild_vectors",
      {},
      3_600_000,
    );
    new Notice(`벡터 재구축 완료: 청크 ${result.chunks}개`, 10000);
    this.settingTab?.display();
  }

  /** Clamp the agent-extension settings to their protocol bounds so a
   *  hand-edited data.json can never produce an invalid sidecar config. */
  private normalizeAgentSettings(failedServerIds?: Set<string>): void {
    const s = this.settings;
    s.answerProjectRules = String(s.answerProjectRules || "").slice(0, 32_000);
    if (s.answerProjectRulesSource !== "agents-md")
      s.answerProjectRulesSource = "custom";
    s.mcpEnabled = Boolean(s.mcpEnabled);
    s.mcpServers = (Array.isArray(s.mcpServers) ? s.mcpServers : []).slice(
      0,
      20,
    );
    for (const server of s.mcpServers) {
      server.id = String(server.id || "").slice(0, 64);
      server.name = String(server.name || "").slice(0, 64);
      server.command = String(server.command || "");
      server.args = (Array.isArray(server.args) ? server.args : [])
        .map((arg) => String(arg))
        .slice(0, 64);
      server.envNames = (Array.isArray(server.envNames) ? server.envNames : [])
        .map((name) => String(name))
        .slice(0, 32);
      server.cwd = String(server.cwd || "vault");
      server.transport = server.transport === "http" ? "http" : "stdio";
      if (server.transport === "http") {
        if (failedServerIds && failedServerIds.has(server.id)) {
          // Failed migration: preserve raw URL for recovery/retry, keep disabled
          server.url = String(server.url || "");
          server.enabled = false;
        } else {
          server.url = toSafeOrigin(server.url);
        }
      } else {
        server.url = "";
      }
      server.enabled = server.enabled !== false;
      const policies: Record<string, McpToolPolicy> = {};
      for (const [tool, policy] of Object.entries(server.toolPolicies || {})) {
        if (policy === "deny" || policy === "ask" || policy === "allow") {
          policies[tool] = policy;
        }
      }
      server.toolPolicies = policies;
    }
    s.skillsEnabled = Boolean(s.skillsEnabled);
    s.skillRoots = (Array.isArray(s.skillRoots) ? s.skillRoots : []).slice(
      0,
      20,
    );
    for (const root of s.skillRoots) {
      root.id = String(root.id || "").slice(0, 64);
      root.path = String(root.path || "");
      root.enabled = root.enabled !== false;
    }
    s.enabledSkills = (Array.isArray(s.enabledSkills) ? s.enabledSkills : [])
      .map((id) => String(id))
      .slice(0, 1000);
  }

  // -------------------------------------------------------------------------
  // API agent extensions: project rules / MCP / skills
  // -------------------------------------------------------------------------

  /** Snapshot-import the vault-root AGENTS.md into the project rules draft.
   *  Deliberately a snapshot: later file edits never auto-apply (plan §7.1). */
  async importAgentsMd(): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath("AGENTS.md");
    if (!(file instanceof TFile)) {
      throw new Error("볼트 루트에 AGENTS.md 파일이 없습니다.");
    }
    const content = await this.app.vault.read(file);
    if (!content.trim()) {
      throw new Error("AGENTS.md가 비어 있습니다.");
    }
    const hash = sha256Hex(content);
    this.draftSettings.answerProjectRules = content.slice(0, 32_000);
    this.draftSettings.answerProjectRulesSource = "agents-md";
    this.draftSettings.answerProjectRulesImportedAt = new Date().toISOString();
    this.draftSettings.answerProjectRulesHash = hash.slice(0, 12);
    new Notice("AGENTS.md 내용을 가져왔습니다. 설정 적용 후 저장됩니다.", 6000);
  }

  clearProjectRules(): void {
    this.draftSettings.answerProjectRules = "";
    this.draftSettings.answerProjectRulesSource = "custom";
    this.draftSettings.answerProjectRulesImportedAt = undefined;
    this.draftSettings.answerProjectRulesHash = undefined;
  }

  /** Open the Smart-Composer-style editor modal. Without an id this edits a
   *  fresh draft entry that is only committed to the settings list on save;
   *  cancelling a brand-new entry also purges any env values saved while
   *  filling the form so nothing orphaned survives (plan §12.3). */
  openMcpServerEditor(serverId?: string): void {
    const existing = (this.draftSettings.mcpServers || []).find(
      (server) => server.id === serverId,
    );
    const working = existing
      ? {
          ...existing,
          args: [...existing.args],
          envNames: [...existing.envNames],
          toolPolicies: { ...existing.toolPolicies },
        }
      : {
          id: createUuid(),
          name: `서버 ${(this.draftSettings.mcpServers || []).length + 1}`,
          enabled: true,
          transport: "stdio" as const,
          command: "",
          args: [],
          cwd: "vault",
          url: "",
          envNames: [],
          toolPolicies: {},
        };
    const coordinator = this.createMcpCoordinator();
    new McpServerEditorModal(this, working, {
      hasEnvValue: (name) => this.hasMcpEnvValue(working.id, name),
      hasHttpUrl: () => this.hasMcpHttpUrl(working.id, working.url),
      onSave: (savedWorking, staged) =>
        coordinator.saveServer(savedWorking, staged),
      onCancelledNew: () => {
        deleteServerSecrets(this.app, working);
      },
    }).open();
  }

  private createMcpCoordinator(): McpTransactionCoordinator {
    const desktop = this.requireDesktop();
    const self = this;
    return new McpTransactionCoordinator({
      app: self.app,
      get draftSettings() {
        return self.draftSettings;
      },
      set draftSettings(v: VaultSearchSettings) {
        self.draftSettings = v;
      },
      get settings() {
        return self.settings;
      },
      set settings(v: VaultSearchSettings) {
        self.settings = v;
      },
      backend: desktop,
      applyDraftSettings: (options) => self.applyDraftSettings(options),
      applyDraftSettingsUnlocked: () => self.applyDraftSettingsUnlocked(),
      saveSettings: () => self.saveSettings(),
      restoreDraftInPlace: (settings) => self.restoreDraftInPlace(settings),
      restoreMcpServersInPlace: (servers) =>
        self.restoreMcpServersInPlace(servers),
      cancelPendingDraftApply: () => self.cancelPendingDraftApply(),
      withTransactionLock: (action) => self.withTransactionLock(action),
      get settingTab() {
        return self.settingTab;
      },
    });
  }

  /** Remove a server in an atomic transaction via the coordinator. */
  async deleteMcpServer(serverId: string): Promise<void> {
    const coordinator = this.createMcpCoordinator();
    await coordinator.deleteServer(serverId);
  }

  async saveMcpEnvValue(
    serverId: string,
    envName: string,
    value: string,
  ): Promise<void> {
    setMcpSecret(this.app, serverId, envName, value);
    // Live rotation: push the fresh snapshot so a connected server picks up
    // the new value without waiting for a settings-triggered restart. The
    // sidecar reconnects only the server whose values changed.
    await this.getDesktopBackend()?.sendMcpSecrets().catch(() => undefined);
  }

  /** Delete one env value from secret storage and drop it from the sidecar's
   *  in-memory snapshot immediately (fix §5). */
  async removeMcpEnvValue(serverId: string, envName: string): Promise<void> {
    deleteMcpSecret(this.app, serverId, envName);
    await this.getDesktopBackend()?.sendMcpSecrets().catch(() => undefined);
  }

  /** Best-effort snapshot push after any secret lifecycle change. */
  private async notifyMcpSecretsChanged(): Promise<void> {
    try {
      await this.getDesktopBackend()?.sendMcpSecrets();
    } catch {
      /* the next start pushes the snapshot anyway */
    }
  }

  hasMcpEnvValue(serverId: string, envName: string): boolean {
    return hasMcpEnvSecret(this.app, serverId, envName);
  }

  hasMcpHttpUrl(serverId: string, expectedServerUrl?: string): boolean {
    return hasMcpHttpUrl(this.app, serverId, expectedServerUrl);
  }

  async refreshMcpStatus(): Promise<McpStatusResponse> {
    return this.backend.call<McpStatusResponse>("mcp_status", {}, 15_000);
  }

  async refreshMcpTools(): Promise<McpStatusResponse> {
    return this.backend.call<McpStatusResponse>("mcp_refresh", {}, 60_000);
  }

  async refreshSkillsStatus(): Promise<SkillsStatusResponse> {
    return this.backend.call<SkillsStatusResponse>("skills_status", {}, 30_000);
  }

  async rescanSkills(): Promise<SkillsStatusResponse> {
    return this.backend.call<SkillsStatusResponse>(
      "skills_refresh",
      {},
      60_000,
    );
  }

  private registerMobileCommands(): void {
    this.addCommand({
      id: "open-search",
      name: "Open search",
      callback: () => this.openSearch(),
    });
    this.addCommand({
      id: "open-ai-search",
      name: "Open AI Vault Search",
      callback: () => void this.openAiSearchPanel(),
    });
    this.addCommand({
      id: "ai-vault-search-sample-render",
      name: "AI Vault Search: 목록 렌더링 샘플 미리보기",
      callback: () => void this.renderSampleAnswer(),
    });
    this.addCommand({
      id: "search-selected-text",
      name: "Search selected text",
      editorCallback: (editor) => this.openSearch(selectedTextQuery(editor)),
    });
    this.addCommand({
      id: "reload-mobile-index",
      name: "Reload mobile search index",
      callback: () => {
        void this.reloadMobileSnapshot()
          .then(() => new Notice("모바일 검색 인덱스를 다시 불러왔습니다."))
          .catch((error) =>
            new Notice(`인덱스 새로고침 실패: ${this.errorMessage(error)}`, 8000),
          );
      },
    });
  }

  private registerCommands(): void {
    this.addCommand({
      id: "open-search",
      name: "Open search",
      callback: () => this.openSearch(),
    });
    this.addCommand({
      id: "open-ai-search",
      name: "Open AI Vault Search",
      callback: () => void this.openAiSearchPanel(),
    });
    this.addCommand({
      id: "open-wiki-dashboard",
      name: "Wiki Dashboard 열기",
      callback: () => void this.openWikiDashboard(),
    });
    this.addCommand({
      id: "knotes-export-mobile-preview",
      name: "K_Notes Mobile: 패키지 내보내기 미리보기",
      callback: () => {
        if (this.isMobileMode) {
          new Notice("이 명령은 PC 데스크톱에서만 실행할 수 있습니다.");
          return;
        }
        void (async () => {
          await loadLlmWikiExcludePatterns(this.app, true);
          const effectiveExcludes = getEffectiveExcludeGlobs(
            this.app,
            this.settings.excludeGlobs || [],
          );
          const files = this.app.vault.getMarkdownFiles();
          const docs = [];
          for (const f of files) {
            const isExcluded = classifyExportPath(f.path, effectiveExcludes) === "excluded";
            const content = isExcluded ? "" : await this.app.vault.read(f);
            docs.push({
              path: f.path,
              content,
              mtime: f.stat?.mtime ?? 0,
              size: f.stat?.size ?? content.length,
            });
          }
          const preview = previewKnotesExport(docs, {
            excludeGlobs: effectiveExcludes,
          });
          console.info("[knotes-mobile-export-preview]", preview);
          new Notice(
            `모바일 발행 미리보기: 대상 ${preview.eligibleDocs} (위키 ${preview.wikiDocs} · 원본 ${preview.sourceDocs}) · 제외 ${preview.excludedDocs} · 예상 ${Math.ceil(preview.estimatedBytes / 1024)} KiB`,
            10000,
          );
        })();
      },
    });
    this.addCommand({
      id: "knotes-export-mobile-publish",
      name: "K_Notes Mobile: 패키지 발행 (Gemini 768d · 9_System/knotes-mobile)",
      callback: () => {
        if (this.isMobileMode) {
          new Notice("이 명령은 PC 데스크톱에서만 실행할 수 있습니다.");
          return;
        }
        if (this.knotesMobilePublishInFlight) {
          new Notice("K_Notes Mobile 패키지 발행이 이미 진행 중입니다.");
          return;
        }
        new Notice("K_Notes Mobile 패키지를 발행하는 중…");
        void this.runUnifiedMobilePublish({ isBackground: false })
          .then(({ result, hasGeminiKey }) => {
            if (!result.ok) {
              new Notice(
                `모바일 패키지 발행 중단: ${result.reason ?? "알 수 없는 오류"}`,
                10000,
              );
              return;
            }
            const p = result.preview!;
            const modeLabel =
              result.vectorMode === "gemini-768"
                ? `Gemini 768차원 하이브리드 벡터 포함 (캐시 ${result.cachedChunks} · 신규 ${result.embeddedChunks})`
                : !hasGeminiKey
                  ? "키워드 전용 폴백 (Gemini API 키 미설정)"
                  : !this.settings.mobileExportEnabled
                    ? "키워드 전용 폴백 (외부 임베딩 비활성화)"
                    : `키워드 전용 폴백 (${result.reason ?? "오류"})`;
            new Notice(
              `발행 완료 (${result.releaseId}) · ${modeLabel} · 대상 ${p.eligibleDocs} (위키 ${p.wikiDocs} · 원본 ${p.sourceDocs}) · 벡터 청크 ${p.vectorChunks}`,
              10000,
            );
          })
          .catch((error) => {
            new Notice(
              `모바일 패키지 발행 실패: ${this.errorMessage(error)}`,
              10000,
            );
          });
      },
    });
    this.addCommand({
      id: "ai-vault-search-sample-render",
      name: "AI Vault Search: 목록 렌더링 샘플 미리보기",
      callback: () => void this.renderSampleAnswer(),
    });
    this.addCommand({
      id: "search-selected-text",
      name: "Search selected text",
      editorCallback: (editor) => this.openSearch(selectedTextQuery(editor)),
    });
    this.addCommand({
      id: "start-service",
      name: "Start search service",
      callback: () => void this.startBackend(),
    });
    this.addCommand({
      id: "stop-service",
      name: "Stop search service",
      callback: () => void this.stopBackend(),
    });
    this.addCommand({
      id: "restart-service",
      name: "Restart search service",
      callback: () => void this.restartBackend(),
    });
    this.addCommand({
      id: "reconcile-index",
      name: "Reconcile search index",
      callback: () => void this.reconcile(),
    });
    this.addCommand({
      id: "rebuild-index",
      name: "Rebuild complete search index",
      callback: () => void this.rebuildAll(),
    });
    this.addCommand({
      id: "rebuild-vectors",
      name: "Rebuild vector index",
      callback: () => void this.rebuildVectors(),
    });
    this.addCommand({
      id: "install-search-wrapper",
      name: "Install/update agent search wrapper (search.ps1)",
      callback: () => {
        void this.runSearchWrapperInstall()
          .then((result) => {
            new Notice(wrapperInstallNotice(result), 8000);
          })
          .catch(
            (error) =>
              new Notice(
                `Vault Search 오류: ${this.errorMessage(error)}`,
                8000,
              ),
          );
      },
    });
    this.addCommand({
      id: "copy-agent-rules",
      name: "Copy agent integration rules (Vault Search)",
      callback: () => {
        void this.copyAgentIntegrationRules();
      },
    });
    this.addCommand({
      id: "install-agent-integration",
      name: "Install agent integration (AGENTS.md + wrapper + skill)",
      callback: () => {
        void this.runAgentIntegrationInstall()
          .then((result) => {
            new Notice(agentIntegrationNotice(result), 8000);
          })
          .catch(
            (error) =>
              new Notice(
                `Vault Search 오류: ${this.errorMessage(error)}`,
                8000,
              ),
          );
      },
    });
  }

  async refreshAgentIntegration(): Promise<void> {
    const desktop = this.getDesktopBackend();
    if (!desktop) return;
    this.agentIntegration = await agentIntegrationStatus(
      desktop.vaultPath,
      desktop.pluginDir,
    );
    if (this._unloaded) return;
    this.settingTab?.display();
  }

  async runSearchWrapperInstall(): Promise<WrapperInstallResult> {
    const result = await installSearchWrapper(this.requireDesktop().pluginDir);
    await this.refreshAgentIntegration();
    return result;
  }

  async copyAgentIntegrationRules(): Promise<boolean> {
    return copyMarkdownToClipboard(buildAgentsRuleMarkdown(), (ok) => {
      new Notice(
        ok
          ? "에이전트 규칙 내용을 클립보드에 복사했습니다."
          : "에이전트 규칙 복사에 실패했습니다.",
        6000,
      );
    });
  }

  async runAgentIntegrationInstall(): Promise<AgentIntegrationResult> {
    const desktop = this.requireDesktop();
    const result = await installAgentIntegration(
      desktop.vaultPath,
      desktop.pluginDir,
    );
    await this.refreshAgentIntegration();
    return result;
  }

  private async prepareRuntime(
    target: VaultSearchSettings,
    interactive: boolean,
  ): Promise<void> {
    const desktop = this.requireDesktop();
    // Ensure the plugin-side backend matches the manifest before inspecting it:
    // inspectPython resolves vault_search via the backend folder, so a stale
    // (or not-yet-provisioned) folder would be read and every runtime rejected.
    await desktop.ensureBackendProvisioned();
    const cpu = await desktop.managedRuntime("cpu");
    const cuda = await desktop.managedRuntime("cuda");
    // Auto mode (empty or "python"): prefer a managed venv runtime so a
    // machine.json drift to an arbitrary system python is ignored; fall back
    // to the PATH python when no managed runtime exists yet. An explicit path
    // is inspected as-is and used when valid.
    let current: PythonRuntimeInfo | null = null;
    if (isAutoPython(target.pythonExecutable)) {
      current = cuda || cpu;
      if (!current) {
        const system = await desktop.inspectPython("python");
        if (system) current = system;
      }
    } else {
      current = await desktop.inspectPython(target.pythonExecutable);
    }
    const choose = (python: string, summary: string) => {
      target.pythonExecutable = python;
      this.runtimeSummary = summary;
      this.runtimeWarning = null;
    };
    // Persist the resolved python to machine.json so the selection survives
    // restarts. Without this, every vault open re-derives the runtime from the
    // machine.json default ("python") and can pick a different python than the
    // previous session, which makes GPU/CPU behavior flip between restarts.
    const persist = () =>
      desktop.writeMachinePython(target.pythonExecutable);

    const hasGpu = await desktop.hasNvidiaGpu();
    const selection = selectRuntime(target.device, current, cpu, cuda, hasGpu);
    if (selection.kind === "error") throw new Error(selection.message);
    if (selection.kind === "selected") {
      const selected = selection.runtime;
      choose(
        selected.pythonExecutable,
        selected.cudaAvailable
          ? `런타임: CUDA ${selected.cudaBuild || ""} / ${selected.deviceName || "GPU"}`
          : `런타임: CPU / PyTorch ${selected.torchVersion}`,
      );
      await persist();
      return;
    }
    if (selection.kind === "cpu-fallback" && !interactive) {
      target.pythonExecutable = selection.runtime.pythonExecutable;
      this.runtimeSummary = `런타임: CPU / PyTorch ${selection.runtime.torchVersion}`;
      this.runtimeWarning = selection.warning;
      await persist();
      return;
    }

    const install =
      interactive &&
      (await confirmRuntimeInstall(this.app, target.device === "cuda"));
    if (!install) {
      if (target.device === "cuda")
        throw new Error(
          interactive
            ? "CUDA 런타임 설치가 취소되어 설정을 적용하지 않았습니다."
            : "CUDA 런타임이 없습니다. 설정에서 CUDA 런타임을 먼저 설치해 주세요.",
        );
      const selected =
        selection.kind === "cpu-fallback" ? selection.runtime : cpu || current;
      if (!selected) throw new Error("사용 가능한 CPU 검색 런타임이 없습니다.");
      target.pythonExecutable = selected.pythonExecutable;
      this.runtimeSummary = `런타임: CPU / PyTorch ${selected.torchVersion}`;
      this.runtimeWarning =
        "NVIDIA GPU가 감지됐지만 CUDA 런타임이 설치되지 않아 CPU를 사용합니다.";
      await persist();
      return;
    }

    const basePython =
      current?.baseExecutable || cpu?.baseExecutable || "python";
    try {
      new Notice(
        "CUDA 런타임을 설치하고 있습니다. 수 분 이상 걸릴 수 있습니다.",
        10000,
      );
      const installed = await desktop.installManagedRuntime(
        "cuda",
        basePython,
        (text) => {
          if (text)
            this.runtimeSummary = `CUDA 설치 중: ${text.split(/\r?\n/).at(-1)}`;
        },
      );
      choose(
        installed.pythonExecutable,
        `런타임: CUDA ${installed.cudaBuild || ""} / ${installed.deviceName || "GPU"}`,
      );
    } catch (error) {
      if (target.device === "cuda") throw error;
      const selected = cpu || current;
      if (!selected) throw error;
      target.pythonExecutable = selected.pythonExecutable;
      this.runtimeSummary = `런타임: CPU / PyTorch ${selected.torchVersion}`;
      this.runtimeWarning = `CUDA 런타임 설치 실패로 CPU를 사용합니다: ${this.errorMessage(error)}`;
    }
    await persist();
  }

  private handleStatus(status: BackendStatus): void {
    // Update only the settings-tab status line in place — a full display()
    // re-render resets the scroll position and steals focus while the user
    // edits settings.
    this.settingTab?.updateBackendStatus(status);
    this.searchModal?.updateBackendStatus(status);
    for (const view of this.aiSearchViews) view.updateBackendStatus(status);
    this.dashboardViews?.forEach((view) => view.updateBackendStatus(status));
    if (
      !this.isMobileMode &&
      (status.state === "ready" || status.state === "ready_no_index")
    ) {
      if (this.startupPrepared) void this.queue?.flush();
      else void this.completeStartup();
    }
  }

  private async completeStartup(): Promise<void> {
    if (
      this.isMobileMode ||
      !this.getDesktopBackend() ||
      this.startupPrepared ||
      this.startupInProgress ||
      !this.isReady()
    )
      return;
    this.startupInProgress = true;
    try {
      this.queue?.clear();
      if (this.settings.startupReconcile) {
        const result = await this.backend.call<Record<string, unknown>>(
          "reconcile",
          { mode: "fast" },
          600_000,
        );
        if (result.rebuild_required) {
          const status = this.backend.status;
          const action =
            status.recommended_action === "rebuild_vectors"
              ? "벡터 재구축"
              : "전체 재구축";
          new Notice(
            `Vault Search 인덱스에 호환성 문제가 있습니다. 설정에서 ${action}을 실행하세요.`,
            8000,
          );
        }
      }
      this.startupPrepared = true;
    } finally {
      this.startupInProgress = false;
    }
    await this.queue?.flush();
  }

  private isReady(): boolean {
    const state = this.backend.status.state;
    return state === "ready" || state === "ready_no_index";
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  openSearch(initialQuery = ""): void {
    this.searchModal?.close();
    this.searchModal = new VaultSearchModal(this, initialQuery);
    this.searchModal.open();
  }

  async openSearchResult(
    location: SearchResultLocation,
    keepPanel = false,
  ): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(location.path);
    if (!(file instanceof TFile)) {
      new Notice(`파일을 찾을 수 없습니다: ${location.path}`);
      return;
    }
    await this.app.workspace.getLeaf(keepPanel ? "tab" : false).openFile(file, {
      active: true,
      eState: { line: location.line - 1 },
    });
    if (!keepPanel) this.searchModal?.close();
  }

  async openAiSearchPanel(initialQuery = ""): Promise<void> {
    const leaf =
      this.app.workspace.getLeavesOfType(VIEW_TYPE_VAULT_AI_SEARCH)[0] ??
      this.app.workspace.getRightLeaf(false);
    if (!leaf) {
      new Notice("AI Vault Search 패널을 열 수 없습니다.");
      return;
    }
    const currentState = leaf.getViewState();
    await leaf.setViewState({
      type: VIEW_TYPE_VAULT_AI_SEARCH,
      active: true,
      state: {
        ...(currentState.state || {}),
        ...(initialQuery ? { query: initialQuery } : {}),
      },
    });
    await this.app.workspace.revealLeaf(leaf);
  }

  async openWikiDashboard(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(
      VIEW_TYPE_WIKI_DASHBOARD,
    )[0];
    if (existing) {
      await this.app.workspace.revealLeaf(existing);
      return;
    }
    const leaf = this.app.workspace.getLeaf("tab");
    if (!leaf) {
      new Notice("Wiki Dashboard 탭을 열 수 없습니다.");
      return;
    }
    await leaf.setViewState({
      type: VIEW_TYPE_WIKI_DASHBOARD,
      active: true,
    });
    await this.app.workspace.revealLeaf(leaf);
  }

  registerAiView(view: VaultSearchItemView): void {
    this.aiSearchViews.add(view);
  }

  registerDashboardView(view: AiStatusViewSubscriber): void {
    this.dashboardViews.add(view);
  }

  unregisterDashboardView(view: AiStatusViewSubscriber): void {
    this.dashboardViews.delete(view);
  }

  /** Command handler for "목록 렌더링 샘플 미리보기": open the panel and
   *  render the fixed sample so list rendering can be checked without the
   *  model (answers vary per question, so a fixed sample is the only way to
   *  reproduce a rendering case). */
  private async renderSampleAnswer(): Promise<void> {
    await this.openAiSearchPanel();
    const view = [...this.aiSearchViews][0];
    if (!view) {
      new Notice("AI Vault Search 패널을 먼저 열어 주세요.");
      return;
    }
    view.renderSample();
  }

  unregisterAiView(view: VaultSearchItemView): void {
    this.aiSearchViews.delete(view);
  }

  openSearchSettings(): void {
    const setting = (
      this.app as typeof this.app & {
        setting: { open(): void; openTabById(id: string): void };
      }
    ).setting;
    setting.open();
    setting.openTabById(this.manifest.id);
  }

  searchModalClosed(modal: VaultSearchModal): void {
    if (this.searchModal === modal) this.searchModal = null;
  }
}
