import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AnswerView } from "../../src/dashboard/contracts";
import {
  canExecuteScopedQuery,
  createDefaultScopeState,
  resolveSelectedPaths,
  toggleSelectedEvidence,
} from "../../src/dashboard/scope";

const sampleSession = JSON.parse(
  readFileSync(
    path.resolve(process.cwd(), "tests/plugin/fixtures/knotes-sample-session.json"),
    "utf8",
  ),
);

describe("dashboard scope & re-query guard (PC-05)", () => {
  const turns = sampleSession.turns as AnswerView[];

  it("blocks selected scope when empty or backend lacks support", () => {
    const emptyState = { ...createDefaultScopeState(), scope: "selected" as const };
    const blockedEmpty = canExecuteScopedQuery(emptyState, turns, {
      supportsDashboardScope: true,
    });
    expect(blockedEmpty.allowed).toBe(false);

    const picked = toggleSelectedEvidence(createDefaultScopeState(), {
      conversationId: "sample-park",
      turnId: "q1",
      citationId: "S2",
    });
    const selectedState = { ...picked, scope: "selected" as const };

    const blockedUnsupported = canExecuteScopedQuery(selectedState, turns, {
      supportsDashboardScope: false,
    });
    expect(blockedUnsupported.allowed).toBe(false);

    const ok = canExecuteScopedQuery(selectedState, turns, {
      supportsDashboardScope: true,
    });
    expect(ok.allowed).toBe(true);
    expect(ok.allowedPaths).toEqual(["1_Journal/daily/2026-12-16 업무일지.md"]);
  });

  it("blocks date filter on unsupported backend and invalid date order", () => {
    const dated = {
      ...createDefaultScopeState(),
      dateFrom: "2026-12-10",
      dateTo: "2026-12-20",
    };
    expect(
      canExecuteScopedQuery(dated, turns, { supportsDashboardScope: false }).allowed,
    ).toBe(false);
    expect(
      canExecuteScopedQuery(dated, turns, { supportsDashboardScope: true }).allowed,
    ).toBe(true);
    expect(
      canExecuteScopedQuery(
        { ...dated, dateFrom: "2026-12-25" },
        turns,
        { supportsDashboardScope: true },
      ).allowed,
    ).toBe(false);
  });

  it("resolves only exact turn-scoped citation paths and honors excludeGlobs", () => {
    const keys = [
      { conversationId: "sample-park", turnId: "q1", citationId: "S1" },
      { conversationId: "sample-park", turnId: "q2", citationId: "S1" },
    ];
    expect(resolveSelectedPaths(turns, keys)).toEqual([
      "1_Journal/daily/2026-12-16 업무일지.md",
      "8_Wiki/issues/apt/주차장 도색 공사.md",
    ]);
    expect(
      resolveSelectedPaths(turns, keys, ["8_Wiki/**"]),
    ).toEqual(["1_Journal/daily/2026-12-16 업무일지.md"]);
  });
});
