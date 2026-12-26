import type { App } from "obsidian";
import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { isSafeDashboardPath, validateAnswerView } from "../../src/dashboard/contracts";
import { bindCitationsAndEvidence } from "../../src/dashboard/adapter";
import { readVerifiedEvidence } from "../../src/dashboard/evidence-reader";
import { parseDashboardHistoryNote, buildDashboardHistoryNote } from "../../src/dashboard/dashboard-history";
import { getEffectiveExcludeGlobs } from "../../src/dashboard/wiki-index";
import { isPathInScope } from "../../src/mobile/scope";
import { buildKnotesMobilePackage, stageAndCommitRelease, type PackageWriter } from "../../src/knotes-export/exporter";
import { verifyAndReadKnotesPackage } from "../../src/knotes-export/reader";
import { sha256BytesHex } from "../../src/sha256";

describe("Round 1 adversarial review fixes (obsidian-vault-search)", () => {
  it("supports userIgnoreFilters exact file paths and /regex/ entries (H1)", () => {
    const app = {
      vault: {
        getConfig: (key: string) =>
          key === "userIgnoreFilters"
            ? ["2_Notes/secret.md", "/^1_Journal\\/private/", "TempDir"]
            : [],
      },
    } as unknown as App;

    const excludes = getEffectiveExcludeGlobs(app, []);
    expect(isSafeDashboardPath("2_Notes/secret.md", excludes)).toBe(false);
    expect(isPathInScope("2_Notes/secret.md", [], excludes)).toBe(false);
    expect(isSafeDashboardPath("1_Journal/private-note.md", excludes)).toBe(false);
    expect(isPathInScope("1_Journal/private-note.md", [], excludes)).toBe(false);
    expect(isSafeDashboardPath("TempDir/sub.md", excludes)).toBe(false);
    expect(isSafeDashboardPath("2_Notes/public.md", excludes)).toBe(true);
  });

  it("fails closed on explicit empty allowedPaths: [] (M14)", () => {
    const bound = bindCitationsAndEvidence(
      [
        {
          id: "S1",
          file_path: "2_Notes/a.md",
          start_line: 1,
          heading_path: [],
          rank: 1,
          score: 1,
        },
      ],
      [],
      { allowedPaths: [] },
    );
    expect(bound.citations).toEqual([]);
    expect(bound.warnings).toContain("OUT_OF_SCOPE_CITATION:S1");

    const validated = validateAnswerView(
      {
        version: 1,
        conversationId: "c1",
        turnId: "q1",
        question: "q",
        grounding: "supported",
        asOf: null,
        markdown: "ok",
        summary: [],
        timeline: [],
        comparison: [],
        openItems: [],
        citations: [{ id: "S1", path: "2_Notes/a.md", line: 1, headings: [], excerpt: "" }],
        relations: [],
        warnings: [],
      },
      { allowedPaths: [] },
    );
    expect(validated.view?.citations).toEqual([]);
  });

  it("verifies multi-line citation excerpts accurately (M10)", async () => {
    const app = { vault: { getConfig: () => [] } } as unknown as App;
    const content = "# 견적\n첫 번째 줄\n두 번째 줄\n세 번째 줄";
    const res = await readVerifiedEvidence(
      app,
      {
        id: "S1",
        path: "1_Journal/daily/2026-12-16 업무일지.md",
        line: 2,
        headings: ["견적"],
        excerpt: "첫 번째 줄\n두 번째 줄",
      },
      [],
      content,
    );
    expect(res.status).toBe("matched");
    expect(res.resolvedLine).toBe(2);
  });

  it("anchors v2 history fence to EOF, escapes newlines in YAML title, and applies excludeGlobs (M9)", () => {
    const note = buildDashboardHistoryNote({
      schema: 2,
      conversationId: "c-h",
      title: "첫줄\n둘째줄",
      created: "2026-12-27T00:00:00Z",
      provider: "openrouter",
      model: "m",
      reasoningEffort: "auto",
      turns: [
        {
          version: 1,
          conversationId: "c-h",
          turnId: "q1",
          question: "q",
          grounding: "supported",
          asOf: null,
          markdown: "예시\n```knotes-dashboard-v2\n{broken}\n```",
          summary: [],
          timeline: [],
          comparison: [],
          openItems: [],
          citations: [
            { id: "S1", path: "Private/secret.md", line: 1, headings: [], excerpt: "secret" },
            { id: "S2", path: "2_Notes/ok.md", line: 1, headings: [], excerpt: "ok" },
          ],
          relations: [],
          warnings: [],
        },
      ],
    });
    expect(note).toContain('title: "첫줄 둘째줄"');
    const parsed = parseDashboardHistoryNote(note, { excludeGlobs: ["Private/**"] });
    expect(parsed).not.toBeNull();
    expect(parsed!.turns[0].citations.map((c) => c.path)).toEqual(["2_Notes/ok.md"]);
  });

  it("uses tmp+rename for atomic current.json commit and parses inline YAML arrays (M6, L15)", async () => {
    const ops: string[] = [];
    const files = new Map<string, Uint8Array>();
    const writer: PackageWriter = {
      writeFile: async (p, data) => {
        ops.push(`write:${p}`);
        files.set(p, data);
      },
      readFile: async (p) => files.get(p) ?? null,
      rename: async (from, to) => {
        ops.push(`rename:${from}->${to}`);
        files.set(to, files.get(from)!);
        files.delete(from);
      },
    };
    const pkg = buildKnotesMobilePackage(
      [
        {
          path: "8_Wiki/issues/apt/테스트.md",
          mtime: 1,
          size: 100,
          content:
            "---\ntitle: 테스트\naliases: [별칭1, 별칭2]\nsources: [1_Journal/daily/2026-12-16 업무일지.md]\n---\n본문",
        },
        {
          path: "1_Journal/daily/2026-12-16 업무일지.md",
          mtime: 1,
          size: 100,
          content: "---\ndate: 2026-12-16\n---\n본문 내용입니다. ".repeat(5),
        },
      ],
      { releaseId: "r-atomic" },
    );
    await stageAndCommitRelease(writer, pkg);
    expect(ops[ops.length - 1]).toBe(
      "rename:9_System/knotes-mobile/current.json.tmp->9_System/knotes-mobile/current.json",
    );
    const verified = verifyAndReadKnotesPackage(pkg.currentJsonBytes, pkg.manifestBytes, pkg.files);
    expect(verified.wiki[0].aliases).toEqual(["별칭1", "별칭2"]);
    expect(verified.wiki[0].sourcePaths).toEqual(["1_Journal/daily/2026-12-16 업무일지.md"]);
  });

  it("rejects backslash, leading-whitespace, 9_System, and non-string doc paths in package reader", () => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const mutateDocPath = (badPath: unknown, options?: { excludePrefixes?: string[] }) => {
      const pkg = buildKnotesMobilePackage(
        [
          {
            path: "1_Journal/daily/2026-12-16 업무일지.md",
            mtime: 1,
            size: 100,
            content: "---\ndate: 2026-12-16\n---\n본문 내용입니다. ".repeat(5),
          },
        ],
        { releaseId: "r-path-check" },
      );
      const docs = JSON.parse(strFromU8(gunzipSync(pkg.files["docs.json.gz"]))) as Array<Record<string, unknown>>;
      docs[0].path = badPath;
      const newDocsBytes = gzipSync(strToU8(JSON.stringify(docs)));
      const files = { ...pkg.files, "docs.json.gz": newDocsBytes };

      const manifest = JSON.parse(decoder.decode(pkg.manifestBytes)) as {
        files: Array<{ name: string; bytes: number; sha256: string }>;
      };
      const entry = manifest.files.find((f) => f.name === "docs.json.gz")!;
      entry.bytes = newDocsBytes.byteLength;
      entry.sha256 = sha256BytesHex(newDocsBytes);
      const manifestBytes = encoder.encode(JSON.stringify(manifest));

      const pointer = JSON.parse(decoder.decode(pkg.currentJsonBytes)) as { manifestSha256: string };
      pointer.manifestSha256 = sha256BytesHex(manifestBytes);
      const currentBytes = encoder.encode(JSON.stringify(pointer));

      return () => verifyAndReadKnotesPackage(currentBytes, manifestBytes, files, options);
    };

    expect(mutateDocPath("folder\\.hidden\\secret.md")).toThrow(/UNSAFE_DOC_PATH/);
    expect(mutateDocPath(" .hidden/secret.md")).toThrow(/UNSAFE_DOC_PATH/);
    expect(mutateDocPath("9_System\\secret.md", { excludePrefixes: [] })).toThrow(/UNSAFE_DOC_PATH/);
    expect(mutateDocPath(123)).toThrow(/UNSAFE_DOC_PATH/);
  });
});
