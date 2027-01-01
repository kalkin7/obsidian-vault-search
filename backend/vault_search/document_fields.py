from __future__ import annotations

import json
import logging
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import PurePosixPath
from typing import Any

import yaml

from .tokenizer import tokenize

LOGGER = logging.getLogger(__name__)
INLINE_TAG_RE = re.compile(r"(?<![\w/])#([^\s#]+)", re.UNICODE)
MACHINERY_KEYS = {"cssclass", "cssclasses", "icon", "banner", "banner_y", "position"}
PROPERTY_FILE_LIMIT = 12_000
PROPERTY_VALUE_LIMIT = 2_000
PROPERTY_MAX_DEPTH = 5
METADATA_FIELD_LIMIT = 12_000
METADATA_ITEM_LIMIT = 256


@dataclass(frozen=True, slots=True)
class FileFields:
    basename: list[str]
    directory: list[str]
    aliases: list[str]
    tags: list[str]
    properties: list[str]


@dataclass(frozen=True, slots=True)
class FileNavMeta:
    stem_norm: str
    title_norm: str
    aliases: list[str]
    properties: dict[str, list[str]]
    tags: list[str] = field(default_factory=list)
    dates: dict[str, str] = field(default_factory=dict)
    numeric_props: dict[str, list[float]] = field(default_factory=dict)


_NAV_STRIP_RE = re.compile(r"[\s_\-]+")
_ISO_DATE_PREFIX_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$")
_CLEAN_NUM_RE = re.compile(r"^-?\d+(?:\.\d+)?$")


def _extract_iso_date(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, date):
        return value.strftime("%Y-%m-%d")
    if isinstance(value, str):
        m = _ISO_DATE_PREFIX_RE.match(value.strip())
        if m:
            return m.group(1)
    return None


def _extract_number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        cleaned = value.strip().replace(",", "")
        if _CLEAN_NUM_RE.match(cleaned):
            try:
                return float(cleaned)
            except ValueError:
                return None
    return None


def normalize_nav_key(text: str) -> str:
    """Normalize text for exact/unspaced navigation matching (NFC, casefold, no separators)."""
    if not text:
        return ""
    return _NAV_STRIP_RE.sub("", unicodedata.normalize("NFC", str(text)).casefold())


def extract_file_nav_meta(file_path: str, text: str) -> FileNavMeta:
    """Extract normalized exact-match metadata (stem, title, aliases, key:value properties)."""
    path = PurePosixPath(file_path)
    stem_norm = normalize_nav_key(path.stem)
    metadata, _body = _frontmatter(file_path, text)

    title_raw = ""
    raw_aliases: list[str] = []
    raw_tags: list[str] = []
    props: dict[str, list[str]] = {}
    dates: dict[str, str] = {}
    num_props: dict[str, list[float]] = {}

    for raw_key, raw_value in metadata.items():
        key_str = str(raw_key)
        lowered = key_str.casefold()
        if lowered in MACHINERY_KEYS:
            continue
        if lowered in {"title", "name"} and not title_raw:
            vals = _scalar_values(raw_value)
            if vals:
                title_raw = vals[0]
        if lowered in {"alias", "aliases"}:
            raw_aliases.extend(_scalar_values(raw_value))
        if lowered in {"tag", "tags"}:
            raw_tags.extend(_scalar_values(raw_value))
        k_norm = normalize_nav_key(key_str)
        if not k_norm:
            continue
        iso_date = _extract_iso_date(raw_value)
        if iso_date and lowered not in dates:
            dates[lowered] = iso_date
        norm_vals: list[str] = []
        seen_vals: set[str] = set()
        raw_items = raw_value if isinstance(raw_value, list) else [raw_value]
        for item in raw_items:
            num_val = _extract_number(item)
            if num_val is not None:
                bucket = num_props.setdefault(k_norm, [])
                if len(bucket) < 32 and num_val not in bucket:
                    bucket.append(num_val)
            if isinstance(item, (date, datetime)):
                item_str = item.strftime("%Y-%m-%d")
                v_norm = normalize_nav_key(item_str)
                if v_norm and v_norm not in seen_vals:
                    seen_vals.add(v_norm)
                    norm_vals.append(v_norm)
        for val in _scalar_values(raw_value):
            v_norm = normalize_nav_key(val)
            if v_norm and v_norm not in seen_vals:
                seen_vals.add(v_norm)
                norm_vals.append(v_norm)
                if len(norm_vals) >= 32:
                    break
        if norm_vals:
            existing = props.setdefault(k_norm, [])
            for nv in norm_vals:
                if nv not in existing and len(existing) < 32:
                    existing.append(nv)

    raw_tags.extend(match.group(1) for match in INLINE_TAG_RE.finditer(_body))
    tags_norm: list[str] = []
    seen_tags: set[str] = set()
    for t in _bounded_dedupe(value.lstrip("#") for value in raw_tags if value.lstrip("#")):
        t_low = t.casefold()
        if t_low and t_low not in seen_tags:
            seen_tags.add(t_low)
            tags_norm.append(t_low)

    aliases_norm: list[str] = []
    seen_alias: set[str] = set()
    for a in _bounded_dedupe(raw_aliases):
        a_norm = normalize_nav_key(a)
        if a_norm and a_norm not in seen_alias:
            seen_alias.add(a_norm)
            aliases_norm.append(a_norm)

    return FileNavMeta(
        stem_norm=stem_norm,
        title_norm=normalize_nav_key(title_raw),
        aliases=aliases_norm,
        properties=props,
        tags=tags_norm,
        dates=dates,
        numeric_props=num_props,
    )


def extract_file_fields(file_path: str, text: str, kiwi: Any) -> FileFields:
    path = PurePosixPath(file_path)
    basename = path.stem.replace("_", " ").replace("-", " ")
    directory = " ".join(
        part.replace("_", " ").replace("-", " ") for part in path.parent.parts)
    metadata, body = _frontmatter(file_path, text)
    aliases: list[str] = []
    tags: list[str] = []
    for key, value in metadata.items():
        lowered = str(key).casefold()
        if lowered in {"alias", "aliases"}:
            aliases.extend(_scalar_values(value))
        if lowered in {"tag", "tags"}:
            tags.extend(_scalar_values(value))
    tags.extend(match.group(1) for match in INLINE_TAG_RE.finditer(body))
    aliases = _bounded_dedupe(aliases)
    tags = _bounded_dedupe(value.lstrip("#") for value in tags if value.lstrip("#"))
    properties = _property_text(metadata)
    return FileFields(
        tokenize(basename, kiwi),
        tokenize(directory, kiwi),
        tokenize(" ".join(aliases), kiwi),
        tokenize(" ".join(tags), kiwi),
        tokenize(properties, kiwi),
    )


def heading_tokens(heading_path: tuple[str, ...], kiwi: Any) -> list[str]:
    return tokenize(" ".join(heading_path), kiwi)


def _frontmatter(file_path: str, text: str) -> tuple[dict[Any, Any], str]:
    lines = text.removeprefix("\ufeff").splitlines(keepends=True)
    if not lines or lines[0].strip() != "---":
        return {}, text
    end = next((index for index, line in enumerate(lines[1:], 1)
                if line.strip() in {"---", "..."}), None)
    if end is None:
        return {}, text
    try:
        loaded = yaml.safe_load("".join(lines[1:end]))
    except yaml.YAMLError:
        LOGGER.warning("Could not parse YAML frontmatter: %s", file_path)
        return {}, "".join(lines[end + 1:])
    return (loaded if isinstance(loaded, dict) else {}), "".join(lines[end + 1:])


def _scalar_values(value: Any) -> list[str]:
    values = value if isinstance(value, list) else [value]
    return [str(item)[:PROPERTY_VALUE_LIMIT] for item in values
            if isinstance(item, (str, int, float, bool))]


def _bounded_dedupe(values: Any) -> list[str]:
    result: list[str] = []
    seen: set[str] = set()
    total = 0
    for value in values:
        text = str(value).strip()[:PROPERTY_VALUE_LIMIT]
        folded = text.casefold()
        if text and folded not in seen:
            added = len(text) + int(bool(result))
            if len(result) >= METADATA_ITEM_LIMIT or total + added > METADATA_FIELD_LIMIT:
                break
            seen.add(folded)
            result.append(text)
            total += added
    return result


def _property_text(metadata: dict[Any, Any]) -> str:
    parts: list[str] = []
    seen: set[int] = set()

    def visit(key: str, value: Any, depth: int) -> None:
        if depth > PROPERTY_MAX_DEPTH or sum(len(part) + 1 for part in parts) >= PROPERTY_FILE_LIMIT:
            return
        if key.casefold() in MACHINERY_KEYS:
            return
        if isinstance(value, (dict, list)):
            identity = id(value)
            if identity in seen:
                return
            seen.add(identity)
            if depth >= PROPERTY_MAX_DEPTH:
                return
        if isinstance(value, dict):
            for child_key, child_value in value.items():
                child = str(child_key)
                if child.casefold() in MACHINERY_KEYS:
                    continue
                parts.append(child[:PROPERTY_VALUE_LIMIT])
                visit(child, child_value, depth + 1)
        elif isinstance(value, list):
            for item in value:
                visit(key, item, depth + 1)
        elif isinstance(value, (str, int, float, bool)):
            parts.append(str(value)[:PROPERTY_VALUE_LIMIT])

    for raw_key, raw_value in metadata.items():
        key = str(raw_key)
        if key.casefold() in MACHINERY_KEYS:
            continue
        parts.append(key[:PROPERTY_VALUE_LIMIT])
        visit(key, raw_value, 1)
    return " ".join(parts)[:PROPERTY_FILE_LIMIT]
