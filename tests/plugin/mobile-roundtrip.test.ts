import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../../src/constants";
import type { VaultSearchSettings } from "../../src/types";
import { MobileSearchEngine } from "../../src/mobile/search-engine";
import { MobileSnapshotStore } from "../../src/mobile/snapshot-store";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeDiskApp(vaultRoot: string): App {
  const resolve = (rel: string) => path.join(vaultRoot, ...rel.split("/"));
  return {
    vault: {
      adapter: {
        exists: async (rel: string) => {
          try {
            readFileSync(resolve(rel));
            return true;
          } catch {
            return false;
          }
        },
        read: async (rel: string) => readFileSync(resolve(rel), "utf8"),
        readBinary: async (rel: string) => {
          const buf = readFileSync(resolve(rel));
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        },
      },
    },
  } as unknown as App;
}

describe("Python -> TypeScript mobile snapshot round-trip", () => {
  it("loads a real snapshot exported by mobile_export.py (base + delta) and searches accurately", async () => {
    const workDir = mkdtempSync(path.join(tmpdir(), "ovs-roundtrip-"));
    tempDirs.push(workDir);
    const backendRoot = path.resolve(process.cwd(), "backend");

    const script = `
import os, sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(backendRoot)})
from vault_search.config import SearchConfig
from vault_search.database import init_db, insert_chunk, upsert_file_fields, upsert_file_state
from vault_search.mobile_export import MobileExportManager, quantize_int8

os.environ["GEMINI_API_KEY"] = "fake"
work = Path(${JSON.stringify(workDir)})
vault = work / "vault"
data = work / "data"
(data / "index").mkdir(parents=True, exist_ok=True)
vault.mkdir(parents=True, exist_ok=True)

cfg = SearchConfig(
    vault_path=vault,
    data_dir=data,
    mobile_export_enabled=True,
    mobile_snapshot_folder="AI Vault Search/mobile-index",
    mobile_embedding_model="gemini-embedding-001",
    mobile_embedding_dim=8,
    mobile_export_auto_debounce_seconds=0.0,
)

class FakeClient:
    def embed_documents(self, texts):
        out = []
        for t in texts:
            v = [float((b % 17) + 1) for b in t.encode("utf-8")[:8]]
            v += [1.0] * (8 - len(v))
            out.append(quantize_int8(v))
        return out

conn = init_db(cfg.db_path)
insert_chunk(conn, "notes/parking.md", 0, "전기차 충전소 주차관리 안내", ["충전소", "주차", "관리"], ("운영",), 1, 1, "충전소", False, ["운영"])
upsert_file_fields(conn, "notes/parking.md", ["parking"], ["notes"], [], [], [])
upsert_file_state(conn, "notes/parking.md", "h1", 1, 10, 1)
insert_chunk(conn, "notes/old.md", 0, "삭제될 오래된 문서", ["오래된", "문서"], (), 1, 1, "오래된", False, [])
upsert_file_fields(conn, "notes/old.md", ["old"], ["notes"], [], [], [])
upsert_file_state(conn, "notes/old.md", "h2", 1, 10, 1)
conn.commit()

mgr = MobileExportManager(cfg, client_factory=lambda _k, _m, _d: FakeClient())
mgr.export(force_compact=True)

# Now mutate DB: delete old.md, add new.md -> delta export
conn.execute("DELETE FROM chunks WHERE file_path='notes/old.md'")
conn.execute("DELETE FROM file_state WHERE file_path='notes/old.md'")
insert_chunk(conn, "notes/new.md", 0, "신규 보안 점검 보고서", ["보안", "점검"], ("보안",), 1, 1, "보안", False, ["보안"])
upsert_file_fields(conn, "notes/new.md", ["new"], ["notes"], [], [], [])
upsert_file_state(conn, "notes/new.md", "h3", 1, 10, 1)
conn.commit()
conn.close()

mgr.export(force_compact=False)
print("OK")
`;
    const stdout = execFileSync("python", ["-X", "utf8", "-c", script], {
      encoding: "utf8",
    });
    expect(stdout.trim()).toBe("OK");

    const settings: VaultSearchSettings = {
      ...DEFAULT_SETTINGS,
      mobileSnapshotFolder: "AI Vault Search/mobile-index",
    };
    const app = makeDiskApp(path.join(workDir, "vault"));
    const store = new MobileSnapshotStore(app, () => settings.mobileSnapshotFolder);
    const engine = new MobileSearchEngine(store, () => settings, () => "");

    const parking = await engine.search("충전소에서 주차관리");
    expect(parking.mode).toBe("lexical_fallback");
    expect(parking.results[0]?.file_path).toBe("notes/parking.md");

    const removed = await engine.search("오래된 문서");
    expect(removed.results.some((r) => r.file_path === "notes/old.md")).toBe(false);

    const added = await engine.search("보안 점검");
    expect(added.results[0]?.file_path).toBe("notes/new.md");
  });
});
