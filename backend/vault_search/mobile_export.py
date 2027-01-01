"""Automated Base + Delta mobile snapshot exporter using Gemini embeddings.

Exports a Remotely-Save-compatible snapshot into a regular vault folder
(default ``AI Vault Search/mobile-index``), split into parts <= 3.9 MB:

- ``base-<gen>-chunks-NNN.bin`` (gzipped JSON)
- ``base-<gen>-lex-NNN.bin`` (gzipped JSON: dual Kiwi + surface + Hangul bigrams)
- ``base-<gen>-vec-NNN.bin`` (raw ``OVSV`` int8 quantized L2-normalized vectors)
- ``delta-<delta_gen>.json.gz`` (incremental added/modified/deleted files)
- ``manifest.json`` (written LAST atomically)

Security:
- ``GEMINI_API_KEY`` is read from process env only (injected from Obsidian
  ``secretStorage`` by the desktop plugin).
- Always transmitted via ``x-goog-api-key`` header, never in URL query strings.
- Never logs API keys or document contents.
"""

from __future__ import annotations

import base64
import contextlib
import gzip
import hashlib
import json
import math
import os
import random
import re
import sqlite3
import struct
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections import Counter
from collections.abc import Callable
from pathlib import Path
from typing import Any

from .config import SearchConfig
from .wiki_expansion import _read_sources, _wiki_prefixes

MOBILE_SCHEMA_VERSION = 1
MAX_PART_BYTES = 3_900_000
DELTA_COMPACT_CHUNK_THRESHOLD = 500
DELTA_COMPACT_FILE_THRESHOLD = 150
DELTA_COMPACT_BYTES_THRESHOLD = 2_000_000
VEC_MAGIC = b"OVSV"
GEMINI_BATCH_LIMIT = 100
GEMINI_USER_AGENT = "obsidian-vault-search/mobile-export"

_SURFACE_WORD_RE = re.compile(r"[0-9a-zA-Z가-힣]+")
_HANGUL_RUN_RE = re.compile(r"[가-힣]{3,}")
_RETRYABLE_HTTP_CODES = {408, 429, 500, 502, 503, 504}
_FIELD_NAMES = ("basename", "directory", "aliases", "tags", "properties")
_FIELD_WEIGHTS = [10.0, 7.0, 8.0, 3.0, 2.0]


class MobileExportError(RuntimeError):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(message)


# ---------------------------------------------------------------------------
# Dual lexical tokenizer (Kiwi + surface words + Hangul bigrams)
# ---------------------------------------------------------------------------


def mobile_tokens(raw_text: str, kiwi_tokens: list[str] | str) -> list[str]:
    """Combine pre-computed Kiwi tokens with surface words and Hangul 2-grams."""
    if isinstance(kiwi_tokens, str):
        base = [tok for tok in kiwi_tokens.split() if tok]
    else:
        base = [str(tok) for tok in kiwi_tokens if tok]
    if not raw_text:
        return base

    counts: Counter[str] = Counter(base)
    out = list(base)

    surface_counts: Counter[str] = Counter(
        word for word in _SURFACE_WORD_RE.findall(raw_text.lower()) if len(word) >= 2
    )
    for word, count in surface_counts.items():
        diff = count - counts.get(word, 0)
        if diff > 0:
            out.extend([word] * diff)

    for run in _HANGUL_RUN_RE.findall(raw_text):
        for i in range(len(run) - 1):
            out.append(f"bg:{run[i:i + 2]}")
    return out


def mobile_token_counts(raw_text: str, kiwi_tokens: list[str] | str) -> Counter[str]:
    return Counter(mobile_tokens(raw_text, kiwi_tokens))


# ---------------------------------------------------------------------------
# Vector normalization & int8 scalar quantization
# ---------------------------------------------------------------------------


def l2_normalize(values: list[float]) -> list[float]:
    norm_sq = sum(v * v for v in values)
    if norm_sq <= 0.0:
        return [0.0 for _ in values]
    inv = 1.0 / math.sqrt(norm_sq)
    return [v * inv for v in values]


def quantize_int8(values: list[float]) -> tuple[float, bytes]:
    """L2-normalize then symmetrically scalar-quantize into int8."""
    normalized = l2_normalize(values)
    max_abs = max((abs(v) for v in normalized), default=0.0)
    if max_abs <= 1e-12:
        return 1e-9, bytes(len(normalized))
    scale = max_abs / 127.0
    inv = 1.0 / scale
    packed = struct.pack(
        f"<{len(normalized)}b",
        *(max(-127, min(127, int(round(v * inv)))) for v in normalized),
    )
    return float(scale), packed


# ---------------------------------------------------------------------------
# Gemini batch embedding client (x-goog-api-key header ONLY)
# ---------------------------------------------------------------------------


class GeminiEmbeddingClient:
    def __init__(
        self,
        api_key: str,
        model: str = "gemini-embedding-001",
        dim: int = 768,
        timeout_seconds: float = 45.0,
    ):
        self._api_key = api_key.strip()
        raw_model = model.strip()
        if raw_model.startswith("models/"):
            raw_model = raw_model[len("models/") :]
        self.model = raw_model or "gemini-embedding-001"
        self.dim = max(64, min(3072, int(dim)))
        self.timeout_seconds = max(5.0, float(timeout_seconds))

    def embed_documents(self, texts: list[str]) -> list[tuple[float, bytes]]:
        if not texts:
            return []
        if not self._api_key:
            raise MobileExportError(
                "GEMINI_API_KEY_MISSING",
                "GEMINI_API_KEY is not configured in Obsidian secret storage",
            )
        results: list[tuple[float, bytes]] = []
        for start in range(0, len(texts), GEMINI_BATCH_LIMIT):
            batch = texts[start : start + GEMINI_BATCH_LIMIT]
            embeddings = self._request_batch(batch)
            for vec in embeddings:
                results.append(quantize_int8(vec))
        return results

    def _request_batch(self, texts: list[str]) -> list[list[float]]:
        encoded_model = urllib.parse.quote(self.model, safe="")
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{encoded_model}:batchEmbedContents"
        )
        payload = {
            "requests": [
                {
                    "model": f"models/{self.model}",
                    "content": {"parts": [{"text": text}]},
                    "taskType": "RETRIEVAL_DOCUMENT",
                    "outputDimensionality": self.dim,
                }
                for text in texts
            ]
        }
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
            "User-Agent": GEMINI_USER_AGENT,
        }
        max_attempts = 3
        last_error: Exception | None = None
        for attempt in range(max_attempts):
            request = urllib.request.Request(
                endpoint, data=data, method="POST", headers=headers
            )
            try:
                with urllib.request.urlopen(
                    request, timeout=self.timeout_seconds
                ) as response:
                    raw = response.read(32 * 1024 * 1024)
                parsed = json.loads(raw.decode("utf-8"))
                items = parsed.get("embeddings")
                if not isinstance(items, list) or len(items) != len(texts):
                    raise MobileExportError(
                        "GEMINI_BAD_RESPONSE",
                        "Gemini batchEmbedContents returned unexpected embedding count",
                    )
                vectors: list[list[float]] = []
                for item in items:
                    values = item.get("values") if isinstance(item, dict) else None
                    if not isinstance(values, list) or len(values) != self.dim:
                        raise MobileExportError(
                            "GEMINI_BAD_RESPONSE",
                            "Gemini returned unexpected embedding dimension",
                        )
                    vectors.append([float(v) for v in values])
                return vectors
            except urllib.error.HTTPError as exc:
                last_error = exc
                code = exc.code
                if code in {401, 403}:
                    raise MobileExportError(
                        "GEMINI_AUTH_FAILED",
                        f"Gemini API authentication failed (HTTP {code})",
                    ) from exc
                if code in _RETRYABLE_HTTP_CODES and attempt + 1 < max_attempts:
                    retry_after = None
                    with contextlib.suppress(Exception):
                        ra = exc.headers.get("Retry-After") if exc.headers else None
                        if ra is not None:
                            retry_after = float(ra)
                    delay = (
                        min(retry_after, 10.0)
                        if retry_after is not None and retry_after >= 0
                        else min(0.5 * (2**attempt), 4.0) + random.uniform(0, 0.25)
                    )
                    time.sleep(delay)
                    continue
                detail = ""
                raw_error_text = ""
                err_status = ""
                with contextlib.suppress(Exception):
                    raw_error_text = exc.read(8192).decode("utf-8", errors="replace")
                    body = json.loads(raw_error_text)
                    err = body.get("error") if isinstance(body, dict) else None
                    if isinstance(err, dict):
                        if isinstance(err.get("message"), str):
                            detail = err["message"][:160]
                        if isinstance(err.get("status"), str):
                            err_status = err["status"]
                combined = f"{detail} {raw_error_text} {err_status}".lower()
                if code == 400 and (
                    "api key" in combined
                    or "api_key_invalid" in combined
                    or "api_key_not_valid" in combined
                ):
                    raise MobileExportError(
                        "GEMINI_AUTH_FAILED",
                        f"Gemini rejected API key: {detail or 'invalid API key'}",
                    ) from exc
                if code == 429:
                    raise MobileExportError(
                        "GEMINI_RATE_LIMITED", "Gemini embedding rate limit reached"
                    ) from exc
                raise MobileExportError(
                    "GEMINI_REQUEST_FAILED",
                    f"Gemini embedding request failed (HTTP {code})"
                    + (f": {detail}" if detail else ""),
                ) from exc
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                last_error = exc
                if attempt + 1 < max_attempts:
                    time.sleep(min(0.5 * (2**attempt), 4.0) + random.uniform(0, 0.25))
                    continue
                raise MobileExportError(
                    "GEMINI_UNAVAILABLE", "Gemini embedding service unreachable"
                ) from exc
            except json.JSONDecodeError as exc:
                raise MobileExportError(
                    "GEMINI_BAD_RESPONSE", "Gemini returned invalid JSON"
                ) from exc
        raise MobileExportError(
            "GEMINI_UNAVAILABLE", f"Gemini embedding failed: {last_error}"
        )


# ---------------------------------------------------------------------------
# Resumable SQLite embedding cache
# ---------------------------------------------------------------------------


class MobileEmbeddingCache:
    def __init__(self, path: Path):
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(str(self.path))

    def _init_schema(self) -> None:
        conn = self._connect()
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS embeddings (
                    text_hash TEXT PRIMARY KEY,
                    model TEXT NOT NULL,
                    dim INTEGER NOT NULL,
                    scale REAL NOT NULL,
                    vec BLOB NOT NULL,
                    updated_at REAL NOT NULL
                )
                """
            )
            conn.commit()
        finally:
            conn.close()

    @staticmethod
    def hash_key(model: str, dim: int, text: str) -> str:
        return hashlib.sha256(f"{model}:{dim}:{text}".encode("utf-8")).hexdigest()

    def get_many(
        self, model: str, dim: int, hashes: list[str]
    ) -> dict[str, tuple[float, bytes]]:
        if not hashes:
            return {}
        unique = list(dict.fromkeys(hashes))
        found: dict[str, tuple[float, bytes]] = {}
        conn = self._connect()
        try:
            for start in range(0, len(unique), 500):
                batch = unique[start : start + 500]
                placeholders = ",".join("?" for _ in batch)
                rows = conn.execute(
                    f"SELECT text_hash, scale, vec FROM embeddings "
                    f"WHERE model = ? AND dim = ? AND text_hash IN ({placeholders})",
                    [model, dim, *batch],
                ).fetchall()
                for text_hash, scale, vec in rows:
                    vec_bytes = bytes(vec)
                    if len(vec_bytes) == dim:
                        found[str(text_hash)] = (float(scale), vec_bytes)
            return found
        finally:
            conn.close()

    def put_many(
        self, model: str, dim: int, items: list[tuple[str, float, bytes]]
    ) -> None:
        if not items:
            return
        now = time.time()
        conn = self._connect()
        try:
            conn.executemany(
                "INSERT OR REPLACE INTO embeddings "
                "(text_hash, model, dim, scale, vec, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                [
                    (text_hash, model, dim, float(scale), bytes(vec), now)
                    for text_hash, scale, vec in items
                ],
            )
            conn.commit()
        finally:
            conn.close()


# ---------------------------------------------------------------------------
# Snapshot reading / building helpers
# ---------------------------------------------------------------------------


def resolve_snapshot_dir(vault_path: Path, folder: str) -> Path:
    cleaned = (folder or "").strip().replace("\\", "/").strip("/")
    if not cleaned:
        raise MobileExportError(
            "INVALID_SNAPSHOT_FOLDER", "Mobile snapshot folder must not be empty"
        )
    parts = cleaned.split("/")
    if any(part in {"", ".", ".."} for part in parts):
        raise MobileExportError(
            "INVALID_SNAPSHOT_FOLDER",
            f"Mobile snapshot folder contains invalid segment: {folder}",
        )
    if Path(cleaned).is_absolute() or (len(cleaned) >= 2 and cleaned[1] == ":"):
        raise MobileExportError(
            "INVALID_SNAPSHOT_FOLDER",
            "Mobile snapshot folder must be vault-relative",
        )
    if parts[0].lower() == ".obsidian":
        raise MobileExportError(
            "INVALID_SNAPSHOT_FOLDER",
            "Mobile snapshot folder must not target .obsidian",
        )
    vault_root = vault_path.resolve()
    target = (vault_root / cleaned).resolve()
    try:
        target.relative_to(vault_root)
    except ValueError as exc:
        raise MobileExportError(
            "INVALID_SNAPSHOT_FOLDER",
            "Mobile snapshot folder escapes vault root",
        ) from exc
    return target


def _write_bytes_atomic(target: Path, data: bytes) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    temp = target.with_name(f".{target.name}.{uuid.uuid4().hex}.tmp")
    try:
        temp.write_bytes(data)
        os.replace(temp, target)
    except Exception:
        with contextlib.suppress(OSError):
            temp.unlink()
        raise


def _write_sharded(
    directory: Path, prefix: str, data: bytes, max_part_bytes: int | None = None
) -> list[str]:
    limit = MAX_PART_BYTES if max_part_bytes is None else max_part_bytes
    names: list[str] = []
    if not data:
        name = f"{prefix}-000.bin"
        _write_bytes_atomic(directory / name, b"")
        return [name]
    index = 0
    for start in range(0, len(data), limit):
        name = f"{prefix}-{index:03d}.bin"
        _write_bytes_atomic(directory / name, data[start : start + limit])
        names.append(name)
        index += 1
    return names


def _build_inverted_index(
    docs: dict[int, Counter[str]]
) -> dict[str, Any]:
    doc_lens: dict[str, int] = {}
    postings: dict[str, list[int]] = {}
    total_len = 0
    for doc_id in sorted(docs):
        counter = docs[doc_id]
        length = sum(counter.values())
        doc_lens[str(doc_id)] = length
        total_len += length
        for term, tf in counter.items():
            postings.setdefault(term, []).extend([doc_id, int(tf)])
    doc_count = len(docs)
    avgdl = (total_len / doc_count) if doc_count else 0.0
    return {
        "avgdl": round(avgdl, 4),
        "doc_count": doc_count,
        "doc_lens": doc_lens,
        "postings": postings,
    }


def _pack_vector_binary(
    dim: int, entries: list[tuple[int, float, bytes]]
) -> bytes:
    """Pack ``OVSV`` binary vector blob:
    magic(4) + version(u32) + count(u32) + dim(u32) +
    ids(count*u32) + scales(count*f32) + vecs(count*dim*i8).
    """
    ordered = sorted(entries, key=lambda item: item[0])
    count = len(ordered)
    parts: list[bytes] = [
        VEC_MAGIC,
        struct.pack("<III", MOBILE_SCHEMA_VERSION, count, dim),
    ]
    if count:
        parts.append(struct.pack(f"<{count}I", *(item[0] for item in ordered)))
        parts.append(struct.pack(f"<{count}f", *(item[1] for item in ordered)))
        for _cid, _scale, vec_bytes in ordered:
            parts.append(vec_bytes)
    return b"".join(parts)


def _read_db_snapshot(config: SearchConfig) -> dict[str, Any]:
    if not config.db_path.exists():
        raise MobileExportError("INDEX_MISSING", "chunks.db does not exist yet")
    conn = sqlite3.connect(f"{config.db_path.resolve().as_uri()}?mode=ro", uri=True)
    try:
        file_rows = conn.execute(
            "SELECT file_path, file_hash FROM file_state ORDER BY file_path"
        ).fetchall()
        files = [str(r[0]) for r in file_rows]
        file_hashes = {str(r[0]): str(r[1]) for r in file_rows}

        chunk_rows = conn.execute(
            "SELECT c.id, c.file_path, c.chunk_index, c.start_line, "
            "c.heading_path, c.content, c.embedding_text, c.lexical_only, "
            "COALESCE(f.tokens, ''), COALESCE(h.heading_tokens, '') "
            "FROM chunks c "
            "LEFT JOIN chunks_fts f ON f.rowid = c.id "
            "LEFT JOIN chunk_headings_fts h ON h.rowid = c.id "
            "ORDER BY c.id"
        ).fetchall()

        field_rows = conn.execute(
            "SELECT file_path, basename_tokens, directory_tokens, "
            "alias_tokens, tag_tokens, property_tokens FROM file_fields"
        ).fetchall()
    finally:
        conn.close()

    wiki_prefixes = _wiki_prefixes(config)
    wiki_sources: dict[str, list[str]] = {}
    if wiki_prefixes:
        for file_path in files:
            if file_path.startswith(wiki_prefixes):
                sources = _read_sources(config, file_path)
                if sources:
                    wiki_sources[file_path] = sources

    fields_by_file: dict[str, dict[str, str]] = {}
    for row in field_rows:
        fields_by_file[str(row[0])] = {
            "basename": str(row[1]),
            "directory": str(row[2]),
            "aliases": str(row[3]),
            "tags": str(row[4]),
            "properties": str(row[5]),
        }

    chunks: list[dict[str, Any]] = []
    for row in chunk_rows:
        try:
            heading = json.loads(str(row[4]))
            if not isinstance(heading, list):
                heading = []
        except ValueError:
            heading = []
        chunks.append(
            {
                "id": int(row[0]),
                "file_path": str(row[1]),
                "chunk_index": int(row[2]),
                "start_line": int(row[3]),
                "heading_path": [str(h) for h in heading],
                "content": str(row[5]),
                "embedding_text": str(row[6]),
                "lexical_only": bool(row[7]),
                "body_kiwi_tokens": str(row[8]),
                "heading_kiwi_tokens": str(row[9]),
            }
        )

    return {
        "files": files,
        "file_hashes": file_hashes,
        "wiki_sources": wiki_sources,
        "fields_by_file": fields_by_file,
        "chunks": chunks,
    }


def _file_field_tokens(
    file_path: str, raw_fields: dict[str, str]
) -> dict[str, list[str]]:
    stem = Path(file_path).stem.replace("_", " ").replace("-", " ")
    parent = Path(file_path).parent.as_posix()
    directory_raw = "" if parent == "." else parent.replace("_", " ").replace("-", " ").replace("/", " ")
    return {
        "basename": mobile_tokens(stem, raw_fields.get("basename", "")),
        "directory": mobile_tokens(directory_raw, raw_fields.get("directory", "")),
        "aliases": mobile_tokens("", raw_fields.get("aliases", "")),
        "tags": mobile_tokens("", raw_fields.get("tags", "")),
        "properties": mobile_tokens("", raw_fields.get("properties", "")),
    }


# ---------------------------------------------------------------------------
# MobileExportManager — background debounced Base + Delta exporter
# ---------------------------------------------------------------------------


class MobileExportManager:
    def __init__(
        self,
        config: SearchConfig,
        event_sink: Callable[[str, dict[str, Any]], None] | None = None,
        client_factory: Callable[[str, str, int], GeminiEmbeddingClient] | None = None,
    ):
        self.config = config
        self.event_sink = event_sink or (lambda _event, _data: None)
        self._client_factory = client_factory or (
            lambda key, model, dim: GeminiEmbeddingClient(key, model=model, dim=dim)
        )
        self._export_lock = threading.Lock()
        self._timer_lock = threading.Lock()
        self._progress_lock = threading.Lock()
        self._timer: threading.Timer | None = None
        self._pending_force_compact = False
        self._closed = False
        self._state = "idle"
        self._last_error: str | None = None
        self._progress_stage: str | None = None
        self._progress_done = 0
        self._progress_total = 0
        self._cached_count = 0
        self._scheduled_for: float | None = None
        self._cache = MobileEmbeddingCache(config.data_dir / "mobile-embed-cache.db")
        self._state_path = config.data_dir / "mobile-export-state.json"

    def _read_local_state(self) -> dict[str, Any]:
        if not self._state_path.exists():
            return {}
        try:
            data = json.loads(self._state_path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}

    def _write_local_state(self, state: dict[str, Any]) -> None:
        _write_bytes_atomic(
            self._state_path,
            json.dumps(state, ensure_ascii=False, indent=2).encode("utf-8"),
        )

    def _api_key(self) -> str:
        from .llm import _resolve_api_key

        return (_resolve_api_key("GEMINI_API_KEY") or "").strip()

    def emit_status(self) -> None:
        self._emit_status()

    def _emit_status(self, payload: dict[str, Any] | None = None) -> None:
        with contextlib.suppress(Exception):
            self.event_sink(
                "mobile_export",
                payload if payload is not None else self.status(),
            )

    def needs_export(self) -> bool:
        local = self._read_local_state()
        if not local.get("base_generation"):
            return True
        if local.get("folder") != self.config.mobile_snapshot_folder:
            return True
        if local.get("embedding_model") != self.config.mobile_embedding_model:
            return True
        if int(local.get("embedding_dim") or 0) != int(self.config.mobile_embedding_dim):
            return True
        return False

    def status(self) -> dict[str, Any]:
        local = self._read_local_state()
        with self._progress_lock:
            state = self._state
            last_error = self._last_error
            progress_stage = self._progress_stage
            progress_done = self._progress_done
            progress_total = self._progress_total
            cached_count = self._cached_count
            scheduled_for = self._scheduled_for
        if state == "idle" and local.get("base_generation") and not last_error:
            effective_state = "ready"
        else:
            effective_state = state
        return {
            "enabled": bool(self.config.mobile_export_enabled),
            "state": effective_state,
            "folder": self.config.mobile_snapshot_folder,
            "exported_folder": local.get("folder"),
            "embedding_model": self.config.mobile_embedding_model,
            "embedding_dim": int(self.config.mobile_embedding_dim),
            "base_generation": local.get("base_generation"),
            "delta_generation": local.get("delta_generation"),
            "file_count": int(local.get("file_count") or 0),
            "chunk_count": int(local.get("chunk_count") or 0),
            "delta_chunk_count": int(local.get("delta_chunk_count") or 0),
            "total_bytes": int(local.get("total_bytes") or 0),
            "last_exported_at": local.get("last_exported_at"),
            "last_error": last_error,
            "has_api_key": bool(self._api_key()),
            "progress_stage": progress_stage,
            "progress_done": progress_done,
            "progress_total": progress_total,
            "cached_count": cached_count,
            "scheduled_for": scheduled_for,
        }

    def cancel_scheduled(self) -> None:
        with self._timer_lock:
            if self._timer is not None:
                self._timer.cancel()
                self._timer = None
            self._pending_force_compact = False
        with self._progress_lock:
            self._scheduled_for = None
            if self._state == "scheduled":
                self._state = "idle"
        self._emit_status()

    def schedule_export(self, *, force_compact: bool = False) -> None:
        """Schedule a debounced background export if enabled and key present."""
        if self._closed or not self.config.mobile_export_enabled:
            return
        if not self._api_key():
            return
        delay = max(0.0, float(self.config.mobile_export_auto_debounce_seconds))
        with self._timer_lock:
            if self._closed:
                return
            if force_compact:
                self._pending_force_compact = True
            if self._timer is not None:
                self._timer.cancel()
            scheduled_for = time.time() + delay
            self._timer = threading.Timer(delay, self._run_scheduled)
            self._timer.daemon = True
            with self._progress_lock:
                self._scheduled_for = scheduled_for
                if self._state != "exporting":
                    self._state = "scheduled"
            self._timer.start()
        self._emit_status()

    def _run_scheduled(self) -> None:
        with self._timer_lock:
            force = self._pending_force_compact
            self._pending_force_compact = False
            self._timer = None
        if self._closed or not self.config.mobile_export_enabled:
            return
        try:
            self.export(force_compact=force)
        except Exception as exc:
            # export() already records _last_error/_state and emits mobile_export.
            with contextlib.suppress(Exception):
                self.event_sink(
                    "warning",
                    {"code": "MOBILE_EXPORT_FAILED", "message": str(exc)},
                )

    def close(self) -> None:
        with self._timer_lock:
            self._closed = True
            if self._timer is not None:
                self._timer.cancel()
                self._timer = None
            self._pending_force_compact = False
        with self._progress_lock:
            self._scheduled_for = None

    def export(self, *, force_compact: bool = False) -> dict[str, Any]:
        with self._export_lock:
            with self._timer_lock:
                if self._timer is not None:
                    self._timer.cancel()
                    self._timer = None
                force_compact = force_compact or self._pending_force_compact
                self._pending_force_compact = False
            with self._progress_lock:
                self._state = "exporting"
                self._last_error = None
                self._progress_stage = "reading_db"
                self._progress_done = 0
                self._progress_total = 0
                self._cached_count = 0
                self._scheduled_for = None
            self._emit_status()
            try:
                self._export_locked(force_compact=force_compact)
                with self._progress_lock:
                    self._state = "ready"
                    self._progress_stage = None
                    self._progress_done = 0
                    self._progress_total = 0
                    self._cached_count = 0
                result = self.status()
                self._emit_status(result)
                return result
            except Exception as exc:
                with self._progress_lock:
                    self._state = "error"
                    self._last_error = str(exc)
                    self._progress_stage = None
                    self._progress_done = 0
                    self._progress_total = 0
                    self._cached_count = 0
                self._emit_status()
                raise

    @staticmethod
    def _snapshot_fingerprint(
        file_hashes: dict[str, str], wiki_sources: dict[str, list[str]]
    ) -> str:
        payload = json.dumps(
            {"file_hashes": file_hashes, "wiki_sources": wiki_sources},
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    def _resolve_embeddings(
        self,
        model: str,
        dim: int,
        chunks: list[dict[str, Any]],
    ) -> dict[int, tuple[float, bytes]]:
        targets = [
            c
            for c in chunks
            if not c["lexical_only"] and str(c.get("embedding_text") or "").strip()
        ]
        if not targets:
            return {}
        hashes = [
            self._cache.hash_key(model, dim, c["embedding_text"]) for c in targets
        ]
        cached = self._cache.get_many(model, dim, hashes)
        total_targets = len(targets)
        cached_targets = sum(1 for h in hashes if h in cached)
        with self._progress_lock:
            self._progress_stage = "embedding"
            self._progress_done = cached_targets
            self._progress_total = total_targets
            self._cached_count = cached_targets
        self._emit_status()

        missing_by_hash: dict[str, str] = {}
        for chunk, text_hash in zip(targets, hashes, strict=True):
            if text_hash not in cached and text_hash not in missing_by_hash:
                missing_by_hash[text_hash] = chunk["embedding_text"]

        if missing_by_hash:
            api_key = self._api_key()
            if not api_key:
                raise MobileExportError(
                    "GEMINI_API_KEY_MISSING",
                    "GEMINI_API_KEY is not configured in Obsidian secret storage",
                )
            client = self._client_factory(api_key, model, dim)
            missing_hashes = list(missing_by_hash.keys())
            missing_texts = [missing_by_hash[h] for h in missing_hashes]
            for start in range(0, len(missing_hashes), GEMINI_BATCH_LIMIT):
                if self._closed:
                    raise MobileExportError(
                        "EXPORT_CANCELLED", "Mobile export aborted on shutdown"
                    )
                batch_hashes = missing_hashes[start : start + GEMINI_BATCH_LIMIT]
                batch_texts = missing_texts[start : start + GEMINI_BATCH_LIMIT]
                vectors = client.embed_documents(batch_texts)
                to_store = [
                    (h, scale, vec)
                    for h, (scale, vec) in zip(batch_hashes, vectors, strict=True)
                ]
                self._cache.put_many(model, dim, to_store)
                for h, scale, vec in to_store:
                    cached[h] = (scale, vec)
                done_targets = sum(1 for h in hashes if h in cached)
                with self._progress_lock:
                    self._progress_done = done_targets
                self._emit_status()

        resolved: dict[int, tuple[float, bytes]] = {}
        for chunk, text_hash in zip(targets, hashes, strict=True):
            resolved[chunk["id"]] = cached[text_hash]
        return resolved

    def _base_manifest_valid(
        self,
        snapshot_dir: Path,
        local: dict[str, Any],
        folder: str,
        model: str,
        dim: int,
    ) -> bool:
        if not local.get("base_generation"):
            return False
        if (
            local.get("embedding_model") != model
            or int(local.get("embedding_dim") or 0) != dim
        ):
            return False
        if local.get("folder") != folder:
            return False
        manifest_path = snapshot_dir / "manifest.json"
        if not manifest_path.is_file():
            return False
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return False
        if manifest.get("base_generation") != local.get("base_generation"):
            return False
        base_files = manifest.get("base_files") or {}
        for key in ("chunks", "lex", "vec"):
            parts = base_files.get(key)
            if not isinstance(parts, list) or not parts:
                return False
            if any(not (snapshot_dir / str(name)).is_file() for name in parts):
                return False
        return True

    def _export_locked(self, *, force_compact: bool) -> dict[str, Any]:
        folder = self.config.mobile_snapshot_folder
        model = self.config.mobile_embedding_model
        dim = int(self.config.mobile_embedding_dim)
        snapshot_dir = resolve_snapshot_dir(self.config.vault_path, folder)
        snapshot_dir.mkdir(parents=True, exist_ok=True)
        snap = _read_db_snapshot(self.config)
        current_fp = self._snapshot_fingerprint(snap["file_hashes"], snap["wiki_sources"])
        local = self._read_local_state()

        can_delta = (
            not force_compact
            and self._base_manifest_valid(snapshot_dir, local, folder, model, dim)
            and isinstance(local.get("base_file_hashes"), dict)
        )
        if not can_delta:
            return self._write_full_base(
                snapshot_dir, folder, snap, current_fp, local, model, dim
            )

        # Short-circuit no-op exports so identical DB state never rewrites
        # delta/manifest files or triggers Remotely Save churn.
        existing_delta_gen = local.get("delta_generation")
        if (
            existing_delta_gen
            and local.get("last_exported_fingerprint") == current_fp
            and (snapshot_dir / f"delta-{existing_delta_gen}.json.gz").is_file()
        ):
            return self.status()

        base_hashes: dict[str, str] = local["base_file_hashes"]
        current_hashes: dict[str, str] = snap["file_hashes"]
        deleted_files = sorted(
            fp for fp, old_hash in base_hashes.items()
            if fp not in current_hashes or current_hashes[fp] != old_hash
        )
        upserted_paths = sorted(
            fp for fp, cur_hash in current_hashes.items()
            if fp not in base_hashes or base_hashes[fp] != cur_hash
        )
        upserted_set = set(upserted_paths)
        delta_chunks = [c for c in snap["chunks"] if c["file_path"] in upserted_set]

        if (
            len(upserted_paths) > DELTA_COMPACT_FILE_THRESHOLD
            or len(delta_chunks) > DELTA_COMPACT_CHUNK_THRESHOLD
        ):
            return self._write_full_base(
                snapshot_dir, folder, snap, current_fp, local, model, dim
            )

        delta_bytes, manifest, delta_name, delta_gen = self._build_delta_payload(
            snapshot_dir, local, snap, deleted_files, upserted_paths, delta_chunks, model, dim
        )
        if len(delta_bytes) > DELTA_COMPACT_BYTES_THRESHOLD:
            return self._write_full_base(
                snapshot_dir, folder, snap, current_fp, local, model, dim
            )

        old_delta_name = (
            f"delta-{existing_delta_gen}.json.gz" if existing_delta_gen else None
        )
        manifest_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode(
            "utf-8"
        )
        _write_bytes_atomic(snapshot_dir / delta_name, delta_bytes)
        _write_bytes_atomic(snapshot_dir / "manifest.json", manifest_bytes)
        if old_delta_name and old_delta_name != delta_name:
            with contextlib.suppress(OSError):
                (snapshot_dir / old_delta_name).unlink()

        total_bytes = int(local.get("total_bytes") or 0)
        computed_bytes = 0
        all_ok = True
        base_files = manifest.get("base_files") or {}
        part_names: list[str] = []
        for key in ("chunks", "lex", "vec"):
            parts = base_files.get(key)
            if isinstance(parts, list):
                part_names.extend(str(name) for name in parts)
        for name in [*part_names, delta_name, "manifest.json"]:
            try:
                computed_bytes += (snapshot_dir / name).stat().st_size
            except OSError:
                all_ok = False
                break
        if all_ok and computed_bytes > 0:
            total_bytes = computed_bytes

        self._write_local_state(
            {
                **local,
                "delta_generation": delta_gen,
                "last_exported_fingerprint": current_fp,
                "file_count": len(snap["files"]),
                "chunk_count": len(snap["chunks"]),
                "delta_chunk_count": len(delta_chunks),
                "total_bytes": total_bytes,
                "last_exported_at": manifest["updated_at"],
            }
        )
        return self.status()

    def _build_delta_payload(
        self,
        snapshot_dir: Path,
        local: dict[str, Any],
        snap: dict[str, Any],
        deleted_files: list[str],
        upserted_paths: list[str],
        delta_chunks: list[dict[str, Any]],
        model: str,
        dim: int,
    ) -> tuple[bytes, dict[str, Any], str, str]:
        embeddings = self._resolve_embeddings(model, dim, delta_chunks)
        with self._progress_lock:
            self._progress_stage = "writing_snapshot"
        self._emit_status()
        chunks_by_file: dict[str, list[dict[str, Any]]] = {}
        for chunk in delta_chunks:
            chunks_by_file.setdefault(chunk["file_path"], []).append(chunk)

        upserted_files: list[dict[str, Any]] = []
        for file_path in upserted_paths:
            raw_fields = snap["fields_by_file"].get(file_path, {})
            field_tokens = _file_field_tokens(file_path, raw_fields)
            file_chunks_payload: list[dict[str, Any]] = []
            for chunk in sorted(
                chunks_by_file.get(file_path, []), key=lambda c: c["chunk_index"]
            ):
                vec_info = embeddings.get(chunk["id"])
                heading_text = " ".join(chunk["heading_path"])
                file_chunks_payload.append(
                    {
                        "id": chunk["id"],
                        "chunk_index": chunk["chunk_index"],
                        "start_line": chunk["start_line"],
                        "heading_path": chunk["heading_path"],
                        "content": chunk["content"],
                        "lexical_only": bool(chunk["lexical_only"]),
                        "body_tokens": mobile_tokens(
                            chunk["content"], chunk["body_kiwi_tokens"]
                        ),
                        "heading_tokens": mobile_tokens(
                            heading_text, chunk["heading_kiwi_tokens"]
                        ),
                        "vec_scale": vec_info[0] if vec_info else None,
                        "vec_b64": base64.b64encode(vec_info[1]).decode("ascii")
                        if vec_info
                        else None,
                    }
                )
            upserted_files.append(
                {
                    "file_path": file_path,
                    "file_hash": snap["file_hashes"][file_path],
                    "fields": field_tokens,
                    "wiki_sources": snap["wiki_sources"].get(file_path, []),
                    "chunks": file_chunks_payload,
                }
            )

        base_gen = str(local["base_generation"])
        delta_gen = uuid.uuid4().hex[:12]
        delta_obj = {
            "schema_version": MOBILE_SCHEMA_VERSION,
            "base_generation": base_gen,
            "delta_generation": delta_gen,
            "deleted_files": deleted_files,
            "upserted_files": upserted_files,
        }
        delta_bytes = gzip.compress(
            json.dumps(delta_obj, ensure_ascii=False, separators=(",", ":")).encode(
                "utf-8"
            ),
            compresslevel=6,
        )
        delta_name = f"delta-{delta_gen}.json.gz"
        existing_manifest = json.loads(
            (snapshot_dir / "manifest.json").read_text(encoding="utf-8")
        )
        manifest = {
            "schema_version": MOBILE_SCHEMA_VERSION,
            "embedding_model": model,
            "embedding_dim": dim,
            "base_generation": base_gen,
            "delta_generation": delta_gen,
            "base_files": existing_manifest["base_files"],
            "delta_file": delta_name,
            "file_count": len(snap["files"]),
            "chunk_count": len(snap["chunks"]),
            "delta_chunk_count": len(delta_chunks),
            "updated_at": time.time(),
        }
        return delta_bytes, manifest, delta_name, delta_gen

    def _write_full_base(
        self,
        snapshot_dir: Path,
        folder: str,
        snap: dict[str, Any],
        current_fp: str,
        prev_local: dict[str, Any],
        model: str,
        dim: int,
    ) -> dict[str, Any]:
        chunks = snap["chunks"]
        files: list[str] = snap["files"]
        file_idx_map = {fp: idx for idx, fp in enumerate(files)}
        embeddings = self._resolve_embeddings(model, dim, chunks)
        with self._progress_lock:
            self._progress_stage = "writing_snapshot"
        self._emit_status()

        compact_chunks: list[list[Any]] = []
        body_docs: dict[int, Counter[str]] = {}
        heading_docs: dict[int, Counter[str]] = {}
        vec_entries: list[tuple[int, float, bytes]] = []

        for chunk in chunks:
            cid = chunk["id"]
            fidx = file_idx_map.get(chunk["file_path"])
            if fidx is None:
                continue
            compact_chunks.append(
                [
                    cid,
                    fidx,
                    chunk["chunk_index"],
                    chunk["start_line"],
                    chunk["heading_path"],
                    chunk["content"],
                    1 if chunk["lexical_only"] else 0,
                ]
            )
            body_docs[cid] = mobile_token_counts(
                chunk["content"], chunk["body_kiwi_tokens"]
            )
            heading_docs[cid] = mobile_token_counts(
                " ".join(chunk["heading_path"]), chunk["heading_kiwi_tokens"]
            )
            vec_info = embeddings.get(cid)
            if vec_info is not None:
                vec_entries.append((cid, vec_info[0], vec_info[1]))

        file_field_docs: list[dict[int, Counter[str]]] = [{} for _ in _FIELD_NAMES]
        for file_path in files:
            fidx = file_idx_map[file_path]
            raw_fields = snap["fields_by_file"].get(file_path, {})
            field_tokens = _file_field_tokens(file_path, raw_fields)
            for idx, field_name in enumerate(_FIELD_NAMES):
                file_field_docs[idx][fidx] = Counter(field_tokens[field_name])

        base_gen = uuid.uuid4().hex[:12]
        delta_gen = uuid.uuid4().hex[:12]

        chunks_payload = gzip.compress(
            json.dumps(
                {
                    "schema_version": MOBILE_SCHEMA_VERSION,
                    "base_generation": base_gen,
                    "files": files,
                    "file_hashes": snap["file_hashes"],
                    "wiki_sources": snap["wiki_sources"],
                    "chunks": compact_chunks,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            ).encode("utf-8"),
            compresslevel=6,
        )
        lex_payload = gzip.compress(
            json.dumps(
                {
                    "schema_version": MOBILE_SCHEMA_VERSION,
                    "base_generation": base_gen,
                    "body": _build_inverted_index(body_docs),
                    "heading": _build_inverted_index(heading_docs),
                    "file": {
                        "weights": _FIELD_WEIGHTS,
                        "fields": [_build_inverted_index(docs) for docs in file_field_docs],
                    },
                },
                ensure_ascii=False,
                separators=(",", ":"),
            ).encode("utf-8"),
            compresslevel=6,
        )
        vec_payload = _pack_vector_binary(dim, vec_entries)

        chunk_parts = _write_sharded(snapshot_dir, f"base-{base_gen}-chunks", chunks_payload)
        lex_parts = _write_sharded(snapshot_dir, f"base-{base_gen}-lex", lex_payload)
        vec_parts = _write_sharded(snapshot_dir, f"base-{base_gen}-vec", vec_payload)

        delta_name = f"delta-{delta_gen}.json.gz"
        delta_bytes = gzip.compress(
            json.dumps(
                {
                    "schema_version": MOBILE_SCHEMA_VERSION,
                    "base_generation": base_gen,
                    "delta_generation": delta_gen,
                    "deleted_files": [],
                    "upserted_files": [],
                },
                ensure_ascii=False,
                separators=(",", ":"),
            ).encode("utf-8"),
            compresslevel=6,
        )
        _write_bytes_atomic(snapshot_dir / delta_name, delta_bytes)

        now = time.time()
        manifest = {
            "schema_version": MOBILE_SCHEMA_VERSION,
            "embedding_model": model,
            "embedding_dim": dim,
            "base_generation": base_gen,
            "delta_generation": delta_gen,
            "base_files": {
                "chunks": chunk_parts,
                "lex": lex_parts,
                "vec": vec_parts,
            },
            "delta_file": delta_name,
            "file_count": len(files),
            "chunk_count": len(compact_chunks),
            "delta_chunk_count": 0,
            "updated_at": now,
        }
        manifest_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode(
            "utf-8"
        )
        _write_bytes_atomic(snapshot_dir / "manifest.json", manifest_bytes)
        total_bytes = (
            len(chunks_payload)
            + len(lex_payload)
            + len(vec_payload)
            + len(delta_bytes)
            + len(manifest_bytes)
        )

        # Clean up stale previous base/delta artifacts and old orphaned temp files
        # AFTER manifest swap.
        active = set(chunk_parts + lex_parts + vec_parts + [delta_name, "manifest.json"])
        cutoff = time.time() - 300.0
        for entry in snapshot_dir.iterdir():
            if not entry.is_file() or entry.name in active:
                continue
            if entry.name.startswith("base-") or entry.name.startswith("delta-"):
                with contextlib.suppress(OSError):
                    entry.unlink()
            elif entry.name.startswith(".") and entry.name.endswith(".tmp"):
                with contextlib.suppress(OSError):
                    if entry.stat().st_mtime < cutoff:
                        entry.unlink()

        self._write_local_state(
            {
                "base_generation": base_gen,
                "delta_generation": delta_gen,
                "embedding_model": model,
                "embedding_dim": dim,
                "folder": folder,
                "last_exported_fingerprint": current_fp,
                "base_file_hashes": snap["file_hashes"],
                "file_count": len(files),
                "chunk_count": len(compact_chunks),
                "delta_chunk_count": 0,
                "total_bytes": total_bytes,
                "last_exported_at": now,
            }
        )
        return self.status()

    def embed_knotes_chunks(
        self,
        texts: list[str],
        *,
        model: str = "gemini-embedding-001",
        dim: int = 768,
    ) -> dict[str, Any]:
        """Embed knotes-mobile/1 chunks via Gemini API with SHA-256 SQLite cache.

        Reuses the local cache outside the vault (`mobile-embed-cache.db`) so only
        changed chunks call `batchEmbedContents` with `taskType=RETRIEVAL_DOCUMENT`.
        Transmits `GEMINI_API_KEY` via `x-goog-api-key` header only; never logs keys
        or text content. Does not touch the legacy `mobile-index` snapshot folder.
        """
        if not texts:
            return {
                "model": model,
                "dim": dim,
                "has_api_key": bool(self._api_key()),
                "cached_count": 0,
                "embedded_count": 0,
                "items": [],
            }

        hashes = [self._cache.hash_key(model, dim, text) for text in texts]
        cached = self._cache.get_many(model, dim, hashes)
        misses: list[tuple[str, str]] = []
        seen_miss: set[str] = set()
        for h, text in zip(hashes, texts):
            if h not in cached and h not in seen_miss:
                seen_miss.add(h)
                misses.append((h, text))

        embedded_count = 0
        if misses:
            api_key = self._api_key()
            if not api_key:
                raise MobileExportError(
                    "GEMINI_API_KEY_MISSING",
                    "GEMINI_API_KEY is not configured in Obsidian secret storage",
                )
            client = self._client_factory(api_key, model, dim)
            to_store: list[tuple[str, float, bytes]] = []
            for start in range(0, len(misses), GEMINI_BATCH_LIMIT):
                batch = misses[start : start + GEMINI_BATCH_LIMIT]
                batch_vectors = client.embed_documents([text for _h, text in batch])
                for (h, _text), (scale, vec_bytes) in zip(batch, batch_vectors):
                    cached[h] = (scale, vec_bytes)
                    to_store.append((h, scale, vec_bytes))
                embedded_count += len(batch)
            self._cache.put_many(model, dim, to_store)

        items: list[dict[str, Any]] = []
        for h in hashes:
            scale, vec_bytes = cached[h]
            if len(vec_bytes) != dim or not math.isfinite(scale) or scale <= 0.0:
                raise MobileExportError(
                    "INVALID_CACHED_VECTOR",
                    "Embedded chunk vector failed dimension or scale validation",
                )
            items.append(
                {
                    "scale": float(scale),
                    "vector_b64": base64.b64encode(vec_bytes).decode("ascii"),
                }
            )

        return {
            "model": model,
            "dim": dim,
            "has_api_key": bool(self._api_key()),
            "cached_count": len(texts) - embedded_count,
            "embedded_count": embedded_count,
            "items": items,
        }
