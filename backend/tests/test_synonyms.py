from __future__ import annotations

from pathlib import Path

import numpy as np

from vault_search.config import SearchConfig
from vault_search.indexing import IndexManager
from vault_search.search import SearchEngine
from vault_search.synonyms import build_synonym_map, expand_query_with_synonyms


def test_build_synonym_map_guards() -> None:
    classes = [
        ["evc", "전기차충전기"],
        ["hvac", "공조기", "공통별칭"],
        ["boiler", "보일러", "공통별칭"],
        ["highdf", "고빈도동의어"],
    ]
    df = {"evc": 1, "전기차충전기": 1, "hvac": 1, "공조기": 1, "boiler": 1, "보일러": 1, "공통별칭": 2, "highdf": 5, "고빈도동의어": 1}
    syn = build_synonym_map(classes, df, total_files=20, max_df_ratio=0.10, max_mates=3)
    # Unambiguous low-df pair survives symmetrically
    assert syn["evc"] == ("전기차충전기",)
    assert syn["전기차충전기"] == ("evc",)
    # Ambiguous term shared by two classes is dropped completely
    assert "공통별칭" not in syn
    assert "공통별칭" not in syn.get("hvac", ())
    assert syn["hvac"] == ("공조기",)
    assert syn["boiler"] == ("보일러",)
    # High-DF term (>10%) dropped symmetrically (mate guard)
    assert "highdf" not in syn
    assert "고빈도동의어" not in syn


def test_expand_query_with_synonyms_returns_only_new_tokens() -> None:
    syn = {"evc": ("전기차충전기", "충전설비")}
    assert expand_query_with_synonyms(["evc", "점검"], syn) == ["전기차충전기", "충전설비"]
    assert expand_query_with_synonyms(["evc", "전기차충전기"], syn) == ["충전설비"]


def test_end_to_end_synonym_expansion(tmp_path: Path) -> None:
    class _ZeroModel:
        dimension = 4
        device = "cpu"

        def effective_provider(self) -> str | None:
            return None

        def encode_documents(self, texts: list[str], **_kwargs):
            return np.tile(np.asarray([0.5, 0.5, 0.5, 0.5], dtype=np.float32), (len(texts), 1))

        def encode_query(self, _query: str):
            return np.asarray([0.5, 0.5, 0.5, 0.5], dtype=np.float32)

    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    # Note 1 defines unique alias mapping evc <-> 전기차충전기
    (vault / "evc.md").write_text(
        "---\naliases: [전기차충전기]\n---\n\n설비 요약 노트입니다.\n",
        encoding="utf-8",
    )
    # Note 2 only mentions the alias word in body
    (vault / "report.md").write_text(
        "정기 점검 중 전기차충전기 케이블 교체 내역입니다.\n",
        encoding="utf-8",
    )
    for i in range(12):
        (vault / f"filler_{i}.md").write_text(f"기타 일반 메모 번호 {i} 내용입니다.\n", encoding="utf-8")

    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        synonym_expansion=True,
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _ZeroModel()
    IndexManager(cfg, model, None).rebuild_all()
    engine = SearchEngine(cfg, model, None)

    hits_on = engine.search("evc 케이블")
    top_paths_on = [r["file_path"] for r in hits_on[:3]]
    assert "evc.md" in top_paths_on
    assert "report.md" in top_paths_on
