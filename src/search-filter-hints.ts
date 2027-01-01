import type { App } from "obsidian";

export interface FilterHintChip {
  label: string;
  insert: string;
  description: string;
}

export const FILTER_HINT_CHIPS: FilterHintChip[] = [
  { label: "#태그", insert: "#", description: "태그 필터 (예: #점검)" },
  { label: "path:폴더", insert: "path:", description: "경로 필터 (예: path:회의)" },
  { label: "[속성:값]", insert: "[", description: "프론트매터 필터 (예: [상태:진행중], [비용>100])" },
  { label: "after:", insert: "after:", description: "날짜 이후 (예: after:2026-01-01)" },
  { label: "before:", insert: "before:", description: "날짜 이전 (예: before:2026-12-31)" },
  { label: "-제외어", insert: "-", description: "특정 단어가 포함된 문서 제외" },
];

export interface FilterSuggestion {
  label: string;
  replacement: string;
  start: number;
  end: number;
}

/** Collect vault tags and top-level/nested folders from Obsidian caches safely. */
export function collectFilterVocabulary(app: App): {
  tags: string[];
  folders: string[];
} {
  const tags = new Set<string>();
  try {
    const cache = app?.metadataCache as unknown as {
      getTags?: () => Record<string, number>;
    };
    const rawTags = cache?.getTags?.();
    if (rawTags && typeof rawTags === "object") {
      for (const key of Object.keys(rawTags)) {
        const clean = key.replace(/^#/, "").trim();
        if (clean) tags.add(clean);
      }
    }
  } catch {
    // Graceful degradation outside Obsidian runtime
  }

  const folders = new Set<string>();
  try {
    const vault = app?.vault as unknown as {
      getAllLoadedFiles?: () => Array<{ path?: string; children?: unknown }>;
    };
    const allFiles = vault?.getAllLoadedFiles?.();
    if (Array.isArray(allFiles)) {
      for (const item of allFiles) {
        if (item && Array.isArray(item.children) && typeof item.path === "string") {
          const norm = item.path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
          if (norm && norm !== "." && !norm.startsWith(".obsidian")) {
            folders.add(norm);
          }
        }
      }
    }
  } catch {
    // Graceful degradation
  }

  return {
    tags: Array.from(tags).sort((a, b) => a.localeCompare(b, "ko")),
    folders: Array.from(folders).sort((a, b) => a.localeCompare(b, "ko")),
  };
}

/** Compute inline filter autocomplete suggestions for the token immediately before the caret. */
export function getFilterSuggestions(
  query: string,
  caret: number,
  vocab: { tags: string[]; folders: string[] },
  limit = 8,
): FilterSuggestion[] {
  const safeCaret = Math.max(0, Math.min(caret, query.length));
  const before = query.slice(0, safeCaret);
  const tokenMatch = /(?:^|\s)([^\s]*)$/.exec(before);
  if (!tokenMatch) return [];
  const token = tokenMatch[1] ?? "";
  const start = safeCaret - token.length;

  if (token.startsWith("#")) {
    const needle = token.slice(1).toLowerCase();
    return vocab.tags
      .filter((t) => !needle || t.toLowerCase().includes(needle))
      .slice(0, limit)
      .map((t) => ({
        label: `#${t}`,
        replacement: `#${t} `,
        start,
        end: safeCaret,
      }));
  }

  if (token.toLowerCase().startsWith("path:")) {
    const needle = token.slice(5).replace(/^["']/, "").toLowerCase();
    return vocab.folders
      .filter((f) => !needle || f.toLowerCase().includes(needle))
      .slice(0, limit)
      .map((f) => ({
        label: `path:${f}`,
        replacement: f.includes(" ") ? `path:"${f}" ` : `path:${f} `,
        start,
        end: safeCaret,
      }));
  }

  if (token.toLowerCase().startsWith("tag:")) {
    const needle = token.slice(4).replace(/^["'#]/, "").toLowerCase();
    return vocab.tags
      .filter((t) => !needle || t.toLowerCase().includes(needle))
      .slice(0, limit)
      .map((t) => ({
        label: `tag:${t}`,
        replacement: `tag:${t} `,
        start,
        end: safeCaret,
      }));
  }

  if (token === "[" || /^\[[^\]]*$/.test(token)) {
    const inner = token.slice(1).toLowerCase();
    const examples = [
      "[상태:진행중]",
      "[상태:종결]",
      "[업체:이름]",
      "[금액>1000000]",
      "[연도=2026]",
    ];
    return examples
      .filter((ex) => !inner || ex.toLowerCase().includes(inner))
      .slice(0, limit)
      .map((ex) => ({
        label: ex,
        replacement: `${ex} `,
        start,
        end: safeCaret,
      }));
  }

  if (
    token.toLowerCase() === "after:" ||
    token.toLowerCase() === "before:"
  ) {
    const prefix = token.toLowerCase();
    const year = new Date().getFullYear();
    const samples = [`${year}-01-01`, `${year - 1}-01-01`, `${year}-06-01`];
    return samples.map((d) => ({
      label: `${prefix}${d}`,
      replacement: `${prefix}${d} `,
      start,
      end: safeCaret,
    }));
  }

  return [];
}

export function applyFilterSuggestion(
  query: string,
  suggestion: FilterSuggestion,
): { value: string; caret: number } {
  const value =
    query.slice(0, suggestion.start) +
    suggestion.replacement +
    query.slice(suggestion.end);
  return {
    value,
    caret: suggestion.start + suggestion.replacement.length,
  };
}
