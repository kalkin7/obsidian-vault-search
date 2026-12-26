from pathlib import Path

from vault_search.dashboard import parse_and_validate_dashboard
from vault_search.grounding import GroundingSource
from vault_search.protocol import ProtocolError, validate_answer_start_params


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
