import { describe, expect, it, vi } from "vitest";
import { TFile, type App } from "obsidian";
import { WikiIndex } from "../../src/dashboard/wiki-index";
import { readVerifiedEvidence } from "../../src/dashboard/evidence-reader";

function createFakeVaultApp(
  files: Array<{
    path: string;
    content: string;
    frontmatter?: Record<string, unknown>;
    frontmatterError?: unknown;
    mtime?: number;
  }>,
  userIgnoreFilters: string[] = [],
) {
  const fileMap = new Map<string, { file: TFile; content: string; fm?: Record<string, unknown>; fmErr?: unknown }>();
  for (const f of files) {
    fileMap.set(f.path, {
      file: new TFile(f.path, f.mtime ?? 1000, f.content.length),
      content: f.content,
      fm: f.frontmatter,
      fmErr: f.frontmatterError,
    });
  }

  const vaultListeners = new Map<string, Array<() => void>>();
  const cacheListeners = new Map<string, Array<() => void>>();
  const readSpy = vi.fn(async (file: TFile) => {
    const entry = fileMap.get(file.path);
    if (!entry) throw new Error("missing");
    return entry.content;
  });

  const app = {
    vault: {
      getMarkdownFiles: () => [...fileMap.values()].map((e) => e.file),
      getAbstractFileByPath: (p: string) => fileMap.get(p)?.file ?? null,
      getConfig: (key: string) =>
        key === "userIgnoreFilters" ? userIgnoreFilters : undefined,
      read: readSpy,
      on: (event: string, cb: () => void) => {
        const list = vaultListeners.get(event) ?? [];
        list.push(cb);
        vaultListeners.set(event, list);
        return { event, cb };
      },
      offref: () => undefined,
    },
    metadataCache: {
      getFileCache: (file: TFile) => {
        const entry = fileMap.get(file.path);
        if (!entry) return null;
        return {
          frontmatter: entry.fm,
          frontmatterError: entry.fmErr,
        };
      },
      on: (event: string, cb: () => void) => {
        const list = cacheListeners.get(event) ?? [];
        list.push(cb);
        cacheListeners.set(event, list);
        return { event, cb };
      },
      offref: () => undefined,
    },
  } as unknown as App;

  const emitVault = (event: string) => {
    for (const cb of vaultListeners.get(event) ?? []) cb();
  };

  return { app, fileMap, readSpy, emitVault };
}

describe("WikiIndex & EvidenceReader (PC-04)", () => {
  it("initializes from metadataCache only (zero vault.read calls) and updates counts on events", () => {
    const { app, fileMap, readSpy, emitVault } = createFakeVaultApp(
      [
        {
          path: "8_Wiki/issues/apt/주차장 도색 공사.md",
          content: "body",
          frontmatter: {
            title: "주차장 도색 공사",
            aliases: ["지하주차장 에폭시"],
            status: "진행중",
            verification_status: "draft",
            coverage_until: "2026-12-18",
            last_updated: "2026-12-18",
            sources: [
              "1_Journal/daily/2026-12-16 업무일지.md",
              "1_Journal/daily/2026-12-15 없는일지.md",
              "Private/secret.md",
            ],
          },
        },
        {
          path: "8_Wiki/issues/apt/_index.md",
          content: "index",
          frontmatter: { title: "인덱스" },
        },
        {
          path: "8_Wiki/entities/가람건설.md",
          content: "entity",
          frontmatter: { name: "가람건설", verification_status: "verified" },
        },
        {
          path: "1_Journal/daily/2026-12-16 업무일지.md",
          content: "journal",
        },
        {
          path: "1_Journal/daily/2026-12-15 다른일지.md",
          content: "same date",
        },
        {
          path: "1_Journal/daily/2026-12-20 업무일지.md",
          content: "newer journal",
        },
        {
          path: "Private/secret.md",
          content: "top secret",
        },
      ],
      ["Private"],
    );

    const index = new WikiIndex(app, () => [".obsidian/**"]);
    index.subscribe();

    // Zero vault.read during initialization
    expect(readSpy).not.toHaveBeenCalled();

    const stats = index.getStats();
    // _index.md excluded from wiki count
    expect(stats.total).toBe(2);
    expect(stats.activeIssues).toBe(1);
    expect(stats.draftCount).toBe(1);
    expect(stats.verifiedCount).toBe(1);
    expect(stats.latestJournalDate).toBe("2026-12-20");
    expect(stats.missingSourceCount).toBe(1);

    const issue = index.filter({ query: "에폭시" })[0];
    expect(issue.name).toBe("주차장 도색 공사");
    expect(issue.hasNewerJournal).toBe(true);
    // Missing source is NOT substituted with 2026-12-15 다른일지.md
    expect(issue.sources.find((s) => s.status === "missing")!.raw).toBe(
      "1_Journal/daily/2026-12-15 없는일지.md",
    );
    // Excluded source exposes NO path/title
    const excludedSrc = issue.sources.find((s) => s.status === "excluded")!;
    expect(excludedSrc.raw).toBe("");
    expect(excludedSrc.resolvedPath).toBeNull();

    // Dynamic update on vault create event
    fileMap.set("8_Wiki/decisions/재견적 결정.md", {
      file: new TFile("8_Wiki/decisions/재견적 결정.md", 2000, 10),
      content: "dec",
      fm: { title: "재견적 결정", verification_status: "reviewed" },
    });
    emitVault("create");
    expect(index.getStats().total).toBe(3);
    expect(index.getStats().byCategory.decisions).toBe(1);

    index.dispose();
  });

  it("relocates unique match under same heading, flags ambiguous changes, handles missing and excluded files", async () => {
    const docRelocated = [
      "---",
      "date: 2026-12-16",
      "---",
      "",
      "# 경사로 도색 견적 검토",
      "",
      "새로 추가된 메모 줄",
      "두 업체가 견적을 냈다.",
    ].join("\n");

    const docAmbiguous = [
      "# 경사로 도색 견적 검토",
      "두 업체가 견적을 냈다.",
      "두 업체가 견적을 냈다.",
    ].join("\n");

    const { app } = createFakeVaultApp(
      [
        { path: "1_Journal/daily/relocated.md", content: docRelocated },
        { path: "1_Journal/daily/ambiguous.md", content: docAmbiguous },
        { path: "Private/hidden.md", content: "secret excerpt" },
      ],
      ["Private"],
    );

    const relocated = await readVerifiedEvidence(
      app,
      {
        id: "S1",
        path: "1_Journal/daily/relocated.md",
        line: 7,
        headings: ["경사로 도색 견적 검토"],
        excerpt: "두 업체가 견적을 냈다.",
      },
      [],
    );
    expect(relocated.status).toBe("relocated");
    expect(relocated.resolvedLine).toBe(8);

    const ambiguous = await readVerifiedEvidence(
      app,
      {
        id: "S1",
        path: "1_Journal/daily/ambiguous.md",
        line: 10,
        headings: ["경사로 도색 견적 검토"],
        excerpt: "두 업체가 견적을 냈다.",
      },
      [],
    );
    expect(ambiguous.status).toBe("changed");
    expect(ambiguous.resolvedLine).toBeNull();

    const missing = await readVerifiedEvidence(
      app,
      {
        id: "S2",
        path: "1_Journal/daily/deleted.md",
        line: 1,
        headings: [],
        excerpt: "gone",
      },
      [],
    );
    expect(missing.status).toBe("missing");

    const excluded = await readVerifiedEvidence(
      app,
      {
        id: "S3",
        path: "Private/hidden.md",
        line: 1,
        headings: [],
        excerpt: "secret excerpt",
      },
      [],
    );
    expect(excluded.status).toBe("excluded");
    expect(excluded.path).toBe("");
    expect(excluded.contextLines).toEqual([]);
  });

  it("loads and enforces exclude_patterns from 9_System/scripts/llm-wiki/config.json", async () => {
    const configPath = "9_System/scripts/llm-wiki/config.json";
    const secretPath = "2_Notes/샘플 아파트 아이디 및 패스워드.md";
    const wikiPath = "8_Wiki/issues/apt/정상 사안.md";
    const { app } = createFakeVaultApp([
      {
        path: wikiPath,
        content: "정상 본문",
        frontmatter: {
          title: "정상 사안",
          status: "진행중",
          sources: [secretPath],
        },
      },
      {
        path: secretPath,
        content: "비밀번호1234",
      },
      {
        path: configPath,
        content: JSON.stringify({
          exclude_patterns: ["**/샘플 아파트 아이디 및 패스워드*"],
        }),
      },
    ]);

    const evidence = await readVerifiedEvidence(
      app,
      {
        id: "S1",
        path: secretPath,
        line: 1,
        headings: [],
        excerpt: "비밀번호1234",
      },
      [],
    );
    expect(evidence.status).toBe("excluded");
    expect(evidence.path).toBe("");
    expect(evidence.contextLines).toEqual([]);

    const index = new WikiIndex(app, () => []);
    index.refresh();
    const entries = index.getAll();
    expect(entries).toHaveLength(1);
    expect(entries[0].sources).toEqual([
      { raw: "", status: "excluded", resolvedPath: null },
    ]);
    index.dispose();
  });
});
