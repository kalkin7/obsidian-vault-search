import type { App } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import {
  VaultPackageWriter,
  chunkMarkdownForKnotesExport,
  publishVaultToKnotesMobile,
  type VaultAdapterLike,
} from "../../src/knotes-export/publisher";
import {
  KNOTES_GEMINI_MODEL_ID,
  KNOTES_GEMINI_MODEL_PROVIDER,
  KNOTES_GEMINI_VECTOR_DIM,
  verifyAndReadKnotesPackage,
} from "../../src/knotes-export/reader";

function makeVec(seed: number): Int8Array {
  const arr = new Int8Array(KNOTES_GEMINI_VECTOR_DIM);
  for (let i = 0; i < KNOTES_GEMINI_VECTOR_DIM; i++) arr[i] = ((i * 5 + seed) % 100) - 50;
  return arr;
}

function createMemoryAdapter() {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>();
  const writeOrder: string[] = [];

  const adapter: VaultAdapterLike = {
    exists: async (p) => files.has(p) || dirs.has(p),
    mkdir: async (p) => {
      dirs.add(p);
    },
    writeBinary: async (p, data) => {
      writeOrder.push(p);
      files.set(p, new Uint8Array(data));
    },
    readBinary: async (p) => {
      const val = files.get(p);
      if (!val) throw new Error(`ENOENT:${p}`);
      const copy = new Uint8Array(val.byteLength);
      copy.set(val);
      return copy.buffer;
    },
    list: async (dir) => {
      const prefix = dir.endsWith("/") ? dir : `${dir}/`;
      const childFiles: string[] = [];
      const childFolders = new Set<string>();
      for (const k of files.keys()) {
        if (!k.startsWith(prefix)) continue;
        const rest = k.slice(prefix.length);
        const slash = rest.indexOf("/");
        if (slash < 0) childFiles.push(k);
        else childFolders.add(`${prefix}${rest.slice(0, slash)}`);
      }
      return { files: childFiles, folders: [...childFolders].sort() };
    },
    remove: async (p) => {
      files.delete(p);
    },
    rmdir: async (dir) => {
      const prefix = dir.endsWith("/") ? dir : `${dir}/`;
      for (const k of [...files.keys()]) {
        if (k.startsWith(prefix)) files.delete(k);
      }
      dirs.delete(dir);
    },
  };
  return { adapter, files, dirs, writeOrder };
}

function createMockApp(docMap: Record<string, string>, adapter: VaultAdapterLike) {
  const mdFiles = Object.keys(docMap).map((path) => ({
    path,
    basename: path.split("/").pop()?.replace(/\.md$/i, "") ?? path,
    stat: { mtime: 1000, size: docMap[path].length },
  }));
  const readSpy = vi.fn(async (file: { path: string }) => docMap[file.path] ?? "");
  const app = {
    vault: {
      adapter,
      getMarkdownFiles: () => mdFiles,
      read: readSpy,
      getConfig: () => [],
    },
  } as unknown as App;
  return { app, readSpy };
}

function readPackageFiles(files: Map<string, Uint8Array>, releaseId: string) {
  const pkgFiles: Record<string, Uint8Array> = {};
  for (const name of [
    "wiki.json.gz",
    "docs.json.gz",
    "chunks.json.gz",
    "vectors.i8",
    "scales.f64le",
    "terms.json.gz",
    "links.json.gz",
  ]) {
    pkgFiles[name] = files.get(`9_System/knotes-mobile/releases/${releaseId}/${name}`)!;
  }
  return verifyAndReadKnotesPackage(
    files.get("9_System/knotes-mobile/current.json")!,
    files.get(`9_System/knotes-mobile/releases/${releaseId}/manifest.json`)!,
    pkgFiles,
  );
}

describe("K_Notes Mobile publisher (Gemini 768d)", () => {
  it("sandboxes VaultPackageWriter strictly to 9_System/knotes-mobile/", async () => {
    const { adapter } = createMemoryAdapter();
    const writer = new VaultPackageWriter(adapter);

    await expect(
      writer.writeFile("9_System/AI Vault Search/mobile-index/index.json", new Uint8Array([1])),
    ).rejects.toThrow(/FORBIDDEN_LEGACY_PATH/);

    await expect(
      writer.writeFile("8_Wiki/issues/apt/hack.md", new Uint8Array([1])),
    ).rejects.toThrow(/OUT_OF_PACKAGE_ROOT/);

    await expect(
      writer.writeFile("9_System/knotes-mobile/../escape.json", new Uint8Array([1])),
    ).rejects.toThrow(/INVALID_PACKAGE_PATH/);

    await expect(writer.deleteDir("9_System/knotes-mobile/releases")).rejects.toThrow(
      /REFUSED_DELETE_OUTSIDE_RELEASES/,
    );
  });

  it("chunks markdown deterministically by heading with 1-based line ranges", () => {
    const md = [
      "---",
      "title: 테스트 문서",
      "---",
      "",
      "# 개요",
      "첫 번째 섹션 본문",
      "",
      "## 세부",
      "두 번째 섹션 본문",
    ].join("\n");
    const chunks = chunkMarkdownForKnotesExport("2_Notes/test.md", md);
    expect(chunks.length).toBe(2);
    expect(chunks[0].heading).toBe("개요");
    expect(chunks[0].startLine).toBe(5);
    expect(chunks[0].embeddingText).toContain("테스트 문서 > 개요");
    expect(chunks[1].heading).toBe("세부");
    expect(chunks[1].startLine).toBe(8);
  });

  it("embeds allowed chunks with Gemini 768d vectors and tracks cache/new counts", async () => {
    const { adapter, files, writeOrder } = createMemoryAdapter();
    const docMap: Record<string, string> = {
      "8_Wiki/issues/apt/주차장 도색 공사.md":
        "---\ntitle: 주차장 도색 공사\nstatus: 진행중\n---\n# 현황\n도색 견적 비교 중",
      "1_Journal/daily/2026-12-16 업무일지.md":
        "---\ndate: 2026-12-16\n---\n# 메모\n" + "업무일지 본문 ".repeat(6),
      "Private/secret.md": "절대 임베딩되면 안 됨",
    };
    const { app, readSpy } = createMockApp(docMap, adapter);
    const embedSpy = vi.fn(async (texts: string[], model: string, dim: number) => {
      expect(model).toBe(KNOTES_GEMINI_MODEL_ID);
      expect(dim).toBe(KNOTES_GEMINI_VECTOR_DIM);
      expect(texts.every((t) => !t.includes("임베딩되면"))).toBe(true);
      return {
        cachedCount: 1,
        embeddedCount: texts.length - 1,
        items: texts.map((_, idx) => ({ vector: makeVec(idx + 1), scale: 0.015 })),
      };
    });

    const res = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-gemini-1",
      exporterVersion: "0.1.77",
      excludeGlobs: ["Private/**"],
      allowExternalEmbedding: true,
      allowLexicalFallback: false,
      embedChunks: embedSpy,
    });

    expect(res.ok).toBe(true);
    expect(res.vectorMode).toBe("gemini-768");
    expect(res.cachedChunks).toBe(1);
    expect(res.embeddedChunks).toBe(1);
    expect(embedSpy).toHaveBeenCalledTimes(1);
    expect(readSpy.mock.calls.map((c) => c[0].path)).not.toContain("Private/secret.md");
    expect(writeOrder[writeOrder.length - 1]).toBe("9_System/knotes-mobile/current.json");

    const verified = readPackageFiles(files, "rel-gemini-1");
    expect(verified.manifest.model).toMatchObject({
      provider: KNOTES_GEMINI_MODEL_PROVIDER,
      modelId: KNOTES_GEMINI_MODEL_ID,
      dim: 768,
    });
    expect(verified.manifest.source).toEqual({
      exporter: "vault-search-gemini",
      version: "0.1.77",
      chunkerVersion: 1,
    });
    expect(verified.manifest.counts.vectors).toBe(2);
    expect(verified.vectors.length).toBe(2 * 768);
  });

  it("falls back safely to vectors:0 lexical-only when GEMINI_API_KEY is missing", async () => {
    const { adapter, files } = createMemoryAdapter();
    const { app } = createMockApp(
      {
        "8_Wiki/issues/apt/주차장.md": "---\ntitle: 주차장\n---\n본문",
      },
      adapter,
    );
    const embedSpy = vi.fn(async () => {
      const err = new Error("GEMINI_API_KEY_MISSING") as Error & { code: string };
      err.code = "GEMINI_API_KEY_MISSING";
      throw err;
    });

    const res = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-fallback",
      allowExternalEmbedding: true,
      allowLexicalFallback: true,
      embedChunks: embedSpy,
    });
    expect(res.ok).toBe(true);
    expect(res.vectorMode).toBe("lexical-only");
    expect(res.reason).toBe("GEMINI_API_KEY_MISSING");
    const verified = readPackageFiles(files, "rel-fallback");
    expect(verified.manifest.counts.vectors).toBe(0);
    expect(verified.manifest.tokenizerVersion).toBe(2);
  });

  it("blocks when allowLexicalFallback is false and external embedding is unapproved", async () => {
    const { adapter, files } = createMemoryAdapter();
    const { app } = createMockApp(
      { "2_Notes/a.md": "내용" },
      adapter,
    );
    const res = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-blocked",
      allowExternalEmbedding: false,
      allowLexicalFallback: false,
    });
    expect(res.ok).toBe(false);
    expect(res.vectorMode).toBe("blocked");
    expect(res.reason).toBe("EXTERNAL_EMBEDDING_NOT_APPROVED");
    expect(files.has("9_System/knotes-mobile/current.json")).toBe(false);
  });

  it("publishes atomically, skips excluded notes before reading, and retains previous release", async () => {
    const { adapter, files, writeOrder } = createMemoryAdapter();
    const docMap: Record<string, string> = {
      "8_Wiki/issues/apt/주차장 도색 공사.md": "---\ntitle: 주차장 도색 공사\nstatus: 진행중\n---\n본문 내용",
      "1_Journal/daily/2026-12-16 업무일지.md": "---\ndate: 2026-12-16\n---\n업무일지 본문 ".repeat(8),
      "8_Wiki/issues/apt/_index.md": "managed index",
      "Private/secret.md": "절대 읽히면 안 됨",
      "9_System/internal.md": "시스템 문서",
    };
    const { app, readSpy } = createMockApp(docMap, adapter);

    const res1 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-100",
      excludeGlobs: ["Private/**"],
      allowLexicalFallback: true,
    });
    expect(res1.ok).toBe(true);
    expect(res1.vectorMode).toBe("lexical-only");
    expect(writeOrder[writeOrder.length - 1]).toBe("9_System/knotes-mobile/current.json");

    const readPaths = readSpy.mock.calls.map((c) => c[0].path);
    expect(readPaths).not.toContain("Private/secret.md");
    expect(readPaths).not.toContain("9_System/internal.md");
    expect(readPaths).not.toContain("8_Wiki/issues/apt/_index.md");

    const verified = readPackageFiles(files, "rel-100");
    expect(verified.manifest.counts.wiki).toBe(1);
    expect(verified.manifest.counts.docs).toBe(2);

    const res2 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-101",
      excludeGlobs: ["Private/**"],
      allowLexicalFallback: true,
    });
    expect(res2.ok).toBe(true);
    expect(files.has("9_System/knotes-mobile/releases/rel-100/manifest.json")).toBe(true);
    expect(files.has("9_System/knotes-mobile/releases/rel-101/manifest.json")).toBe(true);
  });

  it("enforces exclude_patterns from 9_System/scripts/llm-wiki/config.json during publish", async () => {
    const { adapter, files } = createMemoryAdapter();
    const configPath = "9_System/scripts/llm-wiki/config.json";
    const secretNote = "2_Notes/샘플 아파트 아이디 및 패스워드.md";
    const normalNote = "2_Notes/일반 메모.md";
    const docMap: Record<string, string> = {
      [configPath]: JSON.stringify({
        exclude_patterns: ["**/샘플 아파트 아이디 및 패스워드*"],
      }),
      [secretNote]: "password1234",
      [normalNote]: "공개 가능한 업무 메모 내용입니다.",
    };
    const { app, readSpy } = createMockApp(docMap, adapter);
    (app.vault.adapter as unknown as { read: (p: string) => Promise<string> }).read = async (p) =>
      docMap[p] ?? "";
    const origExists = adapter.exists;
    adapter.exists = async (p) => (p === configPath ? true : origExists(p));

    const res = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-llm-exclude",
      allowLexicalFallback: true,
    });
    expect(res.ok).toBe(true);
    const readPaths = readSpy.mock.calls.map((c) => c[0].path);
    expect(readPaths).not.toContain(secretNote);

    const verified = readPackageFiles(files, "rel-llm-exclude");
    expect(verified.docs.map((d) => d.path)).toEqual([normalNote]);
  });

  it("slices single lines longer than 16k chars so embeddingText stays below backend limit", () => {
    const hugeLine = "가".repeat(20_000);
    const chunks = chunkMarkdownForKnotesExport("2_Notes/huge.md", `# 제목\n\n${hugeLine}`);
    expect(chunks.length).toBeGreaterThan(10);
    for (const ch of chunks) {
      expect(ch.embeddingText.length).toBeLessThanOrEqual(15_000);
    }
    const sliced = chunks.filter((ch) => ch.body.includes("가"));
    expect(sliced.length).toBeGreaterThan(10);
    for (const ch of sliced) {
      expect(ch.startLine).toBe(3);
      expect(ch.endLine).toBe(3);
    }
  });

  it("blocks >50% doc-drop guard BEFORE invoking external embedChunks", async () => {
    const { adapter, files } = createMemoryAdapter();
    const docMap: Record<string, string> = {
      "2_Notes/keep_1.md": "유지 문서 1",
      "2_Notes/keep_2.md": "유지 문서 2",
    };
    for (let i = 0; i < 10; i++) {
      docMap[`2_Notes/drop/doc_${i}.md`] = `제외 대상 문서 내용 ${i}`;
    }
    const { app } = createMockApp(docMap, adapter);
    const res1 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-base-12",
      allowLexicalFallback: true,
    });
    expect(res1.ok).toBe(true);

    const embedSpy = vi.fn(async () => ({ cachedCount: 0, embeddedCount: 0, items: [] }));
    const res2 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-drop-guard",
      excludeGlobs: ["2_Notes/drop/**"],
      allowExternalEmbedding: true,
      allowLexicalFallback: false,
      embedChunks: embedSpy,
    });
    expect(res2.ok).toBe(false);
    expect(res2.vectorMode).toBe("blocked");
    expect(embedSpy).not.toHaveBeenCalled();
    const cur = JSON.parse(new TextDecoder().decode(files.get("9_System/knotes-mobile/current.json")!));
    expect(cur.releaseId).toBe("rel-base-12");
  });

  it("aborts without overwriting current.json when allowLexicalFallback is false and embedChunks fails", async () => {
    const { adapter, files } = createMemoryAdapter();
    const { app } = createMockApp({ "2_Notes/a.md": "본문 내용" }, adapter);
    const res1 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-keep-me",
      allowLexicalFallback: true,
    });
    expect(res1.ok).toBe(true);

    const res2 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-fail-embed",
      allowExternalEmbedding: true,
      allowLexicalFallback: false,
      embedChunks: async () => {
        throw new Error("HTTP 429");
      },
    });
    expect(res2.ok).toBe(false);
    expect(res2.vectorMode).toBe("blocked");
    const cur = JSON.parse(new TextDecoder().decode(files.get("9_System/knotes-mobile/current.json")!));
    expect(cur.releaseId).toBe("rel-keep-me");
  });
});
