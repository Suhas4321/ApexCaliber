"""Pure-Python MVCC mini-database with row versions, snapshots, FOR UPDATE locks, and deadlock detection.

Self-contained (standard library only, no `app.*` imports, no relative imports) so `lab_harness.py`
can import it under `python -I` and tests can import it as `app.runner.lab_mvcc`.

Documented simplifications (shown to learners):
- No gap or predicate locks (beyond the simplified `serializable` read/write conflict check).
- No lock timeouts (all-blocked deadlocks immediately abort the youngest transaction).
- `serializable` uses the simplified commit-time pivot check ported from the TypeScript
  `IsolationTimeline` model, not full Serializable Snapshot Isolation (SSI).
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

FIRST_XID = 101

_ISOLATION_MAP = {
    "read_uncommitted": "read_committed",
    "read-uncommitted": "read_committed",
    "read_committed": "read_committed",
    "read-committed": "read_committed",
    "repeatable_read": "snapshot",
    "repeatable-read": "snapshot",
    "snapshot": "snapshot",
    "serializable": "serializable",
}

_ERR_CONCURRENT_UPDATE = "could not serialize access due to concurrent update"
_ERR_RW_DEPENDENCY = "could not serialize access due to read/write dependencies among transactions"


class SerializationFailure(Exception):
    """Raised when MVCC detects a first-updater-wins or serializable dependency conflict."""


class DeadlockDetected(Exception):
    """Raised in the youngest blocked transaction when all alive sessions wait on locks."""


def _all_rows(_row: dict[str, Any]) -> bool:
    return True


def normalize_isolation(level: str) -> str:
    norm = _ISOLATION_MAP.get(level)
    if norm is None:
        raise ValueError(f"unknown isolation level {level!r}")
    return norm


@dataclass
class Version:
    table: str
    key: str
    data: dict[str, Any]
    xmin: int
    xmax: int | None = None


@dataclass
class ReadRec:
    table: str
    pred: Callable[[dict[str, Any]], bool] | None
    key: str | None = None


@dataclass
class WriteRec:
    table: str
    key: str
    before: dict[str, Any] | None
    after: dict[str, Any] | None


@dataclass
class Transaction:
    id: int
    isolation: str
    _db: MVCC
    session_id: str | None = None
    status: str = "active"
    snapshot: set[int] | None = None
    reads: list[ReadRec] = field(default_factory=list)
    writes: list[WriteRec] = field(default_factory=list)
    _done: bool = False

    def _ensure_active(self) -> None:
        if self.status != "active":
            raise SerializationFailure("current transaction is aborted; no further commands allowed")

    async def __aenter__(self) -> Transaction:
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> bool:
        if self._done:
            return False
        if exc_type is not None:
            self._abort_now()
            return False
        if self.status == "active":
            await self.commit()
        return False

    async def get(self, table: str, key: str, *, for_update: bool = False) -> dict[str, Any] | None:
        self._ensure_active()
        await self._db._step(self)
        snap = self._db._snapshot_for(self)
        if for_update:
            await self._db._acquire_lock(self, (table, key))
            if self.isolation == "read_committed":
                snap = self._db._snapshot_for(self)
            else:
                self._check_concurrent_update(table, key, snap)
        self.reads.append(ReadRec(table=table, pred=None, key=key))
        v = self._db._find_visible(table, key, snap, self.id)
        return dict(v.data) if v is not None else None

    async def select(
        self,
        table: str,
        pred: Callable[[dict[str, Any]], bool] | None = None,
        *,
        for_update: bool = False,
    ) -> list[dict[str, Any]]:
        self._ensure_active()
        await self._db._step(self)
        fn = pred if pred is not None else _all_rows
        snap = self._db._snapshot_for(self)
        matches = self._db._select_visible(table, fn, snap, self.id)
        if for_update:
            for v in sorted(matches, key=lambda r: r.key):
                await self._db._acquire_lock(self, (table, v.key))
            if self.isolation == "read_committed":
                snap = self._db._snapshot_for(self)
                matches = self._db._select_visible(table, fn, snap, self.id)
                for v in sorted(matches, key=lambda r: r.key):
                    if not self._db._holds_lock(self, (table, v.key)):
                        await self._db._acquire_lock(self, (table, v.key))
                snap = self._db._snapshot_for(self)
                matches = self._db._select_visible(table, fn, snap, self.id)
            else:
                for v in matches:
                    self._check_concurrent_update(table, v.key, snap)
        self.reads.append(ReadRec(table=table, pred=fn, key=None))
        return [dict(v.data) for v in matches]

    async def put(self, table: str, key: str, values: dict[str, Any]) -> None:
        self._ensure_active()
        await self._db._step(self)
        snap = self._db._snapshot_for(self)
        await self._db._acquire_lock(self, (table, key))
        if self.isolation == "read_committed":
            snap = self._db._snapshot_for(self)
        else:
            self._check_concurrent_update(table, key, snap)

        self._db._tables.add(table)
        latest = self._db._latest_non_aborted(table, key)
        if latest is None:
            after = dict(values)
            self._db.versions.append(Version(table=table, key=key, data=after, xmin=self.id, xmax=None))
            self.writes.append(WriteRec(table=table, key=key, before=None, after=dict(after)))
        else:
            before = dict(latest.data)
            latest.xmax = self.id
            after = {**latest.data, **values}
            self._db.versions.append(Version(table=table, key=key, data=after, xmin=self.id, xmax=None))
            self.writes.append(WriteRec(table=table, key=key, before=before, after=dict(after)))

    async def commit(self) -> None:
        self._ensure_active()
        await self._db._step(self)
        if self.isolation == "serializable" and self._db._edges_commit_check(self):
            self._abort_now()
            raise SerializationFailure(_ERR_RW_DEPENDENCY)
        self.status = "committed"
        self._db._committed.add(self.id)
        self._done = True
        self._db._release_locks(self)

    async def rollback(self) -> None:
        if self._done:
            return
        await self._db._step(self)
        self._abort_now()

    def _abort_now(self) -> None:
        if self._done:
            return
        self.status = "aborted"
        self._done = True
        self._db._release_locks(self)

    def _check_concurrent_update(self, table: str, key: str, snap: set[int]) -> None:
        latest = self._db._latest_non_aborted(table, key)
        mine = self._db._find_visible(table, key, snap, self.id)
        if mine is not None and latest is not mine:
            self._abort_now()
            raise SerializationFailure(_ERR_CONCURRENT_UPDATE)
        if mine is None and latest is not None and latest.xmin != self.id and latest.xmin not in snap:
            self._abort_now()
            raise SerializationFailure(_ERR_CONCURRENT_UPDATE)


class MVCC:
    """In-memory MVCC store with row versions, snapshots, locks, and simplified SSI."""

    def __init__(
        self,
        seed: dict[str, dict[str, dict[str, Any]]] | None = None,
        *,
        scheduler: Any = None,
    ) -> None:
        self._scheduler = scheduler
        if self._scheduler is not None:
            self._scheduler.deadlock_exc = DeadlockDetected
        self.versions: list[Version] = []
        self._tables: set[str] = set()
        self.txs: list[Transaction] = []
        self._tx_by_id: dict[int, Transaction] = {}
        self._committed: set[int] = {0}
        self._next_xid = FIRST_XID
        # Fallback lock table when used without a Scheduler.
        self._local_locks: dict[tuple[str, str], int] = {}
        if seed:
            self.load_seed(seed)

    def load_seed(self, seed: dict[str, dict[str, dict[str, Any]]]) -> None:
        for table, rows in seed.items():
            self._tables.add(table)
            for key, data in rows.items():
                self.versions.append(Version(table=table, key=key, data=dict(data), xmin=0, xmax=None))

    def begin(self, isolation: str = "read_committed") -> Transaction:
        level = normalize_isolation(isolation)
        xid = self._next_xid
        self._next_xid += 1
        sid = self._scheduler.current_session() if self._scheduler is not None else None
        if self._scheduler is not None and sid is not None:
            self._scheduler.set_xid(sid, xid)
        tx = Transaction(id=xid, isolation=level, _db=self, session_id=sid)
        self.txs.append(tx)
        self._tx_by_id[xid] = tx
        return tx

    def snapshot_committed(self) -> dict[str, dict[str, dict[str, Any]]]:
        """Return `{table: {key: row_dict}}` containing all committed live row versions."""
        out: dict[str, dict[str, dict[str, Any]]] = {t: {} for t in self._tables}
        for v in self.versions:
            if v.xmin in self._committed and (v.xmax is None or v.xmax not in self._committed):
                out.setdefault(v.table, {})[v.key] = dict(v.data)
        return out

    async def _step(self, tx: Transaction) -> None:
        if self._scheduler is not None and tx.session_id is not None:
            await self._scheduler.step(tx.session_id)

    async def _acquire_lock(self, tx: Transaction, lock_key: tuple[str, str]) -> None:
        if self._scheduler is not None and tx.session_id is not None:
            await self._scheduler.acquire_lock(tx.session_id, ("mvcc", lock_key), xid=tx.id)
            return
        holder = self._local_locks.get(lock_key)
        if holder is not None and holder != tx.id:
            raise DeadlockDetected("deadlock detected")
        self._local_locks[lock_key] = tx.id

    def _holds_lock(self, tx: Transaction, lock_key: tuple[str, str]) -> bool:
        if self._scheduler is not None and tx.session_id is not None:
            return self._scheduler._locks.get(("mvcc", lock_key)) == tx.session_id
        return self._local_locks.get(lock_key) == tx.id

    def _release_locks(self, tx: Transaction) -> None:
        if self._scheduler is not None and tx.session_id is not None:
            self._scheduler.release_locks(tx.session_id)
            return
        for k in [k for k, owner in self._local_locks.items() if owner == tx.id]:
            del self._local_locks[k]

    def _snapshot_for(self, tx: Transaction) -> set[int]:
        if tx.isolation == "read_committed":
            return set(self._committed)
        if tx.snapshot is None:
            tx.snapshot = set(self._committed)
        return tx.snapshot

    def _visible_to(self, v: Version, snap: set[int], self_xid: int) -> bool:
        if v.xmin != self_xid and v.xmin not in snap:
            return False
        if v.xmax is None:
            return True
        xmax_tx = self._tx_by_id.get(v.xmax)
        if xmax_tx is not None and xmax_tx.status == "aborted":
            return True
        deleted = (v.xmax == self_xid) or (v.xmax in snap)
        return not deleted

    def _find_visible(self, table: str, key: str, snap: set[int], self_xid: int) -> Version | None:
        for v in self.versions:
            if v.table == table and v.key == key and self._visible_to(v, snap, self_xid):
                return v
        return None

    def _select_visible(
        self,
        table: str,
        pred: Callable[[dict[str, Any]], bool],
        snap: set[int],
        self_xid: int,
    ) -> list[Version]:
        return [
            v
            for v in self.versions
            if v.table == table and self._visible_to(v, snap, self_xid) and pred(v.data)
        ]

    def _latest_non_aborted(self, table: str, key: str) -> Version | None:
        for v in reversed(self.versions):
            if v.table != table or v.key != key:
                continue
            if v.xmin == 0:
                return v
            creator = self._tx_by_id.get(v.xmin)
            if creator is None or creator.status != "aborted":
                return v
        return None

    def _edges_commit_check(self, x: Transaction) -> bool:
        """Simplified SSI: `x` is a pivot with an in-edge and an out-edge whose target committed."""
        def overlap(a: Transaction, b: Transaction) -> bool:
            if a is b or a.status == "aborted" or b.status == "aborted":
                return False
            # Exclude transactions that committed before the other took its snapshot.
            if a.snapshot is not None and b.id in a.snapshot:
                return False
            if b.snapshot is not None and a.id in b.snapshot:
                return False
            return True

        def reads_hit(reader: Transaction, writer: Transaction) -> bool:
            for r in reader.reads:
                for w in writer.writes:
                    if w.table != r.table:
                        continue
                    if r.key is not None:
                        if w.key == r.key:
                            return True
                    elif r.pred is not None:
                        if (w.before is not None and r.pred(w.before)) or (w.after is not None and r.pred(w.after)):
                            return True
            return False

        others = [o for o in self.txs if overlap(x, o)]
        out_edges = [o for o in others if reads_hit(x, o)]
        into_edges = [o for o in others if reads_hit(o, x)]
        return len(into_edges) > 0 and any(o.status == "committed" for o in out_edges)


class DBProxy:
    """Proxy installed as `mvcc.db` so learner module-level imports follow the active schedule's MVCC."""

    def __init__(self) -> None:
        self._target: MVCC | None = None

    def bind(self, db: MVCC) -> None:
        self._target = db

    def _current(self) -> MVCC:
        if self._target is None:
            self._target = MVCC()
        return self._target

    def begin(self, isolation: str = "read_committed") -> Transaction:
        return self._current().begin(isolation)

    def snapshot_committed(self) -> dict[str, dict[str, dict[str, Any]]]:
        return self._current().snapshot_committed()


db = DBProxy()
