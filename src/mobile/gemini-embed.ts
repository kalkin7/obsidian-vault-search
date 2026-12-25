import { requestUrl } from "obsidian";
import { LLM_CLIENT_USER_AGENT } from "../constants";

export class GeminiEmbedError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function l2NormalizeFloat32(values: number[]): Float32Array {
  const out = new Float32Array(values.length);
  let normSq = 0;
  for (let i = 0; i < values.length; i++) {
    const v = Number(values[i]) || 0;
    out[i] = v;
    normSq += v * v;
  }
  if (normSq > 0) {
    const inv = 1 / Math.sqrt(normSq);
    for (let i = 0; i < out.length; i++) {
      out[i] *= inv;
    }
  }
  return out;
}

export async function embedMobileQuery(
  query: string,
  apiKey: string,
  model: string,
  dim: number,
  timeoutMs = 15_000,
): Promise<Float32Array> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiEmbedError(
      "GEMINI_API_KEY_MISSING",
      "Gemini API 키가 설정되지 않았습니다.",
    );
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent`;
  const body = JSON.stringify({
    model: `models/${model}`,
    content: { parts: [{ text: query }] },
    taskType: "RETRIEVAL_QUERY",
    outputDimensionality: dim,
  });

  let timer: ReturnType<typeof globalThis.setTimeout> | null = null;
  let response: Awaited<ReturnType<typeof requestUrl>>;
  try {
    response = await Promise.race([
      requestUrl({
        url,
        method: "POST",
        contentType: "application/json",
        headers: {
          "x-goog-api-key": key,
          "User-Agent": LLM_CLIENT_USER_AGENT,
        },
        body,
        throw: false,
      }),
      new Promise<never>((_, reject) => {
        timer = globalThis.setTimeout(
          () =>
            reject(
              new GeminiEmbedError("GEMINI_TIMEOUT", "Gemini 임베딩 시간 초과"),
            ),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer !== null) globalThis.clearTimeout(timer);
  }

  if (response.status === 401 || response.status === 403) {
    throw new GeminiEmbedError(
      "GEMINI_AUTH_FAILED",
      `Gemini API 인증 실패 (HTTP ${response.status})`,
    );
  }
  if (response.status === 429) {
    throw new GeminiEmbedError(
      "GEMINI_RATE_LIMITED",
      "Gemini 임베딩 요청 한도에 도달했습니다.",
    );
  }
  if (response.status < 200 || response.status >= 300) {
    throw new GeminiEmbedError(
      "GEMINI_REQUEST_FAILED",
      `Gemini 임베딩 요청 실패 (HTTP ${response.status})`,
    );
  }

  let parsed: { embedding?: { values?: unknown } };
  try {
    parsed = response.json as { embedding?: { values?: unknown } };
  } catch {
    throw new GeminiEmbedError(
      "GEMINI_BAD_RESPONSE",
      "Gemini 응답을 파싱할 수 없습니다.",
    );
  }
  const values = parsed?.embedding?.values;
  if (!Array.isArray(values) || values.length !== dim) {
    throw new GeminiEmbedError(
      "GEMINI_BAD_RESPONSE",
      `Gemini 임베딩 차원이 일치하지 않습니다 (기대: ${dim})`,
    );
  }
  return l2NormalizeFloat32(values);
}
