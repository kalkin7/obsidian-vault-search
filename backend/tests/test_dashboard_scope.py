from __future__ import annotations

from pathlib import Path

import pytest

from vault_search.dashboard import (
    extract_document_date,
    extract_verified_relations,
    filter_results_by_scope,
    parse_and_validate_dashboard,
)
from vault_search.grounding import GroundingSource
from vault_search.protocol import ProtocolError, validate_answer_start_params


def test_validate_answer_start_preserves_legacy_and_validates_dashboard_fields() -> None:
    legacy = validate_answer_start_params({"query": "지하주차장 도색"})
    assert "dashboard_version" not in legacy
    assert "scope" not in legacy

    scoped = validate_answer_start_params(
        {
            "query": "두 업체 견적 차이",
            "dashboard_version": 1,
            "scope": "selected",
            "selected_paths": ["1_Journal/daily/2026-12-16 업무일지.md"],
            "date_from": "2026-12-01",
            "date_to": "2026-12-31",
        }
    )
    assert scoped["dashboard_version"] == 1
    assert scoped["scope"] == "selected"
    assert scoped["selected_paths"] == ["1_Journal/daily/2026-12-16 업무일지.md"]

    with pytest.raises(ProtocolError):
        validate_answer_start_params({"query": "q", "scope": "selected", "selected_paths": []})

    with pytest.raises(ProtocolError):
        validate_answer_start_params(
            {"query": "q", "scope": "selected", "selected_paths": ["../secret.md"]}
        )

    with pytest.raises(ProtocolError):
        validate_answer_start_params(
            {"query": "q", "date_from": "2026-02-30"}
        )

    with pytest.raises(ProtocolError):
        validate_answer_start_params(
            {"query": "q", "date_from": "2026-12-20", "date_to": "2026-12-10"}
        )


def test_scope_and_date_filtering_drops_out_of_scope_and_wiki_expansion() -> None:
    results = [
        {"file_path": "1_Journal/daily/2026-12-16 업무일지.md", "content": "견적 검토"},
        {"file_path": "8_Wiki/issues/apt/주차장 도색 공사.md", "content": "위키 확장", "source": "wiki_sources"},
        {"file_path": "1_Journal/daily/2026-11-01 업무일지.md", "content": "오래된 일지"},
    ]
    scoped = filter_results_by_scope(
        results,
        allowed_paths={"1_Journal/daily/2026-12-16 업무일지.md"},
        date_from=None,
        date_to=None,
    )
    assert [r["file_path"] for r in scoped] == ["1_Journal/daily/2026-12-16 업무일지.md"]

    dated = filter_results_by_scope(
        results,
        allowed_paths=None,
        date_from="2026-12-01",
        date_to="2026-12-31",
    )
    assert [r["file_path"] for r in dated] == ["1_Journal/daily/2026-12-16 업무일지.md"]
    assert extract_document_date("2_Notes/no-date.md", "본문만 있음") is None


def test_parse_and_validate_dashboard_drops_unknown_refs_and_handles_broken_json(
    tmp_path: Path,
) -> None:
    wiki = tmp_path / "8_Wiki/issues/apt/주차장 도색 공사.md"
    journal = tmp_path / "1_Journal/daily/2026-12-16 업무일지.md"
    wiki.parent.mkdir(parents=True)
    journal.parent.mkdir(parents=True)
    wiki.write_text(
        "---\ncoverage_until: 2026-12-18\nsources:\n  - 1_Journal/daily/2026-12-16 업무일지.md\n---\n본문",
        encoding="utf-8",
    )
    journal.write_text("---\ndate: 2026-12-16\n---\n견적", encoding="utf-8")

    sources = [
        GroundingSource("S1", "8_Wiki/issues/apt/주차장 도색 공사.md", 1, [], "본문", 1, 0.9),
        GroundingSource("S2", "1_Journal/daily/2026-12-16 업무일지.md", 1, [], "견적", 2, 0.8),
    ]

    raw = (
        "결론입니다 [S1]\n"
        "```dashboard-json\n"
        '{"grounding":"supported","asOf":"2026-12-18",'
        '"summary":[{"text":"유효","refs":["S1"]},{"text":"잘못됨","refs":["S99"]}],'
        '"timeline":[{"date":"2026-02-30","text":"날짜 오류","refs":["S2"]}],'
        '"comparison":[],"openItems":[],"warnings":[]}\n'
        "```"
    )
    md, dash = parse_and_validate_dashboard(raw, sources, vault_root=tmp_path)
    assert md == "결론입니다 [S1]"
    assert dash["summary"] == [{"text": "유효", "refs": ["S1"]}]
    assert dash["timeline"][0]["date"] is None
    assert dash["relations"] == [{"from": "S1", "to": "S2", "kind": "source"}]
    assert any("DROPPED_UNKNOWN_REF" in w for w in dash["warnings"])

    # Broken JSON safely falls back with markdown preserved
    md2, dash2 = parse_and_validate_dashboard(
        "원본 답변 [S2]\n```dashboard-json\n{broken\n```",
        sources,
        allowed_paths={"1_Journal/daily/2026-12-16 업무일지.md"},
        vault_root=tmp_path,
    )
    assert md2 == "원본 답변 [S2]"
    assert "MALFORMED_DASHBOARD_JSON" in dash2["warnings"]
    assert extract_verified_relations([sources[1]], vault_root=tmp_path) == []


def test_answer_start_enforces_selected_scope_and_attaches_dashboard(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    from types import SimpleNamespace

    from vault_search.config import SearchConfig
    from vault_search.llm import ProviderResponse
    from vault_search.service import SearchService

    allowed_file = tmp_path / "1_Journal/daily/2026-12-16 업무일지.md"
    blocked_file = tmp_path / "8_Wiki/issues/apt/주차장 도색 공사.md"
    allowed_file.parent.mkdir(parents=True)
    blocked_file.parent.mkdir(parents=True)
    allowed_file.write_text(
        "---\ndate: 2026-12-16\n---\n# 견적 검토\n가람은 포함, 나래는 별도 비용.\n",
        encoding="utf-8",
    )
    blocked_file.write_text(
        "---\ncoverage_until: 2026-12-18\n---\n# 주차장 도색 공사\n위키 요약.\n",
        encoding="utf-8",
    )

    config = SearchConfig(vault_path=tmp_path, data_dir=tmp_path / "data", model_id="__fake__")
    service = SearchService(config, lambda _event, _data: None)
    service.state = "ready"
    service.index = object()  # type: ignore[assignment]
    service.search_engine = SimpleNamespace(
        search_detailed=lambda *_args, **_kwargs: SimpleNamespace(
            results=[
                {
                    "rank": 1,
                    "file_path": "8_Wiki/issues/apt/주차장 도색 공사.md",
                    "score": 0.95,
                    "content": "위키 요약.",
                    "heading_path": ["주차장 도색 공사"],
                    "start_line": 4,
                    "source": "wiki_sources",
                },
                {
                    "rank": 2,
                    "file_path": "1_Journal/daily/2026-12-16 업무일지.md",
                    "score": 0.85,
                    "content": "가람은 포함, 나래는 별도 비용.",
                    "heading_path": ["견적 검토"],
                    "start_line": 5,
                },
            ]
        )
    )  # type: ignore[assignment]

    seen_prompts: list[str] = []

    class FakeProvider:
        provider_id = "openai"
        model = "gpt-test"

        def complete(self, **kwargs):
            seen_prompts.append(str(kwargs.get("messages", "")))
            if len(seen_prompts) == 1:
                return ProviderResponse(
                    'TOOL: read(file="8_Wiki/issues/apt/주차장 도색 공사.md")\n'
                    'TOOL: grep(pattern="가람", glob="**/*.md")',
                    "openai",
                    "gpt-test",
                )
            return ProviderResponse(
                "바탕면 보수를 가람은 포함하고 나래는 별도 비용으로 표시했습니다. [S1]\n"
                "```dashboard-json\n"
                '{"grounding":"supported","asOf":"2026-12-16",'
                '"summary":[{"text":"견적 차이 확인","refs":["S1"]}],'
                '"timeline":[],"comparison":['
                '{"subject":"가람","field":"바탕면 보수","text":"포함","refs":["S1"]},'
                '{"subject":"나래","field":"바탕면 보수","text":"별도 비용","refs":["S1"]}],'
                '"openItems":[],"warnings":[]}\n'
                "```",
                "openai",
                "gpt-test",
            )

    monkeypatch.setattr("vault_search.service.create_provider", lambda *_args, **_kw: FakeProvider())
    assert service.status()["dashboard_v1"] is True

    resp = service.call(
        "answer_start",
        {
            "query": "두 업체의 견적 차이는?",
            "conversation": [],
            "run_id": "run-dash-scope-1",
            "dashboard_version": 1,
            "scope": "selected",
            "selected_paths": ["1_Journal/daily/2026-12-16 업무일지.md"],
        },
    )
    assert resp["status"] == "complete"
    result = resp["result"]
    assert result["evidence"]
    assert {ev["file_path"] for ev in result["evidence"]} == {
        "1_Journal/daily/2026-12-16 업무일지.md"
    }
    assert "8_Wiki/issues/apt/주차장 도색 공사.md" not in {
        ev["file_path"] for ev in result["evidence"]
    }
    assert "위키 요약." not in seen_prompts[0]
    assert all(
        c["file_path"] == "1_Journal/daily/2026-12-16 업무일지.md"
        for c in result["citations"]
    )
    assert "dashboard" in result
    assert len(result["dashboard"]["comparison"]) == 2
    assert result["dashboard"]["summary"] == [{"text": "견적 차이 확인", "refs": ["S1"]}]
