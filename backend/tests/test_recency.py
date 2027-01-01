from __future__ import annotations

import os
import time
from pathlib import Path

import numpy as np

from vault_search.config import SearchConfig
from vault_search.indexing import IndexManager
from vault_search.search import SearchEngine


class _FlatModel:
    dimension = 4
    device = "cpu"

    def effective_provider(self) -> str | None:
        return None

    def encode_documents(self, texts: list[str], **_kwargs):
        out = np.tile(np.asarray([1.0, 0.0, 0.0, 0.0], dtype=np.float32), (len(texts), 1))
        return out

    def encode_query(self, _query: str):
        return np.asarray([1.0, 0.0, 0.0, 0.0], dtype=np.float32)


def test_recency_modes_and_created_property(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()

    old_file = vault / "alpha_old.md"
    new_file = vault / "zeta_new.md"
    old_file.write_text(
        "---\ncreated: 2022-01-01\n---\n\n정기 승강기 점검 결과 보고서입니다.\n",
        encoding="utf-8",
    )
    new_file.write_text(
        "---\ncreated: 2026-12-20\n---\n\n정기 승강기 점검 결과 보고서입니다.\n",
        encoding="utf-8",
    )
    now = time.time()
    os.utime(old_file, (now - 86400 * 365, now - 86400 * 365))
    os.utime(new_file, (now - 3600, now - 3600))

    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        recency_mode="off",
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _FlatModel()
    IndexManager(cfg, model, None).rebuild_all()
    engine = SearchEngine(cfg, model, None)

    off_res = engine.search("승강기 점검")
    assert len(off_res) == 2
    off_scores = {r["file_path"]: r["score"] for r in off_res}
    off_ratio = off_scores["zeta_new.md"] / off_scores["alpha_old.md"]
    assert off_ratio < 1.01

    cfg.recency_mode = "default"
    cfg.recency_date_field = "modified"
    def_res = engine.search("승강기 점검")
    assert def_res[0]["file_path"] == "zeta_new.md"
    def_scores = {r["file_path"]: r["score"] for r in def_res}
    def_ratio = def_scores["zeta_new.md"] / def_scores["alpha_old.md"]
    assert def_ratio > off_ratio * 1.02

    cfg.recency_mode = "high"
    high_res = engine.search("승강기 점검")
    assert high_res[0]["file_path"] == "zeta_new.md"
    high_scores = {r["file_path"]: r["score"] for r in high_res}
    high_ratio = high_scores["zeta_new.md"] / high_scores["alpha_old.md"]
    assert high_ratio > def_ratio

    # Swap mtimes so created frontmatter property determines winner
    os.utime(old_file, (now - 60, now - 60))
    os.utime(new_file, (now - 86400 * 500, now - 86400 * 500))
    IndexManager(cfg, model, None).rebuild_all()
    cfg.recency_date_field = "created"
    cfg.recency_created_prop = "created"
    created_res = engine.search("승강기 점검")
    assert created_res[0]["file_path"] == "zeta_new.md"
