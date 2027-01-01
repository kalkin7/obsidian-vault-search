import type { App } from "obsidian";

/** Read Obsidian's Settings -> Files and links -> Excluded files (`userIgnoreFilters`). */
export function readObsidianUserIgnoreFilters(app: App): string[] {
  try {
    const vault = app?.vault as unknown as {
      getConfig?: (key: string) => unknown;
    };
    const filters = vault?.getConfig?.("userIgnoreFilters");
    if (Array.isArray(filters)) {
      return filters.filter(
        (f): f is string => typeof f === "string" && Boolean(f.trim()),
      );
    }
  } catch {
    // Ignore if unavailable (e.g. unit tests / older Obsidian APIs).
  }
  return [];
}

/** Expand Obsidian `userIgnoreFilters` entries into backend-compatible excludeGlobs
 *  while preserving `/regex/flags` patterns verbatim. */
export function expandObsidianIgnoreFilters(app: App): string[] {
  const expanded: string[] = [];
  for (const pattern of readObsidianUserIgnoreFilters(app)) {
    const raw = pattern.trim();
    if (!raw) continue;
    if (/^\/(.+)\/([gimsuy]*)$/.test(raw)) {
      expanded.push(raw);
      continue;
    }
    const norm = raw.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    if (!norm) continue;
    if (norm.includes("*") || norm.includes("?")) {
      expanded.push(norm);
    } else {
      expanded.push(norm, `${norm}/**`);
    }
  }
  return expanded;
}

/** Merge Obsidian excluded-file patterns with explicit `excludeGlobs`, deduped in order. */
export function mergeExcludeGlobs(
  app: App,
  excludeGlobs: string[],
  honorIgnoredFolders: boolean,
): string[] {
  const source = honorIgnoredFolders
    ? [...excludeGlobs, ...expandObsidianIgnoreFilters(app)]
    : [...excludeGlobs];
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const entry of source) {
    const clean = entry.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      merged.push(clean);
    }
  }
  return merged;
}
