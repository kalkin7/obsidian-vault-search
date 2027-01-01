import type { App } from "obsidian";
import { BackendCallError, type ISearchBackend } from "../backend-interface";
import type { BackendStatus, ToolDecision, VaultSearchSettings } from "../types";
import { MobileAgentRunner } from "./agent-runner";
import { KnotesPackageStore } from "./knotes-package-store";
import { KnotesMobileSearchEngine } from "./knotes-search-engine";
import { MobileProviderError } from "./llm-client";
import {
  MobileSearchEngine,
  type IMobileSearchEngine,
  type MobileSearchOutcome,
} from "./search-engine";
import {
  SeekBridgeError,
  SeekBridgeSearchEngine,
  type SeekAvailabilityReason,
} from "./seek-bridge";
import { MobileSnapshotError, MobileSnapshotStore } from "./snapshot-store";

export class MobileBackendManager implements ISearchBackend {
  readonly knotesStore: KnotesPackageStore;
  readonly knotesEngine: KnotesMobileSearchEngine;
  readonly store: MobileSnapshotStore;
  readonly searchEngine: MobileSearchEngine;
  readonly seekBridge: SeekBridgeSearchEngine;
  readonly agentRunner: MobileAgentRunner;
  private statusValue: BackendStatus = { state: "stopped" };
  private loadedSnapshotKind: "knotes" | "legacy" | null = null;

  constructor(
    app: App,
    private readonly getSettings: () => VaultSearchSettings,
    private readonly getGeminiApiKey: () => string,
    private readonly getProviderApiKey: (
      provider: VaultSearchSettings["answerProvider"],
    ) => string,
    private readonly statusChanged: (status: BackendStatus) => void,
  ) {
    this.knotesStore = new KnotesPackageStore(
      app,
      () => this.getSettings().mobileSnapshotFolder,
    );
    this.knotesEngine = new KnotesMobileSearchEngine(
      this.knotesStore,
      getSettings,
      getGeminiApiKey,
    );
    this.store = new MobileSnapshotStore(
      app,
      () => this.getSettings().mobileSnapshotFolder,
    );
    this.searchEngine = new MobileSearchEngine(
      this.store,
      getSettings,
      getGeminiApiKey,
    );
    this.seekBridge = new SeekBridgeSearchEngine(app, getSettings);
    const delegatingEngine: IMobileSearchEngine = {
      search: (query, options) => this.runSearch(query, options),
    };
    this.agentRunner = new MobileAgentRunner(
      app,
      delegatingEngine,
      getSettings,
      getProviderApiKey,
    );
  }

  get status(): BackendStatus {
    return { ...this.statusValue };
  }

  get activeEngine(): "seek" | "snapshot" {
    return this.resolveActiveEngine();
  }

  seekAvailability(): {
    available: boolean;
    reason: SeekAvailabilityReason;
  } {
    return this.seekBridge.inspectAvailability();
  }

  private resolveActiveEngine(): "seek" | "snapshot" {
    const pref = this.getSettings().mobileSearchBackend || "auto";
    if (pref === "seek") return "seek";
    if (pref === "snapshot") return "snapshot";
    return this.seekBridge.inspectAvailability().available ? "seek" : "snapshot";
  }

  private async runSearch(
    query: string,
    options?: { topK?: number; verbose?: boolean; intent?: string },
  ): Promise<MobileSearchOutcome> {
    if (this.resolveActiveEngine() === "seek") {
      return this.seekBridge.search(query, options);
    }
    if (!this.loadedSnapshotKind) {
      await this.ensureStarted();
    }
    if (this.loadedSnapshotKind === "knotes") {
      return this.knotesEngine.search(query, options);
    }
    return this.searchEngine.search(query, options);
  }

  private setStatus(next: BackendStatus): void {
    this.statusValue = next;
    this.statusChanged({ ...next });
  }

  async ensureStarted(options?: { forceRefresh?: boolean }): Promise<void> {
    if (this.resolveActiveEngine() === "seek") {
      const avail = this.seekBridge.inspectAvailability();
      if (!avail.available) {
        const message =
          avail.reason === "unsupported_version"
            ? "설치된 Seek 플러그인이 Vault Search 연동 API(searchForApi)를 지원하지 않습니다. 최신 Obsidian-Seek-knotes 빌드로 업데이트해 주세요."
            : "Seek 플러그인이 설치되어 있지 않거나 비활성화되어 있습니다.";
        this.setStatus({ state: "error", error: message });
        throw new BackendCallError("SEEK_UNAVAILABLE", message);
      }
      if (
        !options?.forceRefresh &&
        this.statusValue.state === "ready" &&
        this.statusValue.device === "seek-bridge"
      ) {
        return;
      }
      const stats = await this.seekBridge.getStats();
      const parsedMs = stats?.lastUpdatedAt
        ? Date.parse(stats.lastUpdatedAt)
        : NaN;
      const lastUpdatedEpoch = Number.isFinite(parsedMs)
        ? parsedMs / 1000
        : null;
      if (stats && stats.files === 0 && stats.chunks === 0) {
        this.setStatus({
          state: "ready_no_index",
          files: 0,
          chunks: 0,
          count_available: true,
          model_id: "Seek (on-device)",
          device: "seek-bridge",
        });
        return;
      }
      this.setStatus({
        state: "ready",
        files: stats?.files,
        chunks: stats?.chunks,
        last_updated_at: lastUpdatedEpoch,
        count_available: Boolean(stats),
        model_id: "Seek (on-device)",
        device: "seek-bridge",
      });
      return;
    }

    try {
      if (await this.knotesStore.hasPackage()) {
        const loadedKnotes = await this.knotesStore.ensureLoaded(
          Boolean(options?.forceRefresh),
        );
        if (loadedKnotes) {
          this.loadedSnapshotKind = "knotes";
          const m = loadedKnotes.pkg.manifest;
          const parsedMs = Date.parse(m.createdAt);
          const isGeminiModel =
            "modelId" in m.model && m.model.provider === "gemini-api";
          this.setStatus({
            state: "ready",
            files: m.counts.docs,
            chunks: m.counts.chunks,
            last_updated_at: Number.isFinite(parsedMs) ? parsedMs / 1000 : null,
            count_available: true,
            model_id: "modelId" in m.model ? m.model.modelId : m.model.repo,
            dimension: m.model.dim,
            device:
              isGeminiModel &&
              this.getGeminiApiKey().trim() &&
              m.counts.vectors > 0
                ? "gemini-api"
                : "lexical-only",
          });
          return;
        }
      }

      const loaded = await this.store.ensureLoaded();
      if (!loaded) {
        this.loadedSnapshotKind = null;
        this.setStatus({
          state: "ready_no_index",
          files: 0,
          chunks: 0,
          count_available: true,
        });
        return;
      }
      this.loadedSnapshotKind = "legacy";
      this.setStatus({
        state: "ready",
        files: loaded.manifest.file_count,
        chunks: loaded.manifest.chunk_count,
        last_updated_at: loaded.manifest.updated_at,
        count_available: true,
        model_id: loaded.manifest.embedding_model,
        dimension: loaded.manifest.embedding_dim,
        device: this.getGeminiApiKey().trim() ? "gemini-api" : "lexical-only",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setStatus({
        state: "error",
        error: message,
      });
      throw new BackendCallError(
        error instanceof MobileSnapshotError ? error.code : "MOBILE_INDEX_ERROR",
        message,
      );
    }
  }

  async reloadSnapshot(): Promise<void> {
    this.knotesStore.clear();
    this.store.clear();
    this.loadedSnapshotKind = null;
    await this.ensureStarted({ forceRefresh: true });
  }

  async call<T>(
    method: string,
    params: Record<string, unknown> = {},
    _timeoutMs?: number,
  ): Promise<T> {
    try {
      if (method === "search") {
        await this.ensureStarted();
        if (this.statusValue.state === "ready_no_index") {
          throw new BackendCallError(
            "INDEX_MISSING",
            this.resolveActiveEngine() === "seek"
              ? "Seek 인덱스가 아직 비어 있습니다. Seek에서 인덱스를 구축하거나 동기화해 주세요."
              : "모바일 인덱스가 아직 동기화되지 않았습니다.",
          );
        }
        const query = String(params.query || "");
        const outcome = await this.runSearch(query, {
          topK: typeof params.top_k === "number" ? params.top_k : undefined,
          verbose: Boolean(params.verbose),
          intent:
            typeof params.intent === "string" ? params.intent : undefined,
        });
        return {
          mode: outcome.mode,
          fallback_reason: outcome.fallbackReason,
          results: outcome.results,
        } as T;
      }
      if (method === "answer_start") {
        await this.ensureStarted();
        if (this.statusValue.state === "ready_no_index") {
          throw new BackendCallError(
            "INDEX_MISSING",
            this.resolveActiveEngine() === "seek"
              ? "Seek 인덱스가 아직 비어 있습니다. Seek에서 인덱스를 구축하거나 동기화해 주세요."
              : "모바일 인덱스가 아직 동기화되지 않았습니다.",
          );
        }
        return (await this.agentRunner.start({
          query: String(params.query || ""),
          conversation: params.conversation as
            | Array<{ role: "user" | "assistant"; content: string }>
            | undefined,
          max_context_chars:
            typeof params.max_context_chars === "number"
              ? params.max_context_chars
              : undefined,
          run_id:
            typeof params.run_id === "string" ? params.run_id : undefined,
        })) as T;
      }
      if (method === "answer_continue") {
        return (await this.agentRunner.continue(
          String(params.run_id || ""),
          (params.decisions || []) as Array<{
            call_id: string;
            decision: ToolDecision;
          }>,
        )) as T;
      }
      if (method === "answer_cancel") {
        return this.agentRunner.cancel(String(params.run_id || "")) as T;
      }
      if (method === "answer_status") {
        return this.agentRunner.status(String(params.run_id || "")) as T;
      }
      throw new BackendCallError(
        "UNKNOWN_METHOD",
        `모바일 모드에서 지원하지 않는 기능입니다: ${method}`,
      );
    } catch (error) {
      if (error instanceof BackendCallError) throw error;
      if (error instanceof SeekBridgeError) {
        throw new BackendCallError(error.code, error.message);
      }
      if (error instanceof MobileProviderError) {
        throw new BackendCallError(error.code, error.message);
      }
      if (error instanceof MobileSnapshotError) {
        throw new BackendCallError(error.code, error.message);
      }
      throw new BackendCallError(
        "MOBILE_BACKEND_ERROR",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  async stop(_detach?: boolean): Promise<void> {
    this.knotesStore.clear();
    this.store.clear();
    this.loadedSnapshotKind = null;
    this.setStatus({ state: "stopped" });
  }
}
