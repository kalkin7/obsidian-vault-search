/** Scope & selected-evidence guard for Wiki Dashboard re-querying.
 *  Pure TypeScript — zero Obsidian/Node/DOM imports. */

import {
  isSafeDashboardPath,
  isValidIsoDate,
  makeEvidenceKey,
  normalizeVaultPath,
  type AnswerView,
  type TurnEvidenceKey,
} from "./contracts";

export interface DashboardScopeState {
  scope: "vault" | "selected";
  selectedKeys: TurnEvidenceKey[];
  dateFrom: string | null;
  dateTo: string | null;
}

export interface ScopeCheckResult {
  allowed: boolean;
  reason: string | null;
  allowedPaths: string[];
}

export function createDefaultScopeState(): DashboardScopeState {
  return {
    scope: "vault",
    selectedKeys: [],
    dateFrom: null,
    dateTo: null,
  };
}

export function toggleSelectedEvidence(
  state: DashboardScopeState,
  key: TurnEvidenceKey,
): DashboardScopeState {
  const encoded = makeEvidenceKey(key);
  const exists = state.selectedKeys.some((k) => makeEvidenceKey(k) === encoded);
  const selectedKeys = exists
    ? state.selectedKeys.filter((k) => makeEvidenceKey(k) !== encoded)
    : [...state.selectedKeys, key];
  return {
    ...state,
    selectedKeys,
    scope: selectedKeys.length === 0 && state.scope === "selected"
      ? "vault"
      : state.scope,
  };
}

/** Resolve unique, safe vault-relative paths strictly from the stored turns. */
export function resolveSelectedPaths(
  turns: AnswerView[],
  selectedKeys: TurnEvidenceKey[],
  excludeGlobs: string[] = [],
): string[] {
  const paths = new Set<string>();
  for (const key of selectedKeys) {
    const turn = turns.find(
      (t) =>
        t.conversationId === key.conversationId && t.turnId === key.turnId,
    );
    if (!turn) continue;
    const citation = turn.citations.find((c) => c.id === key.citationId);
    if (!citation) continue;
    if (!isSafeDashboardPath(citation.path, excludeGlobs)) continue;
    paths.add(normalizeVaultPath(citation.path));
  }
  return [...paths].sort();
}

/** Verify whether a query can execute under the requested scope & date bounds.
 *  Fails closed whenever restrictions cannot be enforced by the backend. */
export function canExecuteScopedQuery(
  state: DashboardScopeState,
  turns: AnswerView[],
  options: {
    supportsDashboardScope: boolean;
    excludeGlobs?: string[];
  },
): ScopeCheckResult {
  const hasDateFilter = Boolean(state.dateFrom || state.dateTo);
  if (state.dateFrom && !isValidIsoDate(state.dateFrom)) {
    return {
      allowed: false,
      reason: "시작 날짜 형식이 올바르지 않습니다 (YYYY-MM-DD).",
      allowedPaths: [],
    };
  }
  if (state.dateTo && !isValidIsoDate(state.dateTo)) {
    return {
      allowed: false,
      reason: "종료 날짜 형식이 올바르지 않습니다 (YYYY-MM-DD).",
      allowedPaths: [],
    };
  }
  if (state.dateFrom && state.dateTo && state.dateFrom > state.dateTo) {
    return {
      allowed: false,
      reason: "시작 날짜가 종료 날짜보다 늦을 수 없습니다.",
      allowedPaths: [],
    };
  }

  if (state.scope === "selected") {
    const allowedPaths = resolveSelectedPaths(
      turns,
      state.selectedKeys,
      options.excludeGlobs ?? [],
    );
    if (allowedPaths.length === 0) {
      return {
        allowed: false,
        reason: "선택한 근거 문서가 없어 질문할 수 없습니다. 근거를 선택하거나 전체 볼트로 전환하세요.",
        allowedPaths: [],
      };
    }
    if (!options.supportsDashboardScope) {
      return {
        allowed: false,
        reason: "현재 검색 백엔드가 선택 근거 범위 제한을 지원하지 않아 실행을 차단했습니다.",
        allowedPaths: [],
      };
    }
    return { allowed: true, reason: null, allowedPaths };
  }

  if (hasDateFilter && !options.supportsDashboardScope) {
    return {
      allowed: false,
      reason: "현재 검색 백엔드가 기간 필터 제한을 지원하지 않아 실행을 차단했습니다.",
      allowedPaths: [],
    };
  }

  return { allowed: true, reason: null, allowedPaths: [] };
}
