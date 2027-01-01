import { createHash } from "node:crypto";
import { gunzipSync, gzipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import {
  buildKnotesMobilePackage,
  buildMinimizedExcerpts,
  stageAndCommitRelease,
  type ExportInputDoc,
  type PackageWriter,
} from "../../src/knotes-export/exporter";
import {
  KNOTES_GEMINI_MODEL_ID,
  KNOTES_GEMINI_MODEL_PROVIDER,
  KNOTES_GEMINI_TASK_DOCUMENT,
  KNOTES_GEMINI_TASK_QUERY,
  KNOTES_GEMINI_VECTOR_DIM,
  KNOTES_GRANITE_VECTOR_DIM,
  KNOTES_PINNED_MODEL_FILE,
  KNOTES_PINNED_MODEL_REPO,
  KNOTES_PINNED_MODEL_REVISION,
  resolveManifestModelProfile,
  verifyAndReadKnotesPackage,
} from "../../src/knotes-export/reader";

function makeVec(seed: number, dim = KNOTES_GEMINI_VECTOR_DIM): Int8Array {
  const arr = new Int8Array(dim);
  for (let i = 0; i < dim; i++) arr[i] = ((i * 7 + seed) % 100) - 50;
  return arr;
}

const SAMPLE_DOCS: ExportInputDoc[] = [
  {
    path: "8_Wiki/issues/apt/주차장 도색 공사.md",
    mtime: 1000,
    size: 200,
    content: [
      "---",
      "type: issue",
      "title: 주차장 도색 공사",
      "status: 진행중",
      "summary: 현장 점검 후 견적 비교 중",
      "coverage_until: 2026-12-18",
      "verification_status: draft",
      "last_updated: 2026-12-18",
      "sources:",
      "  - 1_Journal/daily/2026-12-16 업무일지.md",
      "  - Private/secret.md",
      "---",
      "",
      "# 주차장 도색 공사",
      "",
      "현장 점검을 마쳤고 업체 견적을 비교 중이다.",
    ].join("\n"),
    chunks: [{ heading: "주차장 도색 공사", startLine: 1, endLine: 16, vector: makeVec(1), scale: 0.01 }],
  },
  {
    path: "1_Journal/daily/2026-12-16 업무일지.md",
    mtime: 1000,
    size: 600,
    content: [
      "---",
      "date: 2026-12-16",
      "---",
      "",
      "# 경사로 도색 견적 검토",
      "",
      "두 업체가 견적을 냈다. 가람은 바탕면 보수 비용을 포함했고 나래는 별도 비용으로 표시했다. ".repeat(10),
    ].join("\n"),
    chunks: [{ heading: "경사로 도색 견적 검토", startLine: 1, endLine: 7, vector: makeVec(2), scale: 0.02 }],
  },
  {
    path: "2_Notes/주차장 미끄럼 방지 대책.md",
    mtime: 1000,
    size: 80,
    content: "---\ndate: 2026-12-05\n---\n\n짧은 메모",
  },
  {
    path: "Private/secret.md",
    mtime: 1000,
    size: 50,
    content: "절대 포함되면 안 됨",
  },
];

describe("K_Notes Mobile exporter & reader (Gemini 768d)", () => {
  it("builds a verified Gemini 768d knotes-mobile/1 package minimizing source excerpts and hiding excluded links", () => {
    const pkg = buildKnotesMobilePackage(SAMPLE_DOCS, {
      releaseId: "rel-001",
      exporterVersion: "0.1.77",
      excludeGlobs: ["Private/**"],
    });
    const verified = verifyAndReadKnotesPackage(
      pkg.currentJsonBytes,
      pkg.manifestBytes,
      pkg.files,
    );
    expect(verified.manifest.model).toEqual({
      provider: KNOTES_GEMINI_MODEL_PROVIDER,
      modelId: KNOTES_GEMINI_MODEL_ID,
      dim: KNOTES_GEMINI_VECTOR_DIM,
      taskTypeQuery: KNOTES_GEMINI_TASK_QUERY,
      taskTypeDocument: KNOTES_GEMINI_TASK_DOCUMENT,
      normalize: true,
    });
    expect(verified.manifest.source).toEqual({
      exporter: "vault-search-gemini",
      version: "0.1.77",
      chunkerVersion: 1,
    });
    expect(verified.manifest.tokenizerVersion).toBe(2);
    expect(verified.manifest.counts.wiki).toBe(1);
    expect(verified.manifest.counts.docs).toBe(3); // Private excluded
    expect(verified.manifest.counts.vectors).toBe(2);
    expect(verified.vectors.length).toBe(2 * KNOTES_GEMINI_VECTOR_DIM);
    expect(verified.scales.length).toBe(2);
    expect(verified.docs.some((d) => d.path.includes("Private"))).toBe(false);
    for (const d of verified.docs) {
      expect("body" in d).toBe(false);
      expect("content" in d).toBe(false);
      for (const ex of d.excerpts) {
        expect(ex.length).toBeLessThanOrEqual(120);
      }
    }
    // Excluded link never leaks targetDocId
    expect(verified.links.some((l) => l.status === "excluded" && l.targetDocId === null)).toBe(true);
    // Short memo yields no excerpt (title only)
    expect(buildMinimizedExcerpts("짧은 메모")).toEqual([]);
  });

  it("supports legacy Granite 384d profile lookup and fails closed on mismatched profiles", () => {
    expect(
      resolveManifestModelProfile({
        provider: KNOTES_GEMINI_MODEL_PROVIDER,
        modelId: KNOTES_GEMINI_MODEL_ID,
        dim: KNOTES_GEMINI_VECTOR_DIM,
        taskTypeQuery: KNOTES_GEMINI_TASK_QUERY,
        taskTypeDocument: KNOTES_GEMINI_TASK_DOCUMENT,
        normalize: true,
      }),
    ).toEqual({
      kind: "gemini-api",
      dim: 768,
      modelId: "gemini-embedding-001",
    });

    expect(
      resolveManifestModelProfile({
        repo: KNOTES_PINNED_MODEL_REPO,
        revision: KNOTES_PINNED_MODEL_REVISION,
        file: KNOTES_PINNED_MODEL_FILE,
        dim: KNOTES_GRANITE_VECTOR_DIM,
        pooling: "cls",
        normalize: true,
      }),
    ).toEqual({
      kind: "legacy-granite",
      dim: 384,
      repo: KNOTES_PINNED_MODEL_REPO,
    });

    // Fail-closed rejections
    expect(
      resolveManifestModelProfile({
        provider: "gemini-api",
        modelId: "gemini-embedding-001",
        dim: 384,
        normalize: true,
      }),
    ).toBeNull();
    expect(
      resolveManifestModelProfile({
        provider: "gemini-api",
        modelId: "other-model",
        dim: 768,
        normalize: true,
      }),
    ).toBeNull();
    expect(
      resolveManifestModelProfile({
        provider: "unknown",
        modelId: "gemini-embedding-001",
        dim: 768,
        normalize: true,
      }),
    ).toBeNull();
  });

  it("ignores wrong-dimension chunk vectors when building Gemini 768d packages", () => {
    const pkg = buildKnotesMobilePackage(
      [
        {
          path: "2_Notes/wrong-dim.md",
          mtime: 1000,
          size: 50,
          content: "잘못된 차원 벡터 무시 테스트",
          chunks: [{ heading: "본문", startLine: 1, endLine: 1, vector: makeVec(1, 384), scale: 0.01 }],
        },
      ],
      { releaseId: "rel-wrong-dim" },
    );
    const verified = verifyAndReadKnotesPackage(
      pkg.currentJsonBytes,
      pkg.manifestBytes,
      pkg.files,
    );
    expect(verified.manifest.counts.vectors).toBe(0);
    expect(verified.chunks[0].vectorRow).toBeNull();
  });

  it("rejects mock all-zero SHA-256 manifests and bad releaseIds", () => {
    const pkg = buildKnotesMobilePackage(SAMPLE_DOCS, {
      releaseId: "rel-002",
      excludeGlobs: ["Private/**"],
    });
    const fakePointer = strToU8(
      JSON.stringify({
        schema: "knotes-mobile/1",
        releaseId: "rel-002",
        manifestPath: "releases/rel-002/manifest.json",
        manifestSha256: "0".repeat(64),
        previousReleaseId: null,
      }),
    );
    expect(() =>
      verifyAndReadKnotesPackage(fakePointer, pkg.manifestBytes, pkg.files),
    ).toThrow(/REJECTED_MOCK_ZERO_SHA256/);

    const badReleasePointer = strToU8(
      JSON.stringify({
        schema: "knotes-mobile/1",
        releaseId: "../escape",
        manifestPath: "releases/../escape/manifest.json",
        manifestSha256: "a".repeat(64),
        previousReleaseId: null,
      }),
    );
    expect(() =>
      verifyAndReadKnotesPackage(badReleasePointer, pkg.manifestBytes, pkg.files),
    ).toThrow(/INVALID_RELEASE_ID/);
  });

  it("commits current.json last, keeps old release on corruption, and removes deleted docs on new release", async () => {
    const storage = new Map<string, Uint8Array>();
    const writeOrder: string[] = [];
    const writer: PackageWriter = {
      writeFile: async (relPath, data) => {
        writeOrder.push(relPath);
        storage.set(relPath, data);
      },
      readFile: async (relPath) => storage.get(relPath) ?? null,
      deleteDir: async (prefix) => {
        for (const k of [...storage.keys()]) {
          if (k.startsWith(prefix)) storage.delete(k);
        }
      },
    };

    const pkg1 = buildKnotesMobilePackage(SAMPLE_DOCS, {
      releaseId: "rel-001",
      excludeGlobs: ["Private/**"],
    });
    await stageAndCommitRelease(writer, pkg1);
    expect(writeOrder[writeOrder.length - 1]).toBe("9_System/knotes-mobile/current.json");

    // Simulate deleted note in rel-002
    const pkg2 = buildKnotesMobilePackage(SAMPLE_DOCS.slice(0, 1), {
      releaseId: "rel-002",
      previousReleaseId: "rel-001",
      excludeGlobs: ["Private/**"],
    });
    await stageAndCommitRelease(writer, pkg2, {
      purgePrevious: true,
      previousReleaseId: "rel-001",
    });
    const activePointer = JSON.parse(
      new TextDecoder().decode(storage.get("9_System/knotes-mobile/current.json")!),
    );
    expect(activePointer.releaseId).toBe("rel-002");
    expect([...storage.keys()].some((k) => k.includes("rel-001"))).toBe(false);

    // Corrupted write does NOT overwrite current.json
    const corruptWriter: PackageWriter = {
      writeFile: async (relPath, data) => {
        storage.set(relPath, relPath.endsWith("docs.json.gz") ? new Uint8Array([1, 2, 3]) : data);
      },
      readFile: async (relPath) => storage.get(relPath) ?? null,
    };
    const pkg3 = buildKnotesMobilePackage(SAMPLE_DOCS, {
      releaseId: "rel-003",
      excludeGlobs: ["Private/**"],
    });
    await expect(stageAndCommitRelease(corruptWriter, pkg3)).rejects.toThrow();
    const stillActive = JSON.parse(
      new TextDecoder().decode(storage.get("9_System/knotes-mobile/current.json")!),
    );
    expect(stillActive.releaseId).toBe("rel-002");
  });

  it("indexes distinct per-chunk text instead of duplicating full document body in terms.json.gz", () => {
    const multiChunkDoc: ExportInputDoc = {
      path: "2_Notes/multi.md",
      mtime: 1000,
      size: 200,
      content: [
        "---",
        "title: 멀티청크",
        "---",
        "# 섹션1",
        "알파고유단어 내용",
        "# 섹션2",
        "베타고유단어 내용",
      ].join("\n"),
      chunks: [
        { chunkId: "mc-0", heading: "섹션1", startLine: 4, endLine: 5 },
        { chunkId: "mc-1", heading: "섹션2", startLine: 6, endLine: 7, body: "베타직접본문 내용" },
      ],
    };
    const pkg = buildKnotesMobilePackage([multiChunkDoc], {
      releaseId: "rel-chunks",
    });
    const verified = verifyAndReadKnotesPackage(
      pkg.currentJsonBytes,
      pkg.manifestBytes,
      pkg.files,
    );
    const postings = verified.terms.fields.body.postings;
    expect(postings["알파고유단어"]?.map(([idx]) => idx)).toEqual([0]);
    expect(postings["베타직접본문"]?.map(([idx]) => idx)).toEqual([1]);
    expect(postings["베타고유단어"]).toBeUndefined();
    expect(postings["title"]).toBeUndefined();
  });

  it("rejects control characters in manifest doc paths", async () => {
    const pkg = buildKnotesMobilePackage(SAMPLE_DOCS, {
      releaseId: "rel-ctrl",
      excludeGlobs: ["Private/**"],
    });
    const docsKey = "docs.json.gz";
    const docs = JSON.parse(new TextDecoder().decode(gunzipSync(pkg.files[docsKey]!))) as Array<{ path: string }>;
    docs[0].path = "2_Notes/bad\x00name.md";
    const docsJsonBytes = strToU8(JSON.stringify(docs));
    const patchedGz = gzipSync(docsJsonBytes);
    pkg.files[docsKey] = patchedGz;

    const manifest = JSON.parse(new TextDecoder().decode(pkg.manifestBytes)) as {
      files: Array<{ name: string; bytes: number; sha256: string }>;
    };
    const sha256Bytes = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
    const entry = manifest.files.find((f) => f.name === docsKey)!;
    entry.bytes = patchedGz.byteLength;
    entry.sha256 = sha256Bytes(patchedGz);
    const patchedManifestBytes = strToU8(JSON.stringify(manifest));
    const pointer = JSON.parse(new TextDecoder().decode(pkg.currentJsonBytes)) as {
      manifestSha256: string;
    };
    pointer.manifestSha256 = sha256Bytes(patchedManifestBytes);
    const patchedPointerBytes = strToU8(JSON.stringify(pointer));

    expect(() =>
      verifyAndReadKnotesPackage(patchedPointerBytes, patchedManifestBytes, pkg.files),
    ).toThrow(/UNSAFE_DOC_PATH/);
  });
});
