import { BackendCallError } from "./backend-interface";
import type { AnswerStatusResponse, AnswerTransport } from "./answer-session";
import type { AnswerStartResponse, BackendStatus, VaultSearchSettings } from "./types";

export const ANSWER_TRANSPORT_MARGIN_MS = 2_000;

export interface AnswerTransportOwner {
  settings: Pick<VaultSearchSettings, "answerTimeoutSeconds">;
  backend: {
    status: BackendStatus;
    call<T>(
      method: string,
      params?: Record<string, unknown>,
      timeoutMs?: number,
    ): Promise<T>;
  };
  ensureSearchStarted(): Promise<void>;
}

/** Shared stateful answer transport factory used by both the right-side AI
 *  search panel and the center Wiki Dashboard tab. Preserves
 *  ensureSearchStarted, single MODEL_LOADING retry, timeouts, continue,
 *  cancel, and status semantics. */
export function buildAnswerTransport(
  owner: AnswerTransportOwner,
): AnswerTransport {
  const timeoutMs =
    owner.settings.answerTimeoutSeconds * 1000 * 12 +
    ANSWER_TRANSPORT_MARGIN_MS;
  const startOnce = async (
    params: Record<string, unknown>,
  ): Promise<AnswerStartResponse> =>
    owner.backend.call<AnswerStartResponse>(
      "answer_start",
      params,
      timeoutMs,
    );
  return {
    start: async (params) => {
      await owner.ensureSearchStarted();
      try {
        return await startOnce({ ...params });
      } catch (error) {
        if (
          error instanceof BackendCallError &&
          error.code === "MODEL_LOADING"
        ) {
          await owner.ensureSearchStarted();
          return await startOnce({ ...params });
        }
        throw error;
      }
    },
    continue: (runId, decisions) =>
      owner.backend.call<AnswerStartResponse>(
        "answer_continue",
        { run_id: runId, decisions },
        timeoutMs,
      ),
    cancel: (runId) =>
      owner.backend.call("answer_cancel", { run_id: runId }, 5_000),
    status: (runId) =>
      owner.backend.call<AnswerStatusResponse>(
        "answer_status",
        { run_id: runId },
        5_000,
      ),
  };
}
