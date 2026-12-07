# Sprint 6 — DSA Arena Upgrade (Solution Ladder Drawer)

> **Status:** blueprint drafted (7 Dec 2026). **STOP: needs owner approval.** The sprint has an extra **human review gate** after the 10-problem pilot.
> **Track:** `dsa` · Citadel ID `dsa` (unchanged). **Questions are not archived.** All 116 DSA problems, slugs, and progress stay as they are.
> **Related:** `docs/PYTHON_DSA_UNIFIED_JOURNEY_PLAN.md` (workspace flow and Python↔DSA coupling) is still the reference for the `/q/:slug` journey. This sprint adds the post-solve learning layer only.

---

## 0. Python-for-DSA ramp (first content topic after UI-4)

The current `dsa-foundations` module (5 "Drop" lessons) plus `python-foundations` (2 lessons) do not teach enough Python to write a solution. The owner's intent is to **mix Python into the DSA track**: teach exactly the Python a learner needs, right before the DSA module that uses it. A planned 12-lesson outline is in [UI_UX_PLAN § 8.3](../ui/UI_UX_PLAN.md). Each lesson gets deep research when this topic starts: examples, analogies, misconceptions, and which DSA module it unlocks. The existing 5 Drop lessons are kept (IDs unchanged) and re-slotted into that outline; "Drop N:" title prefixes are removed.

## 1. What the Solution Ladder Drawer is

A drawer on `/q/:slug` that opens **after the learner passes** the problem, or by **opt-in** after 2+ failed runs. Opting in shows a "this reveals solutions" confirmation, matching the existing Checkpoint 4 anti-spoiler rule for the curated demo trace. It contains:

1. **Complexity proof:** a short derivation of time and space for each tier (why the loop runs N times, why the heap holds k items…), written as a proof sketch rather than a bare label.
2. **Code tabs: Brute → Better → Optimal.** Each tab shows code, time/space, and one sentence on *what changed* from the previous tier. A problem with no meaningful middle tier shows two tabs and says why.
3. **Trade-offs:** memory vs time, mutation of input, stability, and constant factors where they matter.
4. **Interviewer follow-ups:** 3–5 likely follow-up questions with short answers (e.g. "What if the input is a stream?", "What if k is close to n?").

## 2. Schema change (additive, in `backend/app/content_schema.py` + question YAML)

```yaml
solution:
  code: …                  # existing (becomes the Optimal tier if no ladder given)
  brute_force_code: …      # existing (becomes the Brute tier)
  ladder:                  # NEW, optional until the pilot is approved
    - tier: brute          # brute | better | optimal
      code: |
        …
      time: "O(n^2)"
      space: "O(1)"
      proof: >-            # 2–5 sentences
      changed: "—"         # what changed vs previous tier
      tests: small         # small | all  (brute may TLE on large cases)
    - tier: better
      …
    - tier: optimal
      …
  tradeoffs: [ … ]
  followups:
    - q: "What if the array doesn't fit in memory?"
      a: …
```

`TestCase` gains an optional `size: small | large` tag, so brute tiers run only on `small` tests.

**Validator (`scripts/validate_content.py`, extended):** every ladder tier's code must pass the existing harness on the tests its `tests` field selects. The run fails if any tier fails, or if `optimal` isn't run on `all`. An optional **non-blocking** scaling check (doubling N and comparing runtime ratios) can flag a complexity label that is obviously wrong, but complexity proofs themselves are **human-reviewed**. Machines can't verify them reliably.

## 3. Pilot (10 problems), then STOP

Chosen because each has a natural three-step ladder and together they cover 6 worlds:

| # | Slug (world) | Brute → Better → Optimal (intended) |
| :--- | :--- | :--- |
| 1 | `two-sum` (W01) | nested loops O(n²) → sort + two pointers O(n log n) (index bookkeeping) → hash map O(n) |
| 2 | `product-of-array-except-self` (W01) | per-index product O(n²) → prefix & suffix arrays O(n) / O(n) → single output array O(n) / O(1) extra |
| 3 | `3sum` (W02) | triple loop O(n³) → hash per pair O(n²) / O(n) → sort + two pointers O(n²) / O(1) extra, with dedupe |
| 4 | `trapping-rain-water` (W02) | per-bar max scan O(n²) → prefix/suffix max arrays O(n) / O(n) → two pointers O(n) / O(1) |
| 5 | `longest-substring-without-repeating-characters` (W03) | all substrings O(n³) → per-start set O(n²) → sliding window + last index O(n) |
| 6 | `daily-temperatures` (W04) | scan forward O(n²) → (two tiers only, explained) → monotonic stack O(n) |
| 7 | `koko-eating-bananas` (W05) | try every speed O(n·max) → (two tiers) → binary search on answer O(n log max) |
| 8 | `kth-largest-element-in-an-array` (W08) | sort O(n log n) → min-heap of size k O(n log k) → quickselect O(n) average (worst O(n²), mention randomization) |
| 9 | `coin-change` (W12) | plain recursion (exponential) → memoization O(amount·coins) → bottom-up table O(amount·coins) / O(amount) |
| 10 | `longest-increasing-subsequence` (W12) | all subsequences O(2ⁿ) → DP O(n²) → patience sorting + binary search O(n log n) |

**Gate:** all 10 ladders pass the harness → **STOP** for the owner's human review of every complexity proof and follow-up. Batch-authoring the remaining 106 starts only after sign-off. Gaps the owner may want covered next: trees (W07), graphs (W10), linked lists (W06).

## 4. DSA concept lessons (`dsa-foundations`), moved to the v3 schema (format only)

| old_id | title (today) | action | tier (proposed) | note |
| :--- | :--- | :--- | :---: | :--- |
| `dsa-why-production` | Drop 0: Why Do Engineers Need DSA Beyond Syntax? | keep ID; title prefix `Drop 0:` removed | C | Has progress |
| `dsa-python-references` | Drop 1: Variables Are Name Tags on Heap Objects | keep ID; prefix removed | B | Has progress |
| `dsa-arrays-ram` | Drop 2: Arrays in RAM vs. Python Lists | keep ID; prefix removed | **A** (ArrayShiftSimulator: `insert(0)` shifts, slice copies; *Predict* cost) | Has progress |
| `dsa-strings-immutability` | Drop 3: Python Strings & Immutability | keep ID; prefix removed | B | Has progress |
| `dsa-hash-and-scale` | Drop 4: How `set` & `dict` Cheat Linear Scans (and Why `N ≤ 10^5` Matters) | keep ID; prefix removed | **A** (HashBucketSimulator + 10⁸ ops/s reflex) | Has progress; gate for `contains-duplicate` |

**IDs are kept** (they already follow a `dsa-` prefix, and the local DB has 11 progress rows across them from up to 3 learners), rather than renamed to `dsa-m0-*`. An alias would also work. This is the owner's call (Q2).

## 5. Story clean-up on DSA questions

All 116 questions carry `stories[]` (StoryDeck). Audit them for **named-company incidents without a citation** and rewrite those as illustrative, with names removed. Generic production patterns ("a rate limiter's sliding window") are fine. Track this as a data-only pass; no UI change.

## 6. Definition of Done

Pilot: 10 ladders pass the harness (each tier on its test set), `validate_content.py` extended, the drawer respects the anti-spoiler gate, desktop and mobile browser checks, reduced motion respected for any drawer animation, MASTER_PLAN updated. **STOP for human review.** The batch phase repeats the DoD per world.

## 7. Sources & fact-check list

| Claim | Source |
| :--- | :--- |
| Quickselect average O(n), worst O(n²) | CLRS ch. 9 |
| Patience sorting LIS O(n log n) | CLRS problem 15-4 notes; standard references |
| Python `heapq` is a min-heap; `heappushpop` semantics | Python docs `heapq` |
| `list.insert(0, x)` is O(n); `collections.deque.appendleft` O(1) | Python docs "TimeComplexity" wiki; `collections` docs |
| `dict`/`set` average O(1), worst O(n) | Python docs / CPython internals notes |
| "~10⁸ simple operations per second" reflex | A rule of thumb, not a measurement. Present it as such |

## 8. Open questions

1. Approve the pilot 10 (or swap in a tree or graph problem)?
2. Keep the `dsa-*` lesson IDs (recommended), or rename them with aliases?
3. Drawer opt-in threshold: 2 failed runs (matches the existing demo-trace rule)?
