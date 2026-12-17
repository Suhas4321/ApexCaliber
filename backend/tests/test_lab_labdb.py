"""Tests for WO-B05 § B (`labdb` SQLite fixtures, query counts, plans, and security guards)."""

import asyncio
import json
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy import ForeignKey, Integer, String, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload

from app.content_schema import Lab, QuestionContent
from app.runner import lab_harness
from app.runner.dispatcher import dispatch_run
from app.runner.fastapi_runner import check_source, run_fastapi_lab

ROOT = Path(__file__).resolve().parents[2]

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
        "from sqlalchemy import create_engine as ce\neng = ce('sqlite://')",
        "from sqlalchemy.ext.asyncio import create_async_engine as cae\neng = cae('sqlite+aiosqlite://')",
        "import sqlalchemy as sa\neng = sa.create_engine('sqlite://')",
        "import sqlalchemy as sa\nfn = sa.create_engine",
        "import sqlalchemy.ext.asyncio as sa_aio\nfn = sa_aio.create_async_engine",
        "sqlite3.connect('evil.db')",
        "fn = sqlite3.connect",
        "import sqlalchemy as sa\nfn = getattr(sa, 'create_engine')",
        "import sqlalchemy.ext.asyncio as sa_aio\nfn = getattr(sa_aio, 'create_async_engine')",
    ):
        err = check_source(bad)
        assert err is not None and err["type"] == "SecurityError", bad

    clean_learner_app = '''
from fastapi import FastAPI
from sqlalchemy import select, text
from sqlalchemy.orm import selectinload
import labdb, labclock

app = FastAPI()

@app.get("/health")
async def health():
    row = await labdb.fetchone("SELECT 1")
    return {"ok": row[0] == 1, "ts": labclock.now()}
'''
    assert check_source(clean_learner_app) is None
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


def test_e2e_engine_isolation_n_plus_one_and_query_plan():
    schema = """
    CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, title TEXT NOT NULL);
    """
    seed = """
    INSERT INTO authors (id, name) VALUES (1, 'Asha'), (2, 'Ravi'), (3, 'Meera');
    INSERT INTO books (id, author_id, title) VALUES
      (1, 1, 'B1'), (2, 1, 'B2'), (3, 2, 'B3'), (4, 3, 'B4');
    """
    base_app = '''
from fastapi import FastAPI
from sqlalchemy import ForeignKey, Integer, String, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload
import labdb

app = FastAPI()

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

@app.post("/authors")
def add_author():
    with labdb.SessionLocal() as s:
        s.execute(text("INSERT INTO authors (id, name) VALUES (4, 'Kiran')"))
        s.commit()
    return {"added": True}

@app.get("/authors")
def list_authors():
    with labdb.SessionLocal() as s:
        authors = s.scalars(select(Author)%s).all()
        return [{"name": a.name, "books": len(a.books)} for a in authors]
'''
    lazy_app = base_app % ""
    eager_app = (
        base_app % ".options(selectinload(Author.books))"
    ).replace(
        "app = FastAPI()",
        "app = FastAPI()\nwith labdb.engine.begin() as _c:\n    _c.execute(text('CREATE INDEX idx_books_author ON books(author_id)'))",
    )

    lab = Lab.model_validate({
        "domain": "library catalog",
        "fixtures": ["sqlite"],
        "schema_sql": schema,
        "seed_sql": seed,
        "scenarios": [
            {
                "name": "mutate db",
                "steps": [{"request": {"method": "POST", "path": "/authors"}, "expect": {"status": 200}}],
                "db_expect": [{"sql": "SELECT COUNT(*) FROM authors", "rows": [[4]]}],
            },
            {
                "name": "isolated seed and no N+1",
                "steps": [{"request": {"path": "/authors"}, "expect": {"status": 200}}],
                "db_expect": [{"sql": "SELECT COUNT(*) FROM authors", "rows": [[3]]}],
                "max_queries": 3,
                "query_plan": [{"sql": "SELECT title FROM books WHERE author_id = 1", "contains": "USING INDEX idx_books_author"}],
            },
        ],
    }).model_dump()

    res_lazy = dispatch_run("fastapi_lab", lazy_app, {"lab": lab}, {}, [])
    assert res_lazy["results"][0]["passed"] is True
    assert res_lazy["results"][1]["passed"] is False
    assert "max_queries exceeded: limit 3, actual 4" in res_lazy["results"][1]["actual"]
    assert "USING INDEX idx_books_author" in res_lazy["results"][1]["actual"]

    res_eager = dispatch_run("fastapi_lab", eager_app, {"lab": lab}, {}, [])
    assert [r["passed"] for r in res_eager["results"]] == [True, True], res_eager


def test_e2e_lost_update_three_fixes_rollback_and_five_repeats():
    template = '''
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import labdb

app = FastAPI()

class Req(BaseModel):
    amount: int

@app.post("/disburse", status_code=201)
async def disburse(req: Req):
    async with labdb.transaction() as tx:
%s
    return {"ok": True}

@app.post("/fail-tx")
async def fail_tx():
    try:
        async with labdb.transaction() as tx:
            await tx.execute("UPDATE limits SET used = 99999 WHERE id = ?", ("acme",))
            raise RuntimeError("boom")
    except RuntimeError:
        return {"rolled_back": True}
'''
    rmw_body = '''        row = await tx.fetchone("SELECT limit_amt, used FROM limits WHERE id = ?", ("acme",))
        if row[1] + req.amount > row[0]:
            raise HTTPException(409)
        await tx.execute("UPDATE limits SET used = ? WHERE id = ?", (row[1] + req.amount, "acme"))'''

    atomic_body = '''        rc = await tx.execute(
            "UPDATE limits SET used = used + ? WHERE id = ? AND used + ? <= limit_amt",
            (req.amount, "acme", req.amount),
        )
        if rc == 0:
            raise HTTPException(409)'''

    optimistic_body = '''        row = await tx.fetchone("SELECT limit_amt, used, version FROM limits WHERE id = ?", ("acme",))
        if row[1] + req.amount > row[0]:
            raise HTTPException(409)
        rc = await tx.execute(
            "UPDATE limits SET used = used + ?, version = version + 1 WHERE id = ? AND version = ?",
            (req.amount, "acme", row[2]),
        )
        if rc == 0:
            raise HTTPException(409)'''

    for_update_body = '''        row = await tx.fetchone("SELECT limit_amt, used FROM limits WHERE id = ?", ("acme",), for_update=True)
        if row[1] + req.amount > row[0]:
            raise HTTPException(409)
        await tx.execute("UPDATE limits SET used = ? WHERE id = ?", (row[1] + req.amount, "acme"))'''

    lab = Lab.model_validate({
        "domain": "fintech lending",
        "fixtures": ["sqlite"],
        "schema_sql": SCHEMA_CREDIT,
        "seed_sql": SEED_CREDIT,
        "scenarios": [
            {
                "name": "concurrent disburse",
                "steps": [{"request": {"method": "POST", "path": "/disburse", "body": {"amount": 30000}}, "expect": {}}],
                "concurrent": 2,
                "status_counts": {"201": 1, "409": 1},
                "db_expect": [{"sql": "SELECT used FROM limits WHERE id = 'acme'", "rows": [[30000]]}],
            },
            {
                "name": "rollback discards writes",
                "steps": [{"request": {"method": "POST", "path": "/fail-tx"}, "expect": {"status": 200}}],
                "db_expect": [{"sql": "SELECT used FROM limits WHERE id = 'acme'", "rows": [[0]]}],
            },
        ],
    }).model_dump()

    res_rmw = dispatch_run("fastapi_lab", template % rmw_body, {"lab": lab}, {}, [])
    assert res_rmw["results"][0]["passed"] is False
    assert "expected {'201': 1, '409': 1}, got {'201': 2}" in res_rmw["results"][0]["actual"]
    assert res_rmw["results"][1]["passed"] is True

    for body in (atomic_body, optimistic_body, for_update_body):
        res_fix = dispatch_run("fastapi_lab", template % body, {"lab": lab}, {}, [])
        assert [r["passed"] for r in res_fix["results"]] == [True, True], res_fix

    # 5 repeated runs identical (excluding runtime_ms and display-only http[].ms)
    def _strip_timings(res_list):
        out = []
        for item in res_list:
            clean = {k: v for k, v in item.items() if k != "runtime_ms"}
            clean["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in clean.get("http", [])]
            out.append(clean)
        return out

    runs = []
    for _ in range(5):
        r = dispatch_run("fastapi_lab", template % for_update_body, {"lab": lab}, {}, [])
        runs.append(_strip_timings(r["results"]))
    assert all(x == runs[0] for x in runs[1:])


def test_validate_content_sqlite_plan_and_max_queries_checks():
    sys.path.insert(0, str(ROOT / "scripts"))
    try:
        import validate_content
    finally:
        sys.path.pop(0)

    schema = """
    CREATE TABLE authors (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE books (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL, title TEXT NOT NULL);
    """
    seed = """
    INSERT INTO authors (id, name) VALUES (1, 'Asha'), (2, 'Ravi'), (3, 'Meera');
    INSERT INTO books (id, author_id, title) VALUES (1, 1, 'B1'), (2, 2, 'B2'), (3, 3, 'B3');
    """
    broken_pr = '''
from fastapi import FastAPI
from sqlalchemy import ForeignKey, Integer, String, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
import labdb

app = FastAPI()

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

@app.get("/authors")
def list_authors():
    with labdb.SessionLocal() as s:
        authors = s.scalars(select(Author)).all()
        return [{"name": a.name, "books": len(a.books)} for a in authors]
'''
    fixed_pr = broken_pr.replace(
        "from sqlalchemy import ForeignKey, Integer, String, select",
        "from sqlalchemy import ForeignKey, Integer, String, select, text",
    ).replace(
        "from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship",
        "from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload",
    ).replace(
        "app = FastAPI()",
        "app = FastAPI()\nwith labdb.engine.begin() as _c:\n    _c.execute(text('CREATE INDEX idx_b ON books(author_id)'))",
    ).replace(
        "select(Author)",
        "select(Author).options(selectinload(Author.books))",
    )

    def make_q(max_q: int, extra_schema: str = "") -> QuestionContent:
        return QuestionContent.model_validate({
            "slug": "n-plus-one-orm",
            "lc": 9803,
            "citadel_id": "backend_apis",
            "runner_type": "fastapi_lab",
            "concept": {"problem_it_solves": "a", "brute_force": "b", "brute_force_complexity": "c", "key_insight": "d", "real_world": "e"},
            "statement": {"clean": "c", "oa_story": "o", "trigger_keywords": ["k"], "examples": [{"input": "i", "output": "o"}], "constraints": ["c"]},
            "constraint_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
            "pattern_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
            "function": {"name": "app"},
            "kind": "review",
            "starter_code": broken_pr,
            "hints": ["1", "2", "3"],
            "solution": {"code": fixed_pr, "explanation": "e", "time": "t", "space": "s"},
            "pitch_script": "p",
            "twist": {"lc": 1, "title": "t", "why": "w"},
            "bugs": [{"line": 27, "label": "N+1 lazy load", "fails": "no N+1"}],
            "lab": {
                "domain": "library catalog",
                "fixtures": ["sqlite"],
                "schema_sql": schema + extra_schema,
                "seed_sql": seed,
                "scenarios": [{
                    "name": "no N+1",
                    "steps": [{"request": {"path": "/authors"}, "expect": {"status": 200}}],
                    "max_queries": max_q,
                    "query_plan": [{"sql": "SELECT title FROM books WHERE author_id = 1", "contains": "USING INDEX idx_b"}],
                }],
            },
        })

    # Good: solution runs 3 <= 3 (1 CREATE INDEX + 2 selectinload) and creates idx_b; starter runs 4 > 3 and has no idx_b
    errs_ok, _ = validate_content.validate(make_q(max_q=3))
    assert errs_ok == [], errs_ok

    # Vacuous query_plan: schema_sql already has idx_b, so starter already matches query_plan
    errs_vac, _ = validate_content.validate(make_q(max_q=3, extra_schema="\nCREATE INDEX idx_b ON books(author_id);"))
    assert any("vacuous" in e for e in errs_vac), errs_vac

    # max_queries too high: starter runs 4 <= 5
    errs_mq, _ = validate_content.validate(make_q(max_q=5))
    assert any("broken PR ran 4 queries <= max_queries=5" in e for e in errs_mq), errs_mq
