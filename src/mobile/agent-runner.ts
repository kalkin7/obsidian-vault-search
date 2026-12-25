import { normalizePath, TFile, type App } from "obsidian";
import { createUuid } from "../sha256";
import type {
  AnswerResult,
  AnswerStartResponse,
  PendingToolCall,
  ToolActivityEntry,
  ToolDecision,
  VaultSearchSettings,
} from "../types";
import type { AnswerStatusResponse } from "../answer-session";
import {
  buildAgentSystemPrompt,
  buildGroundingContext,
  buildSingleShotPrompt,
  formatSourceBlock,
  MAX_SOURCE_CHARS,
  normalizeCitations,
  sourceToEvidence,
  type GroundingSource,
} from "./grounding";
import {
  MobileLLMClient,
  MobileProviderError,
  type AgentMessage,
  type ToolDefinition,
} from "./llm-client";
import type { MobileSearchEngine } from "./search-engine";

const HARD_MAX_TURNS = 40;
const TURN_BUDGET_CALL_ID = "turn_budget";
const MAX_TOTAL_TOOL_CALLS = 30;
const MAX_ACTIVE_RUNS = 4;
const RUN_TTL_MS = 10 * 60 * 1000;
const MAX_GREP_MATCHES = 40;
const MAX_GREP_FILES = 20;
const MAX_READ_CHARS = 12_000;

const BUILTIN_TOOLS: ToolDefinition[] = [
  {
    name: "vault_search",
    description:
      "Hybrid (keyword+semantic) search over the Obsidian vault. Returns ranked snippets with [S#] source ids.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
      },
      required: ["query"],
    },
  },
  {
    name: "vault_read",
    description: "Read a full file from the vault by its relative path.",
    inputSchema: {
      type: "object",
      properties: {
        file: { type: "string", description: "Vault-relative file path" },
      },
      required: ["file"],
    },
  },
  {
    name: "vault_grep",
    description:
      "Regex scan across vault files. Use only to verify an exact known string or find scattered occurrences.",
    inputSchema: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Regex pattern" },
        glob: { type: "string", description: 'File glob, e.g. "**/*.md"' },
      },
      required: ["pattern"],
    },
  },
];

const MAX_GREP_PATTERN_CHARS = 200;
const MAX_GREP_MS = 2500;
const NESTED_QUANTIFIER_RE =
  /(\([^)]*[+*?][^)]*\)|\[[^\]]*\][+*?]|[+*?])\)?[+*?]|\{[0-9]+,[0-9]*\}[+*?]/;

function isSafeVaultRelativePath(raw: string): boolean {
  const slashNorm = (raw || "").trim().replace(/\\/g, "/");
  if (!slashNorm || slashNorm.startsWith("/") || /^[a-zA-Z]:/.test(slashNorm)) {
    return false;
  }
  const parts = slashNorm.split("/");
  return parts.every((part) => part !== "" && part !== "." && part !== "..");
}

function globToRegex(glob: string): RegExp {
  const norm = glob.replace(/\\/g, "/").trim();
  let regex = "^";
  let i = 0;
  while (i < norm.length) {
    const ch = norm[i];
    if (ch === "*") {
      if (norm[i + 1] === "*") {
        if (norm[i + 2] === "/") {
          regex += "(?:.*/)?";
          i += 3;
        } else {
          regex += ".*";
          i += 2;
        }
      } else {
        regex += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      regex += "[^/]";
      i += 1;
    } else {
      regex += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
      i += 1;
    }
  }
  regex += "$";
  return new RegExp(regex, "i");
}

function isPathInScope(
  relPath: string,
  includeGlobs: string[],
  excludeGlobs: string[],
): boolean {
  const norm = relPath.replace(/\\/g, "/");
  if (excludeGlobs.some((g) => globToRegex(g).test(norm))) return false;
  if (includeGlobs.length === 0) return true;
  return includeGlobs.some((g) => globToRegex(g).test(norm));
}

interface ActiveRunState {
  runId: string;
  query: string;
  createdAt: number;
  historyMessages: Array<{ role: "user" | "assistant"; content: string }>;
  messages: AgentMessage[];
  sources: GroundingSource[];
  activity: ToolActivityEntry[];
  turns: number;
  maxTurns: number;
  turnBudgetGrant: number;
  maxToolCallsPerTurn: number;
  toolCallCount: number;
  maxContextChars: number;
  maxOutputTokens: number;
  cancelled: boolean;
  client: MobileLLMClient;
  systemPrompt: string;
  status: "running" | "approval_required" | "complete" | "failed" | "cancelled";
  result?: AnswerResult;
  errorCode?: string;
  errorMessage?: string;
  pendingCalls?: PendingToolCall[];
}

export class MobileAgentRunner {
  private readonly runs = new Map<string, ActiveRunState>();

  constructor(
    private readonly app: App,
    private readonly searchEngine: MobileSearchEngine,
    private readonly getSettings: () => VaultSearchSettings,
    private readonly getProviderApiKey: (
      provider: VaultSearchSettings["answerProvider"],
    ) => string,
  ) {}

  private sweepExpired(): void {
    const now = Date.now();
    for (const [id, run] of this.runs) {
      if (now - run.createdAt > RUN_TTL_MS && run.status !== "running") {
        this.runs.delete(id);
      }
    }
    if (this.runs.size > MAX_ACTIVE_RUNS * 4) {
      const entries = [...this.runs.entries()]
        .filter(([, r]) => r.status !== "running")
        .sort((a, b) => a[1].createdAt - b[1].createdAt);
      for (const [id] of entries.slice(0, this.runs.size - MAX_ACTIVE_RUNS * 2)) {
        this.runs.delete(id);
      }
    }
  }

  private addSource(
    run: ActiveRunState,
    entry: {
      file_path: string;
      start_line: number;
      heading_path: string[];
      content: string;
      rank: number;
      score: number;
    },
  ): GroundingSource {
    const filePath = entry.file_path.replace(/\\/g, "/");
    const existing = run.sources.find(
      (s) =>
        s.file_path === filePath &&
        s.start_line === Math.max(1, entry.start_line),
    );
    if (existing) {
      const upgraded = entry.content.slice(0, MAX_SOURCE_CHARS);
      if (upgraded.length > existing.content.length) {
        existing.content = upgraded;
      }
      return existing;
    }
    const source: GroundingSource = {
      id: `S${run.sources.length + 1}`,
      file_path: filePath,
      start_line: Math.max(1, entry.start_line),
      heading_path: entry.heading_path,
      content: entry.content.slice(0, MAX_SOURCE_CHARS),
      rank: entry.rank,
      score: entry.score,
    };
    run.sources.push(source);
    return source;
  }

  private buildResult(
    run: ActiveRunState,
    rawAnswer: string,
    provider: VaultSearchSettings["answerProvider"],
    model: string,
    deep: boolean,
  ): AnswerResult {
    const norm = normalizeCitations(rawAnswer, run.sources);
    const evidence = run.sources.map(sourceToEvidence);
    return {
      answer: norm.answer,
      citations: norm.citations,
      evidence,
      provider,
      model,
      grounded: norm.citations.length > 0,
      groundingKind: norm.citations.length > 0 ? "vault" : "none",
      toolActivity: run.activity.slice(0, 60),
      diagnostics: {
        retrieved_count: run.sources.length,
        context_chars: run.sources.reduce((sum, s) => sum + s.content.length, 0),
        answer_chars: norm.answer.length,
        deep,
        turns: run.turns,
        tool_calls: run.toolCallCount,
        ...(norm.warning ? { citation_warning: norm.warning } : {}),
      },
    };
  }

  private async runToolSearch(
    run: ActiveRunState,
    queryText: string,
  ): Promise<string> {
    const outcome = await this.searchEngine.search(queryText, {
      topK: Math.min(12, this.getSettings().finalTopK),
      verbose: false,
    });
    if (outcome.results.length === 0) {
      return "(no search results)";
    }
    const blocks: string[] = [];
    for (const r of outcome.results) {
      const source = this.addSource(run, {
        file_path: r.file_path,
        start_line: r.start_line || 1,
        heading_path: r.heading_path || [],
        content: r.content,
        rank: r.rank,
        score: r.score,
      });
      blocks.push(formatSourceBlock(source));
      if (blocks.join("\n\n").length > 8000) break;
    }
    return blocks.join("\n\n");
  }

  private async runToolRead(
    run: ActiveRunState,
    rawFile: string,
  ): Promise<string> {
    if (!isSafeVaultRelativePath(rawFile)) {
      throw new Error("볼트 외부 경로는 읽을 수 없습니다.");
    }
    const rel = normalizePath(rawFile.replace(/\\/g, "/"));
    if (!isSafeVaultRelativePath(rel)) {
      throw new Error("볼트 외부 경로는 읽을 수 없습니다.");
    }
    const settings = this.getSettings();
    if (!isPathInScope(rel, settings.includeGlobs, settings.excludeGlobs)) {
      throw new Error("검색 범위 밖의 파일입니다.");
    }
    const file = this.app.vault.getAbstractFileByPath(rel);
    if (!(file instanceof TFile)) {
      throw new Error(`파일을 찾을 수 없습니다: ${rel}`);
    }
    const content = await this.app.vault.cachedRead(file);
    const trimmed = content.slice(0, MAX_READ_CHARS);
    const source = this.addSource(run, {
      file_path: file.path,
      start_line: 1,
      heading_path: [],
      content: trimmed,
      rank: run.sources.length + 1,
      score: 1.0,
    });
    return `<source id="${source.id}">\npath: ${source.file_path}\nline: 1\ncontent:\n${trimmed}\n</source>`;
  }

  private async runToolGrep(
    run: ActiveRunState,
    pattern: string,
    glob?: string,
  ): Promise<string> {
    if (!pattern) throw new Error("pattern is required");
    if (pattern.length > MAX_GREP_PATTERN_CHARS) {
      throw new Error(`정규식 패턴이 너무 깁니다 (최대 ${MAX_GREP_PATTERN_CHARS}자).`);
    }
    if (NESTED_QUANTIFIER_RE.test(pattern)) {
      throw new Error("과도한 백트래킹 위험이 있는 정규식 패턴입니다.");
    }
    let regex: RegExp;
    try {
      regex = new RegExp(pattern, "i");
    } catch {
      throw new Error(`유효하지 않은 정규식입니다: ${pattern}`);
    }
    const settings = this.getSettings();
    const files = this.app.vault.getMarkdownFiles();
    const globRegex = glob ? globToRegex(glob) : null;
    const matches: string[] = [];
    let matchedFiles = 0;
    const deadline = Date.now() + MAX_GREP_MS;
    let timedOut = false;

    for (let i = 0; i < files.length; i++) {
      if (run.cancelled) break;
      if (Date.now() > deadline) {
        timedOut = true;
        break;
      }
      if (i > 0 && i % 50 === 0) {
        await new Promise((resolve) => globalThis.setTimeout(resolve, 0));
      }
      const file = files[i];
      if (!isPathInScope(file.path, settings.includeGlobs, settings.excludeGlobs)) {
        continue;
      }
      if (globRegex && !globRegex.test(file.path)) continue;
      const content = await this.app.vault.cachedRead(file);
      if (!regex.test(content)) continue;
      const lines = content.split(/\r?\n/);
      let fileMatched = false;
      for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        if (!regex.test(lines[lineIdx])) continue;
        const snippet = lines[lineIdx].slice(0, 240);
        const source = this.addSource(run, {
          file_path: file.path,
          start_line: lineIdx + 1,
          heading_path: [],
          content: snippet,
          rank: run.sources.length + 1,
          score: 0.5,
        });
        matches.push(`[${source.id}] ${file.path}:${lineIdx + 1}: ${snippet}`);
        fileMatched = true;
        if (matches.length >= MAX_GREP_MATCHES) break;
      }
      if (fileMatched) matchedFiles += 1;
      if (matches.length >= MAX_GREP_MATCHES || matchedFiles >= MAX_GREP_FILES) {
        break;
      }
    }
    if (!matches.length) {
      return timedOut ? "(grep timed out with no matches)" : "(no grep matches)";
    }
    return timedOut
      ? `${matches.join("\n")}\n…[grep time budget reached]`
      : matches.join("\n");
  }

  async start(params: {
    query: string;
    conversation?: Array<{ role: "user" | "assistant"; content: string }>;
    max_context_chars?: number;
    run_id?: string;
    deep?: boolean;
  }): Promise<AnswerStartResponse> {
    this.sweepExpired();
    const settings = this.getSettings();
    const query = String(params.query || "").trim();
    if (!query) {
      throw new MobileProviderError("INVALID_QUERY", "질문이 비어 있습니다.");
    }
    const runId = params.run_id || createUuid();
    const existing = this.runs.get(runId);
    if (existing) {
      if (existing.status === "complete" && existing.result) {
        return { status: "complete", run_id: runId, result: existing.result };
      }
      if (existing.status === "approval_required" && existing.pendingCalls) {
        return {
          status: "approval_required",
          run_id: runId,
          expires_at: new Date(existing.createdAt + RUN_TTL_MS).toISOString(),
          calls: existing.pendingCalls,
        };
      }
    }

    const provider = settings.answerProvider;
    const model = String(settings.answerModel || "").trim();
    if (!model) {
      throw new MobileProviderError(
        "LLM_MODEL_MISSING",
        "답변 모델이 선택되지 않았습니다. 설정에서 모델을 선택해 주세요.",
      );
    }
    const apiKey = this.getProviderApiKey(provider);
    if (!apiKey) {
      throw new MobileProviderError(
        "LLM_API_KEY_MISSING",
        `${provider} API 키가 설정되지 않았습니다. 설정에서 API 키를 입력해 주세요.`,
      );
    }

    const maxContextChars = Math.max(
      8000,
      Math.min(
        32_000,
        Number(params.max_context_chars) || settings.answerMaxContextChars,
      ),
    );
    const turnBudget = Math.max(1, Math.min(30, settings.answerDeepMaxTurns || 10));
    const maxPerTurn = Math.max(
      1,
      Math.min(16, settings.answerDeepMaxToolCallsPerTurn || 6),
    );
    const historyMessages = (params.conversation || [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
      .slice(-8)
      .map((m) => ({ role: m.role, content: String(m.content) }));

    const run: ActiveRunState = {
      runId,
      query,
      createdAt: Date.now(),
      historyMessages,
      messages: [],
      sources: [],
      activity: [],
      turns: 0,
      maxTurns: turnBudget,
      turnBudgetGrant: turnBudget,
      maxToolCallsPerTurn: maxPerTurn,
      toolCallCount: 0,
      maxContextChars,
      maxOutputTokens: settings.answerMaxOutputTokens || 4000,
      cancelled: false,
      client: new MobileLLMClient({
        provider,
        model,
        apiKey,
        reasoningEffort: settings.answerReasoningEffort,
        timeoutSeconds: settings.answerTimeoutSeconds,
        isCancelled: () => run.cancelled,
      }),
      systemPrompt: buildAgentSystemPrompt(settings.answerProjectRules || ""),
      status: "running",
    };
    this.runs.set(runId, run);

    // Seed initial search results.
    let seededContext = "";
    try {
      const initialSearch = await this.searchEngine.search(query, {
        topK: settings.finalTopK,
        verbose: false,
      });
      const built = buildGroundingContext(
        initialSearch.results,
        Math.min(maxContextChars, 12_000),
      );
      run.sources.push(...built.sources);
      seededContext = built.context;
    } catch (error) {
      run.status = run.cancelled ? "cancelled" : "failed";
      run.errorCode =
        error instanceof MobileProviderError ? error.code : "SEARCH_FAILED";
      run.errorMessage = error instanceof Error ? error.message : String(error);
      throw error;
    }

    if (params.deep === false) {
      return this.finishSingleShot(run, run.historyMessages);
    }

    for (const msg of run.historyMessages) {
      run.messages.push({ role: msg.role, content: msg.content });
    }
    const seedText = seededContext
      ? `질문:\n${query}\n\n초기 검색 결과 (참고용 후보):\n${seededContext}`
      : `질문:\n${query}\n\n초기 검색 결과: (없음)`;
    run.messages.push({ role: "user", content: seedText });

    return this.advance(run);
  }

  private boundSourcesForFinalPrompt(run: ActiveRunState): GroundingSource[] {
    const out: GroundingSource[] = [];
    let used = 0;
    for (const source of run.sources) {
      const blockLen = formatSourceBlock(source).length + (out.length ? 2 : 0);
      if (used + blockLen > run.maxContextChars) break;
      out.push(source);
      used += blockLen;
    }
    return out;
  }

  private async finishSingleShot(
    run: ActiveRunState,
    historyMessages: Array<{ role: "user" | "assistant"; content: string }>,
  ): Promise<AnswerStartResponse> {
    try {
      const bounded = this.boundSourcesForFinalPrompt(run);
      const prompt = buildSingleShotPrompt(run.query, bounded);
      const completion = await run.client.complete(
        prompt.system,
        [...historyMessages, { role: "user", content: prompt.user }],
        run.maxOutputTokens,
      );
      run.turns += 1;
      const result = this.buildResult(
        run,
        completion.text,
        completion.provider,
        completion.model,
        false,
      );
      run.status = "complete";
      run.result = result;
      return { status: "complete", run_id: run.runId, result };
    } catch (error) {
      run.status = run.cancelled ? "cancelled" : "failed";
      run.errorCode =
        error instanceof MobileProviderError ? error.code : "ANSWER_FAILED";
      run.errorMessage = error instanceof Error ? error.message : String(error);
      throw error;
    }
  }

  private async advance(run: ActiveRunState): Promise<AnswerStartResponse> {
    while (true) {
      if (run.cancelled) {
        run.status = "cancelled";
        throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
      }

      if (run.turns >= run.maxTurns || run.toolCallCount >= MAX_TOTAL_TOOL_CALLS) {
        if (run.maxTurns < HARD_MAX_TURNS && run.toolCallCount < MAX_TOTAL_TOOL_CALLS) {
          const call: PendingToolCall = {
            call_id: TURN_BUDGET_CALL_ID,
            tool_name: "turn_budget",
            server_name: "AI Vault Search",
            display_name: "조사 한도 도달",
            description: `현재까지 ${run.turns}턴(도구 호출 ${run.toolCallCount}회)을 사용했습니다. 추가로 조사하거나 지금까지의 근거로 답변할 수 있습니다.`,
            arguments: {
              turns: run.turns,
              max_turns: run.maxTurns,
              tool_calls: run.toolCallCount,
            },
          };
          run.status = "approval_required";
          run.pendingCalls = [call];
          return {
            status: "approval_required",
            run_id: run.runId,
            expires_at: new Date(run.createdAt + RUN_TTL_MS).toISOString(),
            calls: [call],
          };
        }
        return this.forceFinalAnswer(run);
      }

      let turn;
      try {
        turn = await run.client.completeWithTools(
          run.systemPrompt,
          run.messages,
          BUILTIN_TOOLS,
          run.maxOutputTokens,
        );
      } catch (error) {
        if (
          error instanceof MobileProviderError &&
          error.code === "LLM_TOOLS_UNSUPPORTED"
        ) {
          return this.finishSingleShot(run, run.historyMessages);
        }
        run.status = run.cancelled ? "cancelled" : "failed";
        if (error instanceof MobileProviderError) {
          run.errorCode = error.code;
          run.errorMessage = error.message;
        }
        throw error;
      }

      run.turns += 1;
      if (turn.toolCalls.length === 0) {
        const result = this.buildResult(
          run,
          turn.text,
          turn.provider,
          turn.model,
          true,
        );
        run.status = "complete";
        run.result = result;
        return { status: "complete", run_id: run.runId, result };
      }

      run.messages.push({
        role: "assistant",
        content: turn.text || null,
        toolCalls: turn.toolCalls,
      });

      const executable = turn.toolCalls.slice(0, run.maxToolCallsPerTurn);
      const skipped = turn.toolCalls.slice(run.maxToolCallsPerTurn);

      for (const call of executable) {
        if (run.cancelled) {
          run.status = "cancelled";
          throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
        }
        run.toolCallCount += 1;
        const started = Date.now();
        let output = "";
        let status: ToolActivityEntry["status"] = "success";
        try {
          if (call.malformedArguments) {
            throw new Error("Invalid tool arguments JSON");
          }
          if (call.name === "vault_search") {
            output = await this.runToolSearch(
              run,
              String(call.arguments.query || ""),
            );
          } else if (call.name === "vault_read") {
            output = await this.runToolRead(
              run,
              String(call.arguments.file || ""),
            );
          } else if (call.name === "vault_grep") {
            output = await this.runToolGrep(
              run,
              String(call.arguments.pattern || ""),
              call.arguments.glob ? String(call.arguments.glob) : undefined,
            );
          } else {
            throw new Error(`Unsupported tool on mobile: ${call.name}`);
          }
        } catch (error) {
          status = "error";
          output = `TOOL_ERROR: ${error instanceof Error ? error.message : String(error)}`;
        }
        run.activity.push({
          toolName: call.name,
          status,
          durationMs: Date.now() - started,
        });
        run.messages.push({
          role: "tool",
          toolCallId: call.id,
          content: output,
        });
      }

      for (const call of skipped) {
        run.messages.push({
          role: "tool",
          toolCallId: call.id,
          content: "TOOL_ERROR: Per-turn tool call limit reached.",
        });
      }
    }
  }

  private async forceFinalAnswer(run: ActiveRunState): Promise<AnswerStartResponse> {
    if (run.cancelled) {
      run.status = "cancelled";
      throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
    }
    try {
      const bounded = this.boundSourcesForFinalPrompt(run);
      const prompt = buildSingleShotPrompt(run.query, bounded);
      const finalSystem = `${run.systemPrompt}\n\n${prompt.system}`;
      const completion = await run.client.complete(
        finalSystem,
        [...run.historyMessages, { role: "user", content: prompt.user }],
        run.maxOutputTokens,
      );
      const result = this.buildResult(
        run,
        completion.text,
        completion.provider,
        completion.model,
        true,
      );
      run.status = "complete";
      run.result = result;
      return { status: "complete", run_id: run.runId, result };
    } catch (error) {
      run.status = run.cancelled ? "cancelled" : "failed";
      run.errorCode =
        error instanceof MobileProviderError ? error.code : "ANSWER_FAILED";
      run.errorMessage = error instanceof Error ? error.message : String(error);
      throw error;
    }
  }

  async continue(
    runId: string,
    decisions: Array<{ call_id: string; decision: ToolDecision }>,
  ): Promise<AnswerStartResponse> {
    const run = this.runs.get(runId);
    if (!run) {
      throw new MobileProviderError("RUN_NOT_FOUND", "실행 정보를 찾을 수 없습니다.");
    }
    if (run.cancelled || run.status === "cancelled") {
      throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
    }
    if (run.status === "complete" && run.result) {
      return { status: "complete", run_id: runId, result: run.result };
    }
    if (Date.now() - run.createdAt > RUN_TTL_MS) {
      run.status = "failed";
      run.errorCode = "RUN_EXPIRED";
      throw new MobileProviderError("RUN_EXPIRED", "실행 대기 시간이 만료되었습니다.");
    }
    if (run.status !== "approval_required") {
      throw new MobileProviderError(
        "ANSWER_INVALID_PARAMS",
        "현재 승인 대기 중인 실행이 아닙니다.",
      );
    }
    const budgetDecision = decisions.find((d) => d.call_id === TURN_BUDGET_CALL_ID);
    run.pendingCalls = undefined;
    run.status = "running";
    if (budgetDecision?.decision === "extend") {
      run.maxTurns = Math.min(HARD_MAX_TURNS, run.maxTurns + run.turnBudgetGrant);
      return this.advance(run);
    }
    return this.forceFinalAnswer(run);
  }

  cancel(runId: string): { cancelled: boolean } {
    const run = this.runs.get(runId);
    if (!run) return { cancelled: false };
    run.cancelled = true;
    run.status = "cancelled";
    return { cancelled: true };
  }

  status(runId: string): AnswerStatusResponse {
    const run = this.runs.get(runId);
    if (!run) {
      throw new MobileProviderError("RUN_NOT_FOUND", "실행 정보를 찾을 수 없습니다.");
    }
    if (run.status === "complete" && run.result) {
      return { status: "complete", run_id: runId, result: run.result };
    }
    if (run.status === "approval_required" && run.pendingCalls) {
      return {
        status: "approval_required",
        run_id: runId,
        expires_at: new Date(run.createdAt + RUN_TTL_MS).toISOString(),
        calls: run.pendingCalls,
      };
    }
    if (run.status === "cancelled") {
      return { status: "cancelled", run_id: runId };
    }
    if (run.status === "failed") {
      return {
        status: "failed",
        run_id: runId,
        code: run.errorCode || "ANSWER_FAILED",
        message: run.errorMessage || "답변 생성에 실패했습니다.",
      };
    }
    return { status: "running", run_id: runId };
  }
}
