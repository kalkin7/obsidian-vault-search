import { requestUrl } from "obsidian";
import { LLM_CHAT_ENDPOINTS, LLM_CLIENT_USER_AGENT } from "../constants";
import { createUuid } from "../sha256";
import type { LLMProviderId } from "../types";

export class MobileProviderError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly httpCode?: number,
  ) {
    super(message);
  }
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ProviderToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  malformedArguments?: boolean;
}

export interface ProviderTurn {
  text: string;
  toolCalls: ProviderToolCall[];
  provider: LLMProviderId;
  model: string;
}

export type AgentMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; toolCalls?: ProviderToolCall[] }
  | { role: "tool"; toolCallId: string; content: string };

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const VALID_EFFORTS = new Set(["none", "low", "medium", "high", "xhigh", "max"]);

const NON_TOOL_REJECTION_TOKENS = [
  "session",
  "model",
  "context",
  "token",
  "reasoning",
  "region",
  "quota",
  "credit",
  "limit",
  "invalid_api_key",
  "authentication",
  "permission",
  "rate",
];

function isNonToolRejection(message: string): boolean {
  const lowered = (message || "").toLowerCase();
  if (lowered.includes("tool") || lowered.includes("function")) {
    return false;
  }
  return NON_TOOL_REJECTION_TOKENS.some((token) => lowered.includes(token));
}

function normalizeEffort(value: string): string {
  const effort = (value || "").trim().toLowerCase();
  return VALID_EFFORTS.has(effort) ? effort : "";
}

function parseToolArgs(
  callId: string,
  name: string,
  raw: unknown,
): ProviderToolCall {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return { id: callId, name, arguments: raw as Record<string, unknown> };
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return { id: callId, name, arguments: parsed as Record<string, unknown> };
      }
    } catch {
      return { id: callId, name, arguments: {}, malformedArguments: true };
    }
    return { id: callId, name, arguments: {}, malformedArguments: true };
  }
  return { id: callId, name, arguments: {} };
}

function readErrorText(response: { status: number; text?: string; json?: unknown }): string {
  try {
    const parsed = response.json as {
      error?: { message?: unknown };
      message?: unknown;
    };
    if (parsed && typeof parsed === "object") {
      if (typeof parsed.error?.message === "string" && parsed.error.message.trim()) {
        return parsed.error.message.trim().slice(0, 200);
      }
      if (typeof parsed.message === "string" && parsed.message.trim()) {
        return parsed.message.trim().slice(0, 200);
      }
    }
  } catch {
    // ignore non-JSON body
  }
  if (typeof response.text === "string" && response.text.trim()) {
    return response.text.trim().slice(0, 200);
  }
  return "";
}

function parseRetryAfterMs(headerValue: string | undefined, remainingMs: number): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  const secs = Number(trimmed);
  if (!Number.isNaN(secs) && secs >= 0) {
    const ms = secs * 1000;
    return ms <= remainingMs ? ms : null;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const delta = Math.max(0, dateMs - Date.now());
    return delta <= remainingMs ? delta : null;
  }
  return null;
}

async function sleepCancelable(
  ms: number,
  isCancelled: () => boolean,
): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (isCancelled()) return false;
    const step = Math.min(100, Math.max(1, end - Date.now()));
    await new Promise((resolve) => globalThis.setTimeout(resolve, step));
  }
  return !isCancelled();
}

export interface MobileLLMClientOptions {
  provider: LLMProviderId;
  model: string;
  apiKey: string;
  reasoningEffort?: string;
  timeoutSeconds?: number;
  sessionId?: string;
  isCancelled?: () => boolean;
}

export class MobileLLMClient {
  private readonly provider: LLMProviderId;
  private readonly model: string;
  private readonly apiKey: string;
  private readonly reasoningEffort: string;
  private readonly timeoutMs: number;
  private readonly sessionId: string;
  private readonly isCancelled: () => boolean;

  constructor(options: MobileLLMClientOptions) {
    this.provider = options.provider;
    this.model = options.model;
    this.apiKey = options.apiKey.trim();
    this.reasoningEffort = options.reasoningEffort || "";
    this.timeoutMs = Math.max(5, Math.min(120, options.timeoutSeconds ?? 60)) * 1000;
    this.sessionId =
      options.sessionId ||
      (options.provider === "opencode-go" || options.provider === "command-code"
        ? `vault-search-${createUuid()}`
        : "");
    this.isCancelled = options.isCancelled || (() => false);
  }

  private async postJson(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.apiKey) {
      throw new MobileProviderError(
        "LLM_API_KEY_MISSING",
        `${this.provider} API 키가 설정되지 않았습니다.`,
      );
    }
    const url = LLM_CHAT_ENDPOINTS[this.provider];
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "User-Agent": LLM_CLIENT_USER_AGENT,
    };
    if (this.sessionId) {
      if (this.provider === "command-code") {
        headers["CommandCode-Session-Id"] = this.sessionId;
      } else {
        headers["x-opencode-session"] = this.sessionId;
      }
    }
    const body = JSON.stringify(payload);
    const deadline = Date.now() + this.timeoutMs;
    const maxAttempts = 3;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (this.isCancelled()) {
        throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        throw new MobileProviderError("LLM_TIMEOUT", "Provider request timed out");
      }

      let timer: ReturnType<typeof globalThis.setTimeout> | null = null;
      let response: Awaited<ReturnType<typeof requestUrl>>;
      try {
        response = await Promise.race([
          requestUrl({
            url,
            method: "POST",
            contentType: "application/json",
            headers,
            body,
            throw: false,
          }),
          new Promise<never>((_, reject) => {
            timer = globalThis.setTimeout(
              () => reject(new MobileProviderError("LLM_TIMEOUT", "Provider request timed out")),
              remaining,
            );
          }),
        ]);
      } catch (error) {
        if (error instanceof MobileProviderError && error.code === "LLM_TIMEOUT") {
          throw error;
        }
        if (attempt + 1 < maxAttempts) {
          const delay = Math.min(200 * 2 ** attempt, 1500) + Math.random() * 200;
          if (delay <= deadline - Date.now()) {
            const ok = await sleepCancelable(delay, this.isCancelled);
            if (!ok) {
              throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
            }
            continue;
          }
        }
        throw new MobileProviderError(
          "LLM_PROVIDER_UNAVAILABLE",
          "Provider connection failed",
        );
      } finally {
        if (timer !== null) globalThis.clearTimeout(timer);
      }

      if (response.status >= 200 && response.status < 300) {
        try {
          const json = response.json;
          if (!json || typeof json !== "object" || Array.isArray(json)) {
            throw new Error("not an object");
          }
          return json as Record<string, unknown>;
        } catch {
          throw new MobileProviderError(
            "LLM_BAD_RESPONSE",
            "Provider returned invalid JSON",
          );
        }
      }

      const detail = readErrorText(response);
      if (response.status === 401 || response.status === 403) {
        const lowered = detail.toLowerCase();
        if (
          lowered.includes("1010") ||
          lowered.includes("cloudflare") ||
          lowered.includes("cf-")
        ) {
          throw new MobileProviderError(
            "LLM_PROVIDER_UNAVAILABLE",
            "Provider rejected the client (bot protection). Please retry.",
            response.status,
          );
        }
        throw new MobileProviderError(
          "LLM_AUTH_FAILED",
          "Provider authentication failed",
          response.status,
        );
      }

      if (RETRYABLE_STATUS.has(response.status) && attempt + 1 < maxAttempts) {
        const remainingAfter = deadline - Date.now();
        const retryAfterHeader =
          response.headers?.["retry-after"] || response.headers?.["Retry-After"];
        const retryMs = parseRetryAfterMs(retryAfterHeader, remainingAfter);
        const delay =
          retryMs !== null
            ? Math.min(retryMs, 15_000)
            : Math.min(200 * 2 ** attempt, 1500) + Math.random() * 200;
        if (retryAfterHeader && retryMs === null) {
          throw new MobileProviderError("LLM_TIMEOUT", "Provider request timed out");
        }
        if (delay <= remainingAfter) {
          const ok = await sleepCancelable(delay, this.isCancelled);
          if (!ok) {
            throw new MobileProviderError("ANSWER_CANCELLED", "요청이 취소되었습니다.");
          }
          continue;
        }
        throw new MobileProviderError("LLM_TIMEOUT", "Provider request timed out");
      }

      if (response.status === 429) {
        throw new MobileProviderError(
          "LLM_RATE_LIMITED",
          "Provider rate limit reached",
          429,
        );
      }
      if (response.status >= 500 || response.status === 408) {
        throw new MobileProviderError(
          "LLM_PROVIDER_UNAVAILABLE",
          "Provider is temporarily unavailable",
          response.status,
        );
      }
      throw new MobileProviderError(
        "LLM_BAD_RESPONSE",
        `Provider rejected the request (HTTP ${response.status})${detail ? `: ${detail}` : ""}`,
        response.status,
      );
    }

    throw new MobileProviderError("LLM_PROVIDER_UNAVAILABLE", "Provider request failed");
  }

  async complete(
    system: string,
    messages: Array<{ role: "user" | "assistant"; content: string }>,
    maxOutputTokens: number,
  ): Promise<{ text: string; provider: LLMProviderId; model: string }> {
    const effort = normalizeEffort(this.reasoningEffort);
    if (this.provider === "openai") {
      const payload: Record<string, unknown> = {
        model: this.model,
        instructions: system,
        input: messages,
        max_output_tokens: maxOutputTokens,
      };
      if (effort) payload.reasoning = { effort };
      const value = await this.postJson(payload);
      let text = typeof value.output_text === "string" ? value.output_text : "";
      if (!text && Array.isArray(value.output)) {
        const parts: string[] = [];
        for (const item of value.output as Array<{ content?: unknown }>) {
          if (Array.isArray(item?.content)) {
            for (const c of item.content as Array<{ text?: unknown }>) {
              if (typeof c?.text === "string") parts.push(c.text);
            }
          }
        }
        text = parts.join("");
      }
      if (!text.trim()) {
        throw new MobileProviderError(
          "LLM_BAD_RESPONSE",
          "OpenAI response contained no output text",
        );
      }
      return {
        text: text.trim(),
        provider: this.provider,
        model: String(value.model || this.model),
      };
    }

    const payload: Record<string, unknown> = {
      model: this.model,
      messages: [{ role: "system", content: system }, ...messages],
      max_tokens: maxOutputTokens,
      stream: false,
    };
    if (effort) payload.reasoning_effort = effort;
    const value = await this.postJson(payload);
    const choices = value.choices as Array<{ message?: { content?: unknown } }> | undefined;
    let content = choices?.[0]?.message?.content;
    if (Array.isArray(content)) {
      content = content
        .map((p: { text?: unknown }) => (typeof p?.text === "string" ? p.text : ""))
        .join("");
    }
    if (typeof content !== "string" || !content.trim()) {
      throw new MobileProviderError(
        "LLM_BAD_RESPONSE",
        "Chat completion contained no message content",
      );
    }
    return {
      text: content.trim(),
      provider: this.provider,
      model: String(value.model || this.model),
    };
  }

  async completeWithTools(
    system: string,
    messages: AgentMessage[],
    tools: ToolDefinition[],
    maxOutputTokens: number,
  ): Promise<ProviderTurn> {
    const effort = normalizeEffort(this.reasoningEffort);
    if (this.provider === "openai") {
      const input: Array<Record<string, unknown>> = [];
      for (const msg of messages) {
        if (msg.role === "user") {
          input.push({ role: "user", content: msg.content });
        } else if (msg.role === "assistant") {
          if (msg.content) {
            input.push({
              role: "assistant",
              content: [{ type: "output_text", text: msg.content }],
            });
          }
          for (const call of msg.toolCalls || []) {
            input.push({
              type: "function_call",
              call_id: call.id,
              name: call.name,
              arguments: JSON.stringify(call.arguments),
            });
          }
        } else if (msg.role === "tool") {
          input.push({
            type: "function_call_output",
            call_id: msg.toolCallId,
            output: msg.content,
          });
        }
      }
      const payload: Record<string, unknown> = {
        model: this.model,
        instructions: system,
        input,
        max_output_tokens: maxOutputTokens,
        tools: tools.map((t) => ({
          type: "function",
          name: t.name,
          description: t.description,
          parameters: t.inputSchema,
        })),
      };
      if (effort) payload.reasoning = { effort };

      let value: Record<string, unknown>;
      try {
        value = await this.postJson(payload);
      } catch (error) {
        if (
          error instanceof MobileProviderError &&
          (error.httpCode === 400 || error.httpCode === 422)
        ) {
          throw new MobileProviderError(
            "LLM_TOOLS_UNSUPPORTED",
            `Provider rejected native tool calling (HTTP ${error.httpCode})`,
            error.httpCode,
          );
        }
        throw error;
      }

      const output = value.output;
      if (!Array.isArray(output)) {
        throw new MobileProviderError("LLM_BAD_RESPONSE", "Response has no output array");
      }
      const textParts: string[] = [];
      const calls: ProviderToolCall[] = [];
      const seen = new Set<string>();
      for (const item of output as Array<Record<string, unknown>>) {
        if (item.type === "message") {
          if (Array.isArray(item.content)) {
            for (const part of item.content as Array<Record<string, unknown>>) {
              if (part.type === "output_text" && typeof part.text === "string") {
                textParts.push(part.text);
              }
            }
          } else if (typeof item.text === "string") {
            textParts.push(item.text);
          }
        } else if (item.type === "function_call") {
          const callId = String(item.call_id || item.id || "");
          const name = String(item.name || "");
          if (!callId || !name || seen.has(callId)) continue;
          seen.add(callId);
          calls.push(parseToolArgs(callId, name, item.arguments));
        }
      }
      const text = textParts.join("").trim();
      if (!text && calls.length === 0) {
        throw new MobileProviderError(
          "LLM_BAD_RESPONSE",
          "OpenAI response contained no output",
        );
      }
      return {
        text,
        toolCalls: calls,
        provider: this.provider,
        model: String(value.model || this.model),
      };
    }

    // OpenAI-compatible (opencode-go, deepseek)
    const chatMessages: Array<Record<string, unknown>> = [
      { role: "system", content: system },
    ];
    for (const msg of messages) {
      if (msg.role === "user") {
        chatMessages.push({ role: "user", content: msg.content });
      } else if (msg.role === "assistant") {
        const entry: Record<string, unknown> = {
          role: "assistant",
          content: msg.content ?? null,
        };
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          entry.tool_calls = msg.toolCalls.map((call) => ({
            id: call.id,
            type: "function",
            function: {
              name: call.name,
              arguments: JSON.stringify(call.arguments),
            },
          }));
        }
        chatMessages.push(entry);
      } else if (msg.role === "tool") {
        chatMessages.push({
          role: "tool",
          tool_call_id: msg.toolCallId,
          content: msg.content,
        });
      }
    }
    const payload: Record<string, unknown> = {
      model: this.model,
      messages: chatMessages,
      max_tokens: maxOutputTokens,
      stream: false,
      tools: tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.inputSchema,
        },
      })),
    };
    if (effort) payload.reasoning_effort = effort;

    let value: Record<string, unknown>;
    try {
      value = await this.postJson(payload);
    } catch (error) {
      if (
        error instanceof MobileProviderError &&
        (error.httpCode === 400 || error.httpCode === 422) &&
        !isNonToolRejection(error.message)
      ) {
        throw new MobileProviderError(
          "LLM_TOOLS_UNSUPPORTED",
          `Provider rejected native tool calling (HTTP ${error.httpCode})`,
          error.httpCode,
        );
      }
      throw error;
    }

    const choices = value.choices as Array<{
      message?: {
        content?: unknown;
        tool_calls?: Array<{
          id?: unknown;
          function?: { name?: unknown; arguments?: unknown };
        }>;
      };
    }>;
    const message = choices?.[0]?.message;
    if (!message || typeof message !== "object") {
      throw new MobileProviderError(
        "LLM_BAD_RESPONSE",
        "Chat completion contained no message",
      );
    }
    let content = message.content;
    if (Array.isArray(content)) {
      content = content
        .map((p: { text?: unknown }) => (typeof p?.text === "string" ? p.text : ""))
        .join("");
    }
    const text = typeof content === "string" ? content.trim() : "";
    const calls: ProviderToolCall[] = [];
    const seen = new Set<string>();
    if (Array.isArray(message.tool_calls)) {
      for (const raw of message.tool_calls) {
        const callId = String(raw?.id || "");
        const name = String(raw?.function?.name || "");
        if (!callId || !name || seen.has(callId)) continue;
        seen.add(callId);
        calls.push(parseToolArgs(callId, name, raw?.function?.arguments));
      }
    }
    if (!text && calls.length === 0) {
      throw new MobileProviderError(
        "LLM_BAD_RESPONSE",
        "Chat completion contained no content and no tool calls",
      );
    }
    return {
      text,
      toolCalls: calls,
      provider: this.provider,
      model: String(value.model || this.model),
    };
  }
}
