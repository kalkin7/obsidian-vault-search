/** Pure view renderers projecting a single validated AnswerView across all
 *  5 dashboard tabs (AI Answer, Timeline, Comparison, Related Notes, Relations).
 *  Tab switches perform ZERO LLM or backend calls. */

import type { AnswerCitation, AnswerView, TurnEvidenceKey } from "./contracts";
import { makeEvidenceKey } from "./contracts";

export interface DashboardRenderCallbacks {
  selectedCitationId: string | null;
  selectedEvidenceKeys: Set<string>;
  candidateEvidencePaths?: Array<{ path: string; heading?: string; excerpt?: string }>;
  onOpenCitation(citationId: string, invoker?: HTMLElement): void;
  onToggleSelectEvidence(key: TurnEvidenceKey): void;
}

function fileStem(filePath: string): string {
  const base = filePath.split("/").pop() ?? filePath;
  return base.replace(/\.md$/i, "");
}

function citationNumber(id: string): string {
  const match = /^S([1-9][0-9]*)$/.exec(id);
  return match ? match[1] : id;
}

function createRefButton(
  container: HTMLElement,
  citationId: string,
  citations: AnswerCitation[],
  callbacks: DashboardRenderCallbacks,
): void {
  const found = citations.find((c) => c.id === citationId);
  if (!found) {
    container.createSpan({ text: `[${citationId}]` });
    return;
  }
  const num = citationNumber(citationId);
  const btn = container.createEl("button", {
    cls: `vs-dash-cite-btn${callbacks.selectedCitationId === citationId ? " is-active" : ""}`,
    text: num,
    attr: {
      type: "button",
      "data-citation-id": citationId,
      "aria-label": `근거 ${num}: ${found.path} ${found.line}행`,
    },
  });
  btn.addEventListener("click", () => callbacks.onOpenCitation(citationId, btn));
}

function renderInlineMarkdownWithRefs(
  container: HTMLElement,
  text: string,
  citations: AnswerCitation[],
  callbacks: DashboardRenderCallbacks,
): void {
  const pattern = /\[(S[1-9][0-9]*)\]/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > cursor) container.createSpan({ text: text.slice(cursor, idx) });
    createRefButton(container, match[1], citations, callbacks);
    cursor = idx + match[0].length;
  }
  if (cursor < text.length) container.createSpan({ text: text.slice(cursor) });
}

export function renderAnswerTabView(
  container: HTMLElement,
  turn: AnswerView,
  callbacks: DashboardRenderCallbacks,
): void {
  const card = container.createDiv({ cls: "vs-dash-summary-card" });
  const top = card.createDiv({ cls: "vs-dash-summary-top" });
  const label =
    turn.grounding === "supported"
      ? "근거 확인"
      : turn.grounding === "partial"
        ? "부분 확인"
        : "근거 부족";
  top.createSpan({
    cls: `vs-dash-status-badge is-${turn.grounding}`,
    text: `● ${label}`,
  });
  if (turn.asOf) {
    top.createSpan({
      cls: "vs-dash-asof",
      text: `${turn.asOf.replace(/-/g, ".")} 기준`,
    });
  }
  if (turn.summary.length > 0) {
    const conclusionEl = card.createDiv({ cls: "vs-dash-conclusion" });
    renderInlineMarkdownWithRefs(
      conclusionEl,
      turn.summary[0].text,
      turn.citations,
      callbacks,
    );
    if (turn.summary[0].refs?.length) {
      const refs = conclusionEl.createSpan({ cls: "vs-dash-ref-group" });
      for (const ref of turn.summary[0].refs) {
        createRefButton(refs, ref, turn.citations, callbacks);
      }
    }
  }

  const body = container.createDiv({ cls: "vs-dash-answer-body" });
  renderInlineMarkdownWithRefs(body, turn.markdown, turn.citations, callbacks);

  if (turn.openItems.length > 0) {
    const sec = container.createDiv({ cls: "vs-dash-progress" });
    sec.createEl("h3", { text: "남은 일" });
    for (const item of turn.openItems) {
      const row = sec.createDiv({ cls: "vs-dash-progress-row" });
      row.createSpan({ cls: "vs-dash-progress-text", text: item.text });
      for (const ref of item.refs) {
        createRefButton(row, ref, turn.citations, callbacks);
      }
    }
  }

  if (turn.timeline.length > 0) {
    renderTimelineTabView(container, turn, callbacks, "진행 경과");
  }

  if (turn.warnings.length > 0) {
    const warnBox = container.createDiv({ cls: "vs-dash-warnings" });
    for (const w of turn.warnings) {
      warnBox.createDiv({ cls: "vs-dash-warning-item", text: `주의: ${w}` });
    }
  }
}

/** Timeline sorted by event date descending; undated events grouped under
 *  `'날짜 미상'` (never filled with document modification date). */
export function renderTimelineTabView(
  container: HTMLElement,
  turn: AnswerView,
  callbacks: DashboardRenderCallbacks,
  heading = "타임라인",
): void {
  if (turn.timeline.length === 0) {
    container.createDiv({
      cls: "vs-dash-muted",
      text: "표시할 타임라인 항목이 없습니다.",
    });
    return;
  }

  const dated = turn.timeline
    .filter((item) => item.date !== null)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const undated = turn.timeline.filter((item) => item.date === null);

  const sec = container.createDiv({ cls: "vs-dash-progress" });
  const head = sec.createDiv({ cls: "vs-dash-progress-head" });
  head.createEl("h3", { text: heading });
  head.createSpan({ cls: "vs-dash-muted", text: "사건 날짜 기준" });

  for (const item of dated) {
    const row = sec.createDiv({ cls: "vs-dash-progress-row vs-dash-timeline-row" });
    row.createSpan({
      cls: "vs-dash-progress-date",
      text: item.date!.replace(/-/g, "."),
    });
    const textEl = row.createSpan({ cls: "vs-dash-progress-text", text: item.text });
    textEl.addEventListener("click", () => {
      if (item.refs[0]) callbacks.onOpenCitation(item.refs[0], row);
    });
    const refWrap = row.createSpan({ cls: "vs-dash-ref-group" });
    for (const ref of item.refs) {
      createRefButton(refWrap, ref, turn.citations, callbacks);
    }
  }

  if (undated.length > 0) {
    const group = sec.createDiv({ cls: "vs-dash-undated-group" });
    group.createDiv({ cls: "vs-dash-section-label", text: "날짜 미상" });
    for (const item of undated) {
      const row = group.createDiv({ cls: "vs-dash-progress-row vs-dash-timeline-row" });
      row.createSpan({ cls: "vs-dash-progress-date", text: "날짜 미상" });
      row.createSpan({ cls: "vs-dash-progress-text", text: item.text });
      const refWrap = row.createSpan({ cls: "vs-dash-ref-group" });
      for (const ref of item.refs) {
        createRefButton(refWrap, ref, turn.citations, callbacks);
      }
    }
  }
}

/** Pivot comparison table (`field` rows × `subject` columns). Missing cells
 *  explicitly show `'확인 필요'`, preserving amounts, units, and refs. */
export function renderComparisonTabView(
  container: HTMLElement,
  turn: AnswerView,
  callbacks: DashboardRenderCallbacks,
): void {
  if (turn.comparison.length === 0) {
    container.createDiv({
      cls: "vs-dash-muted",
      text: "비교할 항목이 없습니다.",
    });
    return;
  }

  const subjects: string[] = [];
  const fields: string[] = [];
  const cellMap = new Map<string, { text: string; refs: string[] }>();

  for (const row of turn.comparison) {
    if (!subjects.includes(row.subject)) subjects.push(row.subject);
    if (!fields.includes(row.field)) fields.push(row.field);
    cellMap.set(`${row.field}::${row.subject}`, {
      text: row.text,
      refs: row.refs,
    });
  }

  const wrap = container.createDiv({ cls: "vs-dash-table-scroll" });
  const table = wrap.createEl("table", { cls: "vs-dash-table" });
  const theadRow = table.createEl("thead").createEl("tr");
  theadRow.createEl("th", { text: "항목" });
  for (const subject of subjects) {
    theadRow.createEl("th", { text: subject });
  }

  const tbody = table.createEl("tbody");
  for (const field of fields) {
    const tr = tbody.createEl("tr");
    tr.createEl("th", { text: field });
    for (const subject of subjects) {
      const td = tr.createEl("td");
      const cell = cellMap.get(`${field}::${subject}`);
      if (!cell) {
        td.createSpan({ cls: "vs-dash-muted", text: "확인 필요" });
      } else {
        td.createSpan({ text: cell.text });
        const refs = td.createSpan({ cls: "vs-dash-ref-group" });
        for (const ref of cell.refs) {
          createRefButton(refs, ref, turn.citations, callbacks);
        }
      }
    }
  }
}

/** Related notes grouped by file, distinguishing cited evidence vs search
 *  candidates and offering turn-scoped checkboxes for re-querying. */
export function renderNotesTabView(
  container: HTMLElement,
  turn: AnswerView,
  callbacks: DashboardRenderCallbacks,
): void {
  if (turn.citations.length === 0 && !callbacks.candidateEvidencePaths?.length) {
    container.createDiv({
      cls: "vs-dash-muted",
      text: "관련 문서가 없습니다.",
    });
    return;
  }

  const byPath = new Map<string, AnswerCitation[]>();
  for (const c of turn.citations) {
    const list = byPath.get(c.path) ?? [];
    list.push(c);
    byPath.set(c.path, list);
  }

  if (byPath.size > 0) {
    const citedSec = container.createDiv({ cls: "vs-dash-note-list" });
    citedSec.createDiv({
      cls: "vs-dash-section-label",
      text: `인용된 근거 (${byPath.size})`,
    });
    for (const [path, items] of byPath.entries()) {
      const primary = items[0];
      const key: TurnEvidenceKey = {
        conversationId: turn.conversationId,
        turnId: turn.turnId,
        citationId: primary.id,
      };
      const encoded = makeEvidenceKey(key);
      const isSelected = callbacks.selectedEvidenceKeys.has(encoded);

      const card = citedSec.createDiv({ cls: "vs-dash-note-card vs-dash-note-selectable" });
      const rowHead = card.createDiv({ cls: "vs-dash-note-head" });
      const checkbox = rowHead.createEl("input", {
        cls: "vs-dash-select-check",
        attr: {
          type: "checkbox",
          "aria-label": `${fileStem(path)} 선택`,
          ...(isSelected ? { checked: "checked" } : {}),
        },
      });
      checkbox.addEventListener("change", () =>
        callbacks.onToggleSelectEvidence(key),
      );
      const titleBtn = rowHead.createEl("button", {
        cls: "vs-dash-note-link-btn",
        text: fileStem(path),
        attr: { type: "button" },
      });
      titleBtn.addEventListener("click", () =>
        callbacks.onOpenCitation(primary.id, titleBtn),
      );
      rowHead.createSpan({
        cls: "vs-dash-badge is-mint",
        text: `인용 ${items.length}`,
      });
      card.createDiv({ cls: "vs-dash-muted", text: path });
    }
  }

  const citedPaths = new Set(byPath.keys());
  const candidates = (callbacks.candidateEvidencePaths ?? []).filter(
    (item) => !citedPaths.has(item.path),
  );
  if (candidates.length > 0) {
    const candSec = container.createDiv({ cls: "vs-dash-note-list" });
    candSec.createDiv({
      cls: "vs-dash-section-label",
      text: `검색 후보 (${candidates.length})`,
    });
    for (const cand of candidates) {
      const card = candSec.createDiv({ cls: "vs-dash-note-card" });
      const rowHead = card.createDiv({ cls: "vs-dash-note-head" });
      rowHead.createSpan({ cls: "vs-dash-note-title", text: fileStem(cand.path) });
      rowHead.createSpan({ cls: "vs-dash-badge", text: "후보" });
      card.createDiv({ cls: "vs-dash-muted", text: cand.path });
    }
  }
}

/** Verified 1-hop relations ONLY (`source` and `wikilink`). Never invents edges. */
export function renderRelationsTabView(
  container: HTMLElement,
  turn: AnswerView,
  callbacks: DashboardRenderCallbacks,
): void {
  if (turn.relations.length === 0) {
    container.createDiv({
      cls: "vs-dash-muted",
      text: "확인된 연결 관계가 없습니다.",
    });
    return;
  }

  const list = container.createDiv({ cls: "vs-dash-rel-list" });
  list.createDiv({
    cls: "vs-dash-section-label",
    text: `확인된 1단계 연결 (${turn.relations.length})`,
  });
  for (const edge of turn.relations) {
    const fromDoc = turn.citations.find((c) => c.id === edge.from);
    const toDoc = turn.citations.find((c) => c.id === edge.to);
    if (!fromDoc || !toDoc) continue;
    const row = list.createDiv({ cls: "vs-dash-rel-row" });
    const left = row.createEl("button", {
      cls: "vs-dash-note-link-btn",
      text: `${fileStem(fromDoc.path)} → ${fileStem(toDoc.path)}`,
      attr: { type: "button" },
    });
    left.addEventListener("click", () => callbacks.onOpenCitation(toDoc.id, left));
    row.createSpan({
      cls: "vs-dash-rel-kind",
      text: edge.kind === "source" ? "출처" : "위키링크",
    });
  }
}
