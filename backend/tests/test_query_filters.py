from __future__ import annotations

from pathlib import Path

from vault_search.config import SearchConfig
from vault_search.indexing import IndexManager
from vault_search.query_filters import parse_inline_filters
from vault_search.search import SearchEngine


class _StubModel:
    dimension = 4
    device = "cpu"

    def effective_provider(self) -> str | None:
        return None

    def encode_documents(self, texts: list[str], **_kwargs):
        import numpy as np

        out = np.zeros((len(texts), self.dimension), dtype=np.float32)
        for i, text in enumerate(texts):
            out[i, 0] = 1.0 if "전기" in text else 0.2
            out[i, 1] = 1.0 if "주차" in text else 0.2
            out[i, 2] = 1.0 if "계약" in text else 0.2
            out[i, 3] = 0.5
        norms = np.linalg.norm(out, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        return out / norms

    def encode_query(self, query: str):
        return self.encode_documents([query])[0]


def test_parse_inline_filters_preserves_unbracketed_nav_kv() -> None:
    parsed = parse_inline_filters("업체: 가람산업")
    assert not parsed.has_filters
    assert parsed.residual_query == "업체: 가람산업"


def test_parse_inline_filters_all_clauses() -> None:
    q = (
        '전기 점검 #시설/전기 tag:점검검토 path:"2_Notes/회의" '
        '[상태:"진행중"] [금액>=1000] after:2026-01 before:2026-06 '
        '-보류 -"테스트 문서" e5-base'
    )
    f = parse_inline_filters(q)
    assert f.has_filters
    assert f.tags == ("점검검토", "시설/전기")
    assert f.paths == ("2_notes/회의",)
    assert f.prop_text == (("상태", "진행중", True),)
    assert f.prop_numeric == (("금액", ">=", 1000.0),)
    assert f.after_date == "2026-01-01"
    assert f.before_date == "2026-06-30"
    assert f.negated_terms == ("보류", "테스트 문서")
    assert "전기 점검" in f.residual_query
    assert "e5-base" in f.residual_query


def test_end_to_end_inline_filters(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    (vault / "notes").mkdir(parents=True)
    (vault / "archive").mkdir(parents=True)

    (vault / "notes" / "ev_2026.md").write_text(
        "---\n"
        "tags: [시설/전기, 점검]\n"
        "상태: 진행중\n"
        "비용: 5000\n"
        "date: 2026-05-10\n"
        "---\n\n"
        "전기 충전기 점검 결과 보고서입니다.\n",
        encoding="utf-8",
    )
    (vault / "notes" / "ev_old.md").write_text(
        "---\n"
        "tags: [시설/전기]\n"
        "상태: 종결\n"
        "비용: 500\n"
        "date: 2024-03-01\n"
        "---\n\n"
        "전기 충전기 초기 설치 보고서입니다. 보류 항목 포함.\n",
        encoding="utf-8",
    )
    (vault / "archive" / "parking.md").write_text(
        "---\n"
        "tags: [주차]\n"
        "상태: 진행중\n"
        "비용: 2000\n"
        "date: 2026-08-01\n"
        "---\n\n"
        "주차장 출입 관리 계약 안내입니다.\n",
        encoding="utf-8",
    )

    cfg = SearchConfig(vault_path=vault, data_dir=data, device="cpu", engine="pytorch", model_id="__fake__")
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    kiwi = None
    model = _StubModel()
    IndexManager(cfg, model, kiwi).rebuild_all()
    engine = SearchEngine(cfg, model, kiwi)

    # Hierarchical tag filter (pure filter, no residual query)
    by_tag = engine.search("#시설")
    assert {r["file_path"] for r in by_tag} == {"notes/ev_2026.md", "notes/ev_old.md"}

    # Path + bracketed exact property filter with residual query
    by_path_prop = engine.search('전기 path:notes [상태:"진행중"]')
    assert [r["file_path"] for r in by_path_prop] == ["notes/ev_2026.md"]

    # Numeric property filter
    by_num = engine.search("[비용>3000]")
    assert [r["file_path"] for r in by_num] == ["notes/ev_2026.md"]

    # Numeric <= filter
    by_num_le = engine.search("[비용<=2000]")
    assert {r["file_path"] for r in by_num_le} == {"notes/ev_old.md", "archive/parking.md"}

    # Numeric = filter
    by_num_eq = engine.search("[비용=2000]")
    assert [r["file_path"] for r in by_num_eq] == ["archive/parking.md"]

    # Date range filter
    by_date = engine.search("after:2026-01-01 before:2026-06-01")
    assert [r["file_path"] for r in by_date] == ["notes/ev_2026.md"]

    # Negation filter excludes matching note while keeping relevant note ranked first
    by_neg = engine.search("전기 -보류")
    neg_paths = [r["file_path"] for r in by_neg]
    assert "notes/ev_old.md" not in neg_paths
    assert neg_paths[0] == "notes/ev_2026.md"

    # Unmatched filter returns empty
    assert engine.search("#존재하지않는태그") == []
