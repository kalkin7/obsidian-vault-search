/** Pure adapter projecting existing Vault Search AnswerResult payloads into
 *  validated AnswerView v1 objects. Zero Obsidian/Node/DOM imports. */

import type { AnswerEvidence, AnswerResult, Citation } from "../types";
import {
  CITATION_ID_RE,
  isSafeDashboardPath,
  normalizeVaultPath,
  validateAnswerView,
  type AnswerCitation,
  type AnswerView,
  type GroundingLevel,
} from "./contracts";

export interface AdaptAnswerMeta {
  conversationId: string;
  turnId: string;
  question: string;
  allowedPaths?: string[];
  excludeGlobs?: string[];
}

const INSUFFICIENT_FALLBACK = "볼트에서 충분한 근거를 찾지 못했습니다.";

function sortCitationsByRank(citations: Citation[]): Citation[] {
  return [...citations].sort(
    (a, b) => (a.rank || 0) - (b.rank || 0) || (b.score || 0) - (a.score || 0),
  );
}

/** Combine `citations` and `evidence` by `id`. Rejects any entry where the
 *  same `id` points to two different file paths. Missing evidence produces an
 *  empty excerpt so the host re-verifies against the source file on open. */
export function bindCitationsAndEvidence(
  citations: Citation[],
  evidence: AnswerEvidence[],
  options: { allowedPaths?: string[]; excludeGlobs?: string[] } = {},
): { citations: AnswerCitation[]; warnings: string[] } {
  const warnings: string[] = [];
  const evidenceById = new Map<string, AnswerEvidence>();
  for (const ev of evidence || []) {
    if (!ev || typeof ev.id !== "string" || !CITATION_ID_RE.test(ev.id)) continue;
    const normEvPath = normalizeVaultPath(ev.file_path || "");
    const existing = evidenceById.get(ev.id);
    if (existing && normalizeVaultPath(existing.file_path || "") !== normEvPath) {
      warnings.push(`EVIDENCE_PATH_CONFLICT:${ev.id}`);
      continue;
    }
    evidenceById.set(ev.id, ev);
  }

  const allowedSet =
    options.allowedPaths !== undefined
      ? new Set(options.allowedPaths.map((p) => normalizeVaultPath(p)))
      : null;
  const excludeGlobs = options.excludeGlobs ?? [];

  const out: AnswerCitation[] = [];
  const seenIds = new Set<string>();
  for (const c of sortCitationsByRank(citations || [])) {
    if (!c || typeof c.id !== "string" || !CITATION_ID_RE.test(c.id)) {
      warnings.push(`INVALID_CITATION_ID:${String(c?.id)}`);
      continue;
    }
    if (seenIds.has(c.id)) {
      warnings.push(`DUPLICATE_CITATION_ID:${c.id}`);
      continue;
    }
    if (!isSafeDashboardPath(c.file_path, excludeGlobs)) {
      warnings.push(`UNSAFE_CITATION_PATH:${c.id}`);
      continue;
    }
    const normPath = normalizeVaultPath(c.file_path);
    if (allowedSet && !allowedSet.has(normPath)) {
      warnings.push(`OUT_OF_SCOPE_CITATION:${c.id}`);
      continue;
    }
    const line = c.start_line;
    if (typeof line !== "number" || !Number.isInteger(line) || line < 1) {
      warnings.push(`INVALID_CITATION_LINE:${c.id}`);
      continue;
    }
    const ev = evidenceById.get(c.id);
    if (ev && normalizeVaultPath(ev.file_path || "") !== normPath) {
      warnings.push(`CITATION_EVIDENCE_PATH_MISMATCH:${c.id}`);
      continue;
    }
    seenIds.add(c.id);
    out.push({
      id: c.id,
      path: normPath,
      line,
      headings: Array.isArray(c.heading_path)
        ? c.heading_path.filter((h): h is string => typeof h === "string")
        : [],
      excerpt: ev && typeof ev.content === "string" ? ev.content : "",
    });
  }

  return { citations: out, warnings };
}

/** Project a backend `AnswerResult` (with optional `dashboard` v1 payload)
 *  into a strictly validated `AnswerView`. Broken or missing `dashboard`
 *  gracefully falls back to verified `markdown` + `citations`. */
export function adaptBackendAnswerResult(
  result: AnswerResult,
  meta: AdaptAnswerMeta,
): AnswerView {
  const { citations, warnings } = bindCitationsAndEvidence(
    result.citations || [],
    result.evidence || [],
    { allowedPaths: meta.allowedPaths, excludeGlobs: meta.excludeGlobs },
  );

  const rawMarkdown =
    typeof result.answer === "string" && result.answer.trim().length > 0
      ? result.answer
      : INSUFFICIENT_FALLBACK;

  if (result.diagnostics?.citation_warning) {
    warnings.push(result.diagnostics.citation_warning);
  }

  let grounding: GroundingLevel = citations.length > 0 ? "supported" : "insufficient";
  let candidateDashboard: Record<string, unknown> | null = null;

  if (result.dashboard !== undefined && result.dashboard !== null) {
    if (typeof result.dashboard === "string") {
      try {
        const parsed = JSON.parse(result.dashboard);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          candidateDashboard = parsed as Record<string, unknown>;
        } else {
          warnings.push("MALFORMED_DASHBOARD_JSON");
        }
      } catch {
        warnings.push("MALFORMED_DASHBOARD_JSON");
      }
    } else if (
      typeof result.dashboard === "object" &&
      !Array.isArray(result.dashboard)
    ) {
      candidateDashboard = result.dashboard as Record<string, unknown>;
    } else {
      warnings.push("MALFORMED_DASHBOARD_PAYLOAD");
    }
  }

  if (candidateDashboard) {
    if (
      candidateDashboard.grounding === "supported" ||
      candidateDashboard.grounding === "partial" ||
      candidateDashboard.grounding === "insufficient"
    ) {
      grounding = candidateDashboard.grounding;
    }
  }

  if (citations.length === 0) {
    grounding = "insufficient";
  }

  const candidate = {
    version: 1,
    conversationId: meta.conversationId,
    turnId: meta.turnId,
    question: meta.question,
    grounding,
    asOf: candidateDashboard?.asOf ?? null,
    markdown: rawMarkdown,
    summary: candidateDashboard?.summary ?? [],
    timeline: candidateDashboard?.timeline ?? [],
    comparison: candidateDashboard?.comparison ?? [],
    openItems: candidateDashboard?.openItems ?? [],
    citations,
    relations: candidateDashboard?.relations ?? [],
    warnings: [
      ...warnings,
      ...(Array.isArray(candidateDashboard?.warnings)
        ? candidateDashboard!.warnings.filter(
            (w): w is string => typeof w === "string",
          )
        : []),
    ],
  };

  const validated = validateAnswerView(candidate, {
    allowedPaths: meta.allowedPaths,
    excludeGlobs: meta.excludeGlobs,
  });

  if (validated.view) {
    return validated.view;
  }

  return {
    version: 1,
    conversationId: meta.conversationId,
    turnId: meta.turnId,
    question: meta.question,
    grounding: citations.length > 0 ? "partial" : "insufficient",
    asOf: null,
    markdown: rawMarkdown,
    summary: [],
    timeline: [],
    comparison: [],
    openItems: [],
    citations,
    relations: [],
    warnings: [...new Set([...warnings, ...validated.errors])],
  };
}
