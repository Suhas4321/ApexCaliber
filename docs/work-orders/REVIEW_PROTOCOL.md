# Review protocol (Claude reviews every Antigravity branch)

**Goal:** catch every mistake as cheaply as possible. Scripts run first, and a human reads only what a script can't judge. When a review finds the same mistake twice, it becomes a validator rule, so no one has to catch it a third time.

## Step 0: the gate (one command, about 10 s, plus about 80 s if the backend changed)

```bash
backend/.venv/bin/python scripts/review_gate.py WO-05 wo/05-m3-linear
```

It checks the branch out into a temporary worktree, so the main checkout is never touched. Then it runs:

| Gate | Checks |
| :-: | :--- |
| G1 | The branch was cut from `feat/dsa-concept-first` |
| G2 | Every commit says `Work-Order: WO-xx` |
| G3 | Only files from the order's "Files to create / change" table were touched |
| G4 | `content/dsa/track.yaml` doesn't exist (except in WO-14) |
| G5 | `validate_dsa.py` (rules D01–D25, including "every Python figure runs"), `validate_prep_sets.py` (P01–P10), `validate_curriculum.py` |
| G6 | Backend tests, when `backend/` or `content/` changed |
| G7 | `tsc --noEmit` and `npm run build`, when `frontend/` changed |

**Any FAIL → reject at once** (see "Reject" below). Don't read further: the worker fixes it and re-sends.

## Step 1: the report (2 min)

Compare the worker's report with the order's "Acceptance" section. **Reject** if a required output is missing, or if it doesn't match what the gate printed: a report that claims a pass the gate didn't see can't be trusted.

## Step 2: read, cheapest first

Stop at the first **reject**-level problem. List the **fix-in-place** problems as you go.

### Lessons (WO-05 … WO-13)

Read in this order, spending about 3 minutes per lesson:

1. **The hook** (`question`): an everyday situation with concrete numbers; it poses the puzzle without naming the structure. It's different from every other lesson's hook.
2. **Truth:** every claim, number and cost is correct. Check each `reveal` and `explanation` against the code, and recompute the arithmetic: bars values, step counts, "about 500 million".
3. **The 4 questions:** each makes sense **without** its figure; exactly one choice is right; the wrong choices are tempting for a real reason; the explanation says why the tempting one is wrong.
4. **Order of ideas:** no term is used before it's explained; bold on first use.
5. **The work order's fixed items:** the exact hook, analogy scene, figure numbers and predict text it gave.
6. **Honesty:** the story is a realistic mechanism, labelled illustrative, with no company names; examples use the allowed names and ₹; IPs and domains are documentation-only.
7. **Originality:** spot-check 2 sentences per lesson with a web search. Copied text is a reject.
8. **Style the validator can't see:** short sentences that read aloud well, a plain-English tone, no filler.

### Backend (WO-01 … WO-03)

1. **Contract:** every endpoint, field and status code matches the order exactly. Run one `curl` per endpoint on a scratch server (`backend-scratch` in `.claude/launch.json`).
2. **Data safety:** no column was added to an existing table; every `student_*` query filters on `user_id`; writes use `require_student`.
3. **No answer leaks:** the Mixed Review response and the hidden set items carry no pattern, `also` or world fields. Read the JSON, not the code.
4. **Queries:** no query per item or per pattern (look for `session.` inside loops).
5. **Tests test the rule:** each listed test exists and would fail if the rule broke. Break the code once by hand and confirm a test goes red.
6. **Scope:** nothing beyond the order. No "while I was here" refactors.

## Reject vs fix in place

| Reject (send it back with the exact lines; the worker fixes it) | Fix in place (Claude fixes it in a `review/` commit on top) |
| :--- | :--- |
| Any gate fails | A typo, an awkward word, a missing comma |
| A wrong fact, cost, number or answer key | One sentence that reads badly (the meaning is right) |
| A question that has two right answers, or none | A weak wrong choice in one question (swap in a better one) |
| Copied text | An alt text that's accurate but vague |
| An invented company incident, or a story not labelled illustrative | A missing `# O(...)` the validator allowed (fewer than half the lines lacked one) |
| The hook, analogy or figure the order fixed was changed | A test name or docstring mismatch |
| An endpoint shape or status code differs from the order | A log message or variable name |
| Answer data leaks into Mixed Review or hidden set items | |
| A column added to an existing table, or a query without `user_id` | |
| Scope creep: files or features the order didn't ask for | |
| More than 3 fix-in-place items in one lesson (the lesson needs a rewrite, not edits) | |

**Rule of thumb:** if a fix changes meaning, it's a reject; if it changes only wording, fix it in place. Rejects teach the worker, and in-place fixes save a round trip.

## Step 3: verdict (written on the work order and in QUEUE.md)

```
Review WO-05 · <date> · gate: 7/7 · verdict: ACCEPT | ACCEPT WITH FIXES | REJECT
Rejects: <lesson id / file:line → what's wrong → what's expected>
Fixed in place: <commit sha> <one line each>
New validator rules from this review: <rule code or "none">
```

- **ACCEPT / ACCEPT WITH FIXES:** Claude merges the branch into `feat/dsa-concept-first` (`--no-ff`), runs the gate again on the result, and marks the order done in `QUEUE.md`. Never into `main` without the owner's go-ahead.
- **REJECT:** the verdict goes back to the worker unchanged. The second review reads only the rejected items plus the gate.
- **Two rejects on the same order:** stop and tell the owner. The order itself may be unclear.

## Owner's part

- Lessons marked `signals: TODO(owner)`: the owner writes the signals, then sets the module's `status: done` in `content/dsa/plan.yaml`. The validator blocks `done` while any TODO remains (D10).
- Merging `feat/dsa-concept-first` into `main`: owner approval each time.
