from __future__ import annotations

import fnmatch
import os
import re
from pathlib import Path, PurePosixPath

_REGEX_PATTERN_RE = re.compile(r"^/(.+)/([gimsuy]*)$")
_BROAD_MD_PATTERNS = frozenset({"**/*.md", "*.md", "**", "**/*"})


def is_regex_pattern(pattern: str) -> bool:
    """Return True iff `pattern` is an Obsidian `/regex/flags` ignore filter."""
    return _REGEX_PATTERN_RE.match(pattern.strip()) is not None


def normalize_scope_pattern(value: str) -> str:
    """Normalize a scope glob while preserving Obsidian `/regex/flags` backslashes verbatim."""
    stripped = str(value).strip()
    if not stripped:
        return ""
    if is_regex_pattern(stripped):
        return stripped
    return stripped.replace("\\", "/")


def normalize_relative(path: str) -> str:
    raw = str(path).replace("\\", "/").strip("/")
    parts = PurePosixPath(raw).parts
    if not raw or any(part in {"", ".", ".."} for part in parts):
        raise ValueError(f"Invalid vault-relative path: {path!r}")
    return "/".join(parts)


def glob_match(path: str, pattern: str) -> bool:
    path = path.replace("\\", "/").strip("/")
    raw_pattern = pattern.strip()
    if not raw_pattern:
        return False
    regex_match = _REGEX_PATTERN_RE.match(raw_pattern)
    if regex_match:
        expr, raw_flags = regex_match.group(1), regex_match.group(2)
        flags = re.IGNORECASE if ("i" in raw_flags or os.name == "nt") else 0
        try:
            return re.search(expr, path, flags) is not None
        except re.error:
            return False
    pattern = raw_pattern.replace("\\", "/").strip("/")
    if not pattern:
        return False
    if os.name == "nt":
        path = path.lower()
        pattern = pattern.lower()
    if fnmatch.fnmatchcase(path, pattern):
        return True
    if pattern.startswith("**/") and fnmatch.fnmatchcase(path, pattern[3:]):
        return True
    if pattern.endswith("/**"):
        root = pattern[:-3].rstrip("/")
        return path == root or path.startswith(root + "/")
    return False


def matches_scope_globs(
    path: str, include_globs: list[str], exclude_globs: list[str]
) -> bool:
    rel = path.replace("\\", "/").strip("/")
    included = (
        any(glob_match(rel, pattern) for pattern in include_globs)
        if include_globs
        else True
    )
    excluded = any(glob_match(rel, pattern) for pattern in exclude_globs)
    return included and not excluded


def is_in_scope(
    path: str,
    include_globs: list[str],
    exclude_globs: list[str],
    index_bases: bool = False,
) -> bool:
    rel = normalize_relative(path)
    lower = rel.lower()
    if lower.endswith(".base"):
        if not index_bases:
            return False
        if any(glob_match(rel, pattern) for pattern in exclude_globs):
            return False
        if not include_globs:
            return True
        if any(p.replace("\\", "/").strip("/") in _BROAD_MD_PATTERNS for p in include_globs):
            return True
        for pattern in include_globs:
            if glob_match(rel, pattern):
                return True
            norm_pat = pattern.replace("\\", "/").strip("/")
            if norm_pat.lower().endswith(".md"):
                base_pat = norm_pat[:-3] + ".base"
                if glob_match(rel, base_pat) or (
                    "/**/" in base_pat and glob_match(rel, base_pat.replace("/**/", "/"))
                ):
                    return True
        return False
    if not lower.endswith(".md"):
        return False
    return bool(include_globs) and matches_scope_globs(rel, include_globs, exclude_globs)


def iter_vault_files(
    vault: Path,
    include_globs: list[str],
    exclude_globs: list[str],
    index_bases: bool = False,
) -> list[str]:
    vault_resolved = vault.resolve()
    files: list[str] = []
    patterns = ("*.md", "*.base") if index_bases else ("*.md",)
    for glob_pat in patterns:
        for file in vault.rglob(glob_pat):
            if not file.is_file():
                continue
            try:
                rel = file.relative_to(vault).as_posix()
                resolved = file.resolve()
                resolved_rel = resolved.relative_to(vault_resolved).as_posix()
            except (ValueError, OSError):
                continue
            if is_in_scope(
                rel, include_globs, exclude_globs, index_bases=index_bases
            ) and is_in_scope(
                resolved_rel, include_globs, exclude_globs, index_bases=index_bases
            ):
                files.append(rel)
    return sorted(files)


def resolve_inside_vault(vault: Path, relative: str) -> Path:
    rel = normalize_relative(relative)
    resolved_vault = vault.resolve()
    target = (resolved_vault / Path(*PurePosixPath(rel).parts)).resolve()
    try:
        target.relative_to(resolved_vault)
    except ValueError as exc:
        raise ValueError(f"Path escapes vault: {relative}") from exc
    return target
