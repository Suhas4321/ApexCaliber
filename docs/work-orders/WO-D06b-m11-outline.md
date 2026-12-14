# WO-D06b: DBMS M11 "Storage engines and data models in depth" (5 lessons, 5 questions)

> **Status: built by Claude 15 Dec 2026 (Antigravity busy with D07 part 1 and D06a; owner said "Claude implements D06b").** Branch `wo/d06b-m11-storage-models`, worktree `../DSA-wod06b`. Parent: [WO-D06](./WO-D06-dbms-m10-m12-new-modules.md). Plan 06 § 4.3 and § 7.3 were the outline (approved with D1 to D12 on 13 Dec); the owner has not read the lessons yet. Lessons written fresh from official docs; no book text copied.
> **Merge notes:** `content/dbms/track.yaml` gets `dbms-m11` (position 12, leaving 11 for M10 from D06a). World 49 (`dbms-storage-models`) because D06a uses 48. Both branches append to `track.yaml`, `curriculum.json` and `registry.yaml`: expect trivial conflicts. lc numbers 9950 to 9959 (even = question, odd = twist), clear of the D06a / D07 ranges.

## Lessons (all run or checked)

| # | Lesson | Tier | Practice | Run by Claude 15 Dec (`python3 -I` / SQLite) |
| :-: | :--- | :-: | :--- | :--- |
| 1 | `dbms-m11-lsm-trees-sstables` | B | `merge-sorted-tables`, `lsm-read-path` | figure prints `[(20, 1), (3, 2), (None, 1), (None, 2)]`; merge of the two tables = `b=20, c=3, d=4` |
| 2 | `dbms-m11-column-stores-olap` | B | `row-vs-column-pages`, `run-length-encode-column` | figure prints `10000 1000`; 3 columns = 3000 pages |
| 3 | `dbms-m11-event-sourcing-cqrs-ledger` | B | `replay-ledger-balances` (SQLite) | `id <= 5`: A 850, B 400; `id <= 7`: A 550, B 1100 |
| 4 | `dbms-m11-data-models-documents-graphs` | C | none | none (no numbers) |
| 5 | `dbms-m11-vector-and-fulltext-indexes` | C | none | none |

Docs fetched 15 Dec (HTTP 200): Cassandra storage engine (memtable, immutable SSTables, commit log, compaction), RocksDB compaction, DuckDB "Why DuckDB", Parquet docs, Fowler event sourcing and CQRS, PostgreSQL JSON types, WITH queries, GIN, pgvector README (exact by default, approximate HNSW/IVFFlat trade recall for speed).
Honest limits sit in each `engineer_note` (no WAL, bloom filters or levels in the LSM model; page model ignores compression; event store skips snapshots and versioning).

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/dbms/m11-storage-models/*.lesson.yaml` | 5 new lessons |
| `content/dbms/track.yaml` | module `dbms-m11` |
| `content/questions/49-dbms-storage-models/*.yaml` | 5 new questions |
| `content/curriculum.json` | world 49 |
| `content/data_systems/registry.yaml` | 5 rows `new` to `live` |
| `backend/tests/test_learning_paths.py` | pin only the first ten modules and their 55 lessons (the gate found `dbms-m11` breaking a hard-coded module list) |
| `docs/work-orders/WO-D06b-m11-outline.md` | this file |
| `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md` | status lines |

## Not done

Drill partners: `lsm` has none built, `event-sourcing` points to drill 6 only through the registry. No simulator. Owner has not read the lessons.
