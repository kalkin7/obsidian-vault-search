import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../../src/constants";
import type { VaultSearchSettings } from "../../src/types";

const requestUrlMock = vi.fn();

vi.mock("obsidian", async () => {
  const actual = await vi.importActual<typeof import("./obsidian-stub")>(
    "./obsidian-stub",
  );
  class TFile {
    constructor(public path: string) {}
  }
  return {
    ...actual,
    TFile,
    requestUrl: (...args: unknown[]) => requestUrlMock(...args),
  };
});

import { TFile } from "obsidian";
import { MobileAgentRunner } from "../../src/mobile/agent-runner";
import type { MobileSearchEngine } from "../../src/mobile/search-engine";

function makeFakeApp(notes: Record<string, string>): App {
  const tfiles = new Map<string, TFile>();
  for (const p of Object.keys(notes)) {
    const tf = new (TFile as unknown as new (p: string) => TFile)(p);
    tfiles.set(p, tf);
  }
  return {
    vault: {
      getAbstractFileByPath: (p: string) => tfiles.get(p) ?? null,
      getMarkdownFiles: () => [...tfiles.values()],
      cachedRead: async (file: TFile) => notes[file.path] ?? "",
    },
  } as unknown as App;
}

describe("MobileAgentRunner", () => {
  beforeEach(() => {
    requestUrlMock.mockReset();
  });

  it("runs OpenAI Responses tool loop (vault_search, vault_read, vault_grep) and normalizes citations", async () => {
    const app = makeFakeApp({
      "notes/a.md": "전기차 충전소는 지상 1층에 있습니다.",
      "notes/b.md": "정기 점검일은 매월 첫째 주 금요일입니다.",
    });
    const fakeSearch = {
      search: vi.fn(async () => ({
        mode: "hybrid" as const,
        results: [
          {
            rank: 1,
            file_path: "notes/a.md",
            score: 0.05,
            content: "전기차 충전소는 지상 1층에 있습니다.",
            heading_path: ["위치"],
            start_line: 1,
          },
        ],
      })),
    } as unknown as MobileSearchEngine;
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "openai",
      answerModel: "gpt-5.6",
    };
    const runner = new MobileAgentRunner(
      app,
      fakeSearch,
      () => settings,
      () => "sk-test",
    );

    requestUrlMock
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "gpt-5.6",
          output: [
            {
              type: "function_call",
              call_id: "c1",
              name: "vault_read",
              arguments: JSON.stringify({ file: "notes/b.md" }),
            },
            {
              type: "function_call",
              call_id: "c2",
              name: "vault_grep",
              arguments: JSON.stringify({ pattern: "금요일" }),
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "gpt-5.6",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: "충전소는 지상 1층이며 [S1], 점검은 매월 첫째 주 금요일입니다 [S2]. [S99]",
                },
              ],
            },
          ],
        },
      });

    const resp = await runner.start({ query: "충전소 위치와 점검일" });
    expect(resp.status).toBe("complete");
    if (resp.status !== "complete") return;
    expect(resp.result.answer).not.toContain("[S99]");
    expect(resp.result.citations.map((c) => c.id)).toEqual(["S1", "S2"]);
    expect(resp.result.grounded).toBe(true);
    expect(resp.result.toolActivity?.map((t) => t.toolName)).toEqual([
      "vault_read",
      "vault_grep",
    ]);
  });

  it("pauses on turn budget and resumes on extend or forces answer on answer_now", async () => {
    const app = makeFakeApp({ "notes/a.md": "테스트 본문" });
    const fakeSearch = {
      search: vi.fn(async () => ({
        mode: "lexical_fallback" as const,
        results: [
          {
            rank: 1,
            file_path: "notes/a.md",
            score: 0.05,
            content: "테스트 본문",
            heading_path: [],
            start_line: 1,
          },
        ],
      })),
    } as unknown as MobileSearchEngine;
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "deepseek",
      answerModel: "deepseek-v4-flash",
      answerDeepMaxTurns: 1,
    };
    const runner = new MobileAgentRunner(
      app,
      fakeSearch,
      () => settings,
      () => "ds-key",
    );

    requestUrlMock
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "deepseek-v4-flash",
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: "tc1",
                    function: {
                      name: "vault_search",
                      arguments: JSON.stringify({ query: "추가" }),
                    },
                  },
                ],
              },
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "deepseek-v4-flash",
          choices: [
            { message: { content: "최종 답변입니다 [S1]." } },
          ],
        },
      });

    const startResp = await runner.start({ query: "테스트", run_id: "r1" });
    expect(startResp.status).toBe("approval_required");
    if (startResp.status !== "approval_required") return;
    expect(startResp.calls[0]?.call_id).toBe("turn_budget");

    const contResp = await runner.continue("r1", [
      { call_id: "turn_budget", decision: "extend" },
    ]);
    expect(contResp.status).toBe("complete");
    if (contResp.status !== "complete") return;
    expect(contResp.result.answer).toContain("[S1]");
  });

  it("falls back to single-shot completion when provider returns HTTP 400 tools unsupported", async () => {
    const app = makeFakeApp({ "notes/a.md": "폴백 근거" });
    const fakeSearch = {
      search: vi.fn(async () => ({
        mode: "lexical_fallback" as const,
        results: [
          {
            rank: 1,
            file_path: "notes/a.md",
            score: 0.05,
            content: "폴백 근거",
            heading_path: [],
            start_line: 1,
          },
        ],
      })),
    } as unknown as MobileSearchEngine;
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "opencode-go",
      answerModel: "deepseek-v4.1-flash",
    };
    const runner = new MobileAgentRunner(
      app,
      fakeSearch,
      () => settings,
      () => "og-key",
    );

    requestUrlMock
      .mockResolvedValueOnce({
        status: 400,
        json: { error: { message: "tools not supported" } },
      })
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "deepseek-v4.1-flash",
          choices: [{ message: { content: "단일 답변입니다 [S1]." } }],
        },
      });

    const resp = await runner.start({ query: "폴백 테스트" });
    expect(resp.status).toBe("complete");
    if (resp.status !== "complete") return;
    expect(resp.result.answer).toContain("[S1]");
    expect(resp.result.diagnostics.deep).toBe(false);
  });

  it("rejects empty model, marks failed start cleanly, and rejects continue on cancelled runs", async () => {
    const app = makeFakeApp({ "notes/a.md": "테스트" });
    const fakeSearch = {
      search: vi.fn(async () => {
        throw new Error("search boom");
      }),
    } as unknown as MobileSearchEngine;
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "openai",
      answerModel: "",
    };
    const runner = new MobileAgentRunner(
      app,
      fakeSearch,
      () => settings,
      () => "sk-test",
    );

    await expect(runner.start({ query: "질문" })).rejects.toMatchObject({
      code: "LLM_MODEL_MISSING",
    });

    settings.answerModel = "gpt-5.6";
    await expect(runner.start({ query: "질문", run_id: "r-fail" })).rejects.toThrow(
      "search boom",
    );
    expect(runner.status("r-fail").status).toBe("failed");

    (fakeSearch.search as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      mode: "lexical_fallback",
      results: [],
    });
    settings.answerDeepMaxTurns = 1;
    requestUrlMock.mockResolvedValueOnce({
      status: 200,
      json: {
        model: "gpt-5.6",
        output: [
          {
            type: "function_call",
            call_id: "c1",
            name: "vault_search",
            arguments: JSON.stringify({ query: "more" }),
          },
        ],
      },
    });
    const paused = await runner.start({ query: "질문", run_id: "r-cancel" });
    expect(paused.status).toBe("approval_required");
    runner.cancel("r-cancel");
    await expect(
      runner.continue("r-cancel", [{ call_id: "turn_budget", decision: "answer_now" }]),
    ).rejects.toMatchObject({ code: "ANSWER_CANCELLED" });
  });

  it("blocks traversal vault_read paths, respects glob boundaries, and guards vault_grep ReDoS", async () => {
    const app = makeFakeApp({
      "notes/a.md": "hello",
      "my_node_modules/a.md": "needle",
    });
    const fakeSearch = {
      search: vi.fn(async () => ({
        mode: "lexical_fallback" as const,
        results: [],
      })),
    } as unknown as MobileSearchEngine;
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "openai",
      answerModel: "gpt-5.6",
      excludeGlobs: ["**/node_modules/**"],
      answerProjectRules: "항상 간결하게 답한다.",
      answerDeepMaxTurns: 1,
    };
    const runner = new MobileAgentRunner(
      app,
      fakeSearch,
      () => settings,
      () => "sk-test",
    );

    requestUrlMock
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "gpt-5.6",
          output: [
            {
              type: "function_call",
              call_id: "t1",
              name: "vault_read",
              arguments: JSON.stringify({ file: "notes/.." }),
            },
            {
              type: "function_call",
              call_id: "t2",
              name: "vault_read",
              arguments: JSON.stringify({ file: "/etc/passwd" }),
            },
            {
              type: "function_call",
              call_id: "t3",
              name: "vault_read",
              arguments: JSON.stringify({ file: "C:/secret.md" }),
            },
            {
              type: "function_call",
              call_id: "t4",
              name: "vault_grep",
              arguments: JSON.stringify({ pattern: "(a+)+$" }),
            },
            {
              type: "function_call",
              call_id: "t5",
              name: "vault_grep",
              arguments: JSON.stringify({ pattern: "n.*?dle" }),
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        status: 200,
        json: {
          model: "gpt-5.6",
          output: [{ type: "message", content: [{ type: "output_text", text: "완료 [S1]" }] }],
        },
      });

    const startResp = await runner.start({
      query: "보안 테스트",
      run_id: "r-sec",
      conversation: [{ role: "user", content: "이전 질문" }],
    });
    expect(startResp.status).toBe("approval_required");

    const finalResp = await runner.continue("r-sec", [
      { call_id: "turn_budget", decision: "answer_now" },
    ]);
    expect(finalResp.status).toBe("complete");
    if (finalResp.status !== "complete") return;
    // t1-t4 failed with errors, t5 matched my_node_modules/a.md (not excluded by **/node_modules/**)
    expect(finalResp.result.toolActivity?.map((a) => a.status)).toEqual([
      "error",
      "error",
      "error",
      "error",
      "success",
    ]);
    // Verify forceFinalAnswer preserved project rules and conversation history
    const secondBody = JSON.parse(requestUrlMock.mock.calls[1][0].body);
    expect(secondBody.instructions).toContain("항상 간결하게 답한다.");
    expect(secondBody.input[0]).toEqual({ role: "user", content: "이전 질문" });
  });

  it("supports command-code provider with CommandCode-Session-Id header and does not treat MissingSessionID as LLM_TOOLS_UNSUPPORTED", async () => {
    const app = makeFakeApp({ "notes/a.md": "커맨드 코드 테스트" });
    const fakeSearch = {
      search: vi.fn(async () => ({
        mode: "lexical_fallback" as const,
        results: [
          {
            rank: 1,
            file_path: "notes/a.md",
            score: 0.05,
            content: "커맨드 코드 테스트",
            heading_path: [],
            start_line: 1,
          },
        ],
      })),
    } as unknown as MobileSearchEngine;
    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      answerProvider: "command-code",
      answerModel: "deepseek/deepseek-v4.1-flash",
    };
    const runner = new MobileAgentRunner(
      app,
      fakeSearch,
      () => settings,
      () => "cc-key",
    );

    requestUrlMock.mockResolvedValueOnce({
      status: 200,
      json: {
        model: "deepseek/deepseek-v4.1-flash",
        choices: [{ message: { content: "응답 [S1]" } }],
      },
    });
    const ok = await runner.start({ query: "테스트" });
    expect(ok.status).toBe("complete");
    const headers = requestUrlMock.mock.calls[0][0].headers;
    expect(headers["CommandCode-Session-Id"]).toMatch(/^vault-search-/);
    expect(headers["x-opencode-session"]).toBeUndefined();

    requestUrlMock.mockResolvedValueOnce({
      status: 400,
      json: { error: { message: "Missing session id" } },
    });
    await expect(runner.start({ query: "세션 에러 테스트" })).rejects.toMatchObject({
      code: "LLM_BAD_RESPONSE",
    });
  });
});
