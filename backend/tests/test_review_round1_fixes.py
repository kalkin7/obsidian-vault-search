from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import numpy as np
import pytest

from vault_search.base_extractor import extract_base_document
from vault_search.config import load_config, SearchConfig
from vault_search.database import init_db, lexical_index_problems
from vault_search.deep_answer import grep_vault
from vault_search.index_metadata import build_metadata, write_metadata
from vault_search.indexing import IndexManager
from vault_search.scope import glob_match, is_in_scope, is_regex_pattern, normalize_scope_pattern
from vault_search.search import SearchEngine
from vault_search.service import SearchService


class _StubModel:
    dimension = 4
    device = "cpu"

    def effective_provider(self) -> str | None:
        return None

    def encode_documents(self, texts: list[str], **_kwargs):
        out = np.tile(np.asarray([0.5, 0.5, 0.5, 0.5], dtype=np.float32), (len(texts), 1))
        return out

    def encode_query(self, _query: str):
        return np.asarray([0.5, 0.5, 0.5, 0.5], dtype=np.float32)


def test_b1_upgrade_v0177_db_without_file_nav_meta_migrates_and_syncs(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    (vault / "a.md").write_text("첫 번째 문서 본문입니다.", encoding="utf-8")
    (vault / "b.md").write_text("두 번째 문서 본문입니다.", encoding="utf-8")

    cfg = SearchConfig(
        vault_path=vault, data_dir=data, device="cpu", engine="pytorch", model_id="__fake__"
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _StubModel()
    indexer = IndexManager(cfg, model, None)
    indexer.rebuild_all()

    # Simulate legacy v0.1.77 DB: drop file_nav_meta while keeping lexical_schema_version = 2
    conn = sqlite3.connect(str(cfg.db_path))
    conn.execute("DROP TABLE file_nav_meta")
    conn.commit()
    problems = lexical_index_problems(conn)
    conn.close()
    assert any("file_nav_meta" in p for p in problems)

    # ensure_lexical_index must detect the missing table and migrate cleanly
    mig = indexer.ensure_lexical_index()
    assert mig.get("migrated") is True

    # Subsequent incremental sync must succeed without OperationalError
    (vault / "a.md").write_text("첫 번째 문서 수정된 본문입니다.", encoding="utf-8")
    sync_res = indexer.sync_paths(["a.md"], [])
    assert not sync_res.get("rebuild_required")
    assert sync_res["files"] == 2

    # Partial file_nav_meta must not blind _load_nav_cache to other files
    conn = sqlite3.connect(str(cfg.db_path))
    conn.execute("DELETE FROM file_nav_meta WHERE file_path = 'b.md'")
    conn.commit()
    nav_rows = SearchEngine(cfg, model, None)._load_nav_cache(conn)
    conn.close()
    assert {r.file_path for r in nav_rows} == {"a.md", "b.md"}


def test_m1_regex_pattern_preservation_and_scope_hash_parity(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    data.mkdir()

    assert is_regex_pattern(r"/^9_Archive\//")
    assert is_regex_pattern(r"/\.tmp$/i")
    assert not is_regex_pattern("/Archive/Private")
    assert not glob_match("notes/archive_guide.md", "/Archive/Private")
    assert normalize_scope_pattern(r"/^9_Archive\//") == r"/^9_Archive\//"
    assert normalize_scope_pattern(r"folder\sub\*.md") == "folder/sub/*.md"

    cfg_file = tmp_path / "service-config.json"
    cfg_file.write_text(
        json.dumps(
            {
                "vaultPath": str(vault),
                "dataDir": str(data),
                "excludeGlobs": [r"/^9_Archive\//", r"/\.tmp$/"],
            }
        ),
        encoding="utf-8",
    )
    loaded = load_config(cfg_file)
    assert loaded.exclude_globs == [r"/^9_Archive\//", r"/\.tmp$/"]
    assert glob_match("9_Archive/old.md", loaded.exclude_globs[0])
    assert not glob_match("2_Notes/old.md", loaded.exclude_globs[0])
    assert glob_match("notes/a.tmp", loaded.exclude_globs[1])
    assert not glob_match("notes/axtmp", loaded.exclude_globs[1])

    svc = SearchService(loaded, lambda _e, _d: None)
    hash_before = svc.config.scope_hash()
    svc._apply_search_config({"excludeGlobs": [r"/^9_Archive\//", r"/\.tmp$/"]})
    assert svc.config.scope_hash() == hash_before


def test_m2_inline_filter_pushdown_avoids_false_zero_with_many_decoys(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    (vault / "decoys").mkdir(parents=True)
    (vault / "target").mkdir(parents=True)

    # 120 decoy notes with higher repetition of "회의" so they dominate global top-80
    for i in range(120):
        (vault / "decoys" / f"decoy_{i:03d}.md").write_text(
            f"회의 회의 회의 회의 회의 회의 일반 안건 기록 {i}입니다.\n",
            encoding="utf-8",
        )
    (vault / "target" / "alpha.md").write_text(
        "프로젝트 알파 주간 회의 정리 문서입니다.\n",
        encoding="utf-8",
    )

    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        bm25_top_k=20,
        vector_top_k=20,
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _StubModel()
    IndexManager(cfg, model, None).rebuild_all()
    results = SearchEngine(cfg, model, None).search("path:target 회의")
    assert [r["file_path"] for r in results] == ["target/alpha.md"]


def test_m3_read_scoped_vault_file_honors_index_bases(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    data.mkdir()
    (vault / "Projects.base").write_text("views:\n  - name: 프로젝트 보드\n", encoding="utf-8")

    cfg_off = SearchConfig(vault_path=vault, data_dir=data, index_bases=False)
    svc_off = SearchService(cfg_off, lambda _e, _d: None)
    with pytest.raises(ValueError, match="outside the vault scope"):
        svc_off._read_scoped_vault_file("Projects.base")

    cfg_on = SearchConfig(vault_path=vault, data_dir=data, index_bases=True)
    svc_on = SearchService(cfg_on, lambda _e, _d: None)
    assert "프로젝트 보드" in svc_on._read_scoped_vault_file("Projects.base")


def test_m4_grep_vault_does_not_prune_valid_dir_on_regex_exclude(tmp_path: Path) -> None:
    valid_dir = tmp_path / "foo_project_bar"
    valid_dir.mkdir()
    (valid_dir / "note.md").write_text("찾아야 할 핵심 키워드 입니다.\n", encoding="utf-8")

    hits = grep_vault(
        tmp_path,
        "핵심 키워드",
        "",
        include_globs=["**/*.md"],
        exclude_globs=["/foo*bar/"],
    )
    assert any(h["file_path"] == "foo_project_bar/note.md" for h in hits)


def test_m1_minor_base_respects_restrictive_include_globs() -> None:
    assert not is_in_scope("9_Private/finances.base", ["2_Work/**/*.md"], [], index_bases=True)
    assert is_in_scope("2_Work/projects.base", ["2_Work/**/*.md"], [], index_bases=True)
    assert is_in_scope("9_Any/view.base", ["**/*.md"], [], index_bases=True)


def test_m3_minor_synonym_map_uses_body_df(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    (vault / "alias_note.md").write_text(
        "---\naliases: [정리]\n---\n\n특별키워드 설명입니다.\n", encoding="utf-8"
    )
    for i in range(10):
        (vault / f"doc_{i}.md").write_text(
            f"일반 정리 문서 본문 내용 {i} 입니다.\n", encoding="utf-8"
        )
    cfg = SearchConfig(
        vault_path=vault, data_dir=data, device="cpu", engine="pytorch", model_id="__fake__"
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _StubModel()
    IndexManager(cfg, model, None).rebuild_all()
    conn = sqlite3.connect(str(cfg.db_path))
    syn_map = SearchEngine(cfg, model, None)._load_synonym_map(conn)
    conn.close()
    assert "정리" not in syn_map


def test_m4_minor_base_extractor_handles_cyclic_yaml_anchor() -> None:
    cyclic = "filters: &a\n  - *a\nviews:\n  - name: 안전 뷰\n"
    content, _ = extract_base_document("safe.base", cyclic)
    assert "안전 뷰" in content


def test_r2_blocker_selective_vector_fallback_with_2d_model_manager(tmp_path: Path) -> None:
    from vault_search.model_manager import ModelManager

    vault = tmp_path / "vault"
    data = tmp_path / "data"
    (vault / "decoys").mkdir(parents=True)
    (vault / "target").mkdir(parents=True)
    for i in range(6):
        (vault / "decoys" / f"d{i}.md").write_text(f"일반 메모 {i}번 내용입니다.\n", encoding="utf-8")
    (vault / "target" / "hit.md").write_text("목표 폴더 안의 핵심 설비 점검 문서입니다.\n", encoding="utf-8")

    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        final_top_k=40,
        vector_top_k=10,
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = ModelManager(cfg)
    model.load()
    IndexManager(cfg, model, None).rebuild_all()
    # Real ModelManager.encode_query returns 2D (1, D); selective fallback triggers (1 < 40)
    results = SearchEngine(cfg, model, None).search("path:target 설비", top_k=40)
    assert [r["file_path"] for r in results] == ["target/hit.md"]


def test_r2_major_mixed_korean_uppercase_ascii_negation(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    (vault / "drop1.md").write_text("GPU 테스트 결과 보고서입니다.\n", encoding="utf-8")
    (vault / "drop2.md").write_text("API회의 요약 결과입니다.\n", encoding="utf-8")
    (vault / "keep.md").write_text("일반 성능 결과 요약 문서입니다.\n", encoding="utf-8")

    cfg = SearchConfig(
        vault_path=vault, data_dir=data, device="cpu", engine="pytorch", model_id="__fake__"
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _StubModel()
    IndexManager(cfg, model, None).rebuild_all()
    res = SearchEngine(cfg, model, None).search('결과 -"GPU 테스트" -API회의')
    paths = [r["file_path"] for r in res]
    assert "drop1.md" not in paths
    assert "drop2.md" not in paths
    assert "keep.md" in paths


def test_r2_minor_nav_match_filters_before_bm25_top_k_slice(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    (vault / "other").mkdir(parents=True)
    (vault / "work").mkdir(parents=True)
    for i in range(15):
        (vault / "other" / f"a_{i:02d}.md").write_text(
            "---\n상태: 진행중\n---\n\n기타 문서입니다.\n", encoding="utf-8"
        )
    (vault / "work" / "z_target.md").write_text(
        "---\n상태: 진행중\n---\n\n업무 대상 문서입니다.\n", encoding="utf-8"
    )
    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        bm25_top_k=5,
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _StubModel()
    IndexManager(cfg, model, None).rebuild_all()
    conn = sqlite3.connect(str(cfg.db_path))
    hits = SearchEngine(cfg, model, None)._nav_match_files(
        conn, "상태:진행중", allowed_files={"work/z_target.md"}
    )
    conn.close()
    assert [h[0] for h in hits] == ["work/z_target.md"]
