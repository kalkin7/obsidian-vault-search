import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { MarkdownView, type App } from "obsidian";
import type { AnswerView } from "../../src/dashboard/contracts";
import {
  buildDashboardNoteMarkdown,
  captureActiveInsertTarget,
  executeInsertToCapturedTarget,
  prepareNewNoteTarget,
} from "../../src/dashboard/note-export";

const sampleSession = JSON.parse(
  readFileSync(
    path.resolve(process.cwd(), "tests/plugin/fixtures/knotes-sample-session.json"),
    "utf8",
  ),
);

describe("dashboard explicit note export (PC-06)", () => {
  it("exports strictly the selected turn's citations without mixing other turns", () => {
    const q2: AnswerView = sampleSession.turns[1];
    const md = buildDashboardNoteMarkdown(q2);
    expect(md).toContain("1_Journal/daily/2026-12-16 업무일지");
    // Must NOT leak q1's wiki S1 citation
    expect(md).not.toContain("8_Wiki/issues/apt/주차장 도색 공사");
  });

  it("prepares unique target filename before creating note", () => {
    const existing = new Set(["두 업체의 견적 차이는.md"]);
    const app = {
      vault: {
        getAbstractFileByPath: (p: string) => (existing.has(p) ? { path: p } : null),
      },
      workspace: { getActiveFile: () => null },
      fileManager: { getNewFileParent: () => ({ path: "" }) },
    } as unknown as App;

    const prepared = prepareNewNoteTarget(app, sampleSession.turns[1]);
    expect(prepared.fullPath).toBe("두 업체의 견적 차이는 1.md");
  });

  it("blocks insertion if active tab changed after target capture", () => {
    const replaceRange = vi.fn();
    const editor = {
      getValue: () => "기존 내용",
      somethingSelected: () => false,
      getCursor: () => ({ line: 0, ch: 5 }),
      getLine: () => "기존 내용",
      replaceRange,
      setValue: vi.fn(),
    };

    const viewA = Object.assign(Object.create((MarkdownView as unknown as { prototype: object })?.prototype ?? {}), {
      file: { path: "note-a.md" },
      editor,
    });
    const viewB = {
      file: { path: "note-b.md" },
      editor,
    };

    let activeView: unknown = viewA;
    const app = {
      workspace: {
        getActiveViewOfType: () => activeView,
      },
    } as unknown as App;

    const captured = captureActiveInsertTarget(app);
    expect(captured).toBeTruthy();
    expect(captured!.filePath).toBe("note-a.md");

    // Simulate user switching tab before confirming
    activeView = viewB;
    const blocked = executeInsertToCapturedTarget(app, captured!, "새 답변");
    expect(blocked.ok).toBe(false);
    expect(replaceRange).not.toHaveBeenCalled();

    // Returning to captured tab succeeds
    activeView = viewA;
    const allowed = executeInsertToCapturedTarget(app, captured!, "새 답변");
    expect(allowed.ok).toBe(true);
    expect(replaceRange).toHaveBeenCalledTimes(1);
  });
});
