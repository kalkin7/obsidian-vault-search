import { normalizePath, type Vault } from "obsidian";
import { toNoteMarkdown } from "../answer-renderer";
import {
  historyFileName,
  historyTitle,
  normalizeHistoryFolder,
  parseHistoryNote,
  type HistoryMeta,
} from "../history";
import { validateAnswerView, type AnswerView } from "./contracts";

export const DASHBOARD_HISTORY_SCHEMA = 2;
export const LEGACY_CITATION_WARNING = "이전 기록 · 인용 확인 필요";
const MAX_SAVED_EXCERPT_CHARS = 500;

export interface DashboardHistorySession {
  schema: 1 | 2;
  conversationId: string;
  title: string;
  created: string;
  provider: string;
  model: string;
  reasoningEffort: string;
  turns: AnswerView[];
}

export interface DashboardHistoryMeta extends HistoryMeta {
  schema: 1 | 2;
  turnCount: number;
}

function compactTurnForStorage(turn: AnswerView): AnswerView {
  return {
    ...turn,
    citations: turn.citations.map((c) => ({
      ...c,
      excerpt:
        c.excerpt.length > MAX_SAVED_EXCERPT_CHARS
          ? c.excerpt.slice(0, MAX_SAVED_EXCERPT_CHARS)
          : c.excerpt,
    })),
  };
}

function yamlQuote(value: string): string {
  return `"${value
    .replace(/[\r\n]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')}"`;
}

/** Serialize a v2 dashboard history session storing each turn's AnswerView
 *  (with its own isolated citations and structured views) inside a fenced
 *  JSON comment/code section so YAML frontmatter stays clean and human-readable
 *  markdown remains inspectable. */
export function buildDashboardHistoryNote(
  session: DashboardHistorySession,
): string {
  const payload = {
    schema: DASHBOARD_HISTORY_SCHEMA,
    conversationId: session.conversationId,
    title: session.title,
    created: session.created,
    provider: session.provider,
    model: session.model,
    reasoningEffort: session.reasoningEffort,
    turns: session.turns.map(compactTurnForStorage),
  };
  const jsonBlock = JSON.stringify(payload, null, 2);
  const frontmatter = [
    "---",
    `knotes_dashboard_history: ${DASHBOARD_HISTORY_SCHEMA}`,
    `title: ${yamlQuote(session.title)}`,
    `conversation_id: ${yamlQuote(session.conversationId)}`,
    `provider: ${yamlQuote(session.provider)}`,
    `model: ${yamlQuote(session.model)}`,
    `effort: ${yamlQuote(session.reasoningEffort)}`,
    `created: ${yamlQuote(session.created)}`,
    `turn_count: ${session.turns.length}`,
    "---",
    "",
  ].join("\n");

  const body = session.turns
    .map((turn) => {
      const legacyCitations = turn.citations.map((c, idx) => ({
        id: c.id,
        file_path: c.path,
        start_line: c.line,
        heading_path: c.headings,
        rank: idx + 1,
        score: 0,
      }));
      return `## Q (${turn.turnId})\n${turn.question}\n\n## A\n${toNoteMarkdown(
        turn.markdown,
        legacyCitations,
      )}`;
    })
    .join("\n\n");

  return `${frontmatter}\n${body}\n\n\`\`\`knotes-dashboard-v2\n${jsonBlock}\n\`\`\`\n`;
}

/** Parse either a v2 dashboard history note OR a legacy v1 Vault Search
 *  history note. Legacy v1 multi-turn sessions attach
 *  `"이전 기록 · 인용 확인 필요"` because v1 merged citations session-wide. */
export function parseDashboardHistoryNote(
  text: string,
  options: { excludeGlobs?: string[] } = {},
): DashboardHistorySession | null {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const fmMatch = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (!fmMatch) return null;

  if (/^knotes_dashboard_history:\s*2\s*$/m.test(fmMatch[1])) {
    const marker = "\n```knotes-dashboard-v2\n";
    const startIdx = normalized.lastIndexOf(marker);
    if (startIdx < 0) return null;
    const afterStart = normalized.slice(startIdx + marker.length);
    const endMatch = /\n```\s*$/.exec(afterStart);
    if (!endMatch) return null;
    const jsonText = afterStart.slice(0, endMatch.index);
    try {
      const parsed = JSON.parse(jsonText) as Partial<DashboardHistorySession>;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.turns)) {
        return null;
      }
      const turns: AnswerView[] = [];
      for (const rawTurn of parsed.turns) {
        const res = validateAnswerView(rawTurn, {
          excludeGlobs: options.excludeGlobs,
        });
        if (res.view) turns.push(res.view);
      }
      return {
        schema: 2,
        conversationId:
          typeof parsed.conversationId === "string" && parsed.conversationId
            ? parsed.conversationId
            : "restored",
        title: typeof parsed.title === "string" && parsed.title ? parsed.title : "대화",
        created: typeof parsed.created === "string" ? parsed.created : "",
        provider: typeof parsed.provider === "string" ? parsed.provider : "",
        model: typeof parsed.model === "string" ? parsed.model : "",
        reasoningEffort:
          typeof parsed.reasoningEffort === "string"
            ? parsed.reasoningEffort
            : "",
        turns,
      };
    } catch {
      return null;
    }
  }

  // Fallback: read legacy v1 history notes without modifying them.
  const legacy = parseHistoryNote(normalized);
  if (!legacy) return null;
  const turns: AnswerView[] = [];
  let turnIndex = 0;
  for (let i = 0; i < legacy.messages.length; i++) {
    const msg = legacy.messages[i];
    if (msg.role !== "user") continue;
    const next = legacy.messages[i + 1];
    if (!next || next.role !== "assistant") continue;
    turnIndex++;
    const turnId = `q${turnIndex}`;
    const uncertain = legacy.citations.length > 0;
    const citations = legacy.citations.map((c) => ({
      id: c.id,
      path: c.file_path,
      line: Math.max(1, c.start_line || 1),
      headings: c.heading_path || [],
      excerpt: "",
    }));
    const validated = validateAnswerView(
      {
        version: 1,
        conversationId: `legacy-${legacy.created || "session"}`,
        turnId,
        question: msg.content,
        grounding: citations.length > 0 ? "partial" : "insufficient",
        asOf: null,
        markdown: next.content || "내용 없음",
        summary: [],
        timeline: [],
        comparison: [],
        openItems: [],
        citations,
        relations: [],
        warnings: uncertain ? [LEGACY_CITATION_WARNING] : [],
      },
      { excludeGlobs: options.excludeGlobs },
    );
    if (validated.view) {
      turns.push(validated.view);
    }
  }

  return {
    schema: 1,
    conversationId: `legacy-${legacy.created || "session"}`,
    title: legacy.title,
    created: legacy.created,
    provider: legacy.provider,
    model: legacy.model,
    reasoningEffort: legacy.reasoningEffort,
    turns,
  };
}

export async function listDashboardHistory(
  vault: Vault,
  folder: string,
): Promise<DashboardHistoryMeta[]> {
  const dir = normalizeHistoryFolder(folder);
  const entry = vault.getAbstractFileByPath(dir) as {
    children?: Array<{ path: string; extension?: string }>;
  } | null;
  if (!entry || !Array.isArray(entry.children)) return [];

  const metas: DashboardHistoryMeta[] = [];
  for (const child of entry.children) {
    if (child.extension !== "md") continue;
    try {
      const file = vault.getFileByPath(child.path);
      if (!file) continue;
      const session = parseDashboardHistoryNote(await vault.read(file));
      if (!session) continue;
      metas.push({
        file: child.path,
        schema: session.schema,
        title: session.title,
        created: session.created,
        provider: session.provider,
        model: session.model,
        reasoningEffort: session.reasoningEffort,
        messageCount: session.turns.length * 2,
        turnCount: session.turns.length,
      });
    } catch {
      // Skip unreadable note without blocking list.
    }
  }
  metas.sort((a, b) => b.created.localeCompare(a.created));
  return metas;
}

export async function saveDashboardHistory(
  vault: Vault,
  folder: string,
  session: DashboardHistorySession,
): Promise<string> {
  const dir = normalizeHistoryFolder(folder);
  const title = session.title || historyTitle(session.turns[0]?.question || "대화");
  const filePath = normalizePath(`${dir}/${historyFileName(title, session.created)}`);
  const content = buildDashboardHistoryNote({ ...session, title });
  const entry = vault.getAbstractFileByPath(dir) as {
    children?: unknown;
  } | null;
  if (!entry || !Array.isArray(entry.children)) {
    await vault.createFolder(dir);
  }
  const existing = vault.getFileByPath(filePath);
  if (existing) {
    await vault.process(existing, () => content);
  } else {
    await vault.create(filePath, content);
  }
  return filePath;
}

export async function loadDashboardHistory(
  vault: Vault,
  filePath: string,
  options: { excludeGlobs?: string[] } = {},
): Promise<DashboardHistorySession | null> {
  const file = vault.getFileByPath(filePath);
  if (!file) return null;
  try {
    return parseDashboardHistoryNote(await vault.read(file), options);
  } catch {
    return null;
  }
}

export async function deleteDashboardHistory(
  vault: Vault,
  filePath: string,
): Promise<void> {
  const file = vault.getFileByPath(filePath);
  if (file) await vault.trash(file, false);
}
