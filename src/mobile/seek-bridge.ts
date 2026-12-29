import { TFile, type App } from "obsidian";
import type { SearchResult, VaultSearchSettings } from "../types";
import {
  isObsidianConfigPath,
  isPathInScope,
  isSafeVaultRelativePath,
} from "./scope";
import type { IMobileSearchEngine, MobileSearchOutcome } from "./search-engine";

const PRESERVE_RESULTS = 30;
const MAX_WIKI_FILES = 5;
const MAX_SOURCE_RESULTS = 5;
const MAX_WIKI_BYTES = 256 * 1024;
const MAX_EXPANDED_CONTENT_CHARS = 1500;
const RELATION_QUERY_RE =
  /(?:전체\s*(?:경과|이력|전말|연결)|공통\s*패턴|(?:사례|사안|문서|이슈|업체|인물|담당자).{0,12}연결)/;

function normalizeSourceTarget(raw: string): string | null {
  let cleaned = raw.trim();
  if (!cleaned) return null;
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  const wikiMatch = /^\[\[([^\]]+)\]\]$/.exec(cleaned);
  if (wikiMatch) {
    cleaned = wikiMatch[1];
  }
  cleaned = cleaned.split("|")[0].split("#")[0].trim();
  cleaned = cleaned.replace(/\\/g, "/");
  while (cleaned.startsWith("./")) cleaned = cleaned.slice(2);
  if (
    !isSafeVaultRelativePath(cleaned) ||
    isObsidianConfigPath(cleaned)
  ) {
    return null;
  }
  return cleaned;
}

/**
 * Extract normalized vault-relative `sources` entries from YAML frontmatter.
 * Supports UTF-8 BOM, CRLF/LF block lists (0+ spaces), and inline `[a, b]` lists.
 */
export function extractFrontmatterSources(markdown: string): string[] {
  const normalized = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return [];
  const endIdx = normalized.indexOf("\n---", 4);
  if (endIdx < 0) return [];
  const afterClose = normalized.slice(endIdx + 4);
  if (afterClose && afterClose[0] !== "\n") return [];

  const fmLines = normalized.slice(4, endIdx).split("\n");
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const target = normalizeSourceTarget(raw);
    if (target && !seen.has(target)) {
      seen.add(target);
      out.push(target);
    }
  };

  for (let i = 0; i < fmLines.length; i++) {
    const line = fmLines[i];
    const match = /^sources:\s*(.*)$/.exec(line);
    if (!match) continue;
    const inline = match[1].trim();
    if (inline.startsWith("[") && inline.endsWith("]")) {
      const inner = inline.slice(1, -1).trim();
      if (inner) {
        for (const item of inner.split(",")) push(item);
      }
      break;
    }
    if (inline) {
      push(inline);
      break;
    }
    for (let j = i + 1; j < fmLines.length; j++) {
      const itemMatch = /^\s*-\s+(.+)$/.exec(fmLines[j]);
      if (!itemMatch) {
        if (fmLines[j].trim() === "") continue;
        break;
      }
      push(itemMatch[1]);
    }
    break;
  }
  return out;
}

function stripFrontmatterWithLine(markdown: string): {
  body: string;
  startLine: number;
} {
  const normalized = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { body: normalized.trim(), startLine: 1 };
  }
  const endIdx = normalized.indexOf("\n---", 4);
  if (endIdx < 0) {
    return { body: normalized.trim(), startLine: 1 };
  }
  const afterClose = normalized.slice(endIdx + 4);
  if (afterClose && afterClose[0] !== "\n") {
    return { body: normalized.trim(), startLine: 1 };
  }
  const fmLineCount = normalized.slice(0, endIdx + 4).split("\n").length;
  const rawBody = afterClose.startsWith("\n") ? afterClose.slice(1) : afterClose;
  const lines = rawBody.split("\n");
  let leadingBlank = 0;
  while (leadingBlank < lines.length && lines[leadingBlank].trim() === "") {
    leadingBlank += 1;
  }
  return {
    body: lines.slice(leadingBlank).join("\n").trim(),
    startLine: fmLineCount + 1 + leadingBlank,
  };
}

function resolveVaultSourceFile(app: App, rawTarget: string): TFile | null {
  const direct = app.vault.getAbstractFileByPath(rawTarget);
  if (direct instanceof TFile) return direct;
  if (!rawTarget.toLowerCase().endsWith(".md")) {
    const withExt = app.vault.getAbstractFileByPath(`${rawTarget}.md`);
    if (withExt instanceof TFile) return withExt;
  }
  return null;
}

async function expandSeekWikiSources(
  app: App,
  direct: SearchResult[],
  query: string,
  wikiFolders: string[],
  includeGlobs: string[],
  excludeGlobs: string[],
  intent: string | undefined,
  topK: number,
  verbose: boolean,
): Promise<SearchResult[]> {
  if (direct.length === 0 || (direct.length >= topK && topK <= PRESERVE_RESULTS)) {
    return direct;
  }
  const shouldExpand =
    intent !== undefined ? intent === "timeline" : RELATION_QUERY_RE.test(query);
  if (!shouldExpand) return direct;

  const prefixes = wikiFolders
    .map((f) => f.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .map((f) => `${f}/`);
  if (prefixes.length === 0) return direct;

  const wikiPaths = [
    ...new Set(
      direct
        .slice(0, PRESERVE_RESULTS)
        .map((r) => r.file_path)
        .filter((p) => prefixes.some((prefix) => p.startsWith(prefix))),
    ),
  ].slice(0, MAX_WIKI_FILES);
  if (wikiPaths.length === 0) return direct;

  const directSet = new Set(direct.map((r) => r.file_path));
  const seen = new Set<string>();
  const expanded: SearchResult[] = [];

  for (const wikiPath of wikiPaths) {
    const wikiFile = app.vault.getAbstractFileByPath(wikiPath);
    if (!(wikiFile instanceof TFile)) continue;
    let wikiText = "";
    try {
      wikiText = await app.vault.cachedRead(wikiFile);
    } catch {
      continue;
    }
    if (wikiText.length > MAX_WIKI_BYTES) continue;

    for (const sourceTarget of extractFrontmatterSources(wikiText)) {
      const sourceFile = resolveVaultSourceFile(app, sourceTarget);
      if (!sourceFile) continue;
      const sourcePath = sourceFile.path.replace(/\\/g, "/");
      if (
        !isSafeVaultRelativePath(sourcePath) ||
        isObsidianConfigPath(sourcePath) ||
        !isPathInScope(sourcePath, includeGlobs, excludeGlobs)
      ) {
        continue;
      }
      if (directSet.has(sourcePath) || seen.has(sourcePath)) continue;
      let sourceText = "";
      try {
        sourceText = await app.vault.cachedRead(sourceFile);
      } catch {
        continue;
      }
      const { body, startLine } = stripFrontmatterWithLine(sourceText);
      if (!body) continue;
      seen.add(sourcePath);
      const entry: SearchResult = {
        rank: 0,
        file_path: sourcePath,
        score: 0,
        content: body.slice(0, MAX_EXPANDED_CONTENT_CHARS),
        heading_path: [],
        start_line: startLine,
        expanded: true,
        source: "wiki_sources",
        linked_from: wikiPath,
      };
      if (verbose) entry.channels = ["wiki_sources"];
      expanded.push(entry);
      if (expanded.length >= MAX_SOURCE_RESULTS) break;
    }
    if (expanded.length >= MAX_SOURCE_RESULTS) break;
  }

  if (expanded.length === 0) return direct;

  const insertion = Math.min(PRESERVE_RESULTS, direct.length);
  const merged = [
    ...direct.slice(0, insertion),
    ...expanded,
    ...direct.slice(insertion),
  ].slice(0, topK);
  const tailScore = Math.min(...direct.slice(0, insertion).map((r) => r.score));
  return merged.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    score: item.expanded
      ? Number((tailScore - (idx + 1) / 1_000_000).toFixed(6))
      : item.score,
  }));
}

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
  const seekIds = ["seek-knotes", "seek"];
  const enabled = manager.enabledPlugins;
  if (
    enabled instanceof Set &&
    !seekIds.some((id) => enabled.has(id))
  ) {
    return { plugin: null, reason: "missing" };
  }
  const candidate = seekIds
    .map((id) =>
      typeof manager.getPlugin === "function"
        ? manager.getPlugin(id)
        : manager.plugins?.[id],
    )
    .find((entry) => entry && typeof entry === "object");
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

    const settings = this.getSettings();
    const includeGlobs = settings.includeGlobs || [];
    const excludeGlobs = settings.excludeGlobs || [];
    const configuredTopK = Number(settings.finalTopK) || 40;
    const rawTopK =
      typeof options?.topK === "number" && Number.isFinite(options.topK)
        ? options.topK
        : configuredTopK;
    const topK = Math.max(1, Math.min(100, Math.floor(rawTopK)));
    const hasScopeFilter = includeGlobs.length > 0 || excludeGlobs.length > 0;
    const fetchTopK = hasScopeFilter ? Math.min(100, topK * 2) : topK;

    let response: SeekApiSearchResponse;
    try {
      response = await plugin.searchForApi(cleaned, { topK: fetchTopK });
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
      if (
        !isSafeVaultRelativePath(filePath) ||
        isObsidianConfigPath(filePath) ||
        !isPathInScope(filePath, includeGlobs, excludeGlobs)
      ) {
        continue;
      }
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
      if (results.length >= topK) break;
    }

    const expanded = await expandSeekWikiSources(
      this.app,
      results,
      cleaned,
      settings.wikiFolders || [],
      includeGlobs,
      excludeGlobs,
      options?.intent,
      topK,
      Boolean(options?.verbose),
    );

    return { results: expanded, mode: "hybrid" };
  }
}
