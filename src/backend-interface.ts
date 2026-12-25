import type { BackendStatus } from "./types";

export class BackendCallError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export interface ISearchBackend {
  readonly status: BackendStatus;
  ensureStarted(): Promise<void>;
  call<T>(
    method: string,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<T>;
  stop(detach?: boolean): Promise<void>;
}
