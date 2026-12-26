/** Explicit, user-confirmed Markdown note export for Wiki Dashboard answers.
 *  Always uses ONLY the target turn's verified citations and pins the active
 *  editor target so switching tabs cannot write into the wrong note. */

import { MarkdownView, type App } from "obsidian";
import { toNoteMarkdown } from "../answer-renderer";
import {
  copyMarkdownToClipboard,
  createNoteFromMarkdown,
  extractCleanNoteTitleAndBody,
  getUniqueFilePath,
  resolveTargetFolder,
} from "../note-actions";
import type { Citation } from "../types";
import type { AnswerView } from "./contracts";

export interface PreparedNewNoteTarget {
  title: string;
  folder: string;
  fullPath: string;
  markdown: string;
}

export interface CapturedInsertTarget {
  view: MarkdownView;
  filePath: string;
}

/** Convert ONE AnswerView turn into note-ready Markdown using strictly that
 *  turn's own verified citations. */
export function buildDashboardNoteMarkdown(turn: AnswerView): string {
  const legacyCitations: Citation[] = turn.citations.map((c, idx) => ({
    id: c.id,
    file_path: c.path,
    start_line: Math.max(1, c.line),
    heading_path: c.headings,
    rank: idx + 1,
    score: 0,
  }));
  return toNoteMarkdown(turn.markdown, legacyCitations);
}

/** Compute the exact target note path BEFORE creating a file so the user can
 *  confirm where the answer will be written. */
export function prepareNewNoteTarget(
  app: App,
  turn: AnswerView,
  explicitFolder?: string,
): PreparedNewNoteTarget {
  const markdown = buildDashboardNoteMarkdown(turn);
  const { title } = extractCleanNoteTitleAndBody(turn.question, markdown);
  const folder = resolveTargetFolder(app, explicitFolder);
  const fullPath = getUniqueFilePath(app, folder, title);
  return { title, folder, fullPath, markdown };
}

export async function executeCreateDashboardNote(
  app: App,
  prepared: PreparedNewNoteTarget,
) {
  return createNoteFromMarkdown(app, {
    title: prepared.title,
    content: prepared.markdown,
    folder: prepared.folder || undefined,
    openInNewTab: true,
  });
}

/** Snapshot the currently active MarkdownView and file path prior to
 *  confirmation so multi-tab switching never redirects the insert. */
export function captureActiveInsertTarget(
  app: App,
): CapturedInsertTarget | null {
  const view = app?.workspace?.getActiveViewOfType?.(MarkdownView);
  const filePath = view?.file?.path;
  if (!view || !view.editor || !filePath) return null;
  return { view, filePath };
}

/** Insert into the previously captured target ONLY if that view's file path
 *  still matches the snapshot. */
export function executeInsertToCapturedTarget(
  app: App,
  target: CapturedInsertTarget,
  markdown: string,
): { ok: boolean; reason?: string } {
  const currentActive = app?.workspace?.getActiveViewOfType?.(MarkdownView);
  if (
    !currentActive ||
    currentActive !== target.view ||
    currentActive.file?.path !== target.filePath
  ) {
    return {
      ok: false,
      reason: "활성 탭이 변경되어 삽입을 중단했습니다. 대상 노트를 다시 확인하세요.",
    };
  }
  const editor = target.view.editor;
  if (!editor) {
    return { ok: false, reason: "에디터를 찾을 수 없습니다." };
  }
  const content = editor.getValue();
  if (content.length === 0) {
    editor.setValue(markdown);
  } else {
    const pos = editor.somethingSelected?.()
      ? (editor.getCursor?.("to") ?? editor.getCursor?.() ?? { line: 0, ch: 0 })
      : (editor.getCursor?.() ?? { line: 0, ch: 0 });
    const lineText = editor.getLine?.(pos.line) ?? "";
    if (lineText.trim().length > 0) {
      editor.replaceRange(`\n\n${markdown}\n`, pos);
    } else {
      editor.replaceRange(`${markdown}\n`, pos);
    }
  }
  return { ok: true };
}

export async function copyDashboardTurnMarkdown(
  turn: AnswerView,
): Promise<boolean> {
  return copyMarkdownToClipboard(buildDashboardNoteMarkdown(turn));
}
