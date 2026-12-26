import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isSafeDashboardPath,
  isValidIsoDate,
  makeEvidenceKey,
  parseEvidenceKey,
  validateAnswerView,
} from "../../src/dashboard/contracts";
import {
  adaptBackendAnswerResult,
  bindCitationsAndEvidence,
} from "../../src/dashboard/adapter";
import type { AnswerResult } from "../../src/types";

const sampleSession = JSON.parse(
  readFileSync(
    path.resolve(process.cwd(), "tests/plugin/fixtures/knotes-sample-session.json"),
    "utf8",
  ),
);

describe("dashboard contracts & adapter (PC-03)", () => {
  it("validates sample session q1, q2, q3 and isolates turn-scoped S1", () => {
    const turns = sampleSession.turns;
    const validated = turns.map((t: unknown) => validateAnswerView(t));
    for (const r of validated) {
      expect(r.errors).toEqual([]);
      expect(r.view).toBeTruthy();
    }
    const q1 = validated[0].view!;
    const q2 = validated[1].view!;
    const q3 = validated[2].view!;

    expect(q1.citations.find((c) => c.id === "S1")!.path).toBe(
      "8_Wiki/issues/apt/주차장 도색 공사.md",
    );
    expect(q2.citations.find((c) => c.id === "S1")!.path).toBe(
      "1_Journal/daily/2026-12-16 업무일지.md",
    );
    expect(q1.citations.find((c) => c.id === "S1")!.path).not.toBe(
      q2.citations.find((c) => c.id === "S1")!.path,
    );
    expect(q2.citations.find((c) => c.id === "S1")!.path).toBe(
      q1.citations.find((c) => c.id === "S2")!.path,
    );
    expect(q3.grounding).toBe("insufficient");
    expect(q3.citations).toEqual([]);

    const key = makeEvidenceKey({
      conversationId: "sample-park",
      turnId: "q2",
      citationId: "S1",
    });
    expect(parseEvidenceKey(key)).toEqual({
      conversationId: "sample-park",
      turnId: "q2",
      citationId: "S1",
    });
    expect(parseEvidenceKey("invalid")).toBeNull();
  });

  it("rejects invalid IDs, duplicate IDs, line 0, traversal paths, and impossible calendar dates", () => {
    expect(isValidIsoDate("2026-12-18")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isSafeDashboardPath("../secret.md")).toBe(false);
    expect(isSafeDashboardPath("/abs/path.md")).toBe(false);
    expect(isSafeDashboardPath(".obsidian/config.json")).toBe(false);
    expect(isSafeDashboardPath("9_System/index.md")).toBe(false);
    expect(isSafeDashboardPath("2_Notes/private.md", ["2_Notes/private.md"])).toBe(
      false,
    );
    expect(isSafeDashboardPath("2_Notes/normal.md")).toBe(true);

    const dirty = {
      version: 1,
      conversationId: "c1",
      turnId: "q1",
      question: "질문",
      grounding: "supported",
      asOf: "2026-02-30",
      markdown: "답변",
      summary: [
        { text: "유효 요약", refs: ["S1"] },
        { text: "미등록 참조 요약", refs: ["S99"] },
      ],
      timeline: [{ date: "2026-02-30", text: "잘못된 날짜", refs: ["S1"] }],
      comparison: [],
      openItems: [],
      citations: [
        { id: "S0", path: "2_Notes/a.md", line: 1, headings: [], excerpt: "x" },
        { id: "X1", path: "2_Notes/a.md", line: 1, headings: [], excerpt: "x" },
        { id: "S1", path: "2_Notes/ok.md", line: 3, headings: [], excerpt: "ok" },
        { id: "S1", path: "2_Notes/dup.md", line: 4, headings: [], excerpt: "dup" },
        { id: "S2", path: "2_Notes/zero.md", line: 0, headings: [], excerpt: "z" },
        { id: "S3", path: "../secret.md", line: 1, headings: [], excerpt: "s" },
      ],
      relations: [{ from: "S1", to: "S2", kind: "source" }],
      warnings: [],
    };
    const res = validateAnswerView(dirty);
    expect(res.errors).toEqual([]);
    expect(res.view!.citations).toHaveLength(1);
    expect(res.view!.citations[0].path).toBe("2_Notes/ok.md");
    expect(res.view!.asOf).toBeNull();
    expect(res.view!.summary).toEqual([{ text: "유효 요약", refs: ["S1"] }]);
    expect(res.view!.timeline[0].date).toBeNull();
    expect(res.view!.relations).toEqual([]);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it("rejects mismatched citation/evidence paths and gracefully falls back on broken dashboard JSON", () => {
    const mismatch = bindCitationsAndEvidence(
      [
        {
          id: "S1",
          file_path: "2_Notes/a.md",
          start_line: 2,
          heading_path: ["A"],
          rank: 1,
          score: 0.9,
        },
      ],
      [
        {
          id: "S1",
          file_path: "2_Notes/OTHER.md",
          start_line: 2,
          heading_path: ["B"],
          rank: 1,
          score: 0.9,
          content: "wrong doc",
        },
      ],
    );
    expect(mismatch.citations).toEqual([]);
    expect(mismatch.warnings).toContain("CITATION_EVIDENCE_PATH_MISMATCH:S1");

    const backendResult: AnswerResult = {
      answer: "일반 마크다운 답변 [S1]",
      citations: [
        {
          id: "S1",
          file_path: "2_Notes/a.md",
          start_line: 2,
          heading_path: ["A"],
          rank: 1,
          score: 0.8,
        },
      ],
      evidence: [],
      provider: "openai",
      model: "gpt-5.6",
      grounded: true,
      diagnostics: { retrieved_count: 1, context_chars: 10, answer_chars: 10 },
      dashboard: "{broken json",
    };

    const adapted = adaptBackendAnswerResult(backendResult, {
      conversationId: "conv-1",
      turnId: "q1",
      question: "질문",
    });
    expect(adapted.markdown).toBe("일반 마크다운 답변 [S1]");
    expect(adapted.citations).toHaveLength(1);
    expect(adapted.citations[0].excerpt).toBe("");
    expect(adapted.warnings).toContain("MALFORMED_DASHBOARD_JSON");

    const emptyAdapted = adaptBackendAnswerResult(
      {
        ...backendResult,
        citations: [],
        evidence: [],
        grounded: false,
        dashboard: undefined,
      },
      { conversationId: "conv-1", turnId: "q2", question: "없는 질문" },
    );
    expect(emptyAdapted.grounding).toBe("insufficient");
    expect(emptyAdapted.summary).toEqual([]);
  });
});
