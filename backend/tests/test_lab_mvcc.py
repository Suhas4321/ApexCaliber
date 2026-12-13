"""Tests for pure-Python MVCC mini-database (WO-D03 step 2 & step 3 oracle)."""

import asyncio
import json
from pathlib import Path

import pytest

from app.runner.lab_mvcc import (
    MVCC,
    DeadlockDetected,
    SerializationFailure,
    normalize_isolation,
)
from app.runner.lab_sched import Scheduler

MATRIX_PATH = Path(__file__).resolve().parent / "fixtures/isolation_matrix.json"


def test_isolation_name_mapping_and_lazy_snapshot():
    assert normalize_isolation("read_uncommitted") == "read_committed"
    assert normalize_isolation("read-uncommitted") == "read_committed"
    assert normalize_isolation("read_committed") == "read_committed"
    assert normalize_isolation("repeatable_read") == "snapshot"
    assert normalize_isolation("repeatable-read") == "snapshot"
    assert normalize_isolation("snapshot") == "snapshot"
    assert normalize_isolation("serializable") == "serializable"
    with pytest.raises(ValueError):
        normalize_isolation("unknown_level")

    # Lazy snapshot: begin before T2 commits, first read AFTER T2 commits -> sees T2's commit.
    async def run() -> tuple[dict | None, dict | None]:
        db = MVCC({"accounts": {"x": {"balance": 100}}})
        tx1 = db.begin("repeatable_read")
        tx2 = db.begin("repeatable_read")
        await tx2.put("accounts", "x", {"balance": 200})
        await tx2.commit()
        r1 = await tx1.get("accounts", "x")
        await tx1.commit()
        # Mutating returned copy must not affect committed state.
        assert r1 is not None
        r1["balance"] = 999
        return r1, db.snapshot_committed()["accounts"]["x"]

    r1, final = asyncio.run(run())
    assert r1 == {"balance": 999}
    assert final == {"balance": 200}


def test_read_committed_put_waits_for_active_writer_and_uses_latest_committed():
    async def run() -> tuple[dict[str, str], dict]:
        db: MVCC | None = None
        events: list[str] = []

        async def sess_a(sched: Scheduler) -> str:
            async with db.begin("read_committed") as tx:
                await tx.put("accounts", "x", {"balance": 120})
                events.append("A:put")
            events.append("A:commit")
            return "ok"

        async def sess_b(sched: Scheduler) -> str:
            async with db.begin("read_committed") as tx:
                await tx.put("accounts", "x", {"tag": "b"})
                events.append("B:put")
            events.append("B:commit")
            return "ok"

        sched = Scheduler(["A", "B"], mode="fixed", order=["A", "B", "A", "B"])
        db = MVCC({"accounts": {"x": {"balance": 100}}}, scheduler=sched)
        res = await sched.run({"A": sess_a(sched), "B": sess_b(sched)})
        return res, {"events": events, "tables": db.snapshot_committed()}

    res, out = asyncio.run(run())
    assert res == {"A": "ok", "B": "ok"}
    # B tried put while A held lock -> B waited until A committed, then merged onto balance=120.
    assert out["events"] == ["A:put", "A:commit", "B:put", "B:commit"]
    assert out["tables"]["accounts"]["x"] == {"balance": 120, "tag": "b"}


def test_snapshot_concurrent_update_fails_on_commit_and_proceeds_on_rollback():
    async def run(commit_first: bool) -> tuple[str, dict]:
        db: MVCC | None = None

        async def sess_a(sched: Scheduler) -> str:
            try:
                async with db.begin("snapshot") as tx:
                    await tx.put("accounts", "x", {"balance": 150})
                    if not commit_first:
                        raise RuntimeError("abort A")
                return "committed"
            except RuntimeError:
                return "rolled_back"

        async def sess_b(sched: Scheduler) -> str:
            try:
                async with db.begin("snapshot") as tx:
                    _ = await tx.get("accounts", "x")
                    await tx.put("accounts", "x", {"balance": 200})
                return "committed"
            except SerializationFailure as exc:
                assert str(exc) == "could not serialize access due to concurrent update"
                return "serialization_failure"

        # A puts (locks x), B gets (takes snapshot 0), B puts (waits on lock), A finishes (commit or rollback).
        # On A commit, B aborts in put() (4 steps total). On A rollback, B proceeds and commits (4 steps total).
        order = ["A", "B", "B", "A"] if commit_first else ["A", "B", "B", "B"]
        sched = Scheduler(["A", "B"], mode="fixed", order=order)
        db = MVCC({"accounts": {"x": {"balance": 100}}}, scheduler=sched)
        res = await sched.run({"A": sess_a(sched), "B": sess_b(sched)})
        return res["B"], db.snapshot_committed()

    b_status_commit, tables_commit = asyncio.run(run(True))
    assert b_status_commit == "serialization_failure"
    assert tables_commit["accounts"]["x"] == {"balance": 150}

    b_status_rb, tables_rb = asyncio.run(run(False))
    assert b_status_rb == "committed"
    assert tables_rb["accounts"]["x"] == {"balance": 200}


def test_for_update_blocks_and_rereads_under_read_committed_and_fails_under_snapshot():
    async def run_for_update(isolation: str, modify_in_a: bool) -> dict:
        db: MVCC | None = None

        async def sess_a(sched: Scheduler) -> str:
            async with db.begin(isolation) as tx:
                row = await tx.get("accounts", "x", for_update=True)
                if modify_in_a:
                    await tx.put("accounts", "x", {"balance": row["balance"] + 50})
            return "ok"

        async def sess_b(sched: Scheduler) -> tuple[str, int | None]:
            try:
                async with db.begin(isolation) as tx:
                    row = await tx.get("accounts", "x", for_update=True)
                    await tx.put("accounts", "x", {"balance": row["balance"] + 25})
                return ("ok", row["balance"])
            except SerializationFailure as exc:
                assert str(exc) == "could not serialize access due to concurrent update"
                return ("serialization_failure", None)

        order = ["A", "B", "A", "A", "B", "B"] if modify_in_a else ["A", "B", "A", "B", "B"]
        if isolation == "snapshot" and modify_in_a:
            # Under snapshot, B aborts inside get(for_update=True) when A commits -> B has no put/commit steps.
            order = ["A", "B", "A", "A"]

        sched = Scheduler(["A", "B"], mode="fixed", order=order)
        db = MVCC({"accounts": {"x": {"balance": 100}}}, scheduler=sched)
        res = await sched.run({"A": sess_a(sched), "B": sess_b(sched)})
        return {"res": res, "tables": db.snapshot_committed()}

    rc = asyncio.run(run_for_update("read_committed", True))
    assert rc["res"] == {"A": "ok", "B": ("ok", 150)}
    assert rc["tables"]["accounts"]["x"]["balance"] == 175

    snap_mod = asyncio.run(run_for_update("snapshot", True))
    assert snap_mod["res"] == {"A": "ok", "B": ("serialization_failure", None)}
    assert snap_mod["tables"]["accounts"]["x"]["balance"] == 150

    snap_nomod = asyncio.run(run_for_update("snapshot", False))
    assert snap_nomod["res"] == {"A": "ok", "B": ("ok", 100)}
    assert snap_nomod["tables"]["accounts"]["x"]["balance"] == 125


def test_select_for_update_locks_rows_under_read_committed():
    async def run() -> dict:
        db: MVCC | None = None

        async def sess(sid: str, delta: int) -> int:
            async with db.begin("read_committed") as tx:
                rows = await tx.select("doctors", lambda r: r["on_call"], for_update=True)
                if len(rows) >= 2:
                    await tx.put("doctors", sid.lower(), {"on_call": False, "saw": len(rows)})
                return len(rows)

        sched = Scheduler(["A", "B"], mode="fixed", order=["A", "B", "A", "A", "B"])
        db = MVCC(
            {"doctors": {"a": {"on_call": True}, "b": {"on_call": True}}},
            scheduler=sched,
        )
        res = await sched.run({"A": sess("A", 1), "B": sess("B", 1)})
        return {"res": res, "tables": db.snapshot_committed()}

    out = asyncio.run(run())
    assert out["res"] == {"A": 2, "B": 1}
    assert out["tables"]["doctors"]["a"]["on_call"] is False
    assert out["tables"]["doctors"]["b"]["on_call"] is True


def test_serializable_aborts_write_skew_and_allows_clean_retry():
    async def run() -> dict:
        db: MVCC | None = None

        async def sess_a() -> str:
            async with db.begin("serializable") as tx:
                rows = await tx.select("doctors", lambda r: r["on_call"])
                if len(rows) >= 2:
                    await tx.put("doctors", "alice", {"on_call": False})
            return "committed"

        async def sess_b() -> str:
            for attempt in range(2):
                try:
                    async with db.begin("serializable") as tx:
                        rows = await tx.select("doctors", lambda r: r["on_call"])
                        if len(rows) >= 2:
                            await tx.put("doctors", "bob", {"on_call": False})
                        return f"committed:{attempt}"
                except SerializationFailure as exc:
                    assert str(exc) == "could not serialize access due to read/write dependencies among transactions"
            return "exhausted"

        # A select, B select, A put, B put, A commit, B commit (aborts!), then B retries (select, commit)
        sched = Scheduler(["A", "B"], mode="fixed", order=["A", "B", "A", "B", "A", "B", "B", "B"])
        db = MVCC(
            {"doctors": {"alice": {"on_call": True}, "bob": {"on_call": True}}},
            scheduler=sched,
        )
        res = await sched.run({"A": sess_a(), "B": sess_b()})
        return {"res": res, "tables": db.snapshot_committed()}

    out = asyncio.run(run())
    assert out["res"] == {"A": "committed", "B": "committed:1"}
    assert out["tables"]["doctors"]["alice"]["on_call"] is False
    assert out["tables"]["doctors"]["bob"]["on_call"] is True


def test_mvcc_deadlock_aborts_youngest_and_releases_locks():
    async def run() -> dict:
        db: MVCC | None = None

        async def sess(sid: str, k1: str, k2: str) -> str:
            try:
                async with db.begin("read_committed") as tx:
                    await tx.get("accounts", k1, for_update=True)
                    await tx.get("accounts", k2, for_update=True)
                    await tx.put("accounts", k2, {"by": sid})
                return "committed"
            except DeadlockDetected as exc:
                assert str(exc) == "deadlock detected"
                return "deadlock"

        sched = Scheduler(["A", "B"], mode="fixed", order=["A", "B", "A", "B", "A", "A"])
        db = MVCC(
            {"accounts": {"x": {"v": 1}, "y": {"v": 2}}},
            scheduler=sched,
        )
        res = await sched.run({"A": sess("A", "x", "y"), "B": sess("B", "y", "x")})
        return {"res": res, "tables": db.snapshot_committed()}

    out = asyncio.run(run())
    assert out["res"] == {"A": "committed", "B": "deadlock"}
    assert out["tables"]["accounts"]["y"]["by"] == "A"


def _run_oracle_cell(scenario: dict, level: str) -> tuple[str, list[str], list[str]]:
    """Run one (scenario, level) cell of the TS IsolationTimeline matrix on lab_mvcc."""
    sc_id = scenario["id"]
    table = scenario["table"]
    seed = {table: scenario["initial"]}
    cell = scenario["cells"][level]
    skipped = set(cell["skipped_indices"])
    order = [
        f"S{st['who']}"
        for idx, st in enumerate(scenario["steps"])
        if st["kind"] != "begin" and idx not in skipped
    ]

    reads: list[str] = []
    errors: list[str] = []
    db: MVCC | None = None

    async def sess_dirty_read(who: int) -> None:
        # TS scenario: 'dirty-read'
        if who == 1:
            async with db.begin(level) as tx:
                row = await tx.get(table, "x")
                reads.append(f"balance = {row['balance'] if row else 'no row'}")
        else:
            tx = db.begin(level)
            await tx.put(table, "x", {"balance": 500})
            await tx.rollback()

    async def sess_non_repeatable_read(who: int) -> None:
        # TS scenario: 'non-repeatable-read'
        if who == 1:
            async with db.begin(level) as tx:
                r1 = await tx.get(table, "x")
                reads.append(f"balance = {r1['balance'] if r1 else 'no row'}")
                r2 = await tx.get(table, "x")
                reads.append(f"balance = {r2['balance'] if r2 else 'no row'}")
        else:
            async with db.begin(level) as tx:
                await tx.put(table, "x", {"balance": 200})

    async def sess_phantom(who: int) -> None:
        # TS scenario: 'phantom'
        pred = lambda r: r["project"] == 1  # noqa: E731
        if who == 1:
            async with db.begin(level) as tx:
                c1 = await tx.select(table, pred)
                reads.append(f"count = {len(c1)}")
                c2 = await tx.select(table, pred)
                reads.append(f"count = {len(c2)}")
        else:
            async with db.begin(level) as tx:
                await tx.put(table, "t3", {"project": 1})

    async def sess_lost_update(who: int) -> None:
        # TS scenario: 'lost-update'
        try:
            async with db.begin(level) as tx:
                row = await tx.get(table, "x")
                if who == 1:
                    reads.append(f"balance = {row['balance'] if row else 'no row'}")
                    await tx.put(table, "x", {"balance": 130})
                else:
                    await tx.put(table, "x", {"balance": 120})
        except SerializationFailure as exc:
            errors.append(str(exc))

    async def sess_write_skew(who: int) -> None:
        # TS scenario: 'write-skew'
        pred = lambda r: r["on_call"] is True  # noqa: E731
        try:
            async with db.begin(level) as tx:
                rows = await tx.select(table, pred)
                if who == 1:
                    reads.append(f"count = {len(rows)}")
                    await tx.put(table, "alice", {"on_call": False})
                else:
                    await tx.put(table, "bob", {"on_call": False})
        except SerializationFailure as exc:
            errors.append(str(exc))

    runners = {
        "dirty-read": sess_dirty_read,
        "non-repeatable-read": sess_non_repeatable_read,
        "phantom": sess_phantom,
        "lost-update": sess_lost_update,
        "write-skew": sess_write_skew,
    }
    fn = runners[sc_id]

    async def run() -> dict[str, dict]:
        nonlocal db
        sched = Scheduler(["S1", "S2"], mode="fixed", order=order)
        db = MVCC(seed, scheduler=sched)
        await sched.run({"S1": fn(1), "S2": fn(2)})
        return db.snapshot_committed()

    tables = asyncio.run(run())
    aborted = bool(errors)
    anomaly = False
    if sc_id == "dirty-read":
        anomaly = reads[0] == "balance = 500"
    elif sc_id == "non-repeatable-read":
        anomaly = reads[0] != reads[1]
    elif sc_id == "phantom":
        anomaly = reads[0] != reads[1]
    elif sc_id == "lost-update":
        anomaly = not aborted and tables[table]["x"]["balance"] == 130
    elif sc_id == "write-skew":
        on_call = sum(1 for row in tables[table].values() if row["on_call"] is True)
        anomaly = not aborted and on_call == 0

    outcome = "aborted" if aborted else ("anomaly" if anomaly else "prevented")
    return outcome, reads, errors


def _oracle_cases() -> list[tuple[dict, str]]:
    data = json.loads(MATRIX_PATH.read_text())
    return [(sc, lv) for sc in data["scenarios"] for lv in data["levels"]]


@pytest.mark.parametrize(
    ("scenario", "level"),
    _oracle_cases(),
    ids=lambda v: v["id"] if isinstance(v, dict) else str(v),
)
def test_mvcc_oracle_matches_typescript_matrix(scenario: dict, level: str):
    cell = scenario["cells"][level]
    outcome, reads, errors = _run_oracle_cell(scenario, level)
    assert outcome == cell["outcome"]
    assert reads == cell["reads"]
    assert errors == cell["errors"]

