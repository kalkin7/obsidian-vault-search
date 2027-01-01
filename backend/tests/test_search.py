import hashlib
import sqlite3
from pathlib import Path
from typing import Any

import numpy as np

from vault_search.config import SearchConfig
from vault_search.database import (
    init_db,
    insert_chunk,
    upsert_file_fields,
    upsert_file_nav_meta,
    upsert_file_state,
    write_index_metadata,
)
from vault_search.document_fields import extract_file_fields
from vault_search.index_metadata import (
    build_metadata,
    write_metadata,
)
from vault_search.indexing import IndexManager
from vault_search.model_manager import ModelManager
from vault_search.search import (
    SearchEngine,
    _coalesce_file_candidates,
    _file_candidate_ids,
    _fts_expression,
    select_diverse,
    weighted_rrf,
)


def config(tmp_path: Path, **overrides) -> SearchConfig:
    data_dir = tmp_path / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    (data_dir / "index").mkdir(parents=True, exist_ok=True)
    defaults = {"model_id": "__fake__"}
    defaults.update(overrides)
    return SearchConfig(vault_path=tmp_path, data_dir=data_dir, **defaults)


def _build_usearch(cfg: SearchConfig, model: ModelManager, ids: list[int],
                   contents: list[str] | None = None) -> Any:
    from usearch.index import Index
    vector_index = Index(ndim=int(model.dimension), metric="cos", dtype="f32")
    if ids:
        texts = contents or ["전기차 충전기 설치 경과 본문"]
        vectors = model.encode_documents(texts)
        if len(vectors) != len(ids):
            vectors = np.asarray([model.encode_documents([text])[0] for text in texts],
                                 dtype=np.float32)
        vector_index.add(np.asarray(ids, dtype=np.int64), vectors)
    vector_index.save(str(cfg.vector_path))
    return vector_index


def test_select_diverse_caps_chunks_per_file():
    ranked = [(1, 0.9), (2, 0.8), (3, 0.7), (4, 0.6)]
    rows = {
        1: ("a.md", "first"),
        2: ("a.md", "second"),
        3: ("b.md", "third"),
        4: ("c.md", "fourth"),
    }
    selected = select_diverse(ranked, rows, top_k=3, max_chunks_per_file=1)
    assert [chunk_id for chunk_id, _score in selected] == [1, 3, 4]


def test_weighted_rrf_tie_break_is_deterministic():
    channels = [
        ("body", [3, 1, 2], 1.0),
        ("vector", [3, 2], 1.0),
    ]
    ranked, sources = weighted_rrf(channels, k=60)
    chunk_ids = [chunk_id for chunk_id, _score in ranked]
    assert chunk_ids == [3, 2, 1]
    assert sources[3] == {"body", "vector"}
    assert sources[2] == {"body", "vector"}
    assert sources[1] == {"body"}


def test_weighted_rrf_dedupes_within_channel():
    channels = [("body", [5, 5, 6], 1.0)]
    ranked, _sources = weighted_rrf(channels, k=60)
    assert [chunk_id for chunk_id, _score in ranked] == [5, 6]
    score5 = next(score for chunk_id, score in ranked if chunk_id == 5)
    assert score5 == 1.0 / 61.0


def test_prefix_fallback_finds_partial_token(tmp_path: Path):
    cfg = config(tmp_path, prefix_fallback=True)
    connection = init_db(tmp_path / "prefix.db")
    try:
        chunk_id = insert_chunk(connection, "charge.md", 0, "충전시설", ["충전시설"])
        engine = SearchEngine(cfg, model=None, kiwi=None)  # type: ignore[arg-type]
        rows = engine._bm25(connection, ["충전"])
        assert [row[0] for row in rows] == [chunk_id]
    finally:
        connection.close()


def test_fts_match_mode_expressions():
    tokens = ["전기차", "충전", "시설"]
    assert _fts_expression(tokens, "any") == '"전기차" OR "충전" OR "시설"'
    assert _fts_expression(tokens, "all") == '"전기차" AND "충전" AND "시설"'
    assert _fts_expression(tokens, "phrase") == '"전기차 충전 시설"'
    assert _fts_expression(tokens, "all", prefix_last=True) == (
        '"전기차" AND "충전" AND "시설"*')
    assert _fts_expression([], "any") == ""


def test_any_all_and_phrase_match_modes(tmp_path: Path):
    cfg = config(tmp_path, prefix_fallback=False)
    connection = init_db(tmp_path / "modes.db")
    try:
        both = insert_chunk(connection, "both.md", 0, "alpha beta", ["alpha", "beta"])
        alpha = insert_chunk(connection, "alpha.md", 0, "alpha only", ["alpha", "only"])
        reverse = insert_chunk(connection, "reverse.md", 0, "beta alpha", ["beta", "alpha"])
        connection.commit()
        engine = SearchEngine(cfg, model=None, kiwi=None)  # type: ignore[arg-type]
        any_ids = {row[0] for row in engine._bm25(connection, ["alpha", "beta"], "any")}
        all_ids = {row[0] for row in engine._bm25(connection, ["alpha", "beta"], "all")}
        phrase_ids = {row[0] for row in engine._bm25(
            connection, ["alpha", "beta"], "phrase")}
        assert any_ids == {both, alpha, reverse}
        assert all_ids == {both, reverse}
        assert phrase_ids == {both}
    finally:
        connection.close()


def test_heading_and_file_channels_support_any_all_and_phrase(tmp_path: Path):
    cfg = config(tmp_path, prefix_fallback=False)
    connection = init_db(tmp_path / "field-modes.db")
    try:
        heading_phrase = insert_chunk(
            connection, "heading-phrase.md", 0, "body", ["body"],
            heading_tokens=["alpha", "beta"])
        heading_reverse = insert_chunk(
            connection, "heading-reverse.md", 0, "body", ["body"],
            heading_tokens=["beta", "alpha"])
        upsert_file_fields(connection, "file-phrase.md", ["alpha", "beta"], [], [], [], [])
        upsert_file_fields(connection, "file-alpha.md", ["alpha"], [], [], [], [])
        upsert_file_fields(connection, "file-reverse.md", ["beta", "alpha"], [], [], [], [])
        connection.commit()
        engine = SearchEngine(cfg, model=None, kiwi=None)  # type: ignore[arg-type]

        assert {row[0] for row in engine._heading_rows(
            connection, ["alpha", "beta"], "any")} == {heading_phrase, heading_reverse}
        assert {row[0] for row in engine._heading_rows(
            connection, ["alpha", "beta"], "all")} == {heading_phrase, heading_reverse}
        assert [row[0] for row in engine._heading_rows(
            connection, ["alpha", "beta"], "phrase")] == [heading_phrase]

        assert {row[0] for row in engine._file_rows(
            connection, ["alpha", "beta"], "any")} == {
                "file-phrase.md", "file-alpha.md", "file-reverse.md"}
        assert {row[0] for row in engine._file_rows(
            connection, ["alpha", "beta"], "all")} == {
                "file-phrase.md", "file-reverse.md"}
        assert [row[0] for row in engine._file_rows(
            connection, ["alpha", "beta"], "phrase")] == ["file-phrase.md"]
    finally:
        connection.close()


def test_file_rows_prefers_basename_over_tags(tmp_path: Path):
    cfg = config(tmp_path)
    connection = init_db(tmp_path / "titles.db")
    try:
        upsert_file_fields(connection, "basename.md", ["검색어"], [], [], [], [])
        upsert_file_fields(connection, "tag.md", [], [], [], ["검색어"], [])
        connection.commit()
        engine = SearchEngine(cfg, model=None, kiwi=None)  # type: ignore[arg-type]
        rows = engine._file_rows(connection, ["검색어"])
        paths = [file_path for file_path, _score in rows]
        assert paths.index("basename.md") < paths.index("tag.md")
    finally:
        connection.close()


def test_lexical_index_migrates_without_vector_rebuild(tmp_path: Path):
    note = tmp_path / "Folder" / "전기차_설치.md"
    note.parent.mkdir(parents=True)
    note.write_text("# 설치 경과\n\n본문입니다.", encoding="utf-8")
    cfg = config(tmp_path)
    connection = init_db(cfg.db_path)
    try:
        insert_chunk(connection, "Folder/전기차_설치.md", 0, "본문입니다.", ["본문"],
                     ("설치 경과",))
        upsert_file_state(connection, "Folder/전기차_설치.md", "hash", 1, 0, 0)
        connection.execute("DROP TABLE chunk_headings_fts")
        connection.execute("DROP TABLE file_fields_fts")
        connection.execute("DROP TABLE file_fields")
        connection.executescript("""
            CREATE TABLE file_titles (file_path TEXT NOT NULL UNIQUE,
              basename_tokens TEXT NOT NULL, directory_tokens TEXT NOT NULL,
              heading_tokens TEXT NOT NULL);
            CREATE VIRTUAL TABLE titles_fts USING fts5(
              basename_tokens, directory_tokens, heading_tokens, tokenize='ascii');
        """)
        connection.commit()
    finally:
        connection.close()

    cfg.vector_path.write_bytes(b"unchanged-vector-bytes")
    old_hash = hashlib.sha256(cfg.vector_path.read_bytes()).hexdigest()
    old_metadata = {
        "schema_version": 2, "index_generation": "old", "vector_count": 1,
        "vector_file_size": cfg.vector_path.stat().st_size,
    }
    write_metadata(cfg.metadata_path, old_metadata)
    connection = sqlite3.connect(str(cfg.db_path))
    write_index_metadata(connection, old_metadata)
    connection.commit()
    connection.close()

    manager = IndexManager(cfg, model=None, kiwi=None)  # type: ignore[arg-type]
    result = manager.ensure_lexical_index()
    assert result == {"migrated": True, "files": 1}
    assert hashlib.sha256(cfg.vector_path.read_bytes()).hexdigest() == old_hash

    connection = sqlite3.connect(str(cfg.db_path))
    try:
        fields = connection.execute(
            "SELECT basename_tokens, directory_tokens FROM file_fields"
        ).fetchone()
        assert fields is not None
        assert "전기차" in fields[0]
        assert connection.execute(
            "SELECT rowid FROM chunk_headings_fts WHERE heading_tokens MATCH '설치'"
        ).fetchone() is not None
        names = {row[0] for row in connection.execute(
            "SELECT name FROM sqlite_master WHERE type IN ('table', 'view')")}
        assert "file_titles" not in names and "titles_fts" not in names
    finally:
        connection.close()


def test_file_fields_extract_path_alias_tags_and_properties():
    fields = extract_file_fields(
        "5_Wiki/issues/전기차_충전시설.md",
        "---\nAliases: [충전소, 충전소]\nTags: [전기차]\nproject:\n  owner: 홍길동\n"
        "members: [관리소, 대표회]\ncssclass: secret-style\n---\n본문 #안전 #안전", None)
    assert "전기차" in fields.basename and "wiki" in fields.directory
    assert fields.aliases.count("충전소") == 1
    assert "전기차" in fields.tags and fields.tags.count("안전") == 1
    assert {"project", "owner", "홍길동", "members", "관리소", "대표회"} <= set(fields.properties)
    assert "secret" not in fields.properties and "style" not in fields.properties


def test_exact_nav_title_alias_and_korean_property_matching(tmp_path: Path):
    from vault_search.database import upsert_file_nav_meta
    from vault_search.document_fields import extract_file_nav_meta
    from vault_search.search import parse_query_field_clauses

    assert parse_query_field_clauses("접수번호: 2026-104") == [("접수번호", "2026104")]
    assert parse_query_field_clauses("업체: 가람 산업") == [("업체", "가람산업"), ("업체", "가람")]

    cfg = config(tmp_path, vector_top_k=5, bm25_top_k=30, final_top_k=10)
    connection = init_db(cfg.db_path)
    try:
        id_wiki = insert_chunk(connection, "8_Wiki/summary.md", 0, "민원 처리 절차 안내 접수번호 요약", ["민원", "처리", "절차", "접수번호"])
        id_alias = insert_chunk(connection, "8_Wiki/entity.md", 0, "업체 설명 본문", ["업체", "설명"])
        id_prop = insert_chunk(connection, "2_Notes/case.md", 0, "현장 점검 메모", ["현장", "점검"])
        for fp, txt in [
            ("8_Wiki/summary.md", "---\ntitle: 민원 처리 절차 안내\n---\n본문"),
            ("8_Wiki/entity.md", "---\naliases: [한글별칭]\n---\n본문"),
            ("2_Notes/case.md", "---\n접수번호: 2026-104\n업체: 가람 산업\n---\n현장 점검 메모"),
        ]:
            nav = extract_file_nav_meta(fp, txt)
            upsert_file_nav_meta(connection, fp, nav.stem_norm, nav.title_norm, nav.aliases, nav.properties)
            upsert_file_fields(connection, fp, [], [], [], [], [])
            upsert_file_state(connection, fp, "h", 1, 0, 0)
        connection.commit()
    finally:
        connection.close()

    model = ModelManager(cfg)
    model.load()
    vector_index = _build_usearch(
        cfg, model, [id_wiki, id_alias, id_prop],
        ["민원 처리 절차 안내", "업체 설명 본문", "현장 점검 메모"],
    )
    metadata = build_metadata(cfg, model.dimension, cfg.vector_path, len(vector_index), None)
    write_metadata(cfg.metadata_path, metadata)
    connection = sqlite3.connect(str(cfg.db_path))
    try:
        write_index_metadata(connection, metadata)
        connection.commit()
    finally:
        connection.close()

    engine = SearchEngine(cfg, model, None)  # type: ignore[arg-type]

    # Exact Korean alias match surfaces rank 1
    res_alias = engine.search("한글별칭", top_k=5)
    assert res_alias[0]["file_path"] == "8_Wiki/entity.md"

    # Unspaced exact title match surfaces rank 1
    res_title = engine.search("민원처리절차안내", top_k=5)
    assert res_title[0]["file_path"] == "8_Wiki/summary.md"

    # Korean key:value property match surfaces rank 1
    res_prop = engine.search("접수번호: 2026-104", top_k=5)
    assert res_prop[0]["file_path"] == "2_Notes/case.md"


def test_bm25f_ranks_multi_term_match_above_partial_match(tmp_path: Path):
    cfg = config(tmp_path, vector_top_k=5, bm25_top_k=30, final_top_k=10)
    connection = init_db(cfg.db_path)
    try:
        id_partial = insert_chunk(connection, "partial.md", 0, "법령 기준 확인", ["법령", "기준"])
        id_full = insert_chunk(
            connection, "full.md", 0, "법령 기준 과태료 납부 기한 산정",
            ["법령", "기준", "과태료", "납부", "기한", "산정"],
        )
        upsert_file_fields(connection, "partial.md", ["partial"], [], [], [], [])
        upsert_file_fields(connection, "full.md", ["full"], [], [], [], [])
        upsert_file_state(connection, "partial.md", "h1", 1, 0, 0)
        upsert_file_state(connection, "full.md", "h2", 1, 0, 0)
        upsert_file_nav_meta(connection, "partial.md", "partial", "", [], {})
        upsert_file_nav_meta(connection, "full.md", "full", "", [], {})
        connection.commit()
    finally:
        connection.close()

    model = ModelManager(cfg)
    model.load()
    vector_index = _build_usearch(
        cfg, model, [id_partial, id_full],
        ["법령 기준 확인", "법령 기준 과태료 납부 기한 산정"],
    )
    metadata = build_metadata(cfg, model.dimension, cfg.vector_path, len(vector_index), None)
    write_metadata(cfg.metadata_path, metadata)
    connection = sqlite3.connect(str(cfg.db_path))
    try:
        write_index_metadata(connection, metadata)
        connection.commit()
    finally:
        connection.close()

    engine = SearchEngine(cfg, model, None)  # type: ignore[arg-type]
    results = engine.search("법령 기준 과태료 납부 기한 산정", top_k=5, verbose=True)
    assert results[0]["file_path"] == "full.md"
    assert results[0]["bm25f_rank"] == 1


def test_limited_fuzzy_ed1_and_unspaced_prefix_navigation(tmp_path: Path):
    from vault_search.database import upsert_file_nav_meta
    from vault_search.document_fields import extract_file_nav_meta

    cfg = config(tmp_path, vector_top_k=5, bm25_top_k=30, final_top_k=10)
    connection = init_db(cfg.db_path)
    try:
        id_a = insert_chunk(connection, "2_Notes/전기차충전기설치공사.md", 0, "공사 개요", ["공사", "개요"])
        id_b = insert_chunk(connection, "2_Notes/지하주차장도색계획.md", 0, "도색 계획", ["도색", "계획"])
        for fp, toks in [
            ("2_Notes/전기차충전기설치공사.md", ["전기차", "충전기", "설치", "공사"]),
            ("2_Notes/지하주차장도색계획.md", ["지하", "주차장", "도색", "계획"]),
        ]:
            nav = extract_file_nav_meta(fp, "본문")
            upsert_file_nav_meta(connection, fp, nav.stem_norm, nav.title_norm, nav.aliases, nav.properties)
            upsert_file_fields(connection, fp, toks, [], [], [], [])
            upsert_file_state(connection, fp, "h", 1, 0, 0)
        connection.commit()
    finally:
        connection.close()

    model = ModelManager(cfg)
    model.load()
    vector_index = _build_usearch(cfg, model, [id_a, id_b], ["공사 개요", "도색 계획"])
    metadata = build_metadata(cfg, model.dimension, cfg.vector_path, len(vector_index), None)
    write_metadata(cfg.metadata_path, metadata)
    connection = sqlite3.connect(str(cfg.db_path))
    try:
        write_index_metadata(connection, metadata)
        connection.commit()
    finally:
        connection.close()

    engine = SearchEngine(cfg, model, None)  # type: ignore[arg-type]

    # 1-char typo in unspaced title rescues exact note to rank 1
    res_typo = engine.search("전기차충천기설치공사", top_k=5)
    assert res_typo[0]["file_path"] == "2_Notes/전기차충전기설치공사.md"

    # Unspaced prefix substring (>=55% coverage) rescues note to rank 1
    res_prefix = engine.search("지하주차장도색", top_k=5)
    assert res_prefix[0]["file_path"] == "2_Notes/지하주차장도색계획.md"


def test_paragraph_cooccurrence_rerank_promotes_dense_fact_paragraph(tmp_path: Path):
    from vault_search.search import _best_paragraph_coverage

    text = "일반 서론 단락입니다.\n\n법령 기준 과태료 납부 기한 산정 세부 조항."
    cov = _best_paragraph_coverage(text, ["법령", "기준", "과태료", "납부", "기한"])
    assert cov == 1.0
    assert _best_paragraph_coverage(text, ["법령", "기준"]) == 0.0  # < min_tokens=4


def test_smart_open_line_and_semantic_snippet():
    from vault_search.search import _compute_open_line, _select_semantic_snippet

    # Whole-note/nav/file matches open at line 1
    assert _compute_open_line(25, is_nav_match=True, has_lexical_body_or_heading=True, has_file_match=True, bm25_rank=1, file_rank=1) == 1
    assert _compute_open_line(25, is_nav_match=False, has_lexical_body_or_heading=False, has_file_match=True, bm25_rank=-1, file_rank=1) == 1
    assert _compute_open_line(2, is_nav_match=False, has_lexical_body_or_heading=True, has_file_match=False, bm25_rank=1, file_rank=-1) == 1
    # Section-specific hit jumps to start_line
    assert _compute_open_line(42, is_nav_match=False, has_lexical_body_or_heading=True, has_file_match=False, bm25_rank=1, file_rank=-1) == 42

    # Lexical snippet selects matching sentence window
    content = "# 개요\n일반 소개 문장입니다.\n\n- 핵심: 전기차 충전기 설치 완료 2026년 7월.\n후속 관리 계획."
    assert "전기차 충전기" in _select_semantic_snippet(content, ["전기차", "충전기"])
    # Pure semantic snippet strips markdown noise cleanly
    pure_sem = _select_semantic_snippet("# 제목\n---\n|---|---|\n지하주차장 바닥 에폭시 보수 견적 검토 완료.", ["도색"])
    assert "지하주차장 바닥 에폭시 보수" in pure_sem


def test_vector_zscore_noise_cutoff_filters_low_z_vector_only(tmp_path: Path):
    import vault_search.search as vs_search

    cfg = config(tmp_path, vector_top_k=10, bm25_top_k=10, final_top_k=10)
    connection = init_db(cfg.db_path)
    try:
        id_lex = insert_chunk(connection, "lex.md", 0, "전기차 충전기 설치", ["전기차", "충전기"])
        id_noise = insert_chunk(connection, "noise.md", 0, "전혀 무관한 요리 레시피", ["요리", "레시피"])
        upsert_file_fields(connection, "lex.md", ["전기차"], [], [], [], [])
        upsert_file_fields(connection, "noise.md", ["요리"], [], [], [], [])
        upsert_file_state(connection, "lex.md", "h1", 1, 0, 0)
        upsert_file_state(connection, "noise.md", "h2", 1, 0, 0)
        upsert_file_nav_meta(connection, "lex.md", "lex", "", [], {})
        upsert_file_nav_meta(connection, "noise.md", "noise", "", [], {})
        connection.commit()
    finally:
        connection.close()

    model = ModelManager(cfg)
    model.load()
    vector_index = _build_usearch(cfg, model, [id_lex, id_noise], ["전기차 충전기 설치", "전혀 무관한 요리 레시피"])
    metadata = build_metadata(cfg, model.dimension, cfg.vector_path, len(vector_index), None)
    write_metadata(cfg.metadata_path, metadata)
    connection = sqlite3.connect(str(cfg.db_path))
    try:
        write_index_metadata(connection, metadata)
        connection.commit()
    finally:
        connection.close()

    engine = SearchEngine(cfg, model, None)  # type: ignore[arg-type]
    # Inject synthetic background stats with high mean so noise.md vector-only z < 1.0
    stat = cfg.vector_path.stat()
    engine._vec_bg_cache_key = (str(cfg.vector_path), stat.st_size, stat.st_mtime_ns)
    engine._vec_bg_stats = (0.95, 0.05)

    results = engine.search("전기차", top_k=10, verbose=True)
    paths = [r["file_path"] for r in results]
    assert "lex.md" in paths
    assert "noise.md" not in paths
    assert results[0]["open_line"] == 1
    assert "snippet" in results[0]
    assert vs_search._VECTOR_NOISE_Z_THRESHOLD == 1.0


def test_title_channel_can_add_file_outside_body_vector(tmp_path: Path):
    cfg = config(tmp_path, vector_top_k=1, bm25_top_k=30, final_top_k=10)
    connection = init_db(cfg.db_path)
    try:
        body_id = insert_chunk(connection, "body.md", 0, "전기차 충전기 설치 경과", ["전기차"])
        title_only_id = insert_chunk(
            connection, "title-only.md", 0, "무관한 본문", ["무관"],
            ("상위", "하위"), 7, 7)
        upsert_file_fields(connection, "body.md", ["body"], [], [], [], [])
        upsert_file_fields(connection, "title-only.md", ["타이틀검색어"], [], [], [], [])
        upsert_file_state(connection, "body.md", "hash", 1, 0, 0)
        upsert_file_state(connection, "title-only.md", "hash", 1, 0, 0)
        upsert_file_nav_meta(connection, "body.md", "body", "", [], {})
        upsert_file_nav_meta(connection, "title-only.md", "titleonly", "", [], {})
        connection.commit()
    finally:
        connection.close()

    model = ModelManager(cfg)
    model.load()
    vector_index = _build_usearch(
        cfg, model, [body_id, title_only_id], ["전기차 충전기 설치 경과", "무관한 본문"])
    metadata = build_metadata(cfg, model.dimension, cfg.vector_path, len(vector_index), None)
    write_metadata(cfg.metadata_path, metadata)
    connection = sqlite3.connect(str(cfg.db_path))
    try:
        write_index_metadata(connection, metadata)
        connection.commit()
    finally:
        connection.close()

    engine = SearchEngine(cfg, model, None)  # type: ignore[arg-type]

    engine.config.title_rrf_weight = 0.0
    results_zero = engine.search("타이틀검색어", top_k=10)
    assert "title-only.md" not in [item["file_path"] for item in results_zero]
    assert all("query_tokens" not in item for item in results_zero)

    engine.config.title_rrf_weight = 1.0
    results_on = engine.search("타이틀검색어", top_k=10, verbose=True)
    paths = [item["file_path"] for item in results_on]
    assert "title-only.md" in paths
    entry = next(item for item in results_on if item["file_path"] == "title-only.md")
    assert "file" in entry["channels"]
    assert "title" in entry["channels"]
    assert "bm25f" in entry["channels"]
    assert entry["file_rank"] >= 1
    assert entry["query_tokens"] == ["타이틀검색어"]
    assert entry["match_mode"] == "any"
    assert entry["rrf_contributions"]["file"] > 0
    assert entry["rrf_contributions"]["title"] == entry["rrf_contributions"]["file"]
    assert entry["heading_path"] == ["상위", "하위"]
    assert entry["start_line"] == 7


def test_file_and_body_share_no_duplicate_chunk(tmp_path: Path):
    config(tmp_path)
    connection = init_db(tmp_path / "shared.db")
    try:
        row_id = insert_chunk(connection, "shared.md", 0, "설치 경과 본문", ["설치"])
        upsert_file_fields(connection, "shared.md", ["설치"], [], [], [], [])
        connection.commit()
        candidates = _file_candidate_ids(connection, [("shared.md", 1.0)], [row_id])
        assert candidates == [row_id]
    finally:
        connection.close()


def test_file_candidate_duplicate_uses_earliest_lexical_rank(tmp_path: Path):
    connection = init_db(tmp_path / "duplicate-rank.db")
    try:
        earliest = insert_chunk(connection, "shared.md", 0, "first", ["first"])
        later = insert_chunk(connection, "shared.md", 1, "second", ["second"])
        connection.commit()
        assert _file_candidate_ids(
            connection, [("shared.md", 1.0)], [earliest, later, earliest]
        ) == [earliest]
    finally:
        connection.close()


def test_vector_candidate_coalesces_to_file_representative(tmp_path: Path):
    connection = init_db(tmp_path / "coalesce.db")
    try:
        representative = insert_chunk(connection, "shared.md", 0, "body", ["body"])
        vector_chunk = insert_chunk(connection, "shared.md", 1, "vector", ["vector"])
        other = insert_chunk(connection, "other.md", 0, "other", ["other"])
        connection.commit()
        assert _coalesce_file_candidates(
            connection, [representative], [vector_chunk, other]
        ) == [representative, other]
    finally:
        connection.close()


def test_file_without_chunks_is_skipped(tmp_path: Path):
    connection = init_db(tmp_path / "empty.db")
    try:
        upsert_file_fields(connection, "empty.md", ["검색어"], [], [], [], [])
        connection.commit()
        candidates = _file_candidate_ids(connection, [("empty.md", 1.0)], [])
        assert candidates == []
    finally:
        connection.close()
