import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceLeaf, type StubElement } from "obsidian";
import { BackendCallError } from "../../src/backend-interface";
import { buildAnswerTransport } from "../../src/answer-transport";
import { DEFAULT_SETTINGS } from "../../src/constants";
import {
  WikiDashboardView,
  type AiStatusViewSubscriber,
  type WikiDashboardOwner,
} from "../../src/dashboard/dashboard-view";
import {
  VaultSearchItemView,
  type SearchItemViewOwner,
} from "../../src/search-item-view";
import type { AnswerResult, AnswerStartResponse } from "../../src/types";

const SAMPLE_RESULT: AnswerResult = {
  answer: "현장 점검을 마치고 견적 비교 중입니다. [S1]",
  citations: [
    {
      id: "S1",
      file_path: "8_Wiki/issues/apt/주차장 도색 공사.md",
      start_line: 17,
      heading_path: ["주차장 도색 공사"],
      rank: 1,
      score: 0.9,
    },
  ],
  evidence: [
    {
      id: "S1",
      file_path: "8_Wiki/issues/apt/주차장 도색 공사.md",
      start_line: 17,
      heading_path: ["주차장 도색 공사"],
      rank: 1,
      score: 0.9,
      content: "현장 점검을 마쳤고 업체 견적을 비교 중이다.",
    },
  ],
  provider: "openai",
  model: "gpt-5.6",
  grounded: true,
  diagnostics: {
    retrieved_count: 1,
    context_chars: 25,
    answer_chars: 22,
  },
};

function flushAsync(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

describe("AnswerTransport & WikiDashboardView session (PC-02)", () => {
  beforeEach(() => {
    vi.stubGlobal("document", {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("buildAnswerTransport retries once on MODEL_LOADING and preserves continue/cancel/status", async () => {
    let startAttempts = 0;
    let ensureCalls = 0;
    const called: Array<{ method: string; params?: Record<string, unknown> }> = [];
    const transport = buildAnswerTransport({
      settings: { answerTimeoutSeconds: 60 },
      backend: {
        status: { state: "ready" },
        call: async <T>(method: string, params?: Record<string, unknown>): Promise<T> => {
          called.push({ method, params });
          if (method === "answer_start") {
            startAttempts++;
            if (startAttempts === 1) {
              throw new BackendCallError("MODEL_LOADING", "loading");
            }
            return { status: "complete", run_id: "r1", result: SAMPLE_RESULT } as T;
          }
          if (method === "answer_continue") {
            return { status: "complete", run_id: "r1", result: SAMPLE_RESULT } as T;
          }
          if (method === "answer_status") {
            return { status: "running", run_id: "r1" } as T;
          }
          return { cancelled: true } as T;
        },
      },
      ensureSearchStarted: async () => {
        ensureCalls++;
      },
    });

    const res = await transport.start({
      query: "주차장 도색",
      conversation: [],
      run_id: "run-123456",
    });
    expect(res.status).toBe("complete");
    expect(startAttempts).toBe(2);
    expect(ensureCalls).toBe(2);

    await transport.continue("r1", [{ call_id: "c1", decision: "allow_once" }]);
    await transport.status("r1");
    await transport.cancel("r1");
    expect(called.map((c) => c.method)).toEqual([
      "answer_start",
      "answer_start",
      "answer_continue",
      "answer_status",
      "answer_cancel",
    ]);
  });

  it("keeps dashboard and right panel sessions completely independent", async () => {
    const cancelledRunIds: string[] = [];
    const resolvers = new Map<string, (value: AnswerStartResponse) => void>();
    const registeredDash = new Set<AiStatusViewSubscriber>();
    const registeredPanel = new Set<VaultSearchItemView>();

    const sharedBackend = {
      status: { state: "ready" as const },
      call: async <T>(method: string, params?: Record<string, unknown>): Promise<T> => {
        if (method === "answer_start") {
          const runId = String(params?.run_id);
          return new Promise<T>((resolve) => {
            resolvers.set(runId, resolve as (value: AnswerStartResponse) => void);
          });
        }
        if (method === "answer_cancel") {
          cancelledRunIds.push(String(params?.run_id));
          return { cancelled: true } as T;
        }
        return {} as T;
      },
    };

    const settings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "openai" as const,
      answerModel: "gpt-5.6",
    };

    const dashOwner: WikiDashboardOwner = {
      app: {} as unknown as WikiDashboardOwner["app"],
      settings,
      backend: sharedBackend,
      ensureSearchStarted: async () => undefined,
      openSearchResult: async () => undefined,
      openSearchSettings: () => undefined,
      getAnswerModelOptions: () => [{ provider: "openai", model: "gpt-5.6" }],
      setAnswerModel: async () => undefined,
      getAnswerReasoningEffortOptions: () => ["auto", "high"],
      setAnswerReasoningEffort: async () => undefined,
      registerDashboardView: (v) => registeredDash.add(v),
      unregisterDashboardView: (v) => registeredDash.delete(v),
    };
    const panelOwner: SearchItemViewOwner = {
      app: {} as unknown as SearchItemViewOwner["app"],
      settings,
      backend: sharedBackend,
      ensureSearchStarted: async () => undefined,
      openSearchResult: async () => undefined,
      openSearchSettings: () => undefined,
      getAnswerModelOptions: () => [{ provider: "openai", model: "gpt-5.6" }],
      setAnswerModel: async () => undefined,
      getAnswerReasoningEffortOptions: () => ["auto", "high"],
      setAnswerReasoningEffort: async () => undefined,
      toggleFavoriteModel: async () => undefined,
      registerAiView: (v) => registeredPanel.add(v),
      unregisterAiView: (v) => registeredPanel.delete(v),
    };

    const dashView = new WikiDashboardView(new WorkspaceLeaf(), dashOwner);
    const panelView = new VaultSearchItemView(new WorkspaceLeaf(), panelOwner);
    await (dashView as unknown as { onOpen(): Promise<void> }).onOpen();
    await (panelView as unknown as { onOpen(): Promise<void> }).onOpen();

    const dashInput = (dashView.contentEl as unknown as StubElement).querySelector(".vs-dash-input")!;
    dashInput.value = "대시보드 질문";
    dashInput.dispatch("input");
    (dashView.contentEl as unknown as StubElement).querySelector(".vs-dash-send-btn")!.dispatch("click");
    await flushAsync();

    const dashRunId = (dashView as unknown as { session: { activeRun: string } }).session.activeRun;
    expect(dashRunId).toBeTruthy();

    // Start a separate request on right panel
    (panelView as unknown as { submitQuestion(q: string): void }).submitQuestion("우측 패널 질문");
    await flushAsync();
    const panelRunId = (panelView as unknown as { session: { activeRun: string } }).session.activeRun;
    expect(panelRunId).toBeTruthy();
    expect(panelRunId).not.toBe(dashRunId);

    // Closing dashboard cancels ONLY dashboard's run
    await (dashView as unknown as { onClose(): Promise<void> }).onClose();
    await flushAsync();
    expect(cancelledRunIds).toEqual([dashRunId]);
    expect((panelView as unknown as { session: { activeRun: string } }).session.activeRun).toBe(panelRunId);

    // Resolve late dashboard response — must be ignored; panel unaffected
    resolvers.get(dashRunId)?.({
      status: "complete",
      run_id: dashRunId,
      result: SAMPLE_RESULT,
    });
    await flushAsync();

    await (panelView as unknown as { onClose(): Promise<void> }).onClose();
  });

  it("handles approval, cancel, late response, and preserves prior successful answer on error", async () => {
    let phase = 0;
    let continueCalls = 0;
    let modelSetCalls = 0;
    let effortSetCalls = 0;
    let lateResolve: ((v: AnswerStartResponse) => void) | null = null;

    const owner: WikiDashboardOwner = {
      app: {} as unknown as WikiDashboardOwner["app"],
      settings: {
        ...DEFAULT_SETTINGS,
        answerProvider: "openai",
        answerModel: "gpt-5.6",
        favoriteAnswerModels: [
          { provider: "openai", model: "gpt-5.6" },
          { provider: "deepseek", model: "deepseek-v4-flash" },
        ],
      },
      backend: {
        status: { state: "ready" },
        call: async <T>(method: string): Promise<T> => {
          if (method === "answer_start") {
            phase++;
            if (phase === 1) {
              return {
                status: "approval_required",
                run_id: "run-approval",
                expires_at: "2026-12-27T00:00:00Z",
                calls: [
                  {
                    call_id: "c1",
                    tool_name: "mcp__fs__list",
                    server_name: "fs",
                    display_name: "목록 조회",
                    arguments: { path: "." },
                  },
                ],
              } as T;
            }
            if (phase === 2) {
              return new Promise<T>((resolve) => {
                lateResolve = resolve as (v: AnswerStartResponse) => void;
              });
            }
            throw new BackendCallError("LLM_TIMEOUT", "timeout");
          }
          if (method === "answer_continue") {
            continueCalls++;
            return {
              status: "complete",
              run_id: "run-approval",
              result: SAMPLE_RESULT,
            } as T;
          }
          return { cancelled: true } as T;
        },
      },
      ensureSearchStarted: async () => undefined,
      openSearchResult: async () => undefined,
      openSearchSettings: () => undefined,
      getAnswerModelOptions: () => [
        { provider: "openai", model: "gpt-5.6" },
        { provider: "deepseek", model: "deepseek-v4-flash" },
      ],
      setAnswerModel: async () => {
        modelSetCalls++;
      },
      getAnswerReasoningEffortOptions: () => ["auto", "low", "high"],
      setAnswerReasoningEffort: async () => {
        effortSetCalls++;
      },
      registerDashboardView: () => undefined,
      unregisterDashboardView: () => undefined,
    };

    const view = new WikiDashboardView(new WorkspaceLeaf(), owner);
    await (view as unknown as { onOpen(): Promise<void> }).onOpen();
    const root = view.contentEl as unknown as StubElement;

    // Model & effort selectors wired
    const selects = root.querySelectorAll(".vs-dash-select");
    expect(selects).toHaveLength(2);
    selects[0].value = "deepseek::deepseek-v4-flash";
    selects[0].dispatch("change");
    selects[1].value = "high";
    selects[1].dispatch("change");
    await flushAsync();
    expect(modelSetCalls).toBe(1);
    expect(effortSetCalls).toBe(1);

    // 1. Submit -> approval_required -> click "한 번 허용" twice -> continue called ONCE
    const input = root.querySelector(".vs-dash-input")!;
    input.value = "도색 진행 상황";
    input.dispatch("input");
    root.querySelector(".vs-dash-send-btn")!.dispatch("click");
    await flushAsync();

    const approvalButtons = root.querySelectorAll(".vault-tool-approval button");
    expect(approvalButtons.length).toBeGreaterThanOrEqual(3);
    approvalButtons[0].dispatch("click");
    approvalButtons[0].dispatch("click");
    await flushAsync();
    expect(continueCalls).toBe(1);
    expect(root.querySelector(".vs-dash-answer-body")!.flattenedText).toContain(
      "현장 점검을 마치고 견적 비교 중입니다.",
    );

    // 2. Submit second query -> cancel -> late response ignored
    input.value = "취소할 질문";
    input.dispatch("input");
    root.querySelector(".vs-dash-send-btn")!.dispatch("click");
    await flushAsync();
    root.querySelector(".vs-dash-cancel-btn")!.dispatch("click");
    await flushAsync();
    lateResolve?.({
      status: "complete",
      run_id: "late",
      result: { ...SAMPLE_RESULT, answer: "늦게 도착한 응답" },
    });
    await flushAsync();
    expect(root.querySelector(".vs-dash-answer-body")!.flattenedText).not.toContain(
      "늦게 도착한 응답",
    );
    expect(root.querySelector(".vs-dash-answer-body")!.flattenedText).toContain(
      "현장 점검을 마치고 견적 비교 중입니다.",
    );

    // 3. Submit third query -> LLM_TIMEOUT -> previous successful answer preserved + retry button shown
    input.value = "타임아웃 질문";
    input.dispatch("input");
    root.querySelector(".vs-dash-send-btn")!.dispatch("click");
    await flushAsync();
    expect(root.querySelector(".vs-dash-error-box")!.flattenedText).toContain("시간이 초과");
    expect(root.querySelector(".vs-dash-answer-body")!.flattenedText).toContain(
      "현장 점검을 마치고 견적 비교 중입니다.",
    );

    await (view as unknown as { onClose(): Promise<void> }).onClose();
  });
});
