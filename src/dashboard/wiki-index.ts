/** Metadata-only Wiki index with live vault/metadataCache subscriptions.
 *  Never reads file contents during initialization. */

import type { App, EventRef, TAbstractFile, TFile } from "obsidian";
import { isSafeDashboardPath, isValidIsoDate, normalizeVaultPath } from "./contracts";

export type WikiCategory =
  | "issues"
  | "entities"
  | "decisions"
  | "law"
  | "facilities";

export type IssueStatus = "진행중" | "보류" | "종결" | "미상";
export type VerificationStatus = "draft" | "reviewed" | "verified" | "unknown";

export interface WikiSourceRef {
  raw: string;
  status: "resolved" | "missing" | "excluded";
  resolvedPath: string | null;
}

export interface WikiEntry {
  path: string;
  category: WikiCategory;
  name: string;
  aliases: string[];
  summary: string;
  status: IssueStatus;
  verificationStatus: VerificationStatus;
  coverageUntil: string | null;
  lastUpdated: string | null;
  hasNewerJournal: boolean;
  sources: WikiSourceRef[];
  relatedWiki: string[];
  frontmatterWarning: string | null;
  mtime: number;
}

export interface WikiFilter {
  category?: WikiCategory | "all";
  status?: IssueStatus | "all";
  verificationStatus?: VerificationStatus | "all";
  dateFrom?: string | null;
  dateTo?: string | null;
  query?: string;
}

export interface WikiStats {
  total: number;
  byCategory: Record<WikiCategory, number>;
  activeIssues: number;
  onHoldIssues: number;
  closedIssues: number;
  draftCount: number;
  reviewedCount: number;
  verifiedCount: number;
  latestJournalDate: string | null;
  missingSourceCount: number;
}

const WIKI_CATEGORY_ROOTS: Array<{ prefix: string; category: WikiCategory }> = [
  { prefix: "8_Wiki/issues/apt/", category: "issues" },
  { prefix: "8_Wiki/entities/", category: "entities" },
  { prefix: "8_Wiki/decisions/", category: "decisions" },
  { prefix: "8_Wiki/law/", category: "law" },
  { prefix: "8_Wiki/facilities/", category: "facilities" },
];

const MANAGED_BASENAMES = new Set([
  "_index.md",
  "_log.md",
  "_schema.md",
  "status.md",
]);

function detectWikiCategory(relPath: string): WikiCategory | null {
  const norm = normalizeVaultPath(relPath);
  for (const { prefix, category } of WIKI_CATEGORY_ROOTS) {
    if (norm.startsWith(prefix)) return category;
  }
  return null;
}

function isManagedWikiFile(relPath: string): boolean {
  const lower = normalizeVaultPath(relPath).toLowerCase();
  if (lower.endsWith(".base")) return true;
  const base = lower.split("/").pop() ?? lower;
  if (MANAGED_BASENAMES.has(base)) return true;
  if (base.startsWith("_")) return true;
  return false;
}

function extractJournalDate(relPath: string): string | null {
  const norm = normalizeVaultPath(relPath);
  if (!norm.startsWith("1_Journal/daily/")) return null;
  const match = /(\d{4}-\d{2}-\d{2})/.exec(norm);
  if (!match) return null;
  return isValidIsoDate(match[1]) ? match[1] : null;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function normalizeIssueStatus(raw: unknown): IssueStatus {
  const s = typeof raw === "string" ? raw.replace(/\s+/g, "").trim() : "";
  if (s === "진행중" || s === "active" || s === "open") return "진행중";
  if (s === "보류" || s === "hold" || s === "pending") return "보류";
  if (s === "종결" || s === "완료" || s === "closed" || s === "done") {
    return "종결";
  }
  return "미상";
}

function normalizeVerificationStatus(raw: unknown): VerificationStatus {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (s === "draft" || s === "reviewed" || s === "verified") return s;
  return "unknown";
}

function readObsidianUserIgnoreFilters(app: App): string[] {
  try {
    const vault = app.vault as unknown as {
      getConfig?: (key: string) => unknown;
    };
    const filters = vault.getConfig?.("userIgnoreFilters");
    if (Array.isArray(filters)) {
      return filters.filter((f): f is string => typeof f === "string" && Boolean(f.trim()));
    }
  } catch {
    // Ignore if unavailable.
  }
  return [];
}

export function getEffectiveExcludeGlobs(
  app: App,
  excludeGlobs: string[],
): string[] {
  const expanded: string[] = [];
  for (const pattern of readObsidianUserIgnoreFilters(app)) {
    const raw = pattern.trim();
    if (!raw) continue;
    // Preserve Obsidian /regex/ ignore filters untouched.
    if (/^\/(.+)\/([gimsuy]*)$/.test(raw)) {
      expanded.push(raw);
      continue;
    }
    const norm = raw.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    if (!norm) continue;
    if (norm.includes("*") || norm.includes("?")) {
      expanded.push(norm);
    } else {
      // Match both exact file path and folder subtree.
      expanded.push(norm, `${norm}/**`);
    }
  }
  return [...excludeGlobs, ...expanded];
}

export class WikiIndex {
  private entries: WikiEntry[] = [];
  private latestJournalDate: string | null = null;
  private eventRefs: EventRef[] = [];
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly app: App,
    private readonly getExcludeGlobs: () => string[],
  ) {}

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Build index strictly from file list + metadataCache (ZERO vault.read calls). */
  refresh(): void {
    const vault = this.app?.vault;
    const cache = this.app?.metadataCache;
    if (!vault || typeof vault.getMarkdownFiles !== "function") {
      this.entries = [];
      this.latestJournalDate = null;
      return;
    }

    const excludes = getEffectiveExcludeGlobs(this.app, this.getExcludeGlobs());
    const allFiles = vault.getMarkdownFiles();
    const safeFileMap = new Map<string, TFile>();
    let latestJournal: string | null = null;

    for (const file of allFiles) {
      const norm = normalizeVaultPath(file.path);
      if (!isSafeDashboardPath(norm, excludes)) continue;
      safeFileMap.set(norm, file);
      const jDate = extractJournalDate(norm);
      if (jDate && (!latestJournal || jDate > latestJournal)) {
        latestJournal = jDate;
      }
    }

    const rawFilePaths = new Set(allFiles.map((f) => normalizeVaultPath(f.path)));
    const nextEntries: WikiEntry[] = [];

    for (const [normPath, file] of safeFileMap.entries()) {
      const category = detectWikiCategory(normPath);
      if (!category) continue;
      if (isManagedWikiFile(normPath)) continue;

      const fileCache = cache?.getFileCache?.(file) as
        | { frontmatter?: Record<string, unknown>; frontmatterError?: unknown }
        | null
        | undefined;
      const fm =
        fileCache?.frontmatter && typeof fileCache.frontmatter === "object"
          ? fileCache.frontmatter
          : null;
      const frontmatterWarning =
        fileCache?.frontmatterError !== undefined && fileCache?.frontmatterError !== null
          ? "프론트매터 파싱 오류"
          : null;

      const basename = file.basename || normPath.split("/").pop()?.replace(/\.md$/i, "") || normPath;
      const name =
        (typeof fm?.title === "string" && fm.title.trim()) ||
        (typeof fm?.name === "string" && fm.name.trim()) ||
        basename;
      const aliases = toStringArray(fm?.aliases);
      const summary = typeof fm?.summary === "string" ? fm.summary.trim() : "";
      const status = normalizeIssueStatus(fm?.status);
      const verificationStatus = normalizeVerificationStatus(fm?.verification_status);
      const coverageUntil = isValidIsoDate(fm?.coverage_until)
        ? fm!.coverage_until
        : null;
      const lastUpdated = isValidIsoDate(fm?.last_updated)
        ? fm!.last_updated
        : null;
      const hasNewerJournal = Boolean(
        coverageUntil && latestJournal && latestJournal > coverageUntil,
      );

      const rawSources = toStringArray(fm?.sources);
      const sources: WikiSourceRef[] = [];
      for (const rawSrc of rawSources) {
        const cleanSrc = normalizeVaultPath(rawSrc.replace(/^\[\[|\]\]$/g, "").split("|")[0]);
        if (!isSafeDashboardPath(cleanSrc, excludes)) {
          // Excluded source: never expose title or path!
          sources.push({ raw: "", status: "excluded", resolvedPath: null });
          continue;
        }
        if (safeFileMap.has(cleanSrc)) {
          sources.push({
            raw: cleanSrc,
            status: "resolved",
            resolvedPath: cleanSrc,
          });
        } else if (rawFilePaths.has(cleanSrc)) {
          sources.push({ raw: "", status: "excluded", resolvedPath: null });
        } else {
          // Missing source: do NOT substitute same-date/same-name files!
          sources.push({
            raw: cleanSrc,
            status: "missing",
            resolvedPath: null,
          });
        }
      }

      const rawRelated = toStringArray(fm?.related_wiki);
      const relatedWiki = rawRelated.filter((rel) =>
        isSafeDashboardPath(rel.replace(/^\[\[|\]\]$/g, "").split("|")[0], excludes),
      );

      nextEntries.push({
        path: normPath,
        category,
        name,
        aliases,
        summary,
        status,
        verificationStatus,
        coverageUntil,
        lastUpdated,
        hasNewerJournal,
        sources,
        relatedWiki,
        frontmatterWarning,
        mtime: file.stat?.mtime ?? 0,
      });
    }

    nextEntries.sort((a, b) => {
      const dateA = a.lastUpdated ?? "";
      const dateB = b.lastUpdated ?? "";
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return b.mtime - a.mtime;
    });

    this.entries = nextEntries;
    this.latestJournalDate = latestJournal;
    for (const listener of this.listeners) listener();
  }

  subscribe(): void {
    this.unsubscribe();
    this.refresh();
    const vault = this.app?.vault as unknown as {
      on?: (name: string, cb: (file: TAbstractFile, oldPath?: string) => void) => EventRef;
    };
    const cache = this.app?.metadataCache as unknown as {
      on?: (name: string, cb: (file: TFile) => void) => EventRef;
    };
    const onVaultChange = () => this.refresh();
    for (const evt of ["create", "modify", "delete", "rename"]) {
      const ref = vault?.on?.(evt, onVaultChange);
      if (ref) this.eventRefs.push({ ref, source: "vault" } as unknown as EventRef);
    }
    const cacheRef = cache?.on?.("changed", onVaultChange);
    if (cacheRef) {
      this.eventRefs.push({ ref: cacheRef, source: "cache" } as unknown as EventRef);
    }
  }

  unsubscribe(): void {
    const vault = this.app?.vault as unknown as { offref?: (ref: EventRef) => void };
    const cache = this.app?.metadataCache as unknown as { offref?: (ref: EventRef) => void };
    for (const wrapped of this.eventRefs.splice(0)) {
      const entry = wrapped as unknown as { ref: EventRef; source: "vault" | "cache" };
      if (entry.source === "vault") vault?.offref?.(entry.ref);
      else cache?.offref?.(entry.ref);
    }
  }

  dispose(): void {
    this.unsubscribe();
    this.listeners.clear();
  }

  getAll(): WikiEntry[] {
    return [...this.entries];
  }

  getStats(): WikiStats {
    const byCategory: Record<WikiCategory, number> = {
      issues: 0,
      entities: 0,
      decisions: 0,
      law: 0,
      facilities: 0,
    };
    let activeIssues = 0;
    let onHoldIssues = 0;
    let closedIssues = 0;
    let draftCount = 0;
    let reviewedCount = 0;
    let verifiedCount = 0;
    let missingSourceCount = 0;

    for (const entry of this.entries) {
      byCategory[entry.category]++;
      if (entry.category === "issues") {
        if (entry.status === "진행중") activeIssues++;
        else if (entry.status === "보류") onHoldIssues++;
        else if (entry.status === "종결") closedIssues++;
      }
      if (entry.verificationStatus === "draft") draftCount++;
      else if (entry.verificationStatus === "reviewed") reviewedCount++;
      else if (entry.verificationStatus === "verified") verifiedCount++;
      missingSourceCount += entry.sources.filter((s) => s.status === "missing").length;
    }

    return {
      total: this.entries.length,
      byCategory,
      activeIssues,
      onHoldIssues,
      closedIssues,
      draftCount,
      reviewedCount,
      verifiedCount,
      latestJournalDate: this.latestJournalDate,
      missingSourceCount,
    };
  }

  filter(criteria: WikiFilter): WikiEntry[] {
    const query = (criteria.query || "").trim().toLowerCase();
    return this.entries.filter((entry) => {
      if (criteria.category && criteria.category !== "all" && entry.category !== criteria.category) {
        return false;
      }
      if (criteria.status && criteria.status !== "all" && entry.status !== criteria.status) {
        return false;
      }
      if (
        criteria.verificationStatus &&
        criteria.verificationStatus !== "all" &&
        entry.verificationStatus !== criteria.verificationStatus
      ) {
        return false;
      }
      if (criteria.dateFrom) {
        const refDate = entry.coverageUntil ?? entry.lastUpdated;
        if (!refDate || refDate < criteria.dateFrom) return false;
      }
      if (criteria.dateTo) {
        const refDate = entry.coverageUntil ?? entry.lastUpdated;
        if (!refDate || refDate > criteria.dateTo) return false;
      }
      if (query) {
        const haystack = [
          entry.name,
          entry.summary,
          entry.path,
          ...entry.aliases,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }
}
