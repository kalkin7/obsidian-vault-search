from __future__ import annotations

import gzip
import io
import json
import math
import sqlite3
import struct
import sys
import urllib.request
from pathlib import Path
from typing import Any

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from vault_search import mobile_export
from vault_search.config import SearchConfig
from vault_search.database import init_db, insert_chunk, upsert_file_fields, upsert_file_state
from vault_search.mobile_export import (
    VEC_MAGIC,
    GeminiEmbeddingClient,
    MobileEmbeddingCache,
    MobileExportError,
    MobileExportManager,
    l2_normalize,
    mobile_tokens,
    quantize_int8,
    resolve_snapshot_dir,
)
from vault_search.service import SearchService


def _make_config(tmp_path: Path) -> SearchConfig:
    vault = tmp_path / "vault"
    data = tmp_path / "data"
    vault.mkdir(parents=True, exist_ok=True)
    data.mkdir(parents=True, exist_ok=True)
    (data / "index").mkdir(parents=True, exist_ok=True)
    return SearchConfig(
        vault_path=vault,
        data_dir=data,
        mobile_export_enabled=True,
        mobile_snapshot_folder="AI Vault Search/mobile-index",
        mobile_embedding_model="gemini-embedding-001",
        mobile_embedding_dim=8,
        mobile_export_auto_debounce_seconds=0.0,
        lazy_model=True,
    )


def _deterministic_vec(text: str, dim: int = 8) -> list[float]:
    raw = [0.0] * dim
    for idx, ch in enumerate(text.encode("utf-8")):
        raw[idx % dim] += (ch % 13) + 1.0
    return raw


class _FakeGeminiClient:
    def __init__(self, dim: int = 8):
        self.dim = dim
        self.calls: list[list[str]] = []

    def embed_documents(self, texts: list[str]) -> list[tuple[float, bytes]]:
        self.calls.append(list(texts))
        return [quantize_int8(_deterministic_vec(t, self.dim)) for t in texts]


def _seed_db(cfg: SearchConfig, docs: list[tuple[str, str, str, list[str]]]) -> None:
    """docs: (file_path, file_hash, content, heading_path)."""
    if cfg.db_path.exists():
        conn = sqlite3.connect(str(cfg.db_path))
    else:
        conn = init_db(cfg.db_path)
    try:
        conn.execute("DELETE FROM chunks")
        conn.execute("DELETE FROM chunks_fts")
        conn.execute("DELETE FROM chunk_headings_fts")
        conn.execute("DELETE FROM file_fields")
        conn.execute("DELETE FROM file_fields_fts")
        conn.execute("DELETE FROM file_state")
        for fp, fhash, content, headings in docs:
            target = cfg.vault_path / fp
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")
            tokens = content.lower().split()
            h_tokens = " ".join(headings).lower().split()
            insert_chunk(
                conn,
                fp,
                0,
                content,
                tokens,
                heading_path=tuple(headings),
                start_line=1,
                end_line=max(1, content.count("\n") + 1),
                embedding_text=content,
                lexical_only=False,
                heading_tokens=h_tokens,
            )
            stem_tokens = Path(fp).stem.lower().split()
            upsert_file_fields(conn, fp, stem_tokens, ["notes"], [], [], [])
            upsert_file_state(conn, fp, fhash, 1, len(content), 1)
        conn.commit()
    finally:
        conn.close()


def test_mobile_tokens_combines_kiwi_surface_and_bigrams() -> None:
    tokens = mobile_tokens("충전소에서 주차관리를 확인합니다", ["충전소", "주차", "관리"])
    assert "충전소" in tokens
    assert "주차" in tokens
    assert "관리" in tokens
    assert "충전소에서" in tokens
    assert "주차관리를" in tokens
    assert "bg:주차" in tokens
    assert "bg:차관" in tokens
    assert "bg:관리" in tokens
    # Identical Kiwi token must not be duplicated when surface matches once.
    assert tokens.count("충전소") == 1


def test_quantize_int8_l2_normalizes_before_quantizing() -> None:
    unnormalized = [10.0, 20.0, 30.0, 40.0]
    norm = l2_normalize(unnormalized)
    assert math.isclose(sum(v * v for v in norm), 1.0, rel_tol=1e-6)

    scale, packed = quantize_int8(unnormalized)
    assert len(packed) == 4
    qs = struct.unpack("<4b", packed)
    recon = [q * scale for q in qs]
    dot = sum(a * b for a, b in zip(norm, recon))
    assert dot > 0.999


def test_gemini_client_uses_header_not_url_and_normalizes(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}

    class _FakeResp:
        def __enter__(self) -> _FakeResp:
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def read(self, _n: int = -1) -> bytes:
            body = {
                "embeddings": [
                    {"values": [3.0, 4.0] + [0.0] * 62},
                    {"values": [0.0, 0.0, 6.0, 8.0] + [0.0] * 60},
                ]
            }
            return json.dumps(body).encode("utf-8")

    def _fake_urlopen(req: urllib.request.Request, timeout: float = 0.0) -> _FakeResp:
        captured["url"] = req.full_url
        captured["headers"] = {k.lower(): v for k, v in req.header_items()}
        captured["body"] = json.loads(req.data.decode("utf-8"))
        return _FakeResp()

    monkeypatch.setattr(urllib.request, "urlopen", _fake_urlopen)

    client = GeminiEmbeddingClient("secret-gemini-key", model="gemini-embedding-001", dim=64)
    vectors = client.embed_documents(["doc one", "doc two"])
    assert len(vectors) == 2
    assert "secret-gemini-key" not in captured["url"]
    assert captured["headers"]["x-goog-api-key"] == "secret-gemini-key"
    assert captured["body"]["requests"][0]["taskType"] == "RETRIEVAL_DOCUMENT"
    assert captured["body"]["requests"][0]["outputDimensionality"] == 64

    scale0, bytes0 = vectors[0]
    q0 = struct.unpack("<64b", bytes0)
    assert math.isclose(q0[0] * scale0, 0.6, abs_tol=0.01)
    assert math.isclose(q0[1] * scale0, 0.8, abs_tol=0.01)


def test_resolve_snapshot_dir_rejects_traversal(tmp_path: Path) -> None:
    vault = tmp_path / "vault"
    vault.mkdir()
    with pytest.raises(MobileExportError):
        resolve_snapshot_dir(vault, "../escape")
    with pytest.raises(MobileExportError):
        resolve_snapshot_dir(vault, "")
    with pytest.raises(MobileExportError):
        resolve_snapshot_dir(vault, ".obsidian/plugins/obsidian-vault-search")
    with pytest.raises(MobileExportError):
        resolve_snapshot_dir(vault, ".OBSIDIAN/mobile-index")
    target = resolve_snapshot_dir(vault, "AI Vault Search/mobile-index")
    assert target == (vault / "AI Vault Search" / "mobile-index").resolve()


def test_base_and_delta_export_sharding_cache_and_compaction(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(mobile_export, "MAX_PART_BYTES", 200)

    cfg = _make_config(tmp_path)
    fake_client = _FakeGeminiClient(dim=8)
    manager = MobileExportManager(
        cfg,
        client_factory=lambda _k, _m, d: fake_client,
    )

    _seed_db(
        cfg,
        [
            ("notes/a.md", "h1", "전기차 충전소 주차관리 규정 안내", ["운영"]),
            ("notes/b.md", "h2", "아파트 보험 증권 및 배상책임 정리", ["보험"]),
        ],
    )
    status1 = manager.export(force_compact=False)
    assert status1["state"] == "ready"
    assert status1["file_count"] == 2
    assert status1["chunk_count"] == 2
    assert status1["delta_chunk_count"] == 0
    assert len(fake_client.calls) == 1
    assert len(fake_client.calls[0]) == 2

    snap_dir = cfg.vault_path / cfg.mobile_snapshot_folder
    manifest1 = json.loads((snap_dir / "manifest.json").read_text(encoding="utf-8"))
    assert len(manifest1["base_files"]["chunks"]) > 1
    assert len(manifest1["base_files"]["lex"]) > 1
    for key in ("chunks", "lex", "vec"):
        for part_name in manifest1["base_files"][key]:
            assert (snap_dir / part_name).stat().st_size <= 200

    # Verify OVSV binary vector payload
    vec_bytes = b"".join(
        (snap_dir / p).read_bytes() for p in manifest1["base_files"]["vec"]
    )
    assert vec_bytes[:4] == VEC_MAGIC
    version, count, dim = struct.unpack("<III", vec_bytes[4:16])
    assert (version, count, dim) == (1, 2, 8)
    assert len(vec_bytes) == 16 + count * 4 + count * 4 + count * dim

    # Re-exporting unchanged DB produces zero extra Gemini calls AND does NOT
    # rewrite delta_generation or manifest.json (B1 loop prevention).
    manifest_before_noop = (snap_dir / "manifest.json").read_text(encoding="utf-8")
    status_noop = manager.export(force_compact=False)
    assert status_noop["base_generation"] == status1["base_generation"]
    assert status_noop["delta_generation"] == status1["delta_generation"]
    assert (snap_dir / "manifest.json").read_text(encoding="utf-8") == manifest_before_noop
    assert len(fake_client.calls) == 1

    # Modify a.md, delete b.md, add c.md -> incremental delta embeds ONLY a & c
    _seed_db(
        cfg,
        [
            ("notes/a.md", "h1-mod", "전기차 충전소 불법주차 단속 강화", ["운영"]),
            ("notes/c.md", "h3", "후문 임시주차구역 검토 회의록", ["회의"]),
        ],
    )
    status2 = manager.export(force_compact=False)
    assert status2["base_generation"] == status1["base_generation"]
    assert status2["delta_generation"] != status1["delta_generation"]
    assert status2["delta_chunk_count"] == 2
    assert len(fake_client.calls) == 2
    assert len(fake_client.calls[1]) == 2

    old_delta = snap_dir / manifest1["delta_file"]
    assert not old_delta.exists()
    manifest2 = json.loads((snap_dir / "manifest.json").read_text(encoding="utf-8"))
    delta_obj = json.loads(
        gzip.decompress((snap_dir / manifest2["delta_file"]).read_bytes()).decode("utf-8")
    )
    assert sorted(delta_obj["deleted_files"]) == ["notes/a.md", "notes/b.md"]
    assert [f["file_path"] for f in delta_obj["upserted_files"]] == [
        "notes/a.md",
        "notes/c.md",
    ]

    # Force compaction rebuilds base and clears delta without re-embedding cached texts.
    status3 = manager.export(force_compact=True)
    assert status3["base_generation"] != status2["base_generation"]
    assert status3["delta_chunk_count"] == 0
    assert len(fake_client.calls) == 2


def test_embedding_cache_resumes_after_partial_run(tmp_path: Path) -> None:
    cache = MobileEmbeddingCache(tmp_path / "cache.db")
    h1 = cache.hash_key("gemini-embedding-001", 4, "hello")
    scale, vec = quantize_int8([1.0, 2.0, 3.0, 4.0])
    cache.put_many("gemini-embedding-001", 4, [(h1, scale, vec)])
    found = cache.get_many("gemini-embedding-001", 4, [h1, "missing"])
    assert h1 in found
    assert "missing" not in found
    assert found[h1][1] == vec


def test_service_mobile_export_rpcs_work_in_idle_state(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    cfg = _make_config(tmp_path)
    cfg.mobile_export_legacy_auto = True
    _seed_db(cfg, [("notes/a.md", "h1", "테스트 노트 내용", ["제목"])])

    service = SearchService(cfg, lambda _event, _data: None)
    try:
        service.mobile_exporter._client_factory = lambda _k, _m, d: _FakeGeminiClient(d)
        assert service.state == "idle"

        status = service.call("mobile_export_status", {})
        assert status["enabled"] is True
        assert status["has_api_key"] is True

        exported = service.call("export_mobile_snapshot", {"force_compact": True})
        assert exported["state"] == "ready"
        assert exported["file_count"] == 1

        applied = service.call(
            "apply_search_config",
            {
                "mobileExportEnabled": False,
                "mobileSnapshotFolder": "Custom/mobile",
                "mobileEmbeddingDim": 512,
            },
        )
        assert applied["applied"] is True
        assert cfg.mobile_export_enabled is False
        assert cfg.mobile_snapshot_folder == "Custom/mobile"
        assert cfg.mobile_embedding_dim == 512
    finally:
        service.close()


def test_gemini_http_400_large_api_key_invalid_body_maps_to_auth_failed(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import urllib.error

    payload = {
        "error": {
            "code": 400,
            "message": "API key not valid. Please pass a valid API key.",
            "status": "INVALID_ARGUMENT",
            "details": [
                {
                    "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                    "reason": "API_KEY_INVALID",
                    "domain": "googleapis.com",
                    "metadata": {"service": "generativelanguage.googleapis.com", "pad": "x" * 300},
                }
            ],
        }
    }
    raw = json.dumps(payload).encode("utf-8")
    assert len(raw) > 200

    def _raise_400(_req: urllib.request.Request, timeout: float = 0.0) -> None:
        raise urllib.error.HTTPError(
            "https://generativelanguage.googleapis.com",
            400,
            "Bad Request",
            {},  # type: ignore[arg-type]
            io.BytesIO(raw),
        )

    monkeypatch.setattr(urllib.request, "urlopen", _raise_400)
    client = GeminiEmbeddingClient("bad-key", model="models/gemini-embedding-001", dim=64)
    assert client.model == "gemini-embedding-001"
    with pytest.raises(MobileExportError) as exc_info:
        client.embed_documents(["hello"])
    assert exc_info.value.code == "GEMINI_AUTH_FAILED"


def test_service_sync_paths_does_not_schedule_export_for_noop_changes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    cfg = _make_config(tmp_path)
    cfg.mobile_export_legacy_auto = True
    service = SearchService(cfg, lambda _event, _data: None)
    try:
        scheduled: list[bool] = []
        monkeypatch.setattr(
            service.mobile_exporter,
            "schedule_export",
            lambda force_compact=False: scheduled.append(force_compact),
        )

        class _NoopIndex:
            def sync_paths(self, _changed: list[str], _deleted: list[str]) -> dict[str, Any]:
                return {"changed": 0, "deleted": 1, "removed_chunks": 0, "added_chunks": 0}

        service.index = _NoopIndex()  # type: ignore[assignment]
        service._sync_paths(["AI Vault Search/mobile-index/manifest.json"], [])
        assert scheduled == []

        class _RealChangeIndex:
            def sync_paths(self, _changed: list[str], _deleted: list[str]) -> dict[str, Any]:
                return {"changed": 1, "deleted": 0, "removed_chunks": 0, "added_chunks": 2}

        service.index = _RealChangeIndex()  # type: ignore[assignment]
        service._sync_paths(["notes/a.md"], [])
        assert scheduled == [False]
    finally:
        service.close()


def test_mobile_export_emits_live_progress_events_and_total_bytes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(mobile_export, "GEMINI_BATCH_LIMIT", 2)

    cfg = _make_config(tmp_path)
    cfg.mobile_export_auto_debounce_seconds = 30.0
    events: list[tuple[str, dict[str, Any]]] = []
    fake_client = _FakeGeminiClient(dim=8)
    manager = MobileExportManager(
        cfg,
        event_sink=lambda event, data: events.append((event, dict(data))),
        client_factory=lambda _k, _m, d: fake_client,
    )
    try:
        _seed_db(
            cfg,
            [
                ("notes/1.md", "h1", "첫 번째 테스트 문서 내용", ["제목1"]),
                ("notes/2.md", "h2", "두 번째 테스트 문서 내용", ["제목2"]),
                ("notes/3.md", "h3", "세 번째 테스트 문서 내용", ["제목3"]),
                ("notes/4.md", "h4", "네 번째 테스트 문서 내용", ["제목4"]),
                ("notes/5.md", "h5", "다섯 번째 테스트 문서 내용", ["제목5"]),
            ],
        )

        # Pre-seed one chunk in the cache to confirm cached_count is reported.
        h1 = manager._cache.hash_key(cfg.mobile_embedding_model, 8, "첫 번째 테스트 문서 내용")
        s1, v1 = quantize_int8(_deterministic_vec("첫 번째 테스트 문서 내용", 8))
        manager._cache.put_many(cfg.mobile_embedding_model, 8, [(h1, s1, v1)])

        manager.schedule_export(force_compact=False)
        assert events[-1][0] == "mobile_export"
        assert events[-1][1]["state"] == "scheduled"
        assert events[-1][1]["scheduled_for"] is not None

        # Running export() cancels the pending debounce timer and emits stages in order.
        result = manager.export(force_compact=False)
        assert manager._timer is None
        assert result["state"] == "ready"
        assert result["exported_folder"] == cfg.mobile_snapshot_folder
        assert result["total_bytes"] > 0

        # Confirm persisted state reports "ready" even on a fresh manager instance.
        restarted = MobileExportManager(cfg)
        assert restarted.status()["state"] == "ready"
        assert restarted.status()["exported_folder"] == cfg.mobile_snapshot_folder
        assert restarted.status()["total_bytes"] == result["total_bytes"]
        assert restarted.needs_export() is False

        mobile_events = [data for event, data in events if event == "mobile_export"]
        stages = [(e["state"], e.get("progress_stage")) for e in mobile_events]
        assert ("scheduled", None) in stages
        assert ("exporting", "reading_db") in stages
        assert ("exporting", "embedding") in stages
        assert ("exporting", "writing_snapshot") in stages
        assert stages[-1] == ("ready", None)

        embed_events = [
            e
            for e in mobile_events
            if e["state"] == "exporting" and e.get("progress_stage") == "embedding"
        ]
        assert embed_events[0]["cached_count"] == 1
        assert embed_events[0]["progress_done"] == 1
        assert embed_events[0]["progress_total"] == 5
        done_values = [e["progress_done"] for e in embed_events]
        assert done_values == sorted(done_values)
        assert done_values[-1] == 5

        # Delta update should refresh total_bytes and keep exported_folder consistent.
        _seed_db(
            cfg,
            [
                ("notes/1.md", "h1", "첫 번째 테스트 문서 내용", ["제목1"]),
                ("notes/2.md", "h2-mod", "두 번째 수정된 테스트 문서 내용", ["제목2"]),
                ("notes/3.md", "h3", "세 번째 테스트 문서 내용", ["제목3"]),
                ("notes/4.md", "h4", "네 번째 테스트 문서 내용", ["제목4"]),
                ("notes/5.md", "h5", "다섯 번째 테스트 문서 내용", ["제목5"]),
            ],
        )
        delta_result = manager.export(force_compact=False)
        assert delta_result["state"] == "ready"
        assert delta_result["delta_chunk_count"] == 1
        assert delta_result["total_bytes"] > 0
        assert delta_result["exported_folder"] == cfg.mobile_snapshot_folder
    finally:
        manager.close()


def test_service_apply_config_reschedules_and_cancels_mobile_export(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    cfg = _make_config(tmp_path)
    cfg.mobile_export_legacy_auto = True
    _seed_db(cfg, [("notes/a.md", "h1", "테스트 노트 내용", ["제목"])])

    service = SearchService(cfg, lambda _event, _data: None)
    try:
        scheduled: list[bool] = []
        cancelled: list[bool] = []
        monkeypatch.setattr(
            service.mobile_exporter,
            "schedule_export",
            lambda force_compact=False: scheduled.append(force_compact),
        )
        monkeypatch.setattr(
            service.mobile_exporter,
            "cancel_scheduled",
            lambda: cancelled.append(True),
        )

        # Already enabled: changing folder, model, or dim triggers schedule_export.
        service.call("apply_search_config", {"mobileSnapshotFolder": "9_System/mobile-index"})
        assert scheduled == [False]
        service.call("apply_search_config", {"mobileEmbeddingModel": "gemini-embedding-002"})
        assert scheduled == [False, False]
        service.call("apply_search_config", {"mobileEmbeddingDim": 512})
        assert scheduled == [False, False, False]

        # Disabling cancels pending scheduled export.
        service.call("apply_search_config", {"mobileExportEnabled": False})
        assert cancelled == [True]

        # Re-enabling triggers schedule_export again.
        service.call("apply_search_config", {"mobileExportEnabled": True})
        assert scheduled == [False, False, False, False]

        # needs_export() reflects folder/model/dim drift.
        service.mobile_exporter._write_local_state(
            {
                "base_generation": "abc123",
                "folder": "AI Vault Search/mobile-index",
                "embedding_model": "gemini-embedding-002",
                "embedding_dim": 512,
            }
        )
        assert service.mobile_exporter.needs_export() is True

        # set_llm_secrets with GEMINI_API_KEY schedules export when needs_export() is True.
        service.call("set_llm_secrets", {"keys": {"GEMINI_API_KEY": "test-key"}})
        assert scheduled == [False, False, False, False, False]

        # When local state matches current config, set_llm_secrets does NOT reschedule.
        service.mobile_exporter._write_local_state(
            {
                "base_generation": "abc123",
                "folder": "9_System/mobile-index",
                "embedding_model": "gemini-embedding-002",
                "embedding_dim": 512,
            }
        )
        assert service.mobile_exporter.needs_export() is False
        service.call("set_llm_secrets", {"keys": {"GEMINI_API_KEY": "test-key"}})
        assert scheduled == [False, False, False, False, False]
    finally:
        service.close()


def test_cancel_scheduled_resets_state_and_emits_event(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    cfg = _make_config(tmp_path)
    cfg.mobile_export_auto_debounce_seconds = 60.0
    events: list[tuple[str, dict[str, Any]]] = []
    manager = MobileExportManager(
        cfg,
        event_sink=lambda event, data: events.append((event, dict(data))),
    )
    try:
        manager.schedule_export(force_compact=False)
        assert manager.status()["state"] == "scheduled"
        manager.cancel_scheduled()
        assert manager.status()["state"] == "idle"
        assert manager.status()["scheduled_for"] is None
        assert events[-1][0] == "mobile_export"
        assert events[-1][1]["state"] == "idle"
    finally:
        manager.close()


def test_service_emits_mobile_export_status_when_enabled_without_api_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from vault_search.llm import set_runtime_api_keys

    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    set_runtime_api_keys({"GEMINI_API_KEY": ""})
    cfg = _make_config(tmp_path)
    cfg.mobile_export_enabled = False
    cfg.mobile_export_legacy_auto = True
    _seed_db(cfg, [("notes/a.md", "h1", "테스트 노트 내용", ["제목"])])

    events: list[tuple[str, dict[str, Any]]] = []
    service = SearchService(cfg, lambda event, data: events.append((event, dict(data))))
    try:
        service.call("apply_search_config", {"mobileExportEnabled": True})
        mobile_events = [data for event, data in events if event == "mobile_export"]
        assert mobile_events
        assert mobile_events[-1]["enabled"] is True
        assert mobile_events[-1]["has_api_key"] is False
    finally:
        service.close()


def test_embed_knotes_chunks_caches_and_returns_768d_int8(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import base64
    from vault_search.llm import set_runtime_api_keys
    from vault_search.mobile_export import quantize_int8
    from vault_search.protocol import ProtocolError, validate_knotes_embed_chunks_params

    monkeypatch.setenv("GEMINI_API_KEY", "unit-test-secret-key")
    set_runtime_api_keys({"GEMINI_API_KEY": "unit-test-secret-key"})
    cfg = _make_config(tmp_path)

    calls: list[list[str]] = []

    class _FakeClient:
        def __init__(self, api_key: str, model: str, dim: int):
            assert api_key == "unit-test-secret-key"
            assert model == "gemini-embedding-001"
            assert dim == 768

        def embed_documents(self, texts: list[str]) -> list[tuple[float, bytes]]:
            calls.append(list(texts))
            return [quantize_int8([float((i + 1) * 0.1)] * 768) for i in range(len(texts))]

    manager = MobileExportManager(cfg, client_factory=lambda k, m, d: _FakeClient(k, m, d))
    try:
        # First call embeds both unique texts
        r1 = manager.embed_knotes_chunks(["청크 A", "청크 B", "청크 A"])
        assert r1["model"] == "gemini-embedding-001"
        assert r1["dim"] == 768
        assert r1["embedded_count"] == 2
        assert r1["cached_count"] == 1
        assert len(r1["items"]) == 3
        raw_vec = base64.b64decode(r1["items"][0]["vector_b64"])
        assert len(raw_vec) == 768
        assert r1["items"][0]["scale"] > 0
        assert r1["items"][0] == r1["items"][2]
        assert len(calls) == 1

        # Second call hits SQLite cache for existing chunks, embeds only new one
        r2 = manager.embed_knotes_chunks(["청크 A", "청크 C"])
        assert r2["cached_count"] == 1
        assert r2["embedded_count"] == 1
        assert calls[-1] == ["청크 C"]

        # Missing key raises structured error on cache miss
        monkeypatch.delenv("GEMINI_API_KEY", raising=False)
        set_runtime_api_keys({"GEMINI_API_KEY": ""})
        with pytest.raises(MobileExportError) as exc_info:
            manager.embed_knotes_chunks(["새 미캐시 청크"])
        assert exc_info.value.code == "GEMINI_API_KEY_MISSING"

        # Validation checks
        with pytest.raises(ProtocolError):
            validate_knotes_embed_chunks_params({"texts": ["ok"], "dim": 384})
        with pytest.raises(ProtocolError):
            validate_knotes_embed_chunks_params({"texts": ["ok"], "model": "other"})
    finally:
        manager.close()
        set_runtime_api_keys({"GEMINI_API_KEY": ""})



def test_service_default_disables_legacy_mobile_auto_export(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    cfg = _make_config(tmp_path)
    cfg.mobile_export_enabled = True
    assert cfg.mobile_export_legacy_auto is False
    _seed_db(cfg, [("notes/a.md", "h1", "테스트 노트 내용", ["제목"])])
    events: list[tuple[str, dict[str, Any]]] = []
    service = SearchService(cfg, lambda event, data: events.append((event, dict(data))))
    try:
        scheduled: list[bool] = []
        monkeypatch.setattr(
            service.mobile_exporter,
            "schedule_export",
            lambda force_compact=False: scheduled.append(force_compact),
        )

        class _RealChangeIndex:
            def sync_paths(self, _changed: list[str], _deleted: list[str]) -> dict[str, Any]:
                return {"changed": 1, "deleted": 0, "removed_chunks": 0, "added_chunks": 2}

        service.index = _RealChangeIndex()  # type: ignore[assignment]
        service._sync_paths(["notes/a.md"], [])
        service.call("apply_search_config", {"mobileSnapshotFolder": "9_System/other"})
        service.call("apply_search_config", {"mobileExportEnabled": False})
        assert scheduled == []
        assert [data for event, data in events if event == "mobile_export"] == []
    finally:
        service.close()
