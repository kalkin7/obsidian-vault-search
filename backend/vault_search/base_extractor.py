from __future__ import annotations

import re
from pathlib import PurePosixPath
from typing import Any

import yaml

# Generic Obsidian Bases view names that add no distinguishing semantic signal
_GENERIC_VIEW_NAMES = frozenset({
    "table",
    "view",
    "list",
    "cards",
    "board",
    "all",
    "default",
    "grid",
    "gallery",
    "calendar",
    "timeline",
    "표",
    "목록",
    "보기",
    "기본",
    "전체",
})

_QUOTED_LITERAL_RE = re.compile(r'"([^"\r\n]{2,120})"|\'([^\'\r\n]{2,120})\'')


_MAX_YAML_DEPTH = 10


def _collect_filter_literals(
    node: Any,
    out: list[str],
    *,
    seen: set[int] | None = None,
    depth: int = 0,
) -> None:
    if depth > _MAX_YAML_DEPTH:
        return
    if isinstance(node, str):
        for match in _QUOTED_LITERAL_RE.finditer(node):
            lit = (match.group(1) or match.group(2) or "").strip()
            if _is_useful_literal(lit):
                out.append(lit)
        return
    if isinstance(node, (list, dict)):
        tracker = seen if seen is not None else set()
        node_id = id(node)
        if node_id in tracker:
            return
        tracker.add(node_id)
        if isinstance(node, list):
            for item in node:
                _collect_filter_literals(item, out, seen=tracker, depth=depth + 1)
        else:
            for value in node.values():
                _collect_filter_literals(value, out, seen=tracker, depth=depth + 1)


def _is_useful_literal(value: str) -> bool:
    if len(value) < 2:
        return False
    if "/" in value or "\\" in value:
        return False
    if re.fullmatch(r"[-+]?\d+(?:[.,]\d+)?", value):
        return False
    return True


def _dedupe(items: list[str]) -> list[str]:
    result: list[str] = []
    seen: set[str] = set()
    for raw in items:
        s = raw.strip()
        key = s.casefold()
        if s and key not in seen:
            seen.add(key)
            result.append(s)
    return result


def extract_base_document(file_path: str, text: str) -> tuple[str, str]:
    """Extract a concise synthetic Markdown document from an Obsidian `.base` YAML file."""
    stem = PurePosixPath(file_path.replace("\\", "/")).stem.replace("_", " ").replace("-", " ").strip()
    title = stem or "base"

    parsed: Any = None
    try:
        parsed = yaml.safe_load(text)
    except yaml.YAMLError:
        parsed = None

    if not isinstance(parsed, dict):
        content = f"# {title}"
        return content, content

    view_names: list[str] = []
    filter_literals: list[str] = []

    if "filters" in parsed:
        _collect_filter_literals(parsed.get("filters"), filter_literals)

    views = parsed.get("views")
    if isinstance(views, list):
        for view in views:
            if not isinstance(view, dict):
                continue
            name = view.get("name")
            if isinstance(name, str):
                name_clean = name.strip()
                if name_clean and name_clean.casefold() not in _GENERIC_VIEW_NAMES:
                    view_names.append(name_clean)
            if "filters" in view:
                _collect_filter_literals(view.get("filters"), filter_literals)

    view_names = _dedupe(view_names)
    filter_literals = _dedupe(filter_literals)

    lines = [f"# {title}"]
    if view_names:
        lines.append("Views: " + ", ".join(view_names))
    if filter_literals:
        lines.append("Filters: " + ", ".join(filter_literals))

    content = "\n".join(lines).strip()
    return content, content
