from __future__ import annotations

from pathlib import Path

import numpy as np

from vault_search.base_extractor import extract_base_document
from vault_search.config import SearchConfig
from vault_search.indexing import IndexManager
from vault_search.scope import glob_match, is_in_scope, iter_vault_files
from vault_search.search import SearchEngine


def test_extract_base_document_views_and_filters() -> None:
    yaml_text = """
filters:
  and:
    - 'file.hasTag("시설관리")'
    - 'file.inFolder("2_Notes/회의")'
views:
  - type: table
    name: table
  - type: table
    name: 입주자대표회의 안건 목록
    filters:
      - 'status == "진행중"'
      - 'amount > "1234"'
"""
    content, emb = extract_base_document("2_Notes/회의/Meeting.base", yaml_text)
    assert content == emb
    assert "# Meeting" in content
    assert "입주자대표회의 안건 목록" in content
    assert "table" not in content.splitlines()[1].casefold()
    assert "시설관리" in content
    assert "진행중" in content
    # Path-like and numeric-only literals excluded
    assert "2_Notes/회의" not in content
    assert "1234" not in content


def test_extract_base_document_invalid_yaml_fallback() -> None:
    content, emb = extract_base_document("folder/My_View-List.base", "::: [broken yaml")
    assert content == "# My View List"
    assert emb == "# My View List"


def test_scope_regex_and_index_bases(tmp_path: Path) -> None:
    assert glob_match("9_Archive/2024/note.md", "/^9_Archive\\//")
    assert not glob_match("2_Notes/note.md", "/^9_Archive\\//")
    assert not glob_match("note.md", "/[unclosed/")

    (tmp_path / "notes").mkdir()
    (tmp_path / "ignored").mkdir()
    (tmp_path / "notes" / "a.md").write_text("hello world note", encoding="utf-8")
    (tmp_path / "notes" / "agenda.base").write_text(
        'views:\n  - name: 주간 회의록\nfilters:\n  - \'tag == "회의안건"\'\n',
        encoding="utf-8",
    )
    (tmp_path / "ignored" / "skip.base").write_text("views: []\n", encoding="utf-8")

    assert not is_in_scope("notes/agenda.base", ["**/*.md"], [], index_bases=False)
    assert is_in_scope("notes/agenda.base", ["**/*.md"], ["ignored/**"], index_bases=True)
    assert not is_in_scope("ignored/skip.base", ["**/*.md"], ["ignored/**"], index_bases=True)

    without_bases = iter_vault_files(tmp_path, ["**/*.md"], ["ignored/**"], index_bases=False)
    with_bases = iter_vault_files(tmp_path, ["**/*.md"], ["ignored/**"], index_bases=True)
    assert without_bases == ["notes/a.md"]
    assert with_bases == ["notes/a.md", "notes/agenda.base"]


def test_index_and_search_base_file(tmp_path: Path) -> None:
    class _StubModel:
        dimension = 4
        device = "cpu"

        def effective_provider(self) -> str | None:
            return None

        def encode_documents(self, texts: list[str], **_kwargs):
            return np.tile(np.asarray([1.0, 0.0, 0.0, 0.0], dtype=np.float32), (len(texts), 1))

        def encode_query(self, _query: str):
            return np.asarray([1.0, 0.0, 0.0, 0.0], dtype=np.float32)

    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    (vault / "ev_dashboard.base").write_text(
        'views:\n  - name: 전기차 충전기 현황판\nfilters:\n  - \'status == "운영중"\'\n',
        encoding="utf-8",
    )
    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        index_bases=True,
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _StubModel()
    IndexManager(cfg, model, None).rebuild_all()
    results = SearchEngine(cfg, model, None).search("전기차 충전기 현황판")
    assert results
    assert results[0]["file_path"] == "ev_dashboard.base"
