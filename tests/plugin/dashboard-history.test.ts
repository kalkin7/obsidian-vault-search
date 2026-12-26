import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildHistoryNote } from "../../src/history";
import {
  LEGACY_CITATION_WARNING,
  buildDashboardHistoryNote,
  parseDashboardHistoryNote,
} from "../../src/dashboard/dashboard-history";

const sampleSession = JSON.parse(
  readFileSync(
    path.resolve(process.cwd(), "tests/plugin/fixtures/knotes-sample-session.json"),
    "utf8",
  ),
);

describe("dashboard history v2 & legacy v1 compatibility (PC-03)", () => {
  it("preserves isolated q1/S1, q2/S1, and insufficient q3 across serialize/parse", () => {
    const note = buildDashboardHistoryNote({
      schema: 2,
      conversationId: "sample-park",
      title: "주차장 도색 공사",
      created: "2026-12-18T09:00:00.000Z",
      provider: "openai",
      model: "gpt-5.6",
      reasoningEffort: "auto",
      turns: sampleSession.turns,
    });

    const restored = parseDashboardHistoryNote(note);
    expect(restored).toBeTruthy();
    expect(restored!.schema).toBe(2);
    expect(restored!.turns).toHaveLength(3);

    const q1 = restored!.turns[0];
    const q2 = restored!.turns[1];
    const q3 = restored!.turns[2];

    expect(q1.citations.find((c) => c.id === "S1")!.path).toBe(
      "8_Wiki/issues/apt/주차장 도색 공사.md",
    );
    expect(q2.citations.find((c) => c.id === "S1")!.path).toBe(
      "1_Journal/daily/2026-12-16 업무일지.md",
    );
    expect(q3.grounding).toBe("insufficient");
    expect(q3.citations).toEqual([]);
  });

  it("reads legacy v1 history notes and flags uncertain citations", () => {
    const legacyNote = buildHistoryNote({
      title: "구버전 대화",
      created: "2026-12-10T08:00:00.000Z",
      provider: "openai",
      model: "gpt-5.6",
      reasoningEffort: "auto",
      messages: [
        { role: "user", content: "첫 질문" },
        { role: "assistant", content: "첫 답변 [S1]" },
        { role: "user", content: "둘째 질문" },
        { role: "assistant", content: "둘째 답변 [S1]" },
      ],
      citations: [
        {
          id: "S1",
          file_path: "1_Journal/daily/2026-12-16 업무일지.md",
          start_line: 7,
          heading_path: ["경사로 도색 견적 검토"],
          rank: 1,
          score: 0.9,
        },
      ],
    });

    const restored = parseDashboardHistoryNote(legacyNote);
    expect(restored).toBeTruthy();
    expect(restored!.schema).toBe(1);
    expect(restored!.turns).toHaveLength(2);
    expect(restored!.turns[0].warnings).toContain(LEGACY_CITATION_WARNING);
    expect(restored!.turns[1].warnings).toContain(LEGACY_CITATION_WARNING);
  });

  it("returns null on broken v2 JSON without throwing", () => {
    const broken = [
      "---",
      "knotes_dashboard_history: 2",
      'title: "broken"',
      "---",
      "",
      "```knotes-dashboard-v2",
      "{not valid json",
      "```",
    ].join("\n");
    expect(parseDashboardHistoryNote(broken)).toBeNull();
  });
});
