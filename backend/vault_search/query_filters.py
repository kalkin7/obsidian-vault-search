from __future__ import annotations

import calendar
import fnmatch
import re
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import datetime, timezone

from .document_fields import normalize_nav_key

# Match bracketed numeric property filters first: [key>=10], [key<5], [key=3]
_BRACKET_NUM_RE = re.compile(
    r"\[([0-9A-Za-z가-힣_-]+)\s*(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)\]"
)
# Match bracketed text property filters: [key:value] or [key:"exact value"]
_BRACKET_TEXT_RE = re.compile(
    r"\[([0-9A-Za-z가-힣_-]+)\s*:\s*(?:\"([^\"]+)\"|'([^']+)'|([^\]]+))\]"
)
# Match explicit path: filter (quoted or unquoted)
_PATH_RE = re.compile(
    r"(?:^|(?<=\s))path:(?:\"([^\"]+)\"|'([^']+)'|([^\s]+))",
    re.IGNORECASE,
)
# Match explicit tag: filter (quoted or unquoted)
_TAG_KV_RE = re.compile(
    r"(?:^|(?<=\s))tag:(?:\"([^\"]+)\"|'([^']+)'|([^\s]+))",
    re.IGNORECASE,
)
# Match inline #tag filter (never matches bare '#' or mid-word '#')
_HASH_TAG_RE = re.compile(
    r"(?:^|(?<=\s))#([A-Za-z가-힣_][A-Za-z0-9가-힣_/-]*)"
)
# Match after:/before: date bounds (YYYY, YYYY-MM, YYYY-MM-DD)
_DATE_BOUND_RE = re.compile(
    r"(?:^|(?<=\s))(after|before):(\d{4}(?:-\d{2}(?:-\d{2})?)?)",
    re.IGNORECASE,
)
# Match note-level negation -term or -"phrase" (only after start/whitespace; ignores mid-word hyphens)
_NEGATION_RE = re.compile(
    r"(?:^|(?<=\s))-(?:\"([^\"]+)\"|'([^']+)'|([^\s]{2,}))"
)


@dataclass(frozen=True, slots=True)
class ParsedQueryFilters:
    residual_query: str
    tags: tuple[str, ...] = ()
    paths: tuple[str, ...] = ()
    prop_text: tuple[tuple[str, str, bool], ...] = ()
    prop_numeric: tuple[tuple[str, str, float], ...] = ()
    after_date: str | None = None
    before_date: str | None = None
    negated_terms: tuple[str, ...] = ()

    @property
    def has_filters(self) -> bool:
        return bool(
            self.tags
            or self.paths
            or self.prop_text
            or self.prop_numeric
            or self.after_date
            or self.before_date
            or self.negated_terms
        )


def _normalize_date_bound(raw: str, *, is_after: bool) -> str | None:
    parts = raw.split("-")
    try:
        year = int(parts[0])
        if year < 1900 or year > 2200:
            return None
        if len(parts) == 1:
            return f"{year:04d}-01-01" if is_after else f"{year:04d}-12-31"
        month = int(parts[1])
        if month < 1 or month > 12:
            return None
        if len(parts) == 2:
            last_day = calendar.monthrange(year, month)[1]
            return f"{year:04d}-{month:02d}-01" if is_after else f"{year:04d}-{month:02d}-{last_day:02d}"
        day = int(parts[2])
        last_day = calendar.monthrange(year, month)[1]
        if day < 1 or day > last_day:
            return None
        return f"{year:04d}-{month:02d}-{day:02d}"
    except (ValueError, IndexError):
        return None


def _strip_spans(text: str, spans: list[tuple[int, int]]) -> str:
    if not spans:
        return text
    merged: list[tuple[int, int]] = []
    for start, end in sorted(spans):
        if merged and start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    out: list[str] = []
    cursor = 0
    for start, end in merged:
        out.append(text[cursor:start])
        out.append(" ")
        cursor = end
    out.append(text[cursor:])
    return re.sub(r"\s+", " ", "".join(out)).strip()


def parse_inline_filters(query: str) -> ParsedQueryFilters:
    """Parse explicit inline search filters without disturbing unbracketed `key:value` nav queries."""
    raw = query or ""
    spans: list[tuple[int, int]] = []
    tags: list[str] = []
    paths: list[str] = []
    prop_text: list[tuple[str, str, bool]] = []
    prop_numeric: list[tuple[str, str, float]] = []
    after_date: str | None = None
    before_date: str | None = None
    negated_terms: list[str] = []

    # 1. Bracketed numeric properties
    for m in _BRACKET_NUM_RE.finditer(raw):
        k = normalize_nav_key(m.group(1))
        op = m.group(2)
        try:
            num = float(m.group(3))
        except ValueError:
            continue
        if k:
            prop_numeric.append((k, op, num))
            spans.append(m.span())

    # 2. Bracketed text properties (skip ranges already claimed by numeric regex)
    def _overlaps(start: int, end: int) -> bool:
        return any(not (end <= s or start >= e) for s, e in spans)

    for m in _BRACKET_TEXT_RE.finditer(raw):
        if _overlaps(*m.span()):
            continue
        k = normalize_nav_key(m.group(1))
        quoted = m.group(2) is not None or m.group(3) is not None
        val_raw = m.group(2) if m.group(2) is not None else (
            m.group(3) if m.group(3) is not None else (m.group(4) or "")
        )
        v = normalize_nav_key(val_raw.strip())
        if k and v:
            prop_text.append((k, v, quoted))
            spans.append(m.span())

    # 3. path: filter
    for m in _PATH_RE.finditer(raw):
        if _overlaps(*m.span()):
            continue
        val = (m.group(1) or m.group(2) or m.group(3) or "").strip().replace("\\", "/").strip("/")
        if val:
            paths.append(val.casefold())
            spans.append(m.span())

    # 4. tag: filter
    for m in _TAG_KV_RE.finditer(raw):
        if _overlaps(*m.span()):
            continue
        val = (m.group(1) or m.group(2) or m.group(3) or "").strip().lstrip("#").casefold()
        if val:
            tags.append(val)
            spans.append(m.span())

    # 5. #tag filter
    for m in _HASH_TAG_RE.finditer(raw):
        if _overlaps(*m.span()):
            continue
        val = m.group(1).strip().lstrip("#").casefold()
        if val:
            tags.append(val)
            spans.append(m.span())

    # 6. after:/before: date bounds
    for m in _DATE_BOUND_RE.finditer(raw):
        if _overlaps(*m.span()):
            continue
        kind = m.group(1).casefold()
        norm_d = _normalize_date_bound(m.group(2), is_after=(kind == "after"))
        if norm_d:
            if kind == "after":
                after_date = max(after_date, norm_d) if after_date else norm_d
            else:
                before_date = min(before_date, norm_d) if before_date else norm_d
            spans.append(m.span())

    # 7. -term / -"phrase" negation
    for m in _NEGATION_RE.finditer(raw):
        if _overlaps(*m.span()):
            continue
        val = (m.group(1) or m.group(2) or m.group(3) or "").strip().casefold()
        # Ignore bare dashes or numeric-only negative tokens
        if val and not re.fullmatch(r"[-_]+", val):
            negated_terms.append(val)
            spans.append(m.span())

    residual = _strip_spans(raw, spans)
    return ParsedQueryFilters(
        residual_query=residual,
        tags=tuple(dict.fromkeys(tags)),
        paths=tuple(dict.fromkeys(paths)),
        prop_text=tuple(dict.fromkeys(prop_text)),
        prop_numeric=tuple(dict.fromkeys(prop_numeric)),
        after_date=after_date,
        before_date=before_date,
        negated_terms=tuple(dict.fromkeys(negated_terms)),
    )


def _match_path_filter(file_path_lower: str, pattern: str) -> bool:
    if "*" in pattern or "?" in pattern:
        if fnmatch.fnmatchcase(file_path_lower, pattern):
            return True
        if pattern.startswith("**/") and fnmatch.fnmatchcase(file_path_lower, pattern[3:]):
            return True
        return False
    return pattern in file_path_lower


def _pick_effective_date(dates: Mapping[str, str], modified_ns: int) -> str | None:
    for preferred in ("date", "created", "updated", "modified"):
        val = dates.get(preferred)
        if val and len(val) >= 10:
            return val[:10]
    if dates:
        first_valid = next((v[:10] for v in dates.values() if v and len(v) >= 10), None)
        if first_valid:
            return first_valid
    if modified_ns > 0:
        return datetime.fromtimestamp(modified_ns / 1e9, tz=timezone.utc).strftime("%Y-%m-%d")
    return None


def _compare_numeric(values: Iterable[float], op: str, target: float) -> bool:
    for val in values:
        if op == ">" and val > target:
            return True
        if op == ">=" and val >= target:
            return True
        if op == "<" and val < target:
            return True
        if op == "<=" and val <= target:
            return True
        if op == "=" and abs(val - target) < 1e-9:
            return True
    return False


def matches_file_filters(
    filters: ParsedQueryFilters,
    *,
    file_path: str,
    tags: Iterable[str],
    props: Mapping[str, Iterable[str]],
    num_props: Mapping[str, Iterable[float]],
    dates: Mapping[str, str],
    modified_ns: int,
) -> bool:
    """Return True iff the file metadata satisfies all structured filters (excluding body negation)."""
    fp_lower = file_path.replace("\\", "/").casefold()
    if filters.paths:
        if not all(_match_path_filter(fp_lower, p) for p in filters.paths):
            return False

    if filters.tags:
        file_tags = [str(t).lstrip("#").casefold() for t in tags if t]
        for req_tag in filters.tags:
            if not any(ft == req_tag or ft.startswith(req_tag + "/") for ft in file_tags):
                return False

    if filters.prop_text:
        for k_norm, v_norm, exact in filters.prop_text:
            vals = props.get(k_norm)
            if not vals:
                return False
            if exact:
                if not any(v == v_norm for v in vals):
                    return False
            else:
                if not any(v_norm in v for v in vals):
                    return False

    if filters.prop_numeric:
        for k_norm, op, target in filters.prop_numeric:
            vals = num_props.get(k_norm)
            if not vals or not _compare_numeric(vals, op, target):
                return False

    if filters.after_date or filters.before_date:
        doc_date = _pick_effective_date(dates, modified_ns)
        if not doc_date:
            return False
        if filters.after_date and doc_date < filters.after_date:
            return False
        if filters.before_date and doc_date > filters.before_date:
            return False

    return True
