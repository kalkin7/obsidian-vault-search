import type { App, TFile } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/constants";
import {
  publishVaultToKnotesMobile,
  type VaultAdapterLike,
} from "../../src/knotes-export/publisher";
import { KNOTES_GEMINI_VECTOR_DIM } from "../../src/knotes-export/reader";
import { MobileBackendManager } from "../../src/mobile/mobile-backend";
import { searchVerifiedKnotesPackage } from "../../src/mobile/knotes-search-engine";
import { cloneSettings } from "../../src/settings";

function makeMemoryAdapter(): {
  adapter: VaultAdapterLike;
  files: Map<string, Uint8Array>;
} {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>();
  const adapter: VaultAdapterLike = {
    exists: async (p) => files.has(p) || dirs.has(p),
    mkdir: async (p) => {
      dirs.add(p);
    },
    writeBinary: async (p, data) => {
      files.set(p, new Uint8Array(data));
    },
    readBinary: async (p) => {
      const hit = files.get(p);
      if (!hit) throw new Error(`ENOENT:${p}`);
      const copy = new Uint8Array(hit.byteLength);
      copy.set(hit);
      return copy.buffer;
    },
    rename: async (from, to) => {
      const hit = files.get(from);
      if (!hit) throw new Error(`ENOENT:${from}`);
      files.set(to, hit);
      files.delete(from);
    },
    list: async (dir) => {
      const prefix = dir.endsWith("/") ? dir : `${dir}/`;
      const outFiles: string[] = [];
      const outFolders = new Set<string>();
      for (const key of files.keys()) {
        if (!key.startsWith(prefix)) continue;
        const rest = key.slice(prefix.length);
        const slash = rest.indexOf("/");
        if (slash < 0) outFiles.push(key);
        else outFolders.add(`${prefix}${rest.slice(0, slash)}`);
      }
      return { files: outFiles, folders: [...outFolders] };
    },
    remove: async (p) => {
      files.delete(p);
    },
    rmdir: async (p) => {
      const prefix = p.endsWith("/") ? p : `${p}/`;
      for (const k of [...files.keys()]) {
        if (k.startsWith(prefix)) files.delete(k);
      }
      dirs.delete(p);
    },
  };
  return { adapter, files };
}

function makeMockApp(
  docMap: Record<string, string>,
  adapter: VaultAdapterLike,
): App {
  const mdFiles = Object.keys(docMap)
    .filter((p) => p.endsWith(".md"))
    .map(
      (p) =>
        ({
          path: p,
          name: p.split("/").pop() ?? p,
          basename: (p.split("/").pop() ?? p).replace(/\.md$/i, ""),
          extension: "md",
          stat: { mtime: 1_700_000_000_000, size: docMap[p].length, ctime: 0 },
        }) as TFile,
    );
  return {
    vault: {
      adapter,
      getMarkdownFiles: () => mdFiles,
      read: async (file: TFile) => docMap[file.path] ?? "",
      getConfig: () => [],
    },
    plugins: { plugins: {} },
  } as unknown as App;
}

function makeQuantizedVec(axis: number): Int8Array {
  const arr = new Int8Array(KNOTES_GEMINI_VECTOR_DIM);
  arr[axis % KNOTES_GEMINI_VECTOR_DIM] = 127;
  return arr;
}

describe("Unified knotes-mobile/1 Obsidian Mobile round-trip", () => {
  it("publishes ONE knotes-mobile/1 package and searches it via MobileBackendManager (hybrid + lexical fallback)", async () => {
    const { adapter } = makeMemoryAdapter();
    const docMap: Record<string, string> = {
      "8_Wiki/issues/apt/전기차 충전기.md":
        "---\ntitle: 전기차 충전기 설치 이슈\naliases: [EV충전기]\nsources:\n  - 1_Journal/daily/2026-12-01.md\n---\n\n지하주차장 전기차 충전기 증설 경과 요약입니다.",
      "1_Journal/daily/2026-12-01.md":
        "---\ndate: 2026-12-01\n---\n\n업체 미팅 및 배전반 용량 점검 결과를 기록했습니다.",
      "2_Notes/승강기 점검.md":
        "정기 승강기 와이어로프 교체 견적 검토 내용입니다.",
    };
    const app = makeMockApp(docMap, adapter);

    const progressStages: string[] = [];
    const pub = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-unified-1",
      allowExternalEmbedding: true,
      allowLexicalFallback: false,
      onProgress: (p) => progressStages.push(p.stage),
      embedChunks: async (texts) => ({
        cachedCount: 0,
        embeddedCount: texts.length,
        items: texts.map((t) => ({
          vector: makeQuantizedVec(
            t.includes("충전기") ? 0 : t.includes("배전반") ? 1 : 2,
          ),
          scale: 1 / 127,
        })),
      }),
    });

    expect(pub.ok).toBe(true);
    expect(pub.vectorMode).toBe("gemini-768");
    expect(pub.totalBytes).toBeGreaterThan(0);
    expect(pub.exportedFolder).toBe("9_System/knotes-mobile");
    expect(progressStages).toContain("reading_db");
    expect(progressStages).toContain("embedding");
    expect(progressStages).toContain("writing_snapshot");

    // Load via MobileBackendManager (same path Obsidian Mobile uses)
    const settings = cloneSettings(DEFAULT_SETTINGS);
    expect(settings.mobileSnapshotFolder).toBe("9_System/knotes-mobile");
    settings.mobileSearchBackend = "snapshot";

    const manager = new MobileBackendManager(
      app,
      () => settings,
      () => "", // no key -> lexical_fallback
      () => "",
      () => undefined,
    );
    await manager.ensureStarted();
    expect(manager.status.state).toBe("ready");
    expect(manager.status.files).toBe(3);
    expect(manager.status.model_id).toBe("gemini-embedding-001");
    expect(manager.status.dimension).toBe(768);
    expect(manager.status.device).toBe("lexical-only");

    // Lexical fallback search via MobileBackendManager.call("search")
    const lexResp = await manager.call<{
      mode: string;
      results: Array<{ file_path: string; open_line?: number; snippet?: string }>;
    }>("search", { query: "전기차 충전기 전체 경과", top_k: 10, verbose: true });
    expect(lexResp.mode).toBe("lexical_fallback");
    expect(lexResp.results[0].file_path).toBe("8_Wiki/issues/apt/전기차 충전기.md");
    expect(
      lexResp.results.some((r) => r.file_path === "1_Journal/daily/2026-12-01.md"),
    ).toBe(true);

    // Verify 768d quantized vector scoring promotes exact vector match
    const loaded = await manager.knotesStore.ensureLoaded();
    expect(loaded).not.toBeNull();
    const qVec = new Float32Array(KNOTES_GEMINI_VECTOR_DIM);
    qVec[2] = 1.0; // 승강기 점검
    const hybHits = searchVerifiedKnotesPackage(loaded!.pkg, "관련없는질의", {
      topK: 5,
      rrfK: 60,
      queryVector: qVec,
      verbose: true,
    });
    expect(hybHits[0]?.file_path).toBe("2_Notes/승강기 점검.md");
    expect(hybHits[0]?.channels).toContain("vector");

    // Reload picks up a newer release atomically
    const pub2 = await publishVaultToKnotesMobile(app, {
      releaseId: "rel-unified-2",
      allowExternalEmbedding: false,
      allowLexicalFallback: true,
    });
    expect(pub2.ok).toBe(true);
    await manager.reloadSnapshot();
    const reloaded = await manager.knotesStore.ensureLoaded();
    expect(reloaded?.releaseId).toBe("rel-unified-2");
    expect(manager.status.device).toBe("lexical-only");
    vi.restoreAllMocks();
  });
});
