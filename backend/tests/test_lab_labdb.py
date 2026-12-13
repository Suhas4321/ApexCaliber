"""Tests for WO-B05 § B (`labdb` SQLite fixtures, query counts, plans, and security guards)."""

import asyncio
import json
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy import ForeignKey, Integer, String, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload

from app.content_schema import Lab
from app.runner import lab_harness
from app.runner.fastapi_runner import check_source, run_fastapi_lab

SCHEMA_CREDIT = """
CREATE TABLE limits (
    id TEXT PRIMARY KEY,
    limit_amt INTEGER NOT NULL,
    used INTEGER NOT NULL,
    version INTEGER NOT NULL DEFAULT 1
);
"""
SEED_CREDIT = "INSERT INTO limits (id, limit_amt, used, version) VALUES ('acme', 50000, 0, 1);"


def test_labdb_engine_isolation_and_seed_applied():
    db1 = lab_harness.LabDB(SCHEMA_CREDIT, SEED_CREDIT)
    try:
        asyncio.run(db1.execute("UPDATE limits SET used = 10000 WHERE id = ?", ("acme",)))
        assert db1.query_rows("SELECT used FROM limits WHERE id = 'acme'") == [[10000]]
    finally:
        db1.close()

    db2 = lab_harness.LabDB(SCHEMA_CREDIT, SEED_CREDIT)
    try:
        assert db2.query_rows("SELECT used FROM limits WHERE id = 'acme'") == [[0]]
    finally:
        db2.close()


def test_labdb_orm_n_plus_one_counted_vs_selectinload():
    schema = """
    CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL REFERENCES authors(id), title TEXT NOT NULL);
    """
    seed = """
    INSERT INTO authors (id, name) VALUES (1, 'Asha'), (2, 'Ravi'), (3, 'Meera');
    INSERT INTO books (id, author_id, title) VALUES
      (1, 1, 'B1'), (2, 1, 'B2'), (3, 2, 'B3'), (4, 3, 'B4');
    """

    class Base(DeclarativeBase):
        pass

    class Author(Base):
        __tablename__ = "authors"
        id: Mapped[int] = mapped_column(Integer, primary_key=True)
        name: Mapped[str] = mapped_column(String)
        books: Mapped[list["Book"]] = relationship(back_populates="author")

    class Book(Base):
        __tablename__ = "books"
        id: Mapped[int] = mapped_column(Integer, primary_key=True)
        author_id: Mapped[int] = mapped_column(ForeignKey("authors.id"))
        title: Mapped[str] = mapped_column(String)
        author: Mapped[Author] = relationship(back_populates="books")

    # Lazy loading: 1 query for authors + N=3 queries for books = 4 queries
    db_lazy = lab_harness.LabDB(schema, seed)
    try:
        with db_lazy.SessionLocal() as s:
            authors = s.scalars(select(Author)).all()
            counts = [len(a.books) for a in authors]
        assert counts == [2, 1, 1]
        assert db_lazy.stats.queries == 1 + len(authors)
    finally:
        db_lazy.close()

    # Eager selectinload: 1 query for authors + 1 IN query for books = 2 queries
    db_eager = lab_harness.LabDB(schema, seed)
    try:
        with db_eager.SessionLocal() as s:
            authors = s.scalars(select(Author).options(selectinload(Author.books))).all()
            counts = [len(a.books) for a in authors]
        assert counts == [2, 1, 1]
        assert db_eager.stats.queries == 2
    finally:
        db_eager.close()


def test_labdb_tx_lost_update_and_three_fixes_plus_rollback():
    async def run_pair(mode: str) -> tuple[list[int], int]:
        db = lab_harness.LabDB(SCHEMA_CREDIT, SEED_CREDIT)
        try:
            async def req() -> int:
                try:
                    async with db.transaction() as tx:
                        if mode == "rmw":
                            row = await tx.fetchone("SELECT limit_amt, used FROM limits WHERE id = ?", ("acme",))
                            if row[1] + 30000 > row[0]:
                                return 409
                            await tx.execute("UPDATE limits SET used = ? WHERE id = ?", (row[1] + 30000, "acme"))
                            return 201
                        if mode == "atomic":
                            rc = await tx.execute(
                                "UPDATE limits SET used = used + ? WHERE id = ? AND used + ? <= limit_amt",
                                (30000, "acme", 30000),
                            )
                            return 201 if rc == 1 else 409
                        if mode == "optimistic":
                            row = await tx.fetchone("SELECT limit_amt, used, version FROM limits WHERE id = ?", ("acme",))
                            if row[1] + 30000 > row[0]:
                                return 409
                            rc = await tx.execute(
                                "UPDATE limits SET used = used + ?, version = version + 1 WHERE id = ? AND version = ?",
                                (30000, "acme", row[2]),
                            )
                            return 201 if rc == 1 else 409
                        if mode == "for_update":
                            row = await tx.fetchone(
                                "SELECT limit_amt, used FROM limits WHERE id = ?", ("acme",), for_update=True
                            )
                            if row[1] + 30000 > row[0]:
                                return 409
                            await tx.execute("UPDATE limits SET used = ? WHERE id = ?", (row[1] + 30000, "acme"))
                            return 201
                        raise ValueError(mode)
                except Exception:
                    return 500

            statuses = sorted(await asyncio.gather(req(), req()))
            used = db.query_rows("SELECT used FROM limits WHERE id = 'acme'")[0][0]
            return statuses, used
        finally:
            db.close()

    assert asyncio.run(run_pair("rmw")) == ([201, 201], 30000)
    for fix in ("atomic", "optimistic", "for_update"):
        assert asyncio.run(run_pair(fix)) == ([201, 409], 30000)

    # Rollback discards buffered writes
    async def run_rollback() -> tuple[int, int]:
        db = lab_harness.LabDB(SCHEMA_CREDIT, SEED_CREDIT)
        try:
            try:
                async with db.transaction() as tx:
                    await tx.execute("UPDATE limits SET used = 12345 WHERE id = ?", ("acme",))
                    raise RuntimeError("boom")
            except RuntimeError:
                pass
            used = db.query_rows("SELECT used FROM limits WHERE id = 'acme'")[0][0]
            return used, db.stats.rollbacks
        finally:
            db.close()

    assert asyncio.run(run_rollback()) == (0, 1)


def test_sqlite_schema_and_scenario_validators():
    valid = Lab.model_validate({
        "domain": "fintech lending",
        "fixtures": ["sqlite"],
        "schema_sql": SCHEMA_CREDIT,
        "seed_sql": SEED_CREDIT,
        "scenarios": [{
            "name": "check db",
            "steps": [{"request": {"path": "/ping"}, "expect": {"status": 200}}],
            "db_expect": [{"sql": "SELECT used FROM limits WHERE id = 'acme'", "rows": [[0]]}],
            "max_queries": 3,
            "query_plan": [{"sql": "SELECT used FROM limits WHERE id = 'acme'", "contains": "SEARCH"}],
        }],
    })
    assert valid.fixtures == ["sqlite"]

    # Missing schema_sql / seed_sql when sqlite fixture is enabled
    with pytest.raises(ValidationError, match="schema_sql and seed_sql"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["sqlite"],
            "scenarios": [{"name": "ok!", "steps": [{"request": {"path": "/x"}, "expect": {"status": 200}}]}],
        })

    # Disallowed statement in schema_sql / seed_sql (e.g. DROP TABLE or PRAGMA)
    with pytest.raises(ValidationError, match="CREATE TABLE"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["sqlite"],
            "schema_sql": "DROP TABLE IF EXISTS x;",
            "seed_sql": "",
            "scenarios": [{"name": "ok!", "steps": [{"request": {"path": "/x"}, "expect": {"status": 200}}]}],
        })

    # Bad SQL in schema_sql fails at validation time
    with pytest.raises(ValidationError, match="failed on empty DB"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["sqlite"],
            "schema_sql": "CREATE TABLE t (id INTEGER);",
            "seed_sql": "INSERT INTO missing_tbl VALUES (1);",
            "scenarios": [{"name": "ok!", "steps": [{"request": {"path": "/x"}, "expect": {"status": 200}}]}],
        })

    # db_expect must be a single SELECT
    with pytest.raises(ValidationError, match="single SELECT"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["sqlite"],
            "schema_sql": SCHEMA_CREDIT,
            "seed_sql": SEED_CREDIT,
            "scenarios": [{
                "name": "bad sel",
                "steps": [{"request": {"path": "/x"}, "expect": {"status": 200}}],
                "db_expect": [{"sql": "DELETE FROM limits", "rows": []}],
            }],
        })

    # db_expect / max_queries / query_plan without sqlite fixture rejected
    with pytest.raises(ValidationError, match="sqlite"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": [],
            "scenarios": [{
                "name": "no sqlite",
                "steps": [{"request": {"path": "/x"}, "expect": {"status": 200}}],
                "max_queries": 2,
            }],
        })


def test_runner_security_guards_and_pragma_rejection():
    for bad in (
        "import sqlite3",
        "import aiosqlite",
        "import os",
        "from sqlalchemy import create_engine\neng = create_engine('sqlite:///evil.db')",
        "import sqlalchemy as sa\neng = sa.create_engine('sqlite://')",
        "sqlite3.connect('evil.db')",
    ):
        err = check_source(bad)
        assert err is not None and err["type"] == "SecurityError", bad

    assert check_source("import labdb, labclock\nfrom sqlalchemy import text, select") is None

    # PRAGMA / ATTACH / load_extension blocked at execution time by statement guard
    bad_sql_app = '''
from fastapi import FastAPI
from sqlalchemy import text
import labdb

app = FastAPI()

@app.get("/pragma")
def pragma():
    with labdb.SessionLocal() as s:
        s.execute(text("PRAGMA table_info(limits)"))
    return {"ok": True}

@app.get("/attach")
async def attach():
    await labdb.execute("ATTACH DATABASE ':memory:' AS x")
    return {"ok": True}

@app.get("/ext")
async def ext():
    await labdb.fetchone("SELECT load_extension('evil')")
    return {"ok": True}
'''
    lab = Lab.model_validate({
        "domain": "fintech",
        "fixtures": ["sqlite"],
        "schema_sql": SCHEMA_CREDIT,
        "seed_sql": SEED_CREDIT,
        "scenarios": [
            {"name": "pragma blocked", "steps": [{"request": {"path": "/pragma"}, "expect": {"status": 200}}]},
            {"name": "attach blocked", "steps": [{"request": {"path": "/attach"}, "expect": {"status": 200}}]},
            {"name": "load_extension blocked", "steps": [{"request": {"path": "/ext"}, "expect": {"status": 200}}]},
        ],
    }).model_dump()
    res = run_fastapi_lab(bad_sql_app, lab)
    for r in res["results"]:
        assert not r["passed"], r
        assert "got 500" in r["actual"], r
