import type { App } from "obsidian";
import { BackendCallError, type ISearchBackend } from "../backend-interface";
import type { BackendStatus, ToolDecision, VaultSearchSettings } from "../types";
import { MobileAgentRunner } from "./agent-runner";
import { MobileProviderError } from "./llm-client";
import { MobileSearchEngine } from "./search-engine";
import { MobileSnapshotError, MobileSnapshotStore } from "./snapshot-store";

export class MobileBackendManager implements ISearchBackend {
  readonly store: MobileSnapshotStore;
  readonly searchEngine: MobileSearchEngine;
  readonly agentRunner: MobileAgentRunner;
  private statusValue: BackendStatus = { state: "stopped" };

  constructor(
    app: App,
    private readonly getSettings: () => VaultSearchSettings,
    private readonly getGeminiApiKey: () => string,
    private readonly getProviderApiKey: (
      provider: VaultSearchSettings["answerProvider"],
    ) => string,
    private readonly statusChanged: (status: BackendStatus) => void,
  ) {
    this.store = new MobileSnapshotStore(app, () => this.getSettings().mobileSnapshotFolder);
    this.searchEngine = new MobileSearchEngine(
      this.store,
      getSettings,
      getGeminiApiKey,
    );
    this.agentRunner = new MobileAgentRunner(
      app,
      this.searchEngine,
      getSettings,
      getProviderApiKey,
    );
  }

  get status(): BackendStatus {
    return { ...this.statusValue };
  }

  private setStatus(next: BackendStatus): void {
    this.statusValue = next;
    this.statusChanged({ ...next });
  }

  async ensureStarted(): Promise<void> {
    try {
      const loaded = await this.store.ensureLoaded();
      if (!loaded) {
        this.setStatus({
          state: "ready_no_index",
          files: 0,
          chunks: 0,
          count_available: true,
        });
        return;
      }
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
    this.store.clear();
    await this.ensureStarted();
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
            "모바일 인덱스가 아직 동기화되지 않았습니다.",
          );
        }
        const query = String(params.query || "");
        const outcome = await this.searchEngine.search(query, {
          topK:
            typeof params.top_k === "number" ? params.top_k : undefined,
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
            "모바일 인덱스가 아직 동기화되지 않았습니다.",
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
    this.store.clear();
    this.setStatus({ state: "stopped" });
  }
}
