import os
from pathlib import Path

import pytest

from vault_search.config import SearchConfig
from vault_search.dashboard import parse_and_validate_dashboard
from vault_search.grounding import GroundingSource
from vault_search.protocol import ProtocolError, validate_answer_start_params
from vault_search.service import SearchService


def test_validate_answer_start_params_strips_dates():
    out = validate_answer_start_params(
        {
            "query": "test",
            "date_from": " 2026-12-10 ",
            "date_to": "2026-12-18 ",
        }
    )
    assert out["date_from"] == "2026-12-10"
    assert out["date_to"] == "2026-12-18"

    try:
        validate_answer_start_params(
            {
                "query": "test",
                "date_from": " 2026-12-20",
                "date_to": "2026-12-10",
            }
        )
        raise AssertionError("expected ProtocolError")
    except ProtocolError:
        pass


def test_parse_and_validate_dashboard_handles_non_list_fields(tmp_path: Path):
    src = GroundingSource(
        id="S1",
        file_path="1_Journal/daily/2026-12-16 업무일지.md",
        start_line=1,
        heading_path=[],
        content="ok",
        rank=1,
        score=1.0,
    )
    raw = (
        "답변입니다 [S1].\n```dashboard-json\n"
        '{"grounding":"supported","summary":123,"warnings":42}\n```'
    )
    cleaned, dash = parse_and_validate_dashboard(raw, [src], vault_root=tmp_path)
    assert cleaned == "답변입니다 [S1]."
    assert dash["summary"] == []
    assert "MALFORMED_DASHBOARD_FIELD:summary" in dash["warnings"]
    assert "MALFORMED_DASHBOARD_FIELD:warnings" in dash["warnings"]


def test_read_scoped_vault_file_enforces_allowed_paths_on_resolved_path(tmp_path: Path):
    allowed = tmp_path / "2_Notes/allowed.md"
    outside = tmp_path / "2_Notes/outside.md"
    allowed.parent.mkdir(parents=True)
    allowed.write_text("allowed content", encoding="utf-8")
    outside.write_text("outside content", encoding="utf-8")

    config = SearchConfig(vault_path=tmp_path, data_dir=tmp_path / "data", model_id="__fake__")
    service = SearchService(config, lambda _event, _data: None)

    assert (
        service._read_scoped_vault_file("2_Notes/allowed.md", allowed_paths={"2_Notes/allowed.md"})
        == "allowed content"
    )
    with pytest.raises(ValueError, match="outside selected scope"):
        service._read_scoped_vault_file("2_Notes/outside.md", allowed_paths={"2_Notes/allowed.md"})

    link = tmp_path / "2_Notes/link-to-outside.md"
    try:
        os.symlink(outside, link)
    except OSError:
        return
    with pytest.raises(ValueError, match="outside selected scope"):
        service._read_scoped_vault_file(
            "2_Notes/link-to-outside.md",
            allowed_paths={"2_Notes/link-to-outside.md"},
        )
