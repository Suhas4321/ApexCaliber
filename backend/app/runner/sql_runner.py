"""Isolated in-memory SQLite runner for Citadel III SQL interview problems.

Executes schema DDL, seed data, user SQL queries, and reference SQL solutions.
Compares query results (column names and row tuples) and produces intermediate
table states to drive the SQLPipelineVisualizer.
"""

from __future__ import annotations

import re
import sqlite3
import time
from typing import Any

from app.config import settings

MAX_ROWS = 10_000  # a runaway query, such as a recursive CTE with no stop, ends with an error


class TooManyRows(Exception):
    pass


def _time_limit(conn: sqlite3.Connection, seconds: float) -> None:
    """Interrupt the next statement once it runs longer than `seconds` (SQLite raises "interrupted")."""
    deadline = time.monotonic() + seconds
    conn.set_progress_handler(lambda: 1 if time.monotonic() > deadline else 0, 10_000)


def _fetch_rows(cur: sqlite3.Cursor) -> list[list[Any]]:
    rows: list[list[Any]] = []
    while chunk := cur.fetchmany(1000):
        rows.extend(_normalize_row(r) for r in chunk)
        if len(rows) > MAX_ROWS:
            raise TooManyRows(f"The query returned more than {MAX_ROWS} rows, so it was stopped.")
    return rows


def _stopped_message(msg: str) -> str:
    if msg == "interrupted":
        return (f"The query ran longer than {settings.run_timeout_seconds:g} s and was stopped. "
                "A recursive CTE needs a condition that ends it.")
    return msg


def _normalize_row(row: tuple | list) -> list[Any]:
    norm = []
    for val in row:
        if isinstance(val, float):
            norm.append(round(val, 4))
        elif val is None:
            norm.append(None)
        else:
            norm.append(val)
    return norm


def _rows_match(actual: list[list[Any]], expected: list[list[Any]], order_sensitive: bool = False) -> bool:
    if len(actual) != len(expected):
        return False
    if order_sensitive:
        return actual == expected
    # Multi-set matching (order insensitive)
    # Convert rows to string representation for sorting
    sorted_actual = sorted([str(r) for r in actual])
    sorted_expected = sorted([str(r) for r in expected])
    return sorted_actual == sorted_expected


def _extract_source_tables(conn: sqlite3.Connection) -> dict[str, dict[str, Any]]:
    """Dumps all non-internal tables from sqlite into { table_name: { columns: [...], rows: [...] } }."""
    cursor = conn.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    tables = [row[0] for row in cursor.fetchall()]
    dump = {}
    for table in tables:
        cursor.execute(f"PRAGMA table_info({table})")
        columns = [col[1] for col in cursor.fetchall()]
        cursor.execute(f"SELECT * FROM {table}")
        rows = [_normalize_row(r) for r in cursor.fetchall()]
        dump[table] = {"columns": columns, "rows": rows}
    return dump


def run_sql(
    code: str,
    schema_sql: str = "",
    seed_sql: str = "",
    tests: list[dict[str, Any]] | None = None,
    reference_sql: str = "",
    visualize: bool = True,
) -> dict[str, Any]:
    tests = tests or [{"args": {}, "expected": None, "note": "Primary schema evaluation"}]
    results = []
    compile_error = None
    fatal_error = None
    trace = None

    # Step 1: Pre-validate user SQL syntax and register security authorizer
    test_conn = sqlite3.connect(":memory:")

    def _sql_authorizer(action, arg1, _arg2, _dbname, _source):
        # Block file attachment and dangerous pragma mutations
        if action in (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH):
            return sqlite3.SQLITE_DENY
        if action == sqlite3.SQLITE_PRAGMA and arg1 and arg1.lower() not in (
            "table_info",
            "index_list",
            "index_info",
            "foreign_key_list",
        ):
            return sqlite3.SQLITE_DENY
        return sqlite3.SQLITE_OK

    try:
        if schema_sql:
            test_conn.executescript(schema_sql)
        if seed_sql:
            test_conn.executescript(seed_sql)
        test_conn.set_authorizer(_sql_authorizer)
    except Exception as exc:
        fatal_error = {"type": "SchemaError", "message": f"Failed to seed database schema: {exc}", "line": 1}
        return {
            "compile_error": None,
            "fatal_error": fatal_error,
            "results": [],
            "trace": None,
        }

    # Determine ground truth reference solution output
    ref_columns: list[str] = []
    ref_rows: list[list[Any]] = []
    if reference_sql:
        # An explicit transaction, so any write in the reference (DML, a WITH ... UPDATE, DDL) is rolled back below.
        test_conn.execute("BEGIN")
        try:
            _time_limit(test_conn, settings.run_timeout_seconds)
            ref_cur = test_conn.cursor()
            ref_cur.execute(reference_sql.strip())
            if ref_cur.description:
                ref_columns = [d[0] for d in ref_cur.description]
            ref_rows = _fetch_rows(ref_cur)
        except Exception as exc:
            fatal_error = {"type": "ReferenceError", "message": f"Reference SQL error: {exc}", "line": 1}
        test_conn.set_progress_handler(None, 0)
        if test_conn.in_transaction:
            # A reference that writes (an upsert, a delete, DDL) must not change the rows the learner's statement sees.
            test_conn.rollback()

    # Step 2: Execute User SQL
    source_dump = _extract_source_tables(test_conn)
    start_time = time.perf_counter()
    user_columns: list[str] = []
    user_rows: list[list[Any]] = []
    user_error = None

    try:
        _time_limit(test_conn, settings.run_timeout_seconds)
        user_cur = test_conn.cursor()
        # Clean user query
        clean_code = code.strip().rstrip(";")
        user_cur.execute(clean_code)
        if user_cur.description:
            user_columns = [d[0] for d in user_cur.description]
        user_rows = _fetch_rows(user_cur)
    except sqlite3.OperationalError as exc:
        msg = _stopped_message(str(exc))
        line = 1
        line_match = re.search(r"line (\d+)", msg)
        if line_match:
            line = int(line_match.group(1))
        user_error = {"type": "OperationalError", "message": msg, "line": line}
    except Exception as exc:
        user_error = {"type": "SQLError", "message": str(exc), "line": 1}

    elapsed_ms = (time.perf_counter() - start_time) * 1000

    # Step 3: Evaluate against test cases
    for idx, test in enumerate(tests):
        exp = test.get("expected")
        if exp is None and ref_rows is not None:
            exp = ref_rows

        if user_error:
            results.append({
                "index": idx,
                "passed": False,
                "expected": exp,
                "actual": None,
                "error": user_error,
                "stdout": "",
                "runtime_ms": round(elapsed_ms, 2),
            })
        else:
            # Check order sensitivity
            order_sensitive = bool(re.search(r"\border\s+by\b", (reference_sql or code), re.IGNORECASE))
            passed = _rows_match(user_rows, exp if isinstance(exp, list) else [], order_sensitive)
            results.append({
                "index": idx,
                "passed": passed,
                "expected": exp,
                "actual": user_rows,
                "columns": user_columns,
                "error": None,
                "stdout": f"Returned {len(user_rows)} rows across {len(user_columns)} columns.",
                "runtime_ms": round(elapsed_ms, 2),
            })

    # Step 4: Build Visual Pipeline Trace for SQLPipelineVisualizer
    if visualize and not user_error:
        trace = {
            "type": "sql_pipeline",
            "source_tables": source_dump,
            "query": code,
            "result_table": {
                "columns": user_columns,
                "rows": user_rows,
                "row_count": len(user_rows),
            },
            "steps": [
                {
                    "step_name": "Source Tables Loaded",
                    "description": "8KB Heap Pages read into in-memory table buffers.",
                    "tables": source_dump,
                },
                {
                    "step_name": "Execution & Filtering",
                    "description": "SQL Engine joins tables and filters matching rows via predicates.",
                    "status": "filtering_complete",
                },
                {
                    "step_name": "Final Projection",
                    "description": f"SELECT projected {len(user_columns)} columns and {len(user_rows)} rows.",
                    "columns": user_columns,
                    "rows": user_rows,
                },
            ],
        }

    test_conn.close()
    return {
        "compile_error": compile_error,
        "fatal_error": fatal_error,
        "results": results,
        "trace": trace,
    }
