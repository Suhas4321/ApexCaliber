# WO-D06c outline: DBMS M12 "Faults, consensus, transactions across services, derived data" (6 lessons)

> **Status: outline APPROVED by the owner 15 Dec 2026** (answers: queue after D06a, world 50 with 7 questions, scope as § 1; builder not named by the owner, so the default is Antigravity). Prompt: [WO-D06c-antigravity-prompt.md](./prompts/WO-D06c-antigravity-prompt.md). **Starts only after D06a is merged.** Parent order: [WO-D06](./WO-D06-dbms-m10-m12-new-modules.md). Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 4.3, § 7.3. Book notes: [digest](../knowledge/ddia-2e-digest.md) Ch 8 to 13 (read from the learner's own copy; no book text is copied).
> **Depends on:** D06a merged (lesson 3 needs `dbms-m10-failover-split-brain` live: the validator rejects prerequisites that are not live) and D06b merged (done 15 Dec: `dbms-m11-event-sourcing-cqrs-ledger`). Branch when released: `wo/d06c-m12-faults-derived`. Folder: `content/dbms/m12-faults-derived/`.

## 0. Where M12 sits

- Builds on M7 (`acid`, `wal-recovery`), M8 (`replication`), M10 (failover, from D06a) and M11 (event sourcing, D06b). It starts where those stop.
- Concept lessons, existing runners only (`python_practical`, `sql_sqlite`), no loop fields (decision D3). Backend drill partners are `see_also` only.
- Registry rows exist (`status: new`): flip to `live` in the same commit as each lesson. Registry order is also the prerequisite order.
- Module `dbms-m12` goes after `dbms-m10` and `dbms-m11` in `content/dbms/track.yaml` (position 13). New world `50 dbms-distributed-faults` (D06a uses 48, D06b uses 49), folder `content/questions/50-dbms-distributed-faults/`.

## 1. The six lessons

Hooks are written by the builder (≤ 40 words, one "?", ≤ 3 sentences, unique first 6 words). Every number is run with `python3 -I`. Fintech stories are `illustrative`.

| # | Lesson id · tier · min | The one idea | Starts where the earlier lesson stops | Figure | Practice | Drill partner |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `dbms-m12-unreliable-networks-timeouts` · B · 7 | A timeout only means "no answer yet". The request may have run, may still run, or may never have arrived. So a retry can run an effect twice, and a short timeout trades missed failures for false alarms. | M8 replication assumes messages arrive. Here they can be lost, late, duplicated or reordered. | `FlowDiagram`: request, lost reply, retry. | 1 `python_practical`: given a log of sends, acks and timeouts, count the effects that really ran and the retries that duplicated one. | drill 12 `retry-budget-backoff` (live since D07: `see_also` the backend retries lesson) |
| 2 | `dbms-m12-clocks-and-ordering` · B · 8 | Wall clocks differ between machines, so timestamps cannot order events safely. A **logical clock** (Lamport) orders events by cause. A **version vector** tells "before" from "at the same time". | M10 multi-leader lessons pick last-write-wins. This lesson shows when the clock picks the wrong winner. | `table`: two writes, two skewed clocks, wrong winner. | 2 `python_practical`: (a) a Lamport clock that stamps send and receive events; (b) compare two version vectors (before, after, concurrent). | none |
| 3 | `dbms-m12-linearizability-consensus` · **C** · 4 | Linearizable means "behaves like one copy, one operation at a time". It costs latency and availability. Consensus (Raft, Paxos) lets nodes agree on one value or sequence, and coordination services such as etcd and ZooKeeper wrap it. Do not write your own. | M10 failover: how a cluster picks one leader safely. | reference table | none (Tier C) | none |
| 4 | `dbms-m12-two-phase-commit-sagas` · B · 8 | Two-phase commit makes several nodes commit or abort together, but blocks if the coordinator dies at the wrong moment. A **saga** replaces atomic commit with a chain of local steps and a compensation for each. | M7 ACID is one database. This lesson crosses services. | `FlowDiagram`: prepare, commit, coordinator crash. | 2 `python_practical`: (a) simulate 2PC with a coordinator crash before or after the decision and report which participants are stuck; (b) run a saga with a failing step and return the compensations in the right order. | drills 3 and 11 (`see_also` the webhook-idempotency and durable-execution backend lessons if they exist) |
| 5 | `dbms-m12-cdc-and-change-streams` · B · 7 | Change data capture turns a database's own log into a stream, so other systems can follow it without dual writes. The consumer must be idempotent because delivery is at least once. | M11 event sourcing keeps the log as truth. CDC derives a log from an ordinary table. | `FlowDiagram`: table, trigger or WAL, change stream, projection. | 1 `sql_sqlite`: a trigger-built change log, then a query that folds the log into a projection. | drill 6 `outbox-consumer-dedupe` (`see_also`) |
| 6 | `dbms-m12-batch-vs-stream-derived-data` · **C** · 4 | Batch jobs read bounded input and can be rerun. Stream jobs read an unbounded log and face late events. Both derive data from a system of record, so a derived view can be rebuilt. | M11 and lesson 5. | reference table | none (Tier C) | none |

Registry tiers already match this table (B, B, C, B, B, C). Registry prerequisites are the lesson `prereqs`.

## 2. Owner decisions (15 Dec: approve; defaults for what was not answered)

1. **Order.** D06c waits for D06a to merge (lesson 3 needs M10 live). OK to queue D06c after D06a, or do you want lesson 3 to drop its M10 prerequisite and start now?
2. **World.** New world `50 dbms-distributed-faults` in citadel `sql_dbms`, **7 questions** (L1 1, L2 2, L4 2, L5 1, plus 1 spare for L4). OK, or fewer?
3. **Who builds it.** Antigravity (prompt like D06a), or Claude as with D06b?
4. **Scope.** 6 lessons, 2 of them Tier C, no simulator, no new labs.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/dbms/m12-faults-derived/*.lesson.yaml` | 6 new lessons |
| `content/dbms/track.yaml` | module `dbms-m12` |
| `content/questions/50-dbms-distributed-faults/*.yaml` | 7 new questions, each with 3 field stories and a complexity story (a test requires them), all marked illustrative with no invented numbers |
| `content/curriculum.json` | world 50 and question entries |
| `content/data_systems/registry.yaml` | 6 rows `new` to `live` |
| `backend/tests/test_learning_paths.py` | only if a test pins the module list again |
| `docs/work-orders/QUEUE.md` | the builder's own row |

## 3. Checks at review

- Gate `review_gate.py WO-D06c <branch> --base main`; `validate_curriculum`, `validate_data_systems`, `validate_content.py <slugs>`. Run the backend suite once, alone (overlapping runs flake the labs).
- Every claim about 2PC, Raft, Lamport and version vectors against official or textbook-level sources fetched that day; the lesson says the model is simplified (no failure detectors, no leader election timing).
- Every number re-run with `python3 -I`; hidden tests reject the obvious wrong answers (wall-clock ordering, treating a timeout as a failure).
- Spoiler read of question text, titles, hints, starter comments (`LAB_AUTHORING_RULES.md` rules 9, 9b, 9c). Never commit the `backend/.venv` symlink.
