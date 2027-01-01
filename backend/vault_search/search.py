from __future__ import annotations

import json
import math
import random
import re
import sqlite3
import time
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from typing import Any

import numpy as np

from .config import SearchConfig
from .document_fields import normalize_nav_key
from .index_metadata import validate_index_files
from .model_manager import ModelManager
from .query_filters import matches_file_filters, parse_inline_filters
from .synonyms import build_synonym_map, expand_query_with_synonyms
from .tokenizer import tokenize
from .wiki_expansion import expand_wiki_sources


@dataclass(frozen=True, slots=True)
class _NavMetaRow:
    file_path: str
    stem_norm: str
    title_norm: str
    aliases: tuple[str, ...]
    props: dict[str, tuple[str, ...]]
    tags: tuple[str, ...]
    dates: dict[str, str]
    num_props: dict[str, tuple[float, ...]]
    modified_ns: int

FILE_FIELD_WEIGHTS = (10.0, 7.0, 8.0, 3.0, 2.0)

# Structured key:value query clause (supports Korean keys, hyphenated IDs, quoted values)
_FIELD_CLAUSE_RE = re.compile(
    r"([0-9A-Za-z가-힣_-]+)\s*:\s*(?:\"([^\"]+)\"|'([^']+)'|([^\s]+))"
)

# BM25F unified lexical parameters (field weights + length normalization)
_BM25F_K1 = 1.2
_BM25F_RRF_WEIGHT = 2.0
_BM25F_FIELD_WEIGHTS: dict[str, float] = {
    "basename": 5.5,
    "alias": 5.0,
    "heading": 3.0,
    "property": 2.5,
    "directory": 1.2,
    "tag": 1.2,
    "body": 1.0,
}
_BM25F_FIELD_B: dict[str, float] = {
    "basename": 0.4,
    "alias": 0.4,
    "heading": 0.5,
    "property": 0.3,
    "directory": 0.5,
    "tag": 0.3,
    "body": 0.75,
}

# Navigation exact-match RRF boost (high precision: exact title, alias, or key:value property)
_NAV_RRF_WEIGHT = 4.0
_NAV_EXACT_SCORE_BONUS = 0.08
_NAV_PROPERTY_EXACT_BONUS = 0.06
_NAV_FUZZY_EXACT_BONUS = 0.045
_NAV_SUBSTRING_BONUS = 0.025
_NAV_PROPERTY_PARTIAL_BONUS = 0.03

# Paragraph-level co-occurrence rerank signal (helps dense unique_fact paragraphs)
_PARA_RERANK_TOP_N = 40
_PARA_COOCCUR_MIN_TOKENS = 4
_PARA_COOCCUR_MIN_RATIO = 0.85
_PARA_COOCCUR_MAX_BONUS = 0.008

# Corpus background z-score calibration (suppresses low-z vector-only noise tails)
_VECTOR_BG_SAMPLE_KEYS = 256
_VECTOR_BG_SAMPLE_PAIRS = 1000
_VECTOR_BG_MIN_PAIRS = 20
_VECTOR_NOISE_Z_THRESHOLD = 1.0

# Opt-in recency boost (eps, half_life_days)
_RECENCY_PARAMS: dict[str, tuple[float, float]] = {
    "default": (0.04, 180.0),
    "high": (0.10, 90.0),
}

_DISPLAY_CHUNK_POOL_TOP_N = 50
_SNIPPET_MAX_CHARS = 240
_MARKDOWN_NOISE_RE = re.compile(r"^\s*(?:#{1,6}\s+|[-*+]\s+\[[ xX]\]\s*|[-*+]\s+|\d+[.)]\s+|>\s*)")


def _pick_display_chunk(
    selected_cid: int,
    file_path: str,
    pool_by_file: Mapping[str, list[int]],
    rows: Mapping[int, tuple[str, str, Any, int]],
    query_tokens: list[str],
) -> int:
    """Choose the sibling chunk with strictly more distinct query-term hits for display only."""
    siblings = pool_by_file.get(file_path)
    if not siblings or len(siblings) < 2:
        return selected_cid
    q_unique = [t.casefold() for t in dict.fromkeys(query_tokens) if len(t) >= 2]
    if not q_unique:
        return selected_cid

    def _hit_count(cid: int) -> int:
        row = rows.get(cid)
        if row is None:
            return 0
        _fp, body, heading_path, _sl = row
        heading_text = " ".join(str(h) for h in heading_path) if heading_path else ""
        haystack = f"{heading_text}\n{body}".casefold()
        return sum(1 for tok in q_unique if tok in haystack)

    best_cid = selected_cid
    best_hits = _hit_count(selected_cid)
    for sib_cid in siblings:
        if sib_cid == selected_cid:
            continue
        hits = _hit_count(sib_cid)
        if hits > best_hits:
            best_hits = hits
            best_cid = sib_cid
    return best_cid


def _select_semantic_snippet(
    content: str, query_tokens: list[str], max_chars: int = _SNIPPET_MAX_CHARS
) -> str:
    """Pick the most relevant sentence/line window for lexical or pure-semantic hits."""
    raw = (content or "").strip()
    if not raw:
        return ""
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    if not lines:
        return ""
    cleaned_lines = [
        _MARKDOWN_NOISE_RE.sub("", ln).strip() for ln in lines
    ]
    candidates = [ln for ln in cleaned_lines if ln] or lines
    q_unique = [t.casefold() for t in dict.fromkeys(query_tokens) if len(t) >= 2]

    if q_unique:
        best_idx = -1
        best_score = 0
        for idx, line in enumerate(candidates):
            low = line.casefold()
            hits = sum(1 for tok in q_unique if tok in low)
            if hits > best_score:
                best_score = hits
                best_idx = idx
        if best_idx >= 0:
            window = candidates[best_idx]
            if len(window) < max_chars // 2 and best_idx + 1 < len(candidates):
                window = f"{window} {candidates[best_idx + 1]}"
            return window[:max_chars].strip()

    # Pure semantic match (zero lexical token overlap): select cleanest substantive lines
    substantive = [
        ln for ln in candidates
        if len(ln) >= 12 and not re.fullmatch(r"[\|\-\s:=]+", ln)
    ]
    chosen = substantive if substantive else candidates
    joined = " ".join(chosen[:3])
    return re.sub(r"\s+", " ", joined)[:max_chars].strip()


def _compute_open_line(
    start_line: int,
    *,
    is_nav_match: bool,
    has_lexical_body_or_heading: bool,
    has_file_match: bool,
    bm25_rank: int,
    file_rank: int,
) -> int:
    """Open whole-note/file-level matches at line 1; jump to start_line when a section leads."""
    safe_line = max(1, int(start_line or 1))
    if safe_line <= 3:
        return 1
    if is_nav_match:
        return 1
    if has_file_match and not has_lexical_body_or_heading:
        return 1
    if has_file_match and file_rank == 1 and (bm25_rank < 0 or bm25_rank > 5):
        return 1
    return safe_line


def _best_paragraph_coverage(content: str, query_tokens: list[str]) -> float:
    """Return max fraction of distinct query tokens co-occurring in a single paragraph."""
    unique_tokens = [t for t in dict.fromkeys(query_tokens) if len(t) >= 2]
    if len(unique_tokens) < _PARA_COOCCUR_MIN_TOKENS or not content:
        return 0.0
    paragraphs = [p.strip().casefold() for p in re.split(r"\r?\n\s*\r?\n", content) if p.strip()]
    if not paragraphs:
        return 0.0
    best_hits = 0
    for para in paragraphs:
        hits = sum(1 for tok in unique_tokens if tok in para)
        if hits > best_hits:
            best_hits = hits
    return best_hits / len(unique_tokens)


def _is_edit_distance_one(a: str, b: str) -> bool:
    """Return True iff Levenshtein distance between `a` and `b` is exactly 1."""
    la, lb = len(a), len(b)
    if abs(la - lb) > 1 or a == b:
        return False
    if la == lb:
        diffs = 0
        for ca, cb in zip(a, b):
            if ca != cb:
                diffs += 1
                if diffs > 1:
                    return False
        return diffs == 1
    short, long = (a, b) if la < lb else (b, a)
    i = j = diffs = 0
    while i < len(short) and j < len(long):
        if short[i] == long[j]:
            i += 1
            j += 1
        else:
            diffs += 1
            j += 1
            if diffs > 1:
                return False
    return True


def parse_query_field_clauses(query: str) -> list[tuple[str, str]]:
    """Extract normalized `(key, value)` pairs from `key:value` query expressions."""
    clauses: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()

    def _add(raw_k: str, raw_v: str) -> None:
        k = normalize_nav_key(raw_k)
        v = normalize_nav_key(raw_v)
        if k and v and (k, v) not in seen:
            seen.add((k, v))
            clauses.append((k, v))

    stripped = query.strip()
    if ":" not in stripped:
        return []
    # Full single-colon form handles multi-word Korean property values (e.g. `업체: 가람 산업`)
    if stripped.count(":") == 1:
        left, right = stripped.split(":", 1)
        left = left.strip()
        right = right.strip().strip("\"'")
        if left and right and len(left) <= 32 and " " not in left:
            _add(left, right)
    for match in _FIELD_CLAUSE_RE.finditer(stripped):
        val = match.group(2) or match.group(3) or match.group(4) or ""
        _add(match.group(1), val)
    return clauses


def _has_sqlite_table(connection: sqlite3.Connection, table_name: str) -> bool:
    row = connection.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table_name,)
    ).fetchone()
    return row is not None


def weighted_rrf(
    channels: list[tuple[str, list[int], float]],
    k: int,
) -> tuple[list[tuple[int, float]], dict[int, set[str]]]:
    """Merge independent candidate channels with weighted reciprocal rank fusion.

    Each channel is ``(name, ranked_ids, weight)``. Within a channel only the
    first occurrence of a chunk ID contributes. Contribution is
    ``weight / (k + rank)`` with rank starting at 1. The result is sorted by
    score descending, then chunk ID ascending. Sources records which channels
    contributed to each chunk.
    """
    scores: dict[int, float] = {}
    sources: dict[int, set[str]] = defaultdict(set)
    for name, ranked_ids, weight in channels:
        seen: set[int] = set()
        rank = 0
        for chunk_id in ranked_ids:
            if chunk_id in seen:
                continue
            seen.add(chunk_id)
            rank += 1
            scores[chunk_id] = scores.get(chunk_id, 0.0) + weight / (k + rank)
            sources[chunk_id].add(name)
    ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    return ranked, dict(sources)


def select_diverse(
    ranked: list[tuple[int, float]],
    rows: Mapping[int, tuple[str, str, Any, int]],
    top_k: int,
    max_chunks_per_file: int,
) -> list[tuple[int, float]]:
    """Select top chunks while capping how many results one file can occupy."""
    selected: list[tuple[int, float]] = []
    file_counts: dict[str, int] = defaultdict(int)
    for chunk_id, score in ranked:
        row = rows.get(chunk_id)
        if row is None:
            continue
        file_path = row[0]
        if file_counts[file_path] >= max_chunks_per_file:
            continue
        selected.append((chunk_id, score))
        file_counts[file_path] += 1
        if len(selected) >= top_k:
            break
    return selected


def _fts_expression(
    tokens: list[str],
    match_mode: str,
    prefix_last: bool = False,
) -> str:
    if not tokens:
        return ""
    if match_mode not in {"any", "all", "phrase"}:
        raise ValueError(f"Invalid match mode: {match_mode}")
    escaped = [token.replace('"', '""') for token in tokens]
    if match_mode == "phrase":
        return f'"{" ".join(escaped)}"'
    terms = [f'"{token}"' for token in escaped]
    if prefix_last:
        terms[-1] += "*"
    return (" OR " if match_mode == "any" else " AND ").join(terms)


class SearchEngine:
    def __init__(self, config: SearchConfig, model: ModelManager, kiwi: Any):
        self.config = config
        self.model = model
        self.kiwi = kiwi
        self._nav_cache_key: tuple[str, int, int] | None = None
        self._nav_cache_rows: list[_NavMetaRow] = []
        self._avg_stats_key: tuple[str, int, int] | None = None
        self._avg_stats: tuple[int, float, float, float, float, float, float, float] | None = None
        self._vocab_cache_key: tuple[str, int, int] | None = None
        self._vocab_cache: tuple[str, ...] = ()
        self._vec_bg_cache_key: tuple[str, int, int] | None = None
        self._vec_bg_stats: tuple[float, float] | None = None
        self._syn_cache_key: tuple[str, int, int] | None = None
        self._syn_cache_map: dict[str, tuple[str, ...]] = {}

    def search(
        self,
        query: str,
        top_k: int | None = None,
        verbose: bool = False,
        match_mode: str = "any",
        intent: str | None = None,
    ) -> list[dict[str, Any]]:
        return self._run_search(query, top_k, verbose, match_mode, intent).results

    def search_detailed(
        self,
        query: str,
        top_k: int | None = None,
        verbose: bool = False,
        match_mode: str = "any",
        intent: str | None = None,
    ) -> SearchOutcome:
        return self._run_search(query, top_k, verbose, match_mode, intent)

    def _run_search(
        self,
        query: str,
        top_k: int | None = None,
        verbose: bool = False,
        match_mode: str = "any",
        intent: str | None = None,
    ) -> SearchOutcome:
        if not self.config.db_path.exists() or not self.config.vector_path.exists():
            raise FileNotFoundError("Search index is missing; run rebuild_all")
        if self.model.dimension is None:
            raise RuntimeError("Embedding model dimension is unavailable")
        problems = validate_index_files(
            self.config,
            self.model.dimension,
            check_scope=False,
            effective_provider=self.model.effective_provider(),
        )
        if problems:
            raise IndexCompatibilityError(problems)

        parsed_filters = parse_inline_filters(query)
        effective_query = (
            parsed_filters.residual_query if parsed_filters.has_filters else query
        )
        requested = max(1, int(top_k or self.config.final_top_k))
        query_tokens = (
            tokenize(effective_query, self.kiwi) or effective_query.lower().split()
            if effective_query.strip()
            else []
        )
        connection = sqlite3.connect(str(self.config.db_path))
        try:
            allowed_files: set[str] | None = None
            nav_rows_for_filter: list[_NavMetaRow] = []
            if parsed_filters.has_filters:
                nav_rows_for_filter = self._load_nav_cache(connection)
                allowed_files = {
                    row.file_path
                    for row in nav_rows_for_filter
                    if matches_file_filters(
                        parsed_filters,
                        file_path=row.file_path,
                        tags=row.tags,
                        props=row.props,
                        num_props=row.num_props,
                        dates=row.dates,
                        modified_ns=row.modified_ns,
                    )
                }
                if parsed_filters.negated_terms and allowed_files:
                    allowed_files = self._apply_negated_terms(
                        connection, allowed_files, parsed_filters.negated_terms
                    )
                if not allowed_files:
                    return SearchOutcome([], 0, requested, 0)
                if not effective_query.strip():
                    return self._pure_filter_outcome(
                        connection, nav_rows_for_filter, allowed_files, requested
                    )
                connection.execute(
                    "CREATE TEMP TABLE IF NOT EXISTS _allowed_filter_files ("
                    "file_path TEXT PRIMARY KEY)"
                )
                connection.execute("DELETE FROM _allowed_filter_files")
                connection.executemany(
                    "INSERT OR IGNORE INTO _allowed_filter_files(file_path) VALUES (?)",
                    [(fp,) for fp in allowed_files],
                )

            filter_active = allowed_files is not None
            synonym_tokens: list[str] = []
            if (
                self.config.synonym_expansion
                and match_mode == "any"
                and query_tokens
            ):
                syn_map = self._load_synonym_map(connection)
                synonym_tokens = expand_query_with_synonyms(query_tokens, syn_map)
            lexical_query_tokens = (
                [*query_tokens, *synonym_tokens] if synonym_tokens else query_tokens
            )

            bm25_results = self._bm25(
                connection, lexical_query_tokens, match_mode, filter_active=filter_active
            )
            bm25_ids = [row[0] for row in bm25_results]
            effective_query_tokens = query_tokens
            if not bm25_ids and match_mode != "phrase":
                rescued_tokens = self._fuzzy_expand_tokens(connection, query_tokens)
                if rescued_tokens != query_tokens:
                    rescued_results = self._bm25(
                        connection, rescued_tokens, "any", filter_active=filter_active
                    )
                    if rescued_results:
                        bm25_results = rescued_results
                        bm25_ids = [row[0] for row in bm25_results]
                        effective_query_tokens = rescued_tokens
            bm25_rank = {chunk_id: rank for rank, chunk_id in enumerate(bm25_ids, 1)}

            heading_tokens_query = (
                [*effective_query_tokens, *synonym_tokens]
                if synonym_tokens and effective_query_tokens is query_tokens
                else effective_query_tokens
            )
            heading_results = self._heading_rows(
                connection, heading_tokens_query, match_mode, filter_active=filter_active
            )
            heading_ids = [row[0] for row in heading_results]
            heading_rank = {
                chunk_id: rank for rank, chunk_id in enumerate(heading_ids, 1)
            }

            file_rows = self._file_rows(
                connection, heading_tokens_query, match_mode, filter_active=filter_active
            )
            file_ids = _file_candidate_ids(
                connection, file_rows, [*bm25_ids, *heading_ids]
            )
            file_rank = {chunk_id: rank for rank, chunk_id in enumerate(file_ids, 1)}

            from usearch.index import Index

            vector = self.model.encode_query(effective_query)
            vector_index = Index.restore(str(self.config.vector_path))
            assert (
                vector_index is not None
            )  # restore failed -> IndexCompatibilityError above
            if allowed_files is not None:
                index_len = max(len(vector_index), 1)
                search_k = min(max(self.config.vector_top_k * 4, 400), index_len)
                matches = vector_index.search(vector, count=search_k)
                keys = matches.keys
                if getattr(keys, "ndim", 1) > 1:
                    keys = keys[0]
                distances = getattr(matches, "distances", None)
                if distances is not None and getattr(distances, "ndim", 1) > 1:
                    distances = distances[0]
                raw_key_list = [int(k) for k in keys]
                key_to_file: dict[int, str] = {}
                for start in range(0, len(raw_key_list), 400):
                    batch = raw_key_list[start : start + 400]
                    ph_k = ",".join("?" for _ in batch)
                    for r_cid, r_fp in connection.execute(
                        f"SELECT id, file_path FROM chunks WHERE id IN ({ph_k})", batch
                    ).fetchall():
                        key_to_file[int(r_cid)] = str(r_fp)
                vector_ids: list[int] = []
                vector_cos_by_id: dict[int, float] = {}
                for idx_k, raw_k in enumerate(raw_key_list):
                    if key_to_file.get(raw_k) not in allowed_files:
                        continue
                    vector_ids.append(raw_k)
                    if distances is not None:
                        cos = 1.0 - float(distances[idx_k])
                        if math.isfinite(cos):
                            vector_cos_by_id[raw_k] = cos
                    if len(vector_ids) >= self.config.vector_top_k:
                        break
                # Selective-filter fallback: score allowed chunks directly if over-fetch came up short
                if len(vector_ids) < requested and len(allowed_files) <= 250:
                    allowed_cids = [
                        int(r[0])
                        for r in connection.execute(
                            "SELECT c.id FROM chunks c "
                            "JOIN _allowed_filter_files af ON af.file_path = c.file_path "
                            "WHERE c.lexical_only = 0 LIMIT 1000"
                        ).fetchall()
                    ]
                    if allowed_cids:
                        scored_allowed: list[tuple[int, float]] = []
                        q_vec = np.asarray(vector, dtype=np.float32).reshape(-1)
                        q_norm = float(np.linalg.norm(q_vec))
                        for cid_a in allowed_cids:
                            try:
                                doc_vec = vector_index.get(cid_a)
                            except Exception:
                                continue
                            if doc_vec is None:
                                continue
                            dv = np.asarray(doc_vec, dtype=np.float32).reshape(-1)
                            if dv.shape != q_vec.shape:
                                continue
                            d_norm = float(np.linalg.norm(dv))
                            if q_norm > 0.0 and d_norm > 0.0:
                                cos = float(np.dot(q_vec, dv) / (q_norm * d_norm))
                                if math.isfinite(cos):
                                    scored_allowed.append((cid_a, cos))
                        if scored_allowed:
                            merged_cos = dict(vector_cos_by_id)
                            for cid_a, cos in scored_allowed:
                                prev = merged_cos.get(cid_a)
                                if prev is None or cos > prev:
                                    merged_cos[cid_a] = cos
                            top_allowed = sorted(
                                merged_cos.items(), key=lambda item: (-item[1], item[0])
                            )[: self.config.vector_top_k]
                            vector_ids = [cid_a for cid_a, _c in top_allowed]
                            vector_cos_by_id = {cid_a: c for cid_a, c in top_allowed}
                keys = vector_ids
            else:
                matches = vector_index.search(vector, count=self.config.vector_top_k)
                keys = matches.keys
                if getattr(keys, "ndim", 1) > 1:
                    keys = keys[0]
                distances = getattr(matches, "distances", None)
                if distances is not None and getattr(distances, "ndim", 1) > 1:
                    distances = distances[0]
                vector_ids = [int(key) for key in keys]
                vector_cos_by_id = {}
                if distances is not None:
                    for raw_key, raw_dist in zip(keys, distances):
                        cos = 1.0 - float(raw_dist)
                        if math.isfinite(cos):
                            vector_cos_by_id[int(raw_key)] = cos
            bg_stats = self._get_vector_bg_stats(connection, vector_index)

            if self.config.title_rrf_weight > 0:
                vector_ids = _coalesce_file_candidates(connection, file_ids, vector_ids)
                if vector_cos_by_id and file_ids:
                    # Keep highest cosine similarity per coalesced representative ID
                    raw_keys = [int(k) for k in keys]
                    for raw_k, coal_k in zip(raw_keys, vector_ids):
                        if raw_k in vector_cos_by_id:
                            prev = vector_cos_by_id.get(coal_k)
                            val = vector_cos_by_id[raw_k]
                            if prev is None or val > prev:
                                vector_cos_by_id[coal_k] = val
            vector_rank = {
                chunk_id: rank
                for rank, chunk_id in enumerate(dict.fromkeys(vector_ids), 1)
            }
            vector_z_by_id: dict[int, float] = {}
            if bg_stats is not None:
                bg_mean, bg_std = bg_stats
                for cid, cos in vector_cos_by_id.items():
                    vector_z_by_id[cid] = (cos - bg_mean) / bg_std

            bm25f_candidates = list(
                dict.fromkeys([*bm25_ids, *heading_ids, *file_ids, *vector_ids])
            )
            bm25f_ids = self._bm25f_rank(
                connection,
                effective_query_tokens,
                bm25f_candidates,
                synonym_tokens=synonym_tokens if effective_query_tokens is query_tokens else (),
            )
            bm25f_rank = {chunk_id: rank for rank, chunk_id in enumerate(bm25f_ids, 1)}

            channels: list[tuple[str, list[int], float]] = []
            if bm25f_ids:
                channels.append(("bm25f", bm25f_ids, _BM25F_RRF_WEIGHT))
            else:
                channels.append(("body", bm25_ids, 1.0))
                channels.append(("heading", heading_ids, 1.0))
                if self.config.title_rrf_weight > 0:
                    channels.append(("file", file_ids, self.config.title_rrf_weight))
            channels.append(("vector", vector_ids, 1.0))

            # Exact navigation match channel (title / stem / alias / Korean key:value property)
            nav_hits = self._nav_match_files(
                connection, effective_query, allowed_files=allowed_files
            )
            nav_ids = _file_candidate_ids(
                connection,
                [(fp, score) for fp, score, _kind in nav_hits],
                [*bm25_ids, *heading_ids],
            )
            nav_kind_by_chunk: dict[int, str] = {}
            if nav_ids:
                nav_kind_by_file = {fp: kind for fp, _score, kind in nav_hits}
                placeholders = ",".join("?" for _ in nav_ids)
                for cid, fp in connection.execute(
                    f"SELECT id, file_path FROM chunks WHERE id IN ({placeholders})",
                    nav_ids,
                ).fetchall():
                    kind = nav_kind_by_file.get(str(fp))
                    if kind:
                        nav_kind_by_chunk[int(cid)] = kind
                channels.append(("nav", nav_ids, _NAV_RRF_WEIGHT))

            ranked, sources = weighted_rrf(channels, self.config.rrf_k)
            if not ranked:
                return SearchOutcome([], 0, int(top_k or self.config.final_top_k), 0)

            # Apply calibrated bonus for unambiguous exact stem/title/alias/property hits
            if nav_kind_by_chunk:
                boosted: list[tuple[int, float]] = []
                for cid, score in ranked:
                    kind = nav_kind_by_chunk.get(cid)
                    if kind == "exact":
                        score += _NAV_EXACT_SCORE_BONUS
                    elif kind == "prop_exact":
                        score += _NAV_PROPERTY_EXACT_BONUS
                    elif kind == "fuzzy_exact":
                        score += _NAV_FUZZY_EXACT_BONUS
                    elif kind == "prop_partial":
                        score += _NAV_PROPERTY_PARTIAL_BONUS
                    elif kind == "nav_sub":
                        score += _NAV_SUBSTRING_BONUS
                    boosted.append((cid, score))
                ranked = sorted(boosted, key=lambda item: (-item[1], item[0]))

            candidate_ids = [chunk_id for chunk_id, _score in ranked]
            rows: dict[int, tuple[str, str, Any, int]] = {}
            for start in range(0, len(candidate_ids), 400):
                batch = candidate_ids[start : start + 400]
                placeholders = ",".join("?" for _ in batch)
                for row in connection.execute(
                    f"SELECT id, file_path, content, heading_path, start_line "
                    f"FROM chunks WHERE id IN ({placeholders})",
                    batch,
                ).fetchall():
                    rows[int(row[0])] = (
                        str(row[1]),
                        str(row[2]),
                        json.loads(str(row[3])),
                        int(row[4]),
                    )

            # Enforce allowed_files BEFORE paragraph rerank and z-score noise cutoff
            if allowed_files is not None:
                ranked = [
                    (cid, score)
                    for cid, score in ranked
                    if cid in rows and rows[cid][0] in allowed_files
                ]
                if not ranked:
                    return SearchOutcome([], 0, requested, 0)

            # Gentle paragraph-level co-occurrence boost among top RRF candidates
            if len(set(effective_query_tokens)) >= _PARA_COOCCUR_MIN_TOKENS and ranked:
                reranked: list[tuple[int, float]] = []
                changed = False
                for idx, (cid, score) in enumerate(ranked):
                    if idx < _PARA_RERANK_TOP_N and cid not in nav_kind_by_chunk:
                        row_tuple = rows.get(cid)
                        cov = _best_paragraph_coverage(
                            row_tuple[1] if row_tuple else "", effective_query_tokens
                        )
                        if cov >= _PARA_COOCCUR_MIN_RATIO:
                            score += _PARA_COOCCUR_MAX_BONUS * cov
                            changed = True
                    reranked.append((cid, score))
                if changed:
                    ranked = sorted(reranked, key=lambda item: (-item[1], item[0]))

            # Corpus z-score noise cutoff: filter pure vector-only tail hits below threshold
            if vector_z_by_id and ranked:
                filtered_ranked: list[tuple[int, float]] = []
                for cid, score in ranked:
                    ch_set = sources.get(cid, set())
                    is_vector_only = (
                        ch_set == {"vector"}
                        and cid not in bm25_rank
                        and cid not in heading_rank
                        and cid not in file_rank
                        and cid not in nav_kind_by_chunk
                    )
                    if is_vector_only and cid in vector_z_by_id:
                        if vector_z_by_id[cid] < _VECTOR_NOISE_Z_THRESHOLD:
                            continue
                    filtered_ranked.append((cid, score))
                if filtered_ranked:
                    ranked = filtered_ranked

            candidate_pool_size = len(ranked)

            recency_cfg = _RECENCY_PARAMS.get(self.config.recency_mode)
            if recency_cfg is not None and ranked:
                eps, half_life = recency_cfg
                nav_rows_recency = (
                    nav_rows_for_filter
                    if nav_rows_for_filter
                    else self._load_nav_cache(connection)
                )
                nav_by_file = {r.file_path: r for r in nav_rows_recency}
                now_ts = time.time()
                decay_k = math.log(2.0) / half_life
                recency_ranked: list[tuple[int, float]] = []
                for cid, score in ranked:
                    row_info = rows.get(cid)
                    if row_info is not None:
                        meta = nav_by_file.get(row_info[0])
                        if meta is not None:
                            doc_ts = self._resolve_recency_ts(meta)
                            if doc_ts > 0.0:
                                age_days = max(0.0, (now_ts - doc_ts) / 86400.0)
                                score *= 1.0 + eps * math.exp(-decay_k * age_days)
                    recency_ranked.append((cid, score))
                ranked = sorted(recency_ranked, key=lambda item: (-item[1], item[0]))

            selected = select_diverse(
                ranked, rows, requested, self.config.max_chunks_per_file
            )
            pool_by_file: dict[str, list[int]] = defaultdict(list)
            if self.config.max_chunks_per_file == 1:
                for pool_cid, _pool_score in ranked[:_DISPLAY_CHUNK_POOL_TOP_N]:
                    pool_row = rows.get(pool_cid)
                    if pool_row is not None:
                        pool_by_file[pool_row[0]].append(pool_cid)
            results: list[dict[str, Any]] = []
            for chunk_id, score in selected:
                file_path = rows[chunk_id][0]
                display_cid = (
                    _pick_display_chunk(
                        chunk_id,
                        file_path,
                        pool_by_file,
                        rows,
                        effective_query_tokens,
                    )
                    if self.config.max_chunks_per_file == 1
                    else chunk_id
                )
                file_path, content, heading_path, start_line = rows[display_cid]
                open_line = _compute_open_line(
                    start_line,
                    is_nav_match=display_cid in nav_kind_by_chunk,
                    has_lexical_body_or_heading=(
                        display_cid in bm25_rank or display_cid in heading_rank
                    ),
                    has_file_match=display_cid in file_rank,
                    bm25_rank=bm25_rank.get(display_cid, -1),
                    file_rank=file_rank.get(display_cid, -1),
                )
                snippet = _select_semantic_snippet(content, effective_query_tokens)
                entry: dict[str, Any] = {
                    "rank": len(results) + 1,
                    "file_path": file_path,
                    "score": round(float(score), 6),
                    "content": content,
                    "heading_path": heading_path,
                    "start_line": start_line,
                    "open_line": open_line,
                    "snippet": snippet,
                }
                if verbose:
                    if display_cid != chunk_id:
                        entry["rank_chunk_id"] = chunk_id
                        entry["display_chunk_id"] = display_cid
                    result_channels = set(sources.get(chunk_id, set()))
                    if chunk_id in bm25_rank:
                        result_channels.add("body")
                    if chunk_id in heading_rank:
                        result_channels.add("heading")
                    if chunk_id in file_rank and self.config.title_rrf_weight > 0:
                        result_channels.add("file")
                    if "file" in result_channels:
                        result_channels.add("title")
                    entry["channels"] = sorted(result_channels)
                    entry["query_tokens"] = query_tokens
                    entry["match_mode"] = match_mode
                    entry["bm25_rank"] = bm25_rank.get(chunk_id, -1)
                    entry["bm25f_rank"] = bm25f_rank.get(chunk_id, -1)
                    entry["body_rank"] = bm25_rank.get(chunk_id, -1)
                    entry["heading_rank"] = heading_rank.get(chunk_id, -1)
                    entry["file_rank"] = file_rank.get(chunk_id, -1)
                    entry["vector_rank"] = vector_rank.get(chunk_id, -1)
                    entry["title_rank"] = file_rank.get(chunk_id, -1)
                    if chunk_id in vector_z_by_id:
                        entry["vector_z"] = round(vector_z_by_id[chunk_id], 3)
                    contributions: dict[str, float] = {}
                    if chunk_id in bm25f_rank:
                        contributions["bm25f"] = round(
                            _BM25F_RRF_WEIGHT / (self.config.rrf_k + bm25f_rank[chunk_id]), 6
                        )
                    if chunk_id in bm25_rank:
                        contributions["body"] = round(
                            1.0 / (self.config.rrf_k + bm25_rank[chunk_id]), 6
                        )
                    if chunk_id in heading_rank:
                        contributions["heading"] = round(
                            1.0 / (self.config.rrf_k + heading_rank[chunk_id]), 6
                        )
                    if chunk_id in file_rank and self.config.title_rrf_weight > 0:
                        file_contribution = round(
                            self.config.title_rrf_weight
                            / (self.config.rrf_k + file_rank[chunk_id]),
                            6,
                        )
                        contributions["file"] = file_contribution
                        contributions["title"] = file_contribution
                    if chunk_id in vector_rank:
                        contributions["vector"] = round(
                            1.0 / (self.config.rrf_k + vector_rank[chunk_id]), 6
                        )
                    entry["rrf_contributions"] = contributions
                results.append(entry)
            if allowed_files is None:
                results = expand_wiki_sources(
                    connection,
                    self.config,
                    results,
                    query,
                    intent,
                    requested,
                    verbose,
                    query_tokens,
                    match_mode,
                )
            return SearchOutcome(results, candidate_pool_size, requested, len(results))
        finally:
            connection.close()

    def _bm25(
        self,
        connection: sqlite3.Connection,
        query_tokens: list[str],
        match_mode: str = "any",
        filter_active: bool = False,
    ) -> list[tuple[int, float]]:
        if not query_tokens:
            return []
        rows = self._query_chunk_fts(
            connection,
            _fts_expression(query_tokens, match_mode),
            self.config.bm25_top_k,
            filter_active=filter_active,
        )
        if not rows and self.config.prefix_fallback and match_mode != "phrase":
            rows = self._query_chunk_fts(
                connection,
                _fts_expression(query_tokens, match_mode, prefix_last=True),
                self.config.bm25_top_k,
                filter_active=filter_active,
            )
        return rows

    @staticmethod
    def _query_chunk_fts(
        connection: sqlite3.Connection,
        expression: str,
        limit: int,
        filter_active: bool = False,
    ) -> list[tuple[int, float]]:
        try:
            if filter_active:
                rows = connection.execute(
                    "SELECT chunks_fts.rowid, -bm25(chunks_fts) AS score "
                    "FROM chunks_fts "
                    "JOIN chunks c ON c.id = chunks_fts.rowid "
                    "JOIN _allowed_filter_files af ON af.file_path = c.file_path "
                    "WHERE chunks_fts.tokens MATCH ? ORDER BY score DESC LIMIT ?",
                    (expression, limit),
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT rowid, -bm25(chunks_fts) AS score FROM chunks_fts "
                    "WHERE tokens MATCH ? ORDER BY score DESC LIMIT ?",
                    (expression, limit),
                ).fetchall()
            return [(int(row[0]), float(row[1])) for row in rows]
        except sqlite3.Error:
            return []

    def _heading_rows(
        self,
        connection: sqlite3.Connection,
        query_tokens: list[str],
        match_mode: str = "any",
        filter_active: bool = False,
    ) -> list[tuple[int, float]]:
        if not query_tokens:
            return []
        rows = self._query_heading_fts(
            connection,
            _fts_expression(query_tokens, match_mode),
            self.config.bm25_top_k,
            filter_active=filter_active,
        )
        if not rows and self.config.prefix_fallback and match_mode != "phrase":
            rows = self._query_heading_fts(
                connection,
                _fts_expression(query_tokens, match_mode, prefix_last=True),
                self.config.bm25_top_k,
                filter_active=filter_active,
            )
        return rows

    @staticmethod
    def _query_heading_fts(
        connection: sqlite3.Connection,
        expression: str,
        limit: int,
        filter_active: bool = False,
    ) -> list[tuple[int, float]]:
        try:
            if filter_active:
                rows = connection.execute(
                    "SELECT chunk_headings_fts.rowid, -bm25(chunk_headings_fts) AS score "
                    "FROM chunk_headings_fts "
                    "JOIN chunks c ON c.id = chunk_headings_fts.rowid "
                    "JOIN _allowed_filter_files af ON af.file_path = c.file_path "
                    "WHERE chunk_headings_fts.heading_tokens MATCH ? ORDER BY score DESC LIMIT ?",
                    (expression, limit),
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT rowid, -bm25(chunk_headings_fts) AS score "
                    "FROM chunk_headings_fts WHERE heading_tokens MATCH ? "
                    "ORDER BY score DESC LIMIT ?",
                    (expression, limit),
                ).fetchall()
            return [(int(row[0]), float(row[1])) for row in rows]
        except sqlite3.Error:
            return []

    def _file_rows(
        self,
        connection: sqlite3.Connection,
        query_tokens: list[str],
        match_mode: str = "any",
        filter_active: bool = False,
    ) -> list[tuple[str, float]]:
        if not query_tokens:
            return []
        rows = self._query_file_fts(
            connection,
            _fts_expression(query_tokens, match_mode),
            self.config.bm25_top_k,
            filter_active=filter_active,
        )
        if not rows and self.config.prefix_fallback and match_mode != "phrase":
            rows = self._query_file_fts(
                connection,
                _fts_expression(query_tokens, match_mode, prefix_last=True),
                self.config.bm25_top_k,
                filter_active=filter_active,
            )
        return rows

    @staticmethod
    def _query_file_fts(
        connection: sqlite3.Connection,
        expression: str,
        limit: int,
        filter_active: bool = False,
    ) -> list[tuple[str, float]]:
        try:
            if filter_active:
                rows = connection.execute(
                    "SELECT file_fields.file_path, -bm25(file_fields_fts, ?, ?, ?, ?, ?) AS score "
                    "FROM file_fields_fts "
                    "JOIN file_fields ON file_fields.rowid=file_fields_fts.rowid "
                    "JOIN _allowed_filter_files af ON af.file_path = file_fields.file_path "
                    "WHERE file_fields_fts MATCH ? ORDER BY score DESC LIMIT ?",
                    (*FILE_FIELD_WEIGHTS, expression, limit),
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT file_fields.file_path, -bm25(file_fields_fts, ?, ?, ?, ?, ?) AS score "
                    "FROM file_fields_fts JOIN file_fields ON file_fields.rowid=file_fields_fts.rowid "
                    "WHERE file_fields_fts MATCH ? ORDER BY score DESC LIMIT ?",
                    (*FILE_FIELD_WEIGHTS, expression, limit),
                ).fetchall()
            return [(str(row[0]), float(row[1])) for row in rows]
        except sqlite3.Error:
            return []

    def _resolve_recency_ts(self, meta: _NavMetaRow) -> float:
        if self.config.recency_date_field == "created":
            prop_key = (self.config.recency_created_prop or "created").strip().casefold()
            for candidate in (prop_key, "created", "date"):
                raw_date = meta.dates.get(candidate)
                if raw_date and len(raw_date) >= 10:
                    try:
                        dt = datetime.strptime(raw_date[:10], "%Y-%m-%d").replace(
                            tzinfo=timezone.utc
                        )
                        return dt.timestamp()
                    except ValueError:
                        continue
        if meta.modified_ns > 0:
            return meta.modified_ns / 1e9
        return 0.0

    def _apply_negated_terms(
        self,
        connection: sqlite3.Connection,
        allowed_files: set[str],
        negated_terms: tuple[str, ...],
    ) -> set[str]:
        """Exclude any note whose path or chunk text contains any negated term using SQLite pushdown."""
        low_terms = [t.casefold() for t in negated_terms if t]
        if not low_terms:
            return allowed_files
        remaining = {
            fp for fp in allowed_files
            if not any(term in fp.casefold() for term in low_terms)
        }
        if not remaining:
            return set()
        fp_list = list(remaining)
        excluded: set[str] = set()
        pred_sql = " OR ".join("INSTR(LOWER(content), ?) > 0" for _ in low_terms)
        for start in range(0, len(fp_list), 400):
            batch = fp_list[start : start + 400]
            ph = ",".join("?" for _ in batch)
            params: list[Any] = [*batch, *low_terms]
            for (fp,) in connection.execute(
                f"SELECT DISTINCT file_path FROM chunks WHERE file_path IN ({ph}) AND ({pred_sql})",
                params,
            ).fetchall():
                excluded.add(str(fp))
        return remaining - excluded

    def _pure_filter_outcome(
        self,
        connection: sqlite3.Connection,
        nav_rows: list[_NavMetaRow],
        allowed_files: set[str],
        requested: int,
    ) -> SearchOutcome:
        """Return matching notes sorted by recency when a query consists solely of inline filters."""
        matched_rows = [row for row in nav_rows if row.file_path in allowed_files]
        matched_rows.sort(key=lambda r: (-r.modified_ns, r.file_path))
        top_rows = matched_rows[:requested]
        if not top_rows:
            return SearchOutcome([], 0, requested, 0)
        fps = [r.file_path for r in top_rows]
        first_chunk_by_file: dict[str, tuple[str, list[str], int]] = {}
        for start in range(0, len(fps), 400):
            batch = fps[start : start + 400]
            ph = ",".join("?" for _ in batch)
            for fp, content, heading_json, start_line in connection.execute(
                f"SELECT file_path, content, heading_path, start_line "
                f"FROM chunks WHERE file_path IN ({ph}) ORDER BY file_path, chunk_index",
                batch,
            ).fetchall():
                fp_s = str(fp)
                if fp_s not in first_chunk_by_file:
                    try:
                        hp = json.loads(str(heading_json))
                        headings = [str(h) for h in hp] if isinstance(hp, list) else []
                    except ValueError:
                        headings = []
                    first_chunk_by_file[fp_s] = (str(content), headings, int(start_line))
        results: list[dict[str, Any]] = []
        for idx, row in enumerate(top_rows, 1):
            content, headings, start_line = first_chunk_by_file.get(row.file_path, ("", [], 1))
            results.append(
                {
                    "rank": idx,
                    "file_path": row.file_path,
                    "score": 1.0,
                    "content": content,
                    "heading_path": headings,
                    "start_line": start_line,
                    "open_line": 1,
                    "snippet": _select_semantic_snippet(content, []),
                }
            )
        return SearchOutcome(results, len(matched_rows), requested, len(results))

    def _load_nav_cache(self, connection: sqlite3.Connection) -> list[_NavMetaRow]:
        try:
            stat = self.config.db_path.stat()
            cache_key = (str(self.config.db_path), stat.st_size, stat.st_mtime_ns)
        except OSError:
            cache_key = None
        if cache_key is not None and cache_key == self._nav_cache_key:
            return self._nav_cache_rows

        modified_by_file: dict[str, int] = {}
        if _has_sqlite_table(connection, "file_state"):
            for fp, mod_ns in connection.execute(
                "SELECT file_path, modified_ns FROM file_state"
            ).fetchall():
                modified_by_file[str(fp)] = int(mod_ns or 0)

        rows: list[_NavMetaRow] = []
        if _has_sqlite_table(connection, "file_nav_meta"):
            nav_cols = {
                str(r[1])
                for r in connection.execute("PRAGMA table_info(file_nav_meta)").fetchall()
            }
            has_ext = (
                "tags_json" in nav_cols
                and "dates_json" in nav_cols
                and "num_props_json" in nav_cols
            )
            fallback_tags: dict[str, tuple[str, ...]] = {}
            if not has_ext and _has_sqlite_table(connection, "file_fields"):
                for fp, tag_tokens in connection.execute(
                    "SELECT file_path, tag_tokens FROM file_fields"
                ).fetchall():
                    toks = tuple(str(t).casefold() for t in str(tag_tokens or "").split() if t)
                    if toks:
                        fallback_tags[str(fp)] = toks

            base_table = "file_fields"
            if _has_sqlite_table(connection, "file_state"):
                fs_count = int(connection.execute("SELECT COUNT(*) FROM file_state").fetchone()[0])
                ff_count = (
                    int(connection.execute("SELECT COUNT(*) FROM file_fields").fetchone()[0])
                    if _has_sqlite_table(connection, "file_fields")
                    else 0
                )
                if fs_count >= ff_count:
                    base_table = "file_state"
            sql = (
                f"SELECT b.file_path, nm.stem_norm, nm.title_norm, nm.aliases_json, nm.props_json, "
                f"nm.tags_json, nm.dates_json, nm.num_props_json "
                f"FROM {base_table} b LEFT JOIN file_nav_meta nm ON nm.file_path = b.file_path"
                if has_ext
                else f"SELECT b.file_path, nm.stem_norm, nm.title_norm, nm.aliases_json, nm.props_json "
                f"FROM {base_table} b LEFT JOIN file_nav_meta nm ON nm.file_path = b.file_path"
            )
            for db_row in connection.execute(sql).fetchall():
                fp_s = str(db_row[0])
                stem_norm = (
                    str(db_row[1])
                    if db_row[1] is not None
                    else normalize_nav_key(PurePosixPath(fp_s).stem)
                )
                title_norm = str(db_row[2]) if db_row[2] is not None else ""
                aliases_json = db_row[3] if db_row[3] is not None else "[]"
                props_json = db_row[4] if db_row[4] is not None else "{}"
                try:
                    raw_aliases = json.loads(str(aliases_json))
                    aliases = tuple(str(a) for a in raw_aliases) if isinstance(raw_aliases, list) else ()
                except ValueError:
                    aliases = ()
                try:
                    raw_props = json.loads(str(props_json))
                    props = (
                        {
                            str(k): tuple(str(x) for x in v)
                            for k, v in raw_props.items()
                            if isinstance(v, list)
                        }
                        if isinstance(raw_props, dict)
                        else {}
                    )
                except ValueError:
                    props = {}
                tags: tuple[str, ...] = ()
                dates: dict[str, str] = {}
                num_props: dict[str, tuple[float, ...]] = {}
                if has_ext:
                    try:
                        raw_tags = json.loads(str(db_row[5] if db_row[5] is not None else "[]"))
                        tags = (
                            tuple(str(t).casefold() for t in raw_tags if t)
                            if isinstance(raw_tags, list)
                            else ()
                        )
                    except ValueError:
                        tags = ()
                    try:
                        raw_dates = json.loads(str(db_row[6] if db_row[6] is not None else "{}"))
                        dates = (
                            {str(k).casefold(): str(v) for k, v in raw_dates.items()}
                            if isinstance(raw_dates, dict)
                            else {}
                        )
                    except ValueError:
                        dates = {}
                    try:
                        raw_nums = json.loads(str(db_row[7] if db_row[7] is not None else "{}"))
                        num_props = (
                            {
                                str(k): tuple(float(x) for x in v)
                                for k, v in raw_nums.items()
                                if isinstance(v, list)
                            }
                            if isinstance(raw_nums, dict)
                            else {}
                        )
                    except (ValueError, TypeError):
                        num_props = {}
                else:
                    tags = fallback_tags.get(fp_s, ())
                rows.append(
                    _NavMetaRow(
                        file_path=fp_s,
                        stem_norm=stem_norm,
                        title_norm=title_norm,
                        aliases=aliases,
                        props=props,
                        tags=tags,
                        dates=dates,
                        num_props=num_props,
                        modified_ns=modified_by_file.get(fp_s, 0),
                    )
                )
        else:
            for (fp,) in connection.execute("SELECT file_path FROM file_fields").fetchall():
                fp_s = str(fp)
                rows.append(
                    _NavMetaRow(
                        file_path=fp_s,
                        stem_norm=normalize_nav_key(PurePosixPath(fp_s).stem),
                        title_norm="",
                        aliases=(),
                        props={},
                        tags=(),
                        dates={},
                        num_props={},
                        modified_ns=modified_by_file.get(fp_s, 0),
                    )
                )

        if cache_key is not None:
            self._nav_cache_key = cache_key
            self._nav_cache_rows = rows
        return rows

    def _nav_match_files(
        self,
        connection: sqlite3.Connection,
        query: str,
        allowed_files: set[str] | None = None,
    ) -> list[tuple[str, float, str]]:
        """Match exact normalized stem, title, alias, and `key:value` property clauses."""
        q_norm = normalize_nav_key(query)
        clauses = parse_query_field_clauses(query)
        if not q_norm and not clauses:
            return []

        nav_rows = self._load_nav_cache(connection)
        matches: list[tuple[str, float, str]] = []
        for row in nav_rows:
            if allowed_files is not None and row.file_path not in allowed_files:
                continue
            fp, stem_norm, title_norm, aliases, props = (
                row.file_path,
                row.stem_norm,
                row.title_norm,
                row.aliases,
                row.props,
            )
            best_score = 0.0
            best_kind = ""

            if len(q_norm) >= 2:
                if stem_norm and stem_norm == q_norm:
                    best_score = 2.0
                    best_kind = "exact"
                elif title_norm and title_norm == q_norm:
                    best_score = 1.95
                    best_kind = "exact"
                elif any(a == q_norm for a in aliases):
                    best_score = 1.90
                    best_kind = "exact"

            if clauses and props:
                all_exact = True
                all_hit = True
                clause_score = 0.0
                for k_norm, v_norm in clauses:
                    vals = props.get(k_norm)
                    if not vals:
                        all_exact = False
                        all_hit = False
                        break
                    if any(v == v_norm for v in vals):
                        clause_score += 2.0
                    elif len(v_norm) >= 2 and any(v_norm in v for v in vals):
                        all_exact = False
                        clause_score += 1.4
                    else:
                        all_exact = False
                        all_hit = False
                        break
                if all_hit:
                    prop_kind = "prop_exact" if all_exact else "prop_partial"
                    prop_score = clause_score / len(clauses)
                    if prop_score > best_score:
                        best_score = prop_score
                        best_kind = prop_kind

            if best_score > 0.0:
                matches.append((fp, best_score, best_kind))

        if not matches and not clauses and len(q_norm) >= 5:
            # Auxiliary limited fuzzy (edit-distance-1) and unspaced substring nav matching
            for row in nav_rows:
                if allowed_files is not None and row.file_path not in allowed_files:
                    continue
                fp, stem_norm, title_norm, aliases = (
                    row.file_path,
                    row.stem_norm,
                    row.title_norm,
                    row.aliases,
                )
                best_score = 0.0
                best_kind = ""
                if (
                    (stem_norm and _is_edit_distance_one(q_norm, stem_norm))
                    or (title_norm and _is_edit_distance_one(q_norm, title_norm))
                    or any(_is_edit_distance_one(q_norm, a) for a in aliases)
                ):
                    best_score = 1.6
                    best_kind = "fuzzy_exact"
                elif (
                    stem_norm
                    and q_norm in stem_norm
                    and len(q_norm) / max(len(stem_norm), 1) >= 0.55
                ) or (
                    title_norm
                    and q_norm in title_norm
                    and len(q_norm) / max(len(title_norm), 1) >= 0.55
                ):
                    best_score = 1.2
                    best_kind = "nav_sub"
                if best_score > 0.0:
                    matches.append((fp, best_score, best_kind))

        matches.sort(key=lambda item: (-item[1], item[0]))
        return matches[: self.config.bm25_top_k]

    def _load_nav_vocab(self, connection: sqlite3.Connection) -> tuple[str, ...]:
        try:
            stat = self.config.db_path.stat()
            cache_key = (str(self.config.db_path), stat.st_size, stat.st_mtime_ns)
        except OSError:
            cache_key = None
        if cache_key is not None and cache_key == self._vocab_cache_key:
            return self._vocab_cache
        terms: set[str] = set()
        for bt, at, tt in connection.execute(
            "SELECT basename_tokens, alias_tokens, tag_tokens FROM file_fields"
        ).fetchall():
            for raw in (bt, at, tt):
                for tok in str(raw or "").split():
                    if len(tok) >= 3:
                        terms.add(tok)
        vocab = tuple(sorted(terms))
        if cache_key is not None:
            self._vocab_cache_key = cache_key
            self._vocab_cache = vocab
        return vocab

    def _fuzzy_expand_tokens(
        self, connection: sqlite3.Connection, query_tokens: list[str]
    ) -> list[str]:
        """Expand sparse/zero-hit query tokens via bounded edit-distance-1 lookup over file vocabulary."""
        vocab = self._load_nav_vocab(connection)
        if not vocab:
            return query_tokens
        expanded = list(query_tokens)
        seen = set(expanded)
        for token in query_tokens:
            if len(token) < 3:
                continue
            esc = token.replace('"', '""')
            try:
                hit = connection.execute(
                    "SELECT 1 FROM chunks_fts WHERE tokens MATCH ? LIMIT 1",
                    (f'"{esc}"',),
                ).fetchone()
            except sqlite3.Error:
                continue
            if hit is not None:
                continue
            added = 0
            for candidate in vocab:
                if _is_edit_distance_one(token, candidate) and candidate not in seen:
                    seen.add(candidate)
                    expanded.append(candidate)
                    added += 1
                    if added >= 3:
                        break
        return expanded

    def _get_bm25f_avg_stats(
        self, connection: sqlite3.Connection
    ) -> tuple[int, float, float, float, float, float, float, float]:
        try:
            stat = self.config.db_path.stat()
            cache_key = (str(self.config.db_path), stat.st_size, stat.st_mtime_ns)
        except OSError:
            cache_key = None
        if cache_key is not None and cache_key == self._avg_stats_key and self._avg_stats is not None:
            return self._avg_stats

        n_chunks = int(connection.execute("SELECT COUNT(*) FROM chunks").fetchone()[0]) or 1
        avg_body = float(connection.execute("SELECT AVG(LENGTH(tokens)) FROM chunks_fts").fetchone()[0] or 100.0)
        avg_head = float(connection.execute("SELECT AVG(LENGTH(heading_tokens)) FROM chunk_headings_fts").fetchone()[0] or 20.0)
        avg_base = float(connection.execute("SELECT AVG(LENGTH(basename_tokens)) FROM file_fields").fetchone()[0] or 20.0)
        avg_dir = float(connection.execute("SELECT AVG(LENGTH(directory_tokens)) FROM file_fields").fetchone()[0] or 20.0)
        avg_alias = float(connection.execute("SELECT AVG(LENGTH(alias_tokens)) FROM file_fields").fetchone()[0] or 5.0)
        avg_tag = float(connection.execute("SELECT AVG(LENGTH(tag_tokens)) FROM file_fields").fetchone()[0] or 5.0)
        avg_prop = float(connection.execute("SELECT AVG(LENGTH(property_tokens)) FROM file_fields").fetchone()[0] or 20.0)
        stats = (n_chunks, avg_body, avg_head, avg_base, avg_dir, avg_alias, avg_tag, avg_prop)
        if cache_key is not None:
            self._avg_stats_key = cache_key
            self._avg_stats = stats
        return stats

    def _load_synonym_map(
        self, connection: sqlite3.Connection
    ) -> dict[str, tuple[str, ...]]:
        try:
            stat = self.config.db_path.stat()
            cache_key = (str(self.config.db_path), stat.st_size, stat.st_mtime_ns)
        except OSError:
            cache_key = None
        if cache_key is not None and cache_key == self._syn_cache_key:
            return self._syn_cache_map

        nav_rows = self._load_nav_cache(connection)
        equiv_classes: list[list[str]] = []
        candidate_terms: set[str] = set()
        for row in nav_rows:
            if not row.aliases:
                continue
            cls: list[str] = []
            if row.stem_norm:
                cls.append(row.stem_norm)
            if row.title_norm:
                cls.append(row.title_norm)
            cls.extend(row.aliases)
            if len(set(cls)) >= 2:
                equiv_classes.append(cls)
                for term in cls:
                    norm = term.strip().casefold()
                    if len(norm) >= 2:
                        candidate_terms.add(norm)

        df_counts: dict[str, int] = {}
        if candidate_terms and _has_sqlite_table(connection, "file_fields"):
            for bt, at in connection.execute(
                "SELECT basename_tokens, alias_tokens FROM file_fields"
            ).fetchall():
                present: set[str] = set()
                for raw in (bt, at):
                    for tok in str(raw or "").split():
                        t = tok.casefold()
                        if t in candidate_terms:
                            present.add(t)
                for t in present:
                    df_counts[t] = df_counts.get(t, 0) + 1
        # Bound DF by body frequency as well so aliases common in body prose are suppressed
        if candidate_terms and _has_sqlite_table(connection, "chunks_fts"):
            for term in candidate_terms:
                esc = term.replace('"', '""')
                try:
                    body_df = int(
                        connection.execute(
                            "SELECT COUNT(DISTINCT c.file_path) FROM chunks_fts f "
                            "JOIN chunks c ON c.id = f.rowid WHERE f.tokens MATCH ?",
                            (f'"{esc}"',),
                        ).fetchone()[0]
                    )
                    if body_df > df_counts.get(term, 0):
                        df_counts[term] = body_df
                except sqlite3.Error:
                    continue

        syn_map = build_synonym_map(equiv_classes, df_counts, len(nav_rows))
        if cache_key is not None:
            self._syn_cache_key = cache_key
            self._syn_cache_map = syn_map
        return syn_map

    def _bm25f_rank(
        self,
        connection: sqlite3.Connection,
        query_tokens: list[str],
        candidate_ids: list[int],
        synonym_tokens: Iterable[str] = (),
    ) -> list[int]:
        """Unified BM25F scoring: combines length-normalized weighted field TFs, then saturates once per IDF."""
        syn_list = [t for t in dict.fromkeys(synonym_tokens) if t and t not in query_tokens]
        if not candidate_ids or (not query_tokens and not syn_list):
            return []
        orig_terms = list(dict.fromkeys(query_tokens))
        q_terms = [*orig_terms, *syn_list]
        term_weights: dict[str, float] = {t: 1.0 for t in orig_terms}
        for t in syn_list:
            term_weights[t] = 0.5
        (
            n_chunks,
            avg_body,
            avg_head,
            avg_base,
            avg_dir,
            avg_alias,
            avg_tag,
            avg_prop,
        ) = self._get_bm25f_avg_stats(connection)

        placeholders = ",".join("?" for _ in candidate_ids)
        rows = connection.execute(
            f"SELECT c.id, c.file_path, f.tokens, h.heading_tokens "
            f"FROM chunks c "
            f"LEFT JOIN chunks_fts f ON f.rowid = c.id "
            f"LEFT JOIN chunk_headings_fts h ON h.rowid = c.id "
            f"WHERE c.id IN ({placeholders})",
            candidate_ids,
        ).fetchall()
        if not rows:
            return []

        file_paths = list({str(r[1]) for r in rows})
        f_placeholders = ",".join("?" for _ in file_paths)
        field_map: dict[str, tuple[str, str, str, str, str]] = {}
        for fp, bt, dt, at, tt, pt in connection.execute(
            f"SELECT file_path, basename_tokens, directory_tokens, alias_tokens, "
            f"tag_tokens, property_tokens FROM file_fields "
            f"WHERE file_path IN ({f_placeholders})",
            file_paths,
        ).fetchall():
            field_map[str(fp)] = (str(bt), str(dt), str(at), str(tt), str(pt))

        df_map: dict[str, int] = {}
        for term in q_terms:
            esc = term.replace('"', '""')
            try:
                df = int(
                    connection.execute(
                        "SELECT COUNT(*) FROM chunks_fts WHERE tokens MATCH ?",
                        (f'"{esc}"',),
                    ).fetchone()[0]
                )
            except sqlite3.Error:
                df = 0
            df_map[term] = df

        w_body = _BM25F_FIELD_WEIGHTS["body"]
        w_head = _BM25F_FIELD_WEIGHTS["heading"]
        w_base = _BM25F_FIELD_WEIGHTS["basename"]
        w_dir = _BM25F_FIELD_WEIGHTS["directory"]
        w_alias = _BM25F_FIELD_WEIGHTS["alias"]
        w_tag = _BM25F_FIELD_WEIGHTS["tag"]
        w_prop = _BM25F_FIELD_WEIGHTS["property"]
        # Honor title_rrf_weight=0 when callers explicitly disable file-level weighting
        if self.config.title_rrf_weight <= 0:
            w_base = w_dir = w_alias = w_tag = w_prop = 0.0

        b_body = _BM25F_FIELD_B["body"]
        b_head = _BM25F_FIELD_B["heading"]
        b_base = _BM25F_FIELD_B["basename"]
        b_dir = _BM25F_FIELD_B["directory"]
        b_alias = _BM25F_FIELD_B["alias"]
        b_tag = _BM25F_FIELD_B["tag"]
        b_prop = _BM25F_FIELD_B["property"]

        def _norm(raw_len: int, avg_len: float, b: float) -> float:
            return 1.0 - b + b * (raw_len / max(avg_len, 1.0))

        scored: list[tuple[int, float]] = []
        for cid, fp, body_raw, head_raw in rows:
            bt, dt, at, tt, pt = field_map.get(str(fp), ("", "", "", "", ""))
            body_s = str(body_raw or "")
            head_s = str(head_raw or "")

            c_body = Counter(body_s.split())
            c_head = Counter(head_s.split())
            c_base = Counter(bt.split()) if w_base else Counter()
            c_dir = Counter(dt.split()) if w_dir else Counter()
            c_alias = Counter(at.split()) if w_alias else Counter()
            c_tag = Counter(tt.split()) if w_tag else Counter()
            c_prop = Counter(pt.split()) if w_prop else Counter()

            n_body = _norm(len(body_s), avg_body, b_body)
            n_head = _norm(len(head_s), avg_head, b_head)
            n_base = _norm(len(bt), avg_base, b_base)
            n_dir = _norm(len(dt), avg_dir, b_dir)
            n_alias = _norm(len(at), avg_alias, b_alias)
            n_tag = _norm(len(tt), avg_tag, b_tag)
            n_prop = _norm(len(pt), avg_prop, b_prop)

            total = 0.0
            for term in q_terms:
                tf = (
                    w_body * c_body[term] / n_body
                    + w_head * c_head[term] / n_head
                    + (w_base * c_base[term] / n_base if w_base else 0.0)
                    + (w_dir * c_dir[term] / n_dir if w_dir else 0.0)
                    + (w_alias * c_alias[term] / n_alias if w_alias else 0.0)
                    + (w_tag * c_tag[term] / n_tag if w_tag else 0.0)
                    + (w_prop * c_prop[term] / n_prop if w_prop else 0.0)
                )
                if tf > 0.0:
                    df = df_map[term]
                    idf = math.log((n_chunks - df + 0.5) / (df + 0.5) + 1.0)
                    total += term_weights[term] * idf * (tf / (_BM25F_K1 + tf))
            if total > 0.0:
                scored.append((int(cid), total))

        scored.sort(key=lambda item: (-item[1], item[0]))
        return [cid for cid, _score in scored]

    def _get_vector_bg_stats(
        self, connection: sqlite3.Connection, vector_index: Any
    ) -> tuple[float, float] | None:
        """Compute deterministic background cosine (mean, std) over non-same-file chunk pairs."""
        try:
            stat = self.config.vector_path.stat()
            cache_key = (str(self.config.vector_path), stat.st_size, stat.st_mtime_ns)
        except OSError:
            cache_key = None
        if cache_key is not None and cache_key == self._vec_bg_cache_key:
            return self._vec_bg_stats

        stats: tuple[float, float] | None = None
        try:
            rows = connection.execute(
                "SELECT id, file_path FROM chunks WHERE lexical_only = 0 ORDER BY id"
            ).fetchall()
            if len(rows) >= 12:
                rng = random.Random(20270101)
                sampled = (
                    rng.sample(rows, _VECTOR_BG_SAMPLE_KEYS)
                    if len(rows) > _VECTOR_BG_SAMPLE_KEYS
                    else list(rows)
                )
                sample_ids = [int(r[0]) for r in sampled]
                sample_files = [str(r[1]) for r in sampled]
                raw_vecs = vector_index.get(sample_ids)
                if raw_vecs is not None:
                    mat = np.asarray(raw_vecs, dtype=np.float32)
                    if mat.ndim == 2 and mat.shape[0] == len(sample_ids):
                        norms = np.linalg.norm(mat, axis=1, keepdims=True)
                        valid_mask = (norms[:, 0] > 1e-8) & np.all(np.isfinite(mat), axis=1)
                        valid_indices = [i for i, ok in enumerate(valid_mask) if ok]
                        if len(valid_indices) >= 10:
                            mat = mat / np.where(norms > 1e-8, norms, 1.0)
                            pair_cos: list[float] = []
                            attempts = 0
                            max_attempts = _VECTOR_BG_SAMPLE_PAIRS * 3
                            while len(pair_cos) < _VECTOR_BG_SAMPLE_PAIRS and attempts < max_attempts:
                                attempts += 1
                                i, j = rng.sample(valid_indices, 2)
                                if sample_files[i] == sample_files[j]:
                                    continue
                                val = float(np.dot(mat[i], mat[j]))
                                if math.isfinite(val):
                                    pair_cos.append(val)
                            if len(pair_cos) >= _VECTOR_BG_MIN_PAIRS:
                                arr = np.asarray(pair_cos, dtype=np.float64)
                                mean = float(arr.mean())
                                std = float(arr.std())
                                if math.isfinite(mean) and math.isfinite(std) and std > 1e-6:
                                    stats = (mean, std)
        except Exception:
            stats = None

        if cache_key is not None:
            self._vec_bg_cache_key = cache_key
            self._vec_bg_stats = stats
        return stats


def _file_candidate_ids(
    connection: sqlite3.Connection,
    file_rows: list[tuple[str, float]],
    lexical_ids: list[int],
) -> list[int]:
    """Map file-ranked paths to representative chunk IDs.

    For each file row (in order):
    - if the file already has body or heading candidates, pick the chunk with
      the best lexical rank (body IDs are supplied before heading IDs);
    - otherwise pick the chunk with the smallest ``chunk_index``;
    - files with no chunks are skipped.
    Chunk IDs are never returned twice.
    """
    if not file_rows:
        return []
    paths = [file_path for file_path, _score in file_rows]

    lexical_file: dict[str, list[int]] = {}
    if lexical_ids:
        placeholders = ",".join("?" for _ in lexical_ids)
        rows = connection.execute(
            f"SELECT id, file_path FROM chunks WHERE id IN ({placeholders})",
            lexical_ids,
        ).fetchall()
        for chunk_id, file_path in rows:
            lexical_file.setdefault(str(file_path), []).append(chunk_id)

    placeholders = ",".join("?" for _ in paths)
    chunks = connection.execute(
        f"SELECT id, file_path, chunk_index FROM chunks "
        f"WHERE file_path IN ({placeholders}) "
        f"ORDER BY file_path, chunk_index",
        paths,
    ).fetchall()
    by_file: dict[str, list[tuple[int, int]]] = {}
    for chunk_id, file_path, chunk_index in chunks:
        by_file.setdefault(str(file_path), []).append((chunk_id, chunk_index))

    result: list[int] = []
    seen: set[int] = set()
    lexical_order: dict[int, int] = {}
    for rank, chunk_id in enumerate(lexical_ids):
        lexical_order.setdefault(chunk_id, rank)
    for file_path, _score in file_rows:
        if file_path not in by_file:
            continue
        lexical_chunks = lexical_file.get(file_path, [])
        if lexical_chunks:
            chosen = min(
                lexical_chunks, key=lambda chunk_id: lexical_order.get(chunk_id, 10**9)
            )
        else:
            chosen = min(by_file[file_path], key=lambda item: item[1])[0]
        if chosen in seen:
            continue
        seen.add(chosen)
        result.append(chosen)
    return result


def _coalesce_file_candidates(
    connection: sqlite3.Connection,
    representative_ids: list[int],
    ranked_ids: list[int],
) -> list[int]:
    """Move same-file channel contributions onto the file representative chunk."""
    ids = list(dict.fromkeys([*representative_ids, *ranked_ids]))
    if not representative_ids or not ranked_ids or not ids:
        return ranked_ids
    placeholders = ",".join("?" for _ in ids)
    file_by_id = {
        row[0]: str(row[1])
        for row in connection.execute(
            f"SELECT id, file_path FROM chunks WHERE id IN ({placeholders})",
            ids,
        ).fetchall()
    }
    representative_by_file = {
        file_by_id[chunk_id]: chunk_id
        for chunk_id in representative_ids
        if chunk_id in file_by_id
    }
    return [
        representative_by_file.get(file_by_id.get(chunk_id, ""), chunk_id)
        for chunk_id in ranked_ids
    ]


class IndexCompatibilityError(RuntimeError):
    def __init__(self, problems: list[str]):
        self.problems = problems
        super().__init__("Index rebuild required: " + "; ".join(problems))


class SearchOutcome:
    """Search results plus diagnostics about the candidate pool.

    ``candidate_pool_size`` is the number of distinct chunk IDs that reached
    the RRF merge before the final diversity selection, so callers can detect
    when ``top_k`` exceeds the pool and explain a short result list.
    """

    def __init__(
        self,
        results: list[dict[str, Any]],
        candidate_pool_size: int,
        requested_top_k: int,
        returned_count: int,
    ):
        self.results = results
        self.candidate_pool_size = candidate_pool_size
        self.requested_top_k = requested_top_k
        self.returned_count = returned_count

    def to_dict(self) -> dict[str, Any]:
        return {
            "results": self.results,
            "diagnostics": {
                "candidate_pool_size": self.candidate_pool_size,
                "requested_top_k": self.requested_top_k,
                "returned_count": self.returned_count,
            },
        }
