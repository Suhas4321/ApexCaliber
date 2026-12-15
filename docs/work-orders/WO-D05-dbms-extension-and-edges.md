# WO-D05: Existing DBMS lessons: `see_also` edges, chapter labels, engine-difference notes (SPEC ONLY)

> **Status: written 13 Dec 2026; released 15 Dec 2026 after D06a, D06b and D06c merged (all M10 to M12 targets are live, so every edge lands once). Owner said "D05 next"; Antigravity implements.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 1.3, § 10 and digest § 4. Depends on WO-D01 merged. **Content edit to live lessons**: owner reviews each changed file.
> **Who:** Antigravity drafts, Claude reviews every sentence about engine behaviour. **Branch:** `wo/d05-dbms-edges`.
> **Never touch** `backend/patternforge.db`.

## Goal

Link the live DBMS lessons to their backend drill partners and to the 2E concepts, without rewriting them: a `see_also` edge or one `deeper` sentence per lesson, no layout change, no new teaching block.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/dbms/m7-transactions/isolation-levels.lesson.yaml` | `see_also` to `backend-m5-lost-update-locking`, `backend-m5-write-skew-isolation`; `deeper`: engines differ on lost-update detection (sentence checked against current official docs, `as_of`) |
| `content/dbms/m7-transactions/locking.lesson.yaml` | `see_also` to the same two backend lessons |
| `content/dbms/m8-scaling/replication.lesson.yaml` | `see_also` to `backend-m5-replication-read-your-writes` and `dbms-m10-replication-lag-guarantees` |
| `content/dbms/m8-scaling/sharding.lesson.yaml` | `see_also` to `dbms-m10-shard-keys-hot-spots` |
| `content/dbms/m4-schema-design/views.lesson.yaml` | `deeper`: event sourcing and CQRS in one sentence, `see_also` to `dbms-m11-event-sourcing-cqrs-ledger` |
| `content/dbms/m6-query-performance/n-plus-one.lesson.yaml` | `see_also` to `backend-m5-n-plus-one` |
| `content/dbms/m5-storage-indexes/btree.lesson.yaml` | `deeper`: LSM-tree as the other family (one sentence, no new claim without a source); `see_also` to `dbms-m11-lsm-trees-sstables` |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

## Spec

1. `see_also` ids must exist (`validate_curriculum.py` already checks); a link to a not-yet-live lesson is **not** added (it would fail the check); this order is re-run as a small follow-up when each target goes live.
2. Any sentence about what a specific engine does is taken from that engine's official docs fetched at authoring time; the lesson records `as_of: 2026-12` in the existing field.
3. No change to `tier`, `minutes`, the step arc or the simulators.
4. The same edges for **Networking, OS, Python and GenAI** lessons (digest § 4) are **not** done here: they belong to those tracks' own sprints; this order lists them in its result note for the owner.

## Tests

`validate_curriculum.py`, `validate_data_systems.py`, `validate_content.py` on touched questions (none expected), backend suite.

## Acceptance

```bash
$PY scripts/validate_curriculum.py && $PY scripts/validate_data_systems.py
$PY scripts/review_gate.py WO-D05 <commit> --base <base>
```

## Questions for the owner

1. Answered 15 Dec 2026: wait until M10 to M12 exist, run after D06a. Done: all three are merged.
