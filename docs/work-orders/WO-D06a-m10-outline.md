# WO-D06a outline: DBMS M10 "Replication, sharding and consistency in depth" (6 lessons)

> **Status: outline APPROVED by the owner 15 Dec 2026 (all four answers = recommended). Released to Antigravity: [prompt](./prompts/WO-D06a-antigravity-prompt.md). Binding.** Decisions: lesson 1 ships **Tier B** (coded `FlowDiagram`, no simulator) and its registry row tier becomes B in the same commit; new world 48 `dbms-distributed`; drill-partner labs checked by grep, `see_also` falls back to the backend lesson; scope as § 1. Parent order: [WO-D06](./WO-D06-dbms-m10-m12-new-modules.md). Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 4.3, § 7.3. Book notes: [digest](../knowledge/ddia-2e-digest.md) Ch 6 and Ch 7 (read from the learner's own copy; no book text is copied).
> Branch when released: `wo/d06a-m10-replication-sharding`. Folder: `content/dbms/m10-replication-sharding/`.

## 0. Where M10 sits

- Builds on live M8: `replication` (primary, WAL, async vs sync), `sharding` (shard key, router), `partitioning`, `sql-nosql-cap`. **M10 must not repeat them.** Each lesson starts where the M8 lesson stops.
- Concept lessons: no loop fields (`lifecycle`, `docs_card`, `practice.labs` are backend-only, decision D3). Practice = existing `python_practical` runner, plus a `see_also` to the backend drill partner.
- All 6 are in the registry as `status: new` and flip to `live` in the same commit as their file.
- Order of lessons below is the order of `position` and of the prerequisite chain in the registry.

## 1. The six lessons

Hooks are **not fixed here**: the worker writes them (≤ 40 words, one "?", ≤ 3 sentences, unique first 6 words). Every number in a lesson is run by Claude with `python3 -I` at review and noted in the order result. Fintech stories are labelled `illustrative`.

| # | Lesson id · tier · min | The one idea | Starts where M8 stops | Figure | Practice (`python_practical`) | Drill partner |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `dbms-m10-replication-lag-guarantees` · registry says **A** · 8 | A lagging follower causes three user-visible bugs: you do not see your own write, time goes backwards, an answer shows before its question. Each has a named guarantee (read-your-writes, monotonic reads, consistent prefix) and a cheap fix. | M8 says "lag exists, route to primary". This lesson names the three failures and the fix for each (log-position token, sticky replica, keep related writes on one shard). | `FlowDiagram`: two timelines (leader log, follower applied position) with a read arriving between. | 2 questions: (a) given a leader log, a follower position and a read, say which guarantee is broken; (b) write `choose_replica(token, followers)` that returns a safe replica. | drill 4 `stale-replica-kyc` (`see_also`) |
| 2 | `dbms-m10-failover-split-brain` · B · 7 | Promoting a follower is easy; promoting a **stale** one loses commits, and two nodes that both think they lead corrupt data. A **fencing token** lets the store refuse the old leader. | M8 mentions the crash risk. This lesson walks the failover steps and what each step can get wrong. | `FlowDiagram`: leader pause, follower promoted, old leader wakes up. | 1 question: count lost writes when a follower with log position p is promoted (async). | drill 5 `lease-fencing-payout` (`see_also`) |
| 3 | `dbms-m10-multi-leader-conflicts-crdt` · B · 7 | With more than one place to write, two writes to the same item can happen at once. Pick a merge rule on purpose: last-write-wins (loses data), set union, counter merge, or ask a human. | New topic (M8 has one leader only). | `table` figure: one conflict, four merge rules, four results. | 2 questions: (a) implement three merge functions (LWW, set union, grow-only counter); (b) hidden tests check that merge order does not change the result. | none |
| 4 | `dbms-m10-quorums-leaderless` · B · 7 | With N copies, write to W and read from R. If W + R > N a read touches at least one up-to-date copy. Read repair and anti-entropy fix the stale ones later. It is **not** a guarantee of the strongest consistency (state the limits). | New topic. | `table` figure: N=3 with (W,R) = (2,2), (1,1), (3,1); which read can be stale. | 1 question: given N, W, R and which nodes acked, return the value a read sees; plus read-repair. | none |
| 5 | `dbms-m10-shard-keys-hot-spots` · B · 8 | The shard key decides load. Range keeps order and range scans but sequential keys pile onto one shard. Hash spreads load but loses range scans. `hash % N` moves almost every key when N changes; a ring or a fixed shard count moves few. | M8 sharding says "pick a good key". This lesson says what good means and shows the numbers. | `FlowDiagram` or `table`: range vs hash vs ring on the same 8 keys. | 2 questions: (a) route keys with **sha256**, report max/min load; (b) count keys moved when N goes 4 to 5 for `% N` vs a ring. Numbers computed by Claude at review. | drill 10 `shard-key-hot-spot` (D07 later; `see_also`) |
| 6 | `dbms-m10-secondary-indexes-sharded` · **C** · 5 | On a sharded store a **local** index is cheap to write and slow to read (ask every shard); a **global** index reads from one shard and writes to several. | New topic. | `FlowDiagram`: scatter-gather vs one-shard read. | none (Tier C: no practice, no simulator) | none |

## 2. Owner decisions (answered 15 Dec: all recommended)

1. **Lesson 1 tier.** The registry says Tier A, which needs the `ReplicaLagSimulator`. Simulators need approved UI mockups first (WO-D06 files table). Choice: **(a, recommended)** ship Tier B now with the coded `FlowDiagram` and keep the registry honest by changing its tier to B in the same commit; build the simulator later as its own order. (b) wait for the simulator before releasing M10.
2. **Questions world.** New world `48 dbms-distributed` in citadel `sql_dbms`, folder `content/questions/48-dbms-distributed/`, **8 questions**: L1 2, L2 1, L3 2 (merge rules, convergence), L4 1, L5 2. OK, or reuse world 17?
3. **Drill partners.** Drills 4 and 5 already exist as backend labs only if B06 built them. The worker must `grep` the world 47 labs for `stale-replica-kyc` and `lease-fencing-payout`; if a lab does not exist the `see_also` points to the backend lesson only. No new labs in D06a.
4. Is 6 lessons, 1 Tier C, no simulator what you want for M10?

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/dbms/m10-replication-sharding/*.lesson.yaml` | 6 new lessons |
| `content/dbms/track.yaml` | add module `dbms-m10` |
| `content/questions/48-dbms-distributed/*.yaml` | 8 new questions |
| `content/curriculum.json` | world 48 and question entries |
| `content/data_systems/registry.yaml` | 6 rows `new` to `live`; row `dbms-m10-replication-lag-guarantees` tier A to B |
| `docs/work-orders/QUEUE.md` | only the worker's own row |

## 4. Checks Claude does at review (reviewer, not the worker)

- Gate `review_gate.py WO-D06a <branch> --base main`; `validate_curriculum`, `validate_data_systems`, `validate_content.py <8 slugs>`, backend suite.
- Every engine and book claim against official PostgreSQL / Redis / Cassandra / Dynamo-style docs fetched on the day (worker lists the URLs; HTTP 200).
- Every number re-run with `python3 -I`; hidden tests in each question reject the obvious wrong answers (stale-replica pick, `hash()` instead of sha256).
- Rule 9-style spoiler read of question text, titles, hints and starter comments (`LAB_AUTHORING_RULES.md`).
- Honest limits in each `engineer_note` (real systems are more complicated: Postgres failover uses an external tool, Cassandra quorums have more modes).
