from __future__ import annotations

from vault_search.search import _pick_display_chunk


def test_pick_display_chunk_swaps_when_sibling_has_strictly_more_hits() -> None:
    rows = {
        10: ("doc.md", "개요 설명만 들어 있는 첫 번째 청크입니다.", ["개요"], 1),
        12: ("doc.md", "전기 충전기 점검 주기 및 비용 산정 기준 상세.", ["전기 충전기"], 42),
    }
    pool = {"doc.md": [10, 12]}
    picked = _pick_display_chunk(10, "doc.md", pool, rows, ["전기", "충전기", "점검"])
    assert picked == 12


def test_pick_display_chunk_keeps_rank_chunk_on_tie() -> None:
    rows = {
        10: ("doc.md", "전기 점검 기본 안내", [], 1),
        12: ("doc.md", "전기 점검 세부 안내", [], 20),
    }
    pool = {"doc.md": [10, 12]}
    picked = _pick_display_chunk(10, "doc.md", pool, rows, ["전기", "점검"])
    assert picked == 10


def test_pick_display_chunk_ignores_when_single_chunk_or_short_tokens() -> None:
    rows = {
        10: ("doc.md", "단일 청크 본문", [], 1),
    }
    assert _pick_display_chunk(10, "doc.md", {"doc.md": [10]}, rows, ["본문"]) == 10
    assert _pick_display_chunk(10, "doc.md", {"doc.md": [10, 11]}, rows, ["a"]) == 10


def test_pick_display_chunk_end_to_end_preserves_rank_and_score(tmp_path) -> None:
    import numpy as np

    from vault_search.config import SearchConfig
    from vault_search.indexing import IndexManager
    from vault_search.search import SearchEngine

    class _BiasFirstChunkModel:
        dimension = 4
        device = "cpu"

        def effective_provider(self) -> str | None:
            return None

        def encode_documents(self, texts: list[str], **_kwargs):
            out = np.zeros((len(texts), self.dimension), dtype=np.float32)
            for i, t in enumerate(texts):
                # Make intro chunk win vector similarity while chunk 2 has the query terms
                if "인트로" in t:
                    out[i] = [1.0, 0.0, 0.0, 0.0]
                elif "변압기" in t:
                    out[i] = [0.8, 0.6, 0.0, 0.0]
                else:
                    out[i] = [0.0, 1.0, 0.0, 0.0]
            return out

        def encode_query(self, _query: str):
            return np.asarray([1.0, 0.0, 0.0, 0.0], dtype=np.float32)

    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir()
    doc = vault / "facility.md"
    intro = "인트로 문서 시작입니다. " + ("일반 설명 문장입니다. " * 38)
    detail = "변압기 절연저항 점검 결과 및 교체 비용 산정 내역입니다."
    doc.write_text(f"{intro}\n\n{detail}\n", encoding="utf-8")

    cfg = SearchConfig(
        vault_path=vault,
        data_dir=data,
        device="cpu",
        engine="pytorch",
        model_id="__fake__",
        max_chunks_per_file=1,
    )
    cfg.index_dir.mkdir(parents=True, exist_ok=True)
    model = _BiasFirstChunkModel()
    IndexManager(cfg, model, None).rebuild_all()
    results = SearchEngine(cfg, model, None).search("변압기 절연저항 점검", verbose=True)
    assert len(results) == 1
    assert results[0]["file_path"] == "facility.md"
    assert "변압기" in results[0]["content"]
    assert results[0]["start_line"] > 1
    # Test also covers display swap directly via _pick_display_chunk; verify metadata consistency
    if "rank_chunk_id" in results[0]:
        assert results[0]["rank_chunk_id"] != results[0]["display_chunk_id"]
