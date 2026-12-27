/** On-demand citation evidence reader with strict exclusion checks,
 *  missing-source protection, and unique-under-heading relocation. */

import type { App, TFile } from "obsidian";
import { isSafeDashboardPath, normalizeVaultPath, type AnswerCitation } from "./contracts";
import {
  getEffectiveExcludeGlobs,
  loadLlmWikiExcludePatterns,
} from "./wiki-index";

export type EvidenceVerificationStatus =
  | "matched"
  | "relocated"
  | "changed"
  | "missing"
  | "excluded";

export interface VerifiedEvidencePreview {
  status: EvidenceVerificationStatus;
  citationId: string;
  path: string;
  resolvedLine: number | null;
  contextLines: Array<{ lineNo: number; text: string; highlighted: boolean }>;
  warning: string | null;
}

function findHeadingSectionRange(
  lines: string[],
  targetHeading: string | undefined,
): [number, number] {
  if (!targetHeading || !targetHeading.trim()) {
    return [0, lines.length];
  }
  const needle = targetHeading.trim();
  let startIdx = -1;
  let startLevel = 0;

  for (let i = 0; i < lines.length; i++) {
    const match = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i]);
    if (!match) continue;
    const level = match[1].length;
    const text = match[2].trim();
    if (startIdx < 0) {
      if (text === needle) {
        startIdx = i + 1;
        startLevel = level;
      }
    } else if (level <= startLevel) {
      return [startIdx, i];
    }
  }
  if (startIdx >= 0) return [startIdx, lines.length];
  return [0, lines.length];
}

function buildContextLines(
  lines: string[],
  centerIdx: number,
  radius = 2,
): Array<{ lineNo: number; text: string; highlighted: boolean }> {
  const start = Math.max(0, centerIdx - radius);
  const end = Math.min(lines.length, centerIdx + radius + 1);
  const out: Array<{ lineNo: number; text: string; highlighted: boolean }> = [];
  for (let i = start; i < end; i++) {
    const text = lines[i];
    const highlighted = i === centerIdx;
    if (!text.trim() && !highlighted) continue;
    out.push({ lineNo: i + 1, text, highlighted });
  }
  return out;
}

/** Read and verify a cited note on demand. Never substitutes same-name or
 *  same-date files and never reveals excluded file titles or excerpts. */
export async function readVerifiedEvidence(
  app: App,
  citation: AnswerCitation,
  excludeGlobs: string[],
  fallbackText?: string,
): Promise<VerifiedEvidencePreview> {
  const normPath = normalizeVaultPath(citation.path);
  await loadLlmWikiExcludePatterns(app);
  const effectiveExcludes = getEffectiveExcludeGlobs(app, excludeGlobs);
  if (!isSafeDashboardPath(normPath, effectiveExcludes)) {
    return {
      status: "excluded",
      citationId: citation.id,
      path: "",
      resolvedLine: null,
      contextLines: [],
      warning: "제외된 문서이므로 내용을 표시할 수 없습니다.",
    };
  }

  let content: string | null = null;
  if (fallbackText !== undefined) {
    content = fallbackText;
  } else {
    const abstract = app?.vault?.getAbstractFileByPath?.(normPath) as TFile | null;
    if (!abstract || typeof app?.vault?.read !== "function") {
      return {
        status: "missing",
        citationId: citation.id,
        path: normPath,
        resolvedLine: null,
        contextLines: [],
        warning: "원문 파일이 없거나 이동되었습니다.",
      };
    }
    try {
      content = await app.vault.read(abstract);
    } catch {
      return {
        status: "missing",
        citationId: citation.id,
        path: normPath,
        resolvedLine: null,
        contextLines: [],
        warning: "원문 파일을 읽을 수 없습니다.",
      };
    }
  }

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const expected = citation.excerpt.replace(/\r\n/g, "\n").trim();
  const normBlock = (s: string) => s.replace(/\s+/g, " ").trim();
  const expectedNorm = normBlock(expected);
  const expectedLineCount = expected ? expected.split("\n").length : 1;
  const matchesAtLine = (idx: number): boolean => {
    if (!expectedNorm) return true;
    if (lines[idx].trim() === expected) return true;
    if (expectedLineCount > 1) {
      const windowEnd = Math.min(lines.length, idx + expectedLineCount + 2);
      const joined = normBlock(lines.slice(idx, windowEnd).join("\n"));
      if (joined.includes(expectedNorm)) return true;
    } else if (normBlock(lines[idx]).includes(expectedNorm)) {
      return true;
    }
    return false;
  };
  const targetIdx = citation.line - 1;

  if (
    targetIdx >= 0 &&
    targetIdx < lines.length &&
    matchesAtLine(targetIdx)
  ) {
    return {
      status: "matched",
      citationId: citation.id,
      path: normPath,
      resolvedLine: targetIdx + 1,
      contextLines: buildContextLines(lines, targetIdx),
      warning: null,
    };
  }

  // Relocate ONLY when uniquely found under the same heading section.
  if (expected) {
    const lastHeading = citation.headings[citation.headings.length - 1];
    const [secStart, secEnd] = findHeadingSectionRange(lines, lastHeading);
    const firstExpectedLine = normBlock(expected.split("\n")[0]);
    const matches: number[] = [];
    for (let i = secStart; i < secEnd; i++) {
      if (lines[i].trim() === expected) {
        matches.push(i);
      } else if (
        expectedLineCount > 1 &&
        firstExpectedLine &&
        normBlock(lines[i]).includes(firstExpectedLine) &&
        matchesAtLine(i)
      ) {
        matches.push(i);
      }
    }
    if (matches.length === 1) {
      return {
        status: "relocated",
        citationId: citation.id,
        path: normPath,
        resolvedLine: matches[0] + 1,
        contextLines: buildContextLines(lines, matches[0]),
        warning: "원문 줄 번호가 변경되어 같은 제목 아래에서 위치를 다시 찾았습니다.",
      };
    }
  }

  return {
    status: "changed",
    citationId: citation.id,
    path: normPath,
    resolvedLine: null,
    contextLines: [],
    warning: "인용 이후 원문이 변경되어 정확한 줄을 찾을 수 없습니다. 문서 전체를 열어 확인하세요.",
  };
}
