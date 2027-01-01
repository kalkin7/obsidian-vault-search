from __future__ import annotations

import hashlib
import json
import sqlite3
import time
from pathlib import Path
from typing import Any

STATE_SCHEMA_VERSION = 2


def compute_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8", errors="replace")).hexdigest()


def init_db(path: Path) -> sqlite3.Connection:
    connection = sqlite3.connect(str(path))
    current_version = int(connection.execute("PRAGMA user_version").fetchone()[0])
    if current_version > STATE_SCHEMA_VERSION:
        connection.close()
        raise RuntimeError(
            f"Unsupported future state schema version {current_version}; expected at most "
            f"{STATE_SCHEMA_VERSION}")
    connection.executescript("""
        PRAGMA journal_mode=DELETE;
        CREATE TABLE IF NOT EXISTS chunks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            file_path TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            content TEXT NOT NULL,
            heading_path TEXT NOT NULL,
            start_line INTEGER NOT NULL,
            end_line INTEGER NOT NULL,
            embedding_text TEXT NOT NULL,
            lexical_only INTEGER NOT NULL DEFAULT 0,
            UNIQUE(file_path, chunk_index)
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(tokens, tokenize='ascii');
        CREATE TABLE IF NOT EXISTS file_fields (
            file_path TEXT NOT NULL UNIQUE,
            basename_tokens TEXT NOT NULL,
            directory_tokens TEXT NOT NULL,
            alias_tokens TEXT NOT NULL,
            tag_tokens TEXT NOT NULL,
            property_tokens TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS file_nav_meta (
            file_path TEXT PRIMARY KEY,
            stem_norm TEXT NOT NULL,
            title_norm TEXT NOT NULL,
            aliases_json TEXT NOT NULL,
            props_json TEXT NOT NULL,
            tags_json TEXT NOT NULL DEFAULT '[]',
            dates_json TEXT NOT NULL DEFAULT '{}',
            num_props_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS file_fields_fts USING fts5(
            basename_tokens, directory_tokens, alias_tokens, tag_tokens, property_tokens,
            tokenize='ascii'
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS chunk_headings_fts USING fts5(
            heading_tokens, tokenize='ascii'
        );
        CREATE TABLE IF NOT EXISTS file_state (
            file_path TEXT PRIMARY KEY,
            file_hash TEXT NOT NULL,
            chunk_count INTEGER NOT NULL,
            indexed_at REAL NOT NULL,
            file_size INTEGER NOT NULL,
            modified_ns INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS pending_paths (
            file_path TEXT PRIMARY KEY,
            operation TEXT NOT NULL,
            queued_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS index_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS idx_chunks_file ON chunks(file_path);
    """)
    connection.execute(f"PRAGMA user_version={STATE_SCHEMA_VERSION}")
    connection.commit()
    return connection


def ensure_lexical_schema(connection: sqlite3.Connection) -> None:
    connection.executescript("""
        CREATE TABLE IF NOT EXISTS file_fields (
            file_path TEXT NOT NULL UNIQUE,
            basename_tokens TEXT NOT NULL,
            directory_tokens TEXT NOT NULL,
            alias_tokens TEXT NOT NULL,
            tag_tokens TEXT NOT NULL,
            property_tokens TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS file_nav_meta (
            file_path TEXT PRIMARY KEY,
            stem_norm TEXT NOT NULL,
            title_norm TEXT NOT NULL,
            aliases_json TEXT NOT NULL,
            props_json TEXT NOT NULL,
            tags_json TEXT NOT NULL DEFAULT '[]',
            dates_json TEXT NOT NULL DEFAULT '{}',
            num_props_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS file_fields_fts USING fts5(
            basename_tokens, directory_tokens, alias_tokens, tag_tokens, property_tokens,
            tokenize='ascii'
        );
        CREATE VIRTUAL TABLE IF NOT EXISTS chunk_headings_fts USING fts5(
            heading_tokens, tokenize='ascii'
        );
    """)


    nav_columns = {str(row[1]) for row in connection.execute("PRAGMA table_info(file_nav_meta)")}
    if "tags_json" not in nav_columns:
        connection.execute(
            "ALTER TABLE file_nav_meta ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]'"
        )
    if "dates_json" not in nav_columns:
        connection.execute(
            "ALTER TABLE file_nav_meta ADD COLUMN dates_json TEXT NOT NULL DEFAULT '{}'"
        )
    if "num_props_json" not in nav_columns:
        connection.execute(
            "ALTER TABLE file_nav_meta ADD COLUMN num_props_json TEXT NOT NULL DEFAULT '{}'"
        )


def lexical_index_problems(connection: sqlite3.Connection) -> list[str]:
    required = {
        "chunks", "chunks_fts", "file_state", "file_fields",
        "file_fields_fts", "chunk_headings_fts", "file_nav_meta",
    }
    existing = {str(row[0]) for row in connection.execute(
        "SELECT name FROM sqlite_master WHERE type='table'").fetchall()}
    missing = sorted(required - existing)
    if missing:
        return ["missing lexical tables: " + ", ".join(missing)]

    problems: list[str] = []
    file_count = int(connection.execute("SELECT COUNT(*) FROM file_state").fetchone()[0])
    field_count = int(connection.execute("SELECT COUNT(*) FROM file_fields").fetchone()[0])
    field_fts_count = int(connection.execute(
        "SELECT COUNT(*) FROM file_fields_fts").fetchone()[0])
    nav_cols = {
        str(row[1])
        for row in connection.execute("PRAGMA table_info(file_nav_meta)").fetchall()
    }
    if not {"tags_json", "dates_json", "num_props_json"}.issubset(nav_cols):
        problems.append("file_nav_meta missing extended columns")
    nav_count = int(connection.execute("SELECT COUNT(*) FROM file_nav_meta").fetchone()[0])
    if nav_count != file_count:
        problems.append(
            f"file_nav_meta row count mismatch: state={file_count}, nav={nav_count}"
        )
    chunk_count = int(connection.execute("SELECT COUNT(*) FROM chunks").fetchone()[0])
    body_count = int(connection.execute("SELECT COUNT(*) FROM chunks_fts").fetchone()[0])
    heading_count = int(connection.execute(
        "SELECT COUNT(*) FROM chunk_headings_fts").fetchone()[0])
    if field_count != file_count or field_fts_count != field_count:
        problems.append(
            f"file lexical row count mismatch: state={file_count}, fields={field_count},"
            f" fts={field_fts_count}")
    if body_count != chunk_count:
        problems.append(f"body lexical row count mismatch: chunks={chunk_count}, fts={body_count}")
    if heading_count != chunk_count:
        problems.append(
            f"heading lexical row count mismatch: chunks={chunk_count}, fts={heading_count}")
    heading_difference = int(connection.execute("""
        SELECT COUNT(*) FROM (
            SELECT id AS rowid FROM chunks
            EXCEPT SELECT rowid FROM chunk_headings_fts
        )
    """).fetchone()[0]) + int(connection.execute("""
        SELECT COUNT(*) FROM (
            SELECT rowid FROM chunk_headings_fts
            EXCEPT SELECT id AS rowid FROM chunks
        )
    """).fetchone()[0])
    if heading_difference:
        problems.append("chunk_headings_fts rowids do not match chunks.id")
    return problems


def ensure_state_schema(connection: sqlite3.Connection) -> None:
    version = int(connection.execute("PRAGMA user_version").fetchone()[0])
    if version > STATE_SCHEMA_VERSION:
        raise RuntimeError(
            f"Unsupported future state schema version {version}; expected at most "
            f"{STATE_SCHEMA_VERSION}")
    columns = {str(row[1]) for row in connection.execute("PRAGMA table_info(file_state)")}
    if "file_size" not in columns:
        connection.execute(
            "ALTER TABLE file_state ADD COLUMN file_size INTEGER NOT NULL DEFAULT 0")
    if "modified_ns" not in columns:
        connection.execute(
            "ALTER TABLE file_state ADD COLUMN modified_ns INTEGER NOT NULL DEFAULT 0")
    connection.execute("""
        CREATE TABLE IF NOT EXISTS pending_paths (
            file_path TEXT PRIMARY KEY,
            operation TEXT NOT NULL,
            queued_at REAL NOT NULL
        )
    """)
    connection.execute(f"PRAGMA user_version={STATE_SCHEMA_VERSION}")


def state_schema_problems(connection: sqlite3.Connection) -> list[str]:
    problems: list[str] = []
    version = int(connection.execute("PRAGMA user_version").fetchone()[0])
    if version != STATE_SCHEMA_VERSION:
        problems.append(
            f"state schema version: expected {STATE_SCHEMA_VERSION}, found {version}")

    file_columns = {str(row[1]): row for row in connection.execute(
        "PRAGMA table_info(file_state)").fetchall()}
    for name in ("file_size", "modified_ns"):
        column = file_columns.get(name)
        if column is None:
            problems.append(f"file_state.{name} missing")
        elif str(column[2]).upper() != "INTEGER" or int(column[3]) != 1:
            problems.append(f"file_state.{name} must be INTEGER NOT NULL")

    pending_columns = {str(row[1]): row for row in connection.execute(
        "PRAGMA table_info(pending_paths)").fetchall()}
    expected_pending = {
        "file_path": ("TEXT", 0, 1),
        "operation": ("TEXT", 1, 0),
        "queued_at": ("REAL", 1, 0),
    }
    for name, (kind, not_null, primary_key) in expected_pending.items():
        column = pending_columns.get(name)
        if column is None:
            problems.append(f"pending_paths.{name} missing")
        elif (str(column[2]).upper(), int(column[3]), int(column[5])) != (
                kind, not_null, primary_key):
            problems.append(f"pending_paths.{name} has invalid definition")
    return problems


def insert_chunk(connection: sqlite3.Connection, file_path: str, chunk_index: int,
                 content: str, tokens: list[str], heading_path: tuple[str, ...] = (),
                 start_line: int = 1, end_line: int = 1,
                 embedding_text: str | None = None, lexical_only: bool = False,
                 heading_tokens: list[str] | None = None) -> int:
    cursor = connection.execute(
        "INSERT INTO chunks (file_path, chunk_index, content, heading_path, start_line,"
        " end_line, embedding_text, lexical_only) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (file_path, chunk_index, content, json.dumps(heading_path, ensure_ascii=False),
         start_line, end_line, embedding_text if embedding_text is not None else content,
         int(lexical_only)),
    )
    row_id = int(cursor.lastrowid)
    connection.execute("INSERT INTO chunks_fts(rowid, tokens) VALUES (?, ?)",
                       (row_id, " ".join(tokens)))
    connection.execute(
        "INSERT INTO chunk_headings_fts(rowid, heading_tokens) VALUES (?, ?)",
        (row_id, " ".join(heading_tokens or [])),
    )
    return row_id


def upsert_file_fields(connection: sqlite3.Connection, file_path: str,
                       basename_tokens: list[str], directory_tokens: list[str],
                       alias_tokens: list[str], tag_tokens: list[str],
                       property_tokens: list[str]) -> None:
    existing = connection.execute(
        "SELECT rowid FROM file_fields WHERE file_path = ?", (file_path,)).fetchone()
    values = tuple(" ".join(tokens) for tokens in (
        basename_tokens, directory_tokens, alias_tokens, tag_tokens, property_tokens))
    if existing is None:
        cursor = connection.execute(
            "INSERT INTO file_fields (file_path, basename_tokens, directory_tokens, alias_tokens,"
            " tag_tokens, property_tokens) VALUES (?, ?, ?, ?, ?, ?)", (file_path, *values))
        row_id = int(cursor.lastrowid)
    else:
        row_id = int(existing[0])
        connection.execute("DELETE FROM file_fields_fts WHERE rowid = ?", (row_id,))
        connection.execute(
            "UPDATE file_fields SET basename_tokens=?, directory_tokens=?, alias_tokens=?,"
            " tag_tokens=?, property_tokens=? WHERE rowid=?", (*values, row_id))
    connection.execute(
        "INSERT INTO file_fields_fts (rowid, basename_tokens, directory_tokens, alias_tokens,"
        " tag_tokens, property_tokens) VALUES (?, ?, ?, ?, ?, ?)", (row_id, *values))


def upsert_file_nav_meta(
    connection: sqlite3.Connection,
    file_path: str,
    stem_norm: str,
    title_norm: str,
    aliases: list[str],
    properties: dict[str, list[str]],
    tags: list[str] | None = None,
    dates: dict[str, str] | None = None,
    numeric_props: dict[str, list[float]] | None = None,
) -> None:
    if not _has_table(connection, "file_nav_meta"):
        ensure_lexical_schema(connection)
    nav_columns = {str(row[1]) for row in connection.execute("PRAGMA table_info(file_nav_meta)")}
    if "tags_json" in nav_columns and "dates_json" in nav_columns and "num_props_json" in nav_columns:
        connection.execute(
            "INSERT OR REPLACE INTO file_nav_meta "
            "(file_path, stem_norm, title_norm, aliases_json, props_json, "
            "tags_json, dates_json, num_props_json) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                file_path,
                stem_norm,
                title_norm,
                json.dumps(aliases, ensure_ascii=False),
                json.dumps(properties, ensure_ascii=False),
                json.dumps(tags or [], ensure_ascii=False),
                json.dumps(dates or {}, ensure_ascii=False),
                json.dumps(numeric_props or {}, ensure_ascii=False),
            ),
        )
    else:
        connection.execute(
            "INSERT OR REPLACE INTO file_nav_meta "
            "(file_path, stem_norm, title_norm, aliases_json, props_json) "
            "VALUES (?, ?, ?, ?, ?)",
            (
                file_path,
                stem_norm,
                title_norm,
                json.dumps(aliases, ensure_ascii=False),
                json.dumps(properties, ensure_ascii=False),
            ),
        )


def _has_table(connection: sqlite3.Connection, table_name: str) -> bool:
    row = connection.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table_name,)
    ).fetchone()
    return row is not None


_SQLITE_IN_CHUNK = 500


def _chunks(values: list[Any], size: int = _SQLITE_IN_CHUNK):
    for i in range(0, len(values), size):
        yield values[i : i + size]


def delete_files(connection: sqlite3.Connection, file_paths: list[str]) -> list[int]:
    if not file_paths:
        return []
    all_ids: list[int] = []
    vector_ids: list[int] = []
    for batch in _chunks(file_paths):
        placeholders = ",".join("?" for _ in batch)
        rows = connection.execute(
            f"SELECT id, lexical_only FROM chunks WHERE file_path IN ({placeholders})",
            batch,
        ).fetchall()
        for row in rows:
            cid = int(row[0])
            all_ids.append(cid)
            if not bool(row[1]):
                vector_ids.append(cid)
    for batch in _chunks(all_ids):
        ids = ",".join("?" for _ in batch)
        connection.execute(f"DELETE FROM chunks_fts WHERE rowid IN ({ids})", batch)
        connection.execute(
            f"DELETE FROM chunk_headings_fts WHERE rowid IN ({ids})", batch
        )
        connection.execute(f"DELETE FROM chunks WHERE id IN ({ids})", batch)
    field_ids: list[int] = []
    for batch in _chunks(file_paths):
        placeholders = ",".join("?" for _ in batch)
        field_rows = connection.execute(
            f"SELECT rowid FROM file_fields WHERE file_path IN ({placeholders})",
            batch,
        ).fetchall()
        field_ids.extend(int(row[0]) for row in field_rows)
    for batch in _chunks(field_ids):
        ids = ",".join("?" for _ in batch)
        connection.execute(
            f"DELETE FROM file_fields_fts WHERE rowid IN ({ids})", batch
        )
    has_nav = _has_table(connection, "file_nav_meta")
    for batch in _chunks(file_paths):
        placeholders = ",".join("?" for _ in batch)
        connection.execute(
            f"DELETE FROM file_fields WHERE file_path IN ({placeholders})", batch
        )
        if has_nav:
            connection.execute(
                f"DELETE FROM file_nav_meta WHERE file_path IN ({placeholders})", batch
            )
        connection.execute(
            f"DELETE FROM file_state WHERE file_path IN ({placeholders})", batch
        )
    return vector_ids


def upsert_file_state(connection: sqlite3.Connection, file_path: str,
                      file_hash: str, chunk_count: int,
                      file_size: int, modified_ns: int) -> None:
    connection.execute(
        "INSERT OR REPLACE INTO file_state (file_path, file_hash, chunk_count, indexed_at,"
        " file_size, modified_ns) VALUES (?, ?, ?, ?, ?, ?)",
        (file_path, file_hash, chunk_count, time.time(), file_size, modified_ns))


def write_index_metadata(connection: sqlite3.Connection, metadata: dict[str, Any]) -> None:
    connection.executemany(
        "INSERT OR REPLACE INTO index_metadata (key, value) VALUES (?, ?)",
        [(key, json.dumps(value, ensure_ascii=False)) for key, value in metadata.items()])


def read_index_metadata(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    connection = sqlite3.connect(str(path))
    try:
        rows = connection.execute("SELECT key, value FROM index_metadata").fetchall()
        return {str(key): json.loads(str(value)) for key, value in rows} if rows else None
    except sqlite3.Error:
        return None
    finally:
        connection.close()


def index_counts(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"files": 0, "chunks": 0}
    connection = sqlite3.connect(str(path))
    try:
        files = int(connection.execute("SELECT COUNT(*) FROM file_state").fetchone()[0])
        chunks = int(connection.execute("SELECT COUNT(*) FROM chunks").fetchone()[0])
        columns = {str(row[1]) for row in connection.execute("PRAGMA table_info(chunks)")}
        vector_chunks = int(connection.execute(
            "SELECT COUNT(*) FROM chunks WHERE lexical_only = 0").fetchone()[0]) \
            if "lexical_only" in columns else chunks
        return {"files": files, "chunks": chunks, "vector_chunks": vector_chunks}
    finally:
        connection.close()
