# WO-D07b: DDIA chapter overlay for DSA problems (OUTLINE, approved)

> **Status: outline written 15 Dec 2026 by Claude; owner approved all 3 recommended answers 15 Dec 2026; Antigravity prompt: [prompts/WO-D07b-antigravity-prompt.md](./prompts/WO-D07b-antigravity-prompt.md).** This is the "overlay" half of WO-D07 ([order](./WO-D07-fintech-drill-packs-and-overlays.md) § 0, spec 5). Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 3.5 and digest § 4 ("DSA track" row).
> **Who:** Antigravity implements (schema, validator rule, test, the mapping file); Claude reviews every mapping line. **Branch:** `wo/d07b-overlay`. **Never touch** `backend/patternforge.db`; no DSA file is edited.

## What it is

A read-only file `content/data_systems/overlay.yaml` that tags existing DSA practice problems with the DDIA 2E chapters they echo (for example `merge-k-sorted-lists` is how an LSM tree merges its sorted runs, chapter 4). Nothing in the DSA track changes. The file only lists tags; a validator rule keeps the slugs and chapters honest.

## Shape

```yaml
# content/data_systems/overlay.yaml
dsa:
  merge-k-sorted-lists:
    ddia_2e_chapters: [4]
    echoes: "LSM compaction merges many sorted runs into one."
```

`echoes` is one plain sentence (≤ 140 characters) that says **what the data-systems idea is**, never how to solve the problem (so it can be shown beside the problem without spoiling it).

## Candidate list (Claude's, Antigravity may add up to 6 more with a reason each, Claude reviews)

| DSA problem slug | Chapter | What it echoes |
| :--- | :-: | :--- |
| `merge-k-sorted-lists` | 4 | LSM compaction merges sorted runs |
| `binary-search` | 4 | SSTable and index lookup over sorted keys |
| `lru-cache` | 4 | A page cache evicts the least recently used page |
| `kth-largest-element-in-a-stream` | 12 | A stream consumer keeps a running summary |
| `find-median-from-data-stream` | 12 | A stream consumer keeps a running summary |
| `task-scheduler` | 11 | A batch scheduler spaces repeated work |
| `course-schedule` | 11 | A batch pipeline runs jobs in dependency order |
| `course-schedule-ii` | 11 | A batch pipeline runs jobs in dependency order |
| `rate-limiter-strategy-sliding-window` | 9 | Rate limiting under unreliable clocks and retries |

Only slugs that exist today are allowed. The rows above were checked against `content/questions/*/`.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/data_systems/overlay.yaml` | new: the mapping |
| `backend/app/data_systems_schema.py` | add `OverlayFile` (strict: unknown keys fail) |
| `scripts/validate_data_systems.py` | add rule **DS17**: every slug exists as a question file; chapters are 1 to 14; `echoes` ≤ 140 chars, no `?` and no code; no duplicate slug; prints "N DSA problems tagged" |
| `backend/tests/test_data_systems_overlay.py` | new: a good file passes; an unknown slug, a bad chapter, an over-long `echoes` and an unknown key each fail |
| `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md` | status lines |

## Decisions I recommend (owner confirms)

1. **DSA only now.** System Design topics live in TypeScript, so the validator cannot check their ids. The System Design overlay waits for D7 (content leaves TypeScript). Recommended: yes, defer.
2. **No API and no UI yet.** The file and the check only. The Data Systems page can show it later in its own small order. Recommended: yes.
3. **Drill 10 (`shard-key-hot-spot`) needs no new lab.** D06a already shipped two shard-key questions (`sha256-shard-distribution`, `consistent-hash-ring-rebalance`). Recommended: mark drill 10 covered; no more work.
4. **Size.** About 9 to 15 mapping lines. Small order, no new lessons.

## Tests and acceptance

```bash
backend/.venv/bin/python scripts/validate_data_systems.py
cd backend && .venv/bin/python -m pytest -q tests/test_data_systems_overlay.py tests/test_data_systems_registry.py
backend/.venv/bin/python scripts/review_gate.py WO-D07b wo/d07b-overlay --base main
```
