/** Pure TypeScript AnswerView v1 contract and strict runtime validator.
 *  Must NOT import Obsidian, Node built-ins, or DOM globals so PC plugin,
 *  shared core, and future mobile PWA can reuse it verbatim. */

export type GroundingLevel = "supported" | "partial" | "insufficient";

export interface AnswerSummaryItem {
  text: string;
  refs: string[];
}

export interface AnswerTimelineItem {
  date: string | null;
  text: string;
  refs: string[];
}

export interface AnswerComparisonItem {
  subject: string;
  field: string;
  text: string;
  refs: string[];
}

export interface AnswerOpenItem {
  text: string;
  refs: string[];
}

export interface AnswerCitation {
  id: string;
  path: string;
  line: number;
  headings: string[];
  excerpt: string;
}

export interface AnswerRelation {
  from: string;
  to: string;
  kind: "source" | "wikilink";
}

export interface AnswerView {
  version: 1;
  conversationId: string;
  turnId: string;
  question: string;
  grounding: GroundingLevel;
  asOf: string | null;
  markdown: string;
  summary: AnswerSummaryItem[];
  timeline: AnswerTimelineItem[];
  comparison: AnswerComparisonItem[];
  openItems: AnswerOpenItem[];
  citations: AnswerCitation[];
  relations: AnswerRelation[];
  warnings: string[];
}

export interface DashboardQueryInput {
  question: string;
  conversationId: string;
  turnId: string;
  mode: "ai" | "notes";
  scope: "vault" | "selected";
  selectedEvidenceKeys: string[];
  dateFrom: string | null;
  dateTo: string | null;
}

export interface SearchPlan {
  queries: string[];
  intent: "summary" | "timeline" | "compare" | "lookup";
  dateFrom: string | null;
  dateTo: string | null;
}

export interface TurnEvidenceKey {
  conversationId: string;
  turnId: string;
  citationId: string;
}

export interface ValidateAnswerViewOptions {
  allowedPaths?: string[];
  excludeGlobs?: string[];
}

export interface ValidateAnswerViewResult {
  view: AnswerView | null;
  warnings: string[];
  errors: string[];
}

export const CITATION_ID_RE = /^S[1-9][0-9]*$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;

/** Encode a turn-scoped citation key `(conversationId, turnId, citationId)`. */
export function makeEvidenceKey(key: TurnEvidenceKey): string {
  return JSON.stringify([key.conversationId, key.turnId, key.citationId]);
}

/** Decode a turn-scoped citation key; returns null if malformed. */
export function parseEvidenceKey(raw: string): TurnEvidenceKey | null {
  try {
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length === 3 &&
      typeof parsed[0] === "string" &&
      parsed[0].length > 0 &&
      typeof parsed[1] === "string" &&
      parsed[1].length > 0 &&
      typeof parsed[2] === "string" &&
      CITATION_ID_RE.test(parsed[2])
    ) {
      return {
        conversationId: parsed[0],
        turnId: parsed[1],
        citationId: parsed[2],
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Validate real calendar YYYY-MM-DD dates (rejects e.g. 2026-02-30). */
export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function globToRegExp(glob: string): RegExp {
  const norm = glob.replace(/\\/g, "/").trim().replace(/^\/+/, "");
  let pattern = "^";
  for (let i = 0; i < norm.length; i++) {
    const ch = norm[i];
    if (ch === "*") {
      if (norm[i + 1] === "*") {
        if (norm[i + 2] === "/") {
          pattern += "(?:.*/)?";
          i += 2;
        } else {
          pattern += ".*";
          i += 1;
        }
      } else {
        pattern += "[^/]*";
      }
    } else if (ch === "?") {
      pattern += "[^/]";
    } else {
      pattern += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  pattern += "$";
  return new RegExp(pattern, "i");
}

export function normalizeVaultPath(raw: string): string {
  return raw.replace(/\\/g, "/").trim();
}

function matchesDashboardExclude(entry: string, normPath: string): boolean {
  const trimmed = entry.trim();
  if (!trimmed) return false;
  const regexMatch = /^\/(.+)\/([gimsuy]*)$/.exec(trimmed);
  if (regexMatch) {
    try {
      return new RegExp(regexMatch[1], regexMatch[2]).test(normPath);
    } catch {
      return false;
    }
  }
  return globToRegExp(trimmed).test(normPath);
}

/** Reject absolute paths, traversal (`..`), control chars, hidden system roots,
 *  and any path matching `excludeGlobs`. */
export function isSafeDashboardPath(
  rawPath: unknown,
  excludeGlobs: string[] = [],
): rawPath is string {
  if (typeof rawPath !== "string") return false;
  if (!rawPath || CONTROL_CHAR_RE.test(rawPath)) return false;
  const norm = normalizeVaultPath(rawPath);
  if (!norm || norm.startsWith("/") || /^[a-zA-Z]:/.test(norm)) return false;
  const parts = norm.split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) return false;
  const first = parts[0].toLowerCase();
  if (first === ".obsidian" || first === "9_system") return false;
  if (parts.some((p) => p.startsWith("."))) return false;
  if (excludeGlobs.some((g) => matchesDashboardExclude(g, norm))) {
    return false;
  }
  return true;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isGroundingLevel(value: unknown): value is GroundingLevel {
  return (
    value === "supported" || value === "partial" || value === "insufficient"
  );
}

/** Strictly validate and sanitize a candidate AnswerView v1 object.
 *  Invalid citations, out-of-scope paths, duplicate IDs, non-positive lines,
 *  dangling refs, and invalid calendar dates are rejected/removed with warnings
 *  (never silently invented). */
export function validateAnswerView(
  raw: unknown,
  options: ValidateAnswerViewOptions = {},
): ValidateAnswerViewResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { view: null, warnings, errors: ["INVALID_ANSWER_OBJECT"] };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) errors.push("INVALID_VERSION");
  if (!isNonEmptyString(obj.conversationId)) errors.push("MISSING_CONVERSATION_ID");
  if (!isNonEmptyString(obj.turnId)) errors.push("MISSING_TURN_ID");
  if (!isNonEmptyString(obj.question)) errors.push("MISSING_QUESTION");
  if (!isGroundingLevel(obj.grounding)) errors.push("INVALID_GROUNDING");
  if (!isNonEmptyString(obj.markdown)) errors.push("MISSING_MARKDOWN");

  if (errors.length > 0) {
    return { view: null, warnings, errors };
  }

  let asOf: string | null = null;
  if (obj.asOf !== null && obj.asOf !== undefined) {
    if (isValidIsoDate(obj.asOf)) {
      asOf = obj.asOf;
    } else {
      warnings.push(`INVALID_AS_OF_DATE:${String(obj.asOf)}`);
    }
  }

  const allowedSet =
    options.allowedPaths !== undefined
      ? new Set(options.allowedPaths.map((p) => normalizeVaultPath(p)))
      : null;
  const excludeGlobs = options.excludeGlobs ?? [];

  const citations: AnswerCitation[] = [];
  const seenIds = new Set<string>();
  const rawCitations = Array.isArray(obj.citations) ? obj.citations : [];
  for (const item of rawCitations) {
    if (!item || typeof item !== "object") {
      warnings.push("DROPPED_MALFORMED_CITATION");
      continue;
    }
    const c = item as Record<string, unknown>;
    const id = c.id;
    if (typeof id !== "string" || !CITATION_ID_RE.test(id)) {
      warnings.push(`INVALID_CITATION_ID:${String(id)}`);
      continue;
    }
    if (seenIds.has(id)) {
      warnings.push(`DUPLICATE_CITATION_ID:${id}`);
      continue;
    }
    if (!isSafeDashboardPath(c.path, excludeGlobs)) {
      warnings.push(`UNSAFE_CITATION_PATH:${id}`);
      continue;
    }
    const normPath = normalizeVaultPath(c.path);
    if (allowedSet && !allowedSet.has(normPath)) {
      warnings.push(`OUT_OF_SCOPE_CITATION:${id}`);
      continue;
    }
    const line = c.line;
    if (typeof line !== "number" || !Number.isInteger(line) || line < 1) {
      warnings.push(`INVALID_CITATION_LINE:${id}`);
      continue;
    }
    const headings = Array.isArray(c.headings)
      ? c.headings.filter((h): h is string => typeof h === "string")
      : [];
    const excerpt = typeof c.excerpt === "string" ? c.excerpt : "";
    seenIds.add(id);
    citations.push({
      id,
      path: normPath,
      line,
      headings,
      excerpt,
    });
  }

  const validRefs = (rawRefs: unknown, group: string): string[] | null => {
    if (!Array.isArray(rawRefs) || rawRefs.length === 0) {
      warnings.push(`DROPPED_EMPTY_REFS:${group}`);
      return null;
    }
    const out: string[] = [];
    const seen = new Set<string>();
    for (const ref of rawRefs) {
      if (
        typeof ref === "string" &&
        CITATION_ID_RE.test(ref) &&
        seenIds.has(ref) &&
        !seen.has(ref)
      ) {
        seen.add(ref);
        out.push(ref);
      } else {
        warnings.push(`DROPPED_UNKNOWN_REF:${group}:${String(ref)}`);
      }
    }
    if (out.length === 0) {
      return null;
    }
    return out;
  };

  const summary: AnswerSummaryItem[] = [];
  for (const item of Array.isArray(obj.summary) ? obj.summary : []) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (!isNonEmptyString(row.text)) continue;
    const refs = validRefs(row.refs, "summary");
    if (refs) summary.push({ text: row.text.trim(), refs });
  }

  const timeline: AnswerTimelineItem[] = [];
  for (const item of Array.isArray(obj.timeline) ? obj.timeline : []) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (!isNonEmptyString(row.text)) continue;
    let date: string | null = null;
    if (row.date !== null && row.date !== undefined) {
      if (isValidIsoDate(row.date)) {
        date = row.date;
      } else {
        warnings.push(`INVALID_TIMELINE_DATE:${String(row.date)}`);
      }
    }
    const refs = validRefs(row.refs, "timeline");
    if (refs) timeline.push({ date, text: row.text.trim(), refs });
  }

  const comparison: AnswerComparisonItem[] = [];
  for (const item of Array.isArray(obj.comparison) ? obj.comparison : []) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (
      !isNonEmptyString(row.subject) ||
      !isNonEmptyString(row.field) ||
      !isNonEmptyString(row.text)
    ) {
      continue;
    }
    const refs = validRefs(row.refs, "comparison");
    if (refs) {
      comparison.push({
        subject: row.subject.trim(),
        field: row.field.trim(),
        text: row.text.trim(),
        refs,
      });
    }
  }

  const openItems: AnswerOpenItem[] = [];
  for (const item of Array.isArray(obj.openItems) ? obj.openItems : []) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (!isNonEmptyString(row.text)) continue;
    const refs = validRefs(row.refs, "openItems");
    if (refs) openItems.push({ text: row.text.trim(), refs });
  }

  const relations: AnswerRelation[] = [];
  for (const item of Array.isArray(obj.relations) ? obj.relations : []) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.from === "string" &&
      typeof row.to === "string" &&
      seenIds.has(row.from) &&
      seenIds.has(row.to) &&
      (row.kind === "source" || row.kind === "wikilink")
    ) {
      relations.push({ from: row.from, to: row.to, kind: row.kind });
    } else {
      warnings.push("DROPPED_INVALID_RELATION");
    }
  }

  const existingWarnings = Array.isArray(obj.warnings)
    ? obj.warnings.filter((w): w is string => typeof w === "string")
    : [];

  let grounding: GroundingLevel = obj.grounding as GroundingLevel;
  if (citations.length === 0 && grounding !== "insufficient") {
    grounding = "insufficient";
    warnings.push("DOWNGRADED_TO_INSUFFICIENT_NO_CITATIONS");
  }

  return {
    view: {
      version: 1,
      conversationId: String(obj.conversationId).trim(),
      turnId: String(obj.turnId).trim(),
      question: String(obj.question).trim(),
      grounding,
      asOf,
      markdown: String(obj.markdown),
      summary: grounding === "insufficient" && citations.length === 0 ? [] : summary,
      timeline: grounding === "insufficient" && citations.length === 0 ? [] : timeline,
      comparison: grounding === "insufficient" && citations.length === 0 ? [] : comparison,
      openItems: grounding === "insufficient" && citations.length === 0 ? [] : openItems,
      citations,
      relations,
      warnings: [...new Set([...existingWarnings, ...warnings])],
    },
    warnings,
    errors: [],
  };
}
