import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { StubElement } from "obsidian";
import { makeEvidenceKey, type AnswerView } from "../../src/dashboard/contracts";
import {
  renderComparisonTabView,
  renderNotesTabView,
  renderRelationsTabView,
  renderTimelineTabView,
} from "../../src/dashboard/view-renderers";

const sampleSession = JSON.parse(
  readFileSync(
    path.resolve(process.cwd(), "tests/plugin/fixtures/knotes-sample-session.json"),
    "utf8",
  ),
);

describe("dashboard structured view renderers (PC-05)", () => {
  it("sorts timeline by event date descending and groups undated items separately", () => {
    const turn: AnswerView = {
      ...sampleSession.turns[0],
      timeline: [
        { date: "2026-12-05", text: "초기 검토", refs: ["S4"] },
        { date: null, text: "날짜 없는 메모", refs: ["S1"] },
        { date: "2026-12-18", text: "최신 상태", refs: ["S1"] },
      ],
    };
    const root = new StubElement() as unknown as HTMLElement;
    const onOpen = vi.fn();
    renderTimelineTabView(root, turn, {
      selectedCitationId: null,
      selectedEvidenceKeys: new Set(),
      onOpenCitation: onOpen,
      onToggleSelectEvidence: vi.fn(),
    });
    const text = (root as unknown as StubElement).flattenedText;
    expect(text.indexOf("2026.12.18")).toBeLessThan(text.indexOf("2026.12.05"));
    expect((root as unknown as StubElement).querySelector(".vs-dash-undated-group")!.flattenedText).toContain(
      "날짜 없는 메모",
    );
  });

  it("pivots comparison table, preserves units, fills missing cells with 확인 필요, and uses scroll wrapper", () => {
    const turn: AnswerView = {
      ...sampleSession.turns[1],
      comparison: [
        { subject: "가람", field: "바탕면 보수", text: "포함 (120만원)", refs: ["S1"] },
        { subject: "나래", field: "바탕면 보수", text: "별도 비용", refs: ["S1"] },
        { subject: "가람", field: "보증기간", text: "2년", refs: ["S1"] },
      ],
    };
    const root = new StubElement() as unknown as HTMLElement;
    renderComparisonTabView(root, turn, {
      selectedCitationId: null,
      selectedEvidenceKeys: new Set(),
      onOpenCitation: vi.fn(),
      onToggleSelectEvidence: vi.fn(),
    });
    const el = root as unknown as StubElement;
    expect(el.querySelector(".vs-dash-table-scroll")).toBeTruthy();
    const text = el.flattenedText;
    expect(text).toContain("가람");
    expect(text).toContain("나래");
    expect(text).toContain("포함 (120만원)");
    expect(text).toContain("별도 비용");
    expect(text).toContain("확인 필요");
  });

  it("separates cited notes from search candidates and renders verified relations only", () => {
    const q1: AnswerView = sampleSession.turns[0];
    const notesRoot = new StubElement() as unknown as HTMLElement;
    renderNotesTabView(notesRoot, q1, {
      selectedCitationId: null,
      selectedEvidenceKeys: new Set([
        makeEvidenceKey({
          conversationId: q1.conversationId,
          turnId: q1.turnId,
          citationId: "S2",
        }),
      ]),
      candidateEvidencePaths: [
        { path: "8_Wiki/issues/apt/주차장 도색 공사.md" },
        { path: "2_Notes/후보문서.md" },
      ],
      onOpenCitation: vi.fn(),
      onToggleSelectEvidence: vi.fn(),
    });
    const notesText = (notesRoot as unknown as StubElement).flattenedText;
    expect(notesText).toContain("인용된 근거 (4)");
    expect(notesText).toContain("검색 후보 (1)");
    expect(notesText).toContain("후보문서");

    const relRoot = new StubElement() as unknown as HTMLElement;
    renderRelationsTabView(relRoot, q1, {
      selectedCitationId: null,
      selectedEvidenceKeys: new Set(),
      onOpenCitation: vi.fn(),
      onToggleSelectEvidence: vi.fn(),
    });
    const relText = (relRoot as unknown as StubElement).flattenedText;
    expect(relText).toContain("확인된 1단계 연결 (3)");
    expect(relText).toContain("출처");
  });
});
