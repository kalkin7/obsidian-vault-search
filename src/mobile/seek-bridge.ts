import type { App } from "obsidian";
import type { SearchResult, VaultSearchSettings } from "../types";
import type { IMobileSearchEngine, MobileSearchOutcome } from "./search-engine";

export type SeekAvailabilityReason =
  | "ready"
  | "missing"
  | "unsupported_version";

export interface SeekIndexStats {
  files: number;
  chunks: number;
  lastUpdatedAt: string | null;
}

export interface SeekApiSearchHit {
  file_path: string;
  score: number;
  content: string;
  snippet?: string;
  title?: string;
  heading_path?: string[];
  start_line?: number;
  end_line?: number;
  channels?: string[];
}

export interface SeekApiSearchResponse {
  version: number;
  query: string;
  results: SeekApiSearchHit[];
}

export interface SeekPluginHandle {
  searchForApi: (
    query: string,
    options?: { topK?: number },
  ) => Promise<SeekApiSearchResponse>;
  getIndexStats?: () => Promise<SeekIndexStats>;
}

export class SeekBridgeError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "SeekBridgeError";
  }
}

interface PluginManagerLike {
  enabledPlugins?: Set<string>;
  plugins?: Record<string, unknown>;
  getPlugin?: (id: string) => unknown;
}

export function resolveSeekPlugin(app: App): {
  plugin: SeekPluginHandle | null;
  reason: SeekAvailabilityReason;
} {
  const manager = (app as unknown as { plugins?: PluginManagerLike }).plugins;
  if (!manager) {
    return { plugin: null, reason: "missing" };
  }
  if (
    manager.enabledPlugins instanceof Set &&
    !manager.enabledPlugins.has("seek")
  ) {
    return { plugin: null, reason: "missing" };
  }
  const candidate =
    typeof manager.getPlugin === "function"
      ? manager.getPlugin("seek")
      : manager.plugins?.["seek"];
  if (!candidate || typeof candidate !== "object") {
    return { plugin: null, reason: "missing" };
  }
  if (typeof (candidate as SeekPluginHandle).searchForApi !== "function") {
    return { plugin: null, reason: "unsupported_version" };
  }
  return { plugin: candidate as SeekPluginHandle, reason: "ready" };
}

export class SeekBridgeSearchEngine implements IMobileSearchEngine {
  constructor(
    private readonly app: App,
    private readonly getSettings: () => VaultSearchSettings,
  ) {}

  inspectAvailability(): {
    available: boolean;
    reason: SeekAvailabilityReason;
  } {
    const { plugin, reason } = resolveSeekPlugin(this.app);
    return { available: plugin !== null, reason };
  }

  async getStats(): Promise<SeekIndexStats | null> {
    const { plugin } = resolveSeekPlugin(this.app);
    if (!plugin || typeof plugin.getIndexStats !== "function") return null;
    try {
      const stats = await plugin.getIndexStats();
      if (!stats || typeof stats !== "object") return null;
      return {
        files: Number.isFinite(stats.files) ? stats.files : 0,
        chunks: Number.isFinite(stats.chunks) ? stats.chunks : 0,
        lastUpdatedAt:
          typeof stats.lastUpdatedAt === "string" ? stats.lastUpdatedAt : null,
      };
    } catch {
      return null;
    }
  }

  async search(
    query: string,
    options?: { topK?: number; verbose?: boolean; intent?: string },
  ): Promise<MobileSearchOutcome> {
    const { plugin, reason } = resolveSeekPlugin(this.app);
    if (!plugin) {
      const message =
        reason === "unsupported_version"
          ? "설치된 Seek 플러그인이 Vault Search 연동 API(searchForApi)를 지원하지 않습니다. 최신 Obsidian-Seek-knotes 빌드로 업데이트해 주세요."
          : "Seek 플러그인이 설치되어 있지 않거나 비활성화되어 있습니다.";
      throw new SeekBridgeError("SEEK_UNAVAILABLE", message);
    }

    const cleaned = (query || "").trim();
    if (!cleaned) {
      return { results: [], mode: "hybrid" };
    }

    const configuredTopK = Number(this.getSettings().finalTopK) || 40;
    const rawTopK =
      typeof options?.topK === "number" && Number.isFinite(options.topK)
        ? options.topK
        : configuredTopK;
    const topK = Math.max(1, Math.min(100, Math.floor(rawTopK)));

    let response: SeekApiSearchResponse;
    try {
      response = await plugin.searchForApi(cleaned, { topK });
    } catch (error) {
      throw new SeekBridgeError(
        "SEEK_SEARCH_FAILED",
        `Seek 검색 실패: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const rawHits = Array.isArray(response?.results) ? response.results : [];
    const results: SearchResult[] = [];
    for (const hit of rawHits) {
      if (!hit || typeof hit.file_path !== "string") continue;
      const filePath = hit.file_path.replace(/\\/g, "/").trim();
      if (!filePath) continue;
      const startLine =
        typeof hit.start_line === "number" &&
        Number.isFinite(hit.start_line) &&
        hit.start_line > 0
          ? Math.floor(hit.start_line)
          : 1;
      const channels =
        Array.isArray(hit.channels) && hit.channels.length > 0
          ? hit.channels.map(String)
          : ["seek"];
      results.push({
        rank: results.length + 1,
        file_path: filePath,
        score: Number.isFinite(hit.score) ? hit.score : 0,
        content: String(hit.content || hit.snippet || "").trim(),
        heading_path: Array.isArray(hit.heading_path)
          ? hit.heading_path.map(String)
          : [],
        start_line: startLine,
        channels,
      });
    }

    return { results, mode: "hybrid" };
  }
}
