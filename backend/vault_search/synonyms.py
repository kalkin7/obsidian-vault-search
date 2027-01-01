from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable, Mapping

DEFAULT_MAX_DF_RATIO = 0.10
DEFAULT_MAX_MATES = 3
DEFAULT_MAX_TOTAL_EXTRA = 6


def build_synonym_map(
    equiv_classes: Iterable[Iterable[str]],
    df_counts: Mapping[str, int],
    total_files: int,
    *,
    max_df_ratio: float = DEFAULT_MAX_DF_RATIO,
    max_mates: int = DEFAULT_MAX_MATES,
) -> dict[str, tuple[str, ...]]:
    """Build an unambiguous, DF-bounded symmetric alias synonym map.

    Guards:
    1. Ambiguity guard: any term appearing in more than 1 distinct note's
       equivalence class is dropped completely.
    2. DF ceiling: any term present in more than `max_df_ratio` of vault files
       is dropped so generic terms never explode expansion.
    3. Symmetric mate guard: only emit `a -> (b, ...)` when BOTH `a` and `b`
       survive both guards.
    """
    denom = max(int(total_files), 1)
    term_to_class_ids: dict[str, set[int]] = defaultdict(set)
    cleaned_classes: list[list[str]] = []

    for class_id, raw_terms in enumerate(equiv_classes):
        unique: list[str] = []
        seen: set[str] = set()
        for t in raw_terms:
            norm = str(t).strip().casefold()
            if len(norm) < 2 or norm in seen:
                continue
            seen.add(norm)
            unique.append(norm)
        if len(unique) < 2:
            continue
        cleaned_classes.append(unique)
        for term in unique:
            term_to_class_ids[term].add(class_id)

    def _allowed(term: str) -> bool:
        if len(term_to_class_ids.get(term, ())) != 1:
            return False
        df = int(df_counts.get(term, 0))
        if df / denom > max_df_ratio:
            return False
        return True

    synonym_map: dict[str, tuple[str, ...]] = {}
    for cls in cleaned_classes:
        survivors = [term for term in cls if _allowed(term)]
        if len(survivors) < 2:
            continue
        for term in survivors:
            mates = [other for other in survivors if other != term][:max_mates]
            if mates:
                synonym_map[term] = tuple(mates)
    return synonym_map


def expand_query_with_synonyms(
    query_tokens: list[str],
    synonym_map: Mapping[str, tuple[str, ...]],
    *,
    max_total_extra: int = DEFAULT_MAX_TOTAL_EXTRA,
) -> list[str]:
    """Return ONLY newly added synonym tokens (excluding original query tokens)."""
    if not query_tokens or not synonym_map or max_total_extra <= 0:
        return []
    seen = {tok.casefold() for tok in query_tokens}
    extra: list[str] = []
    for tok in query_tokens:
        key = tok.casefold()
        mates = synonym_map.get(key)
        if not mates:
            continue
        for mate in mates:
            if mate not in seen:
                seen.add(mate)
                extra.append(mate)
                if len(extra) >= max_total_extra:
                    return extra
    return extra
