# Overnight report

Started 16 Dec 2026, 19:10 UTC, from the owner's overnight instructions. Every step gets its own
branch and pull request. Each PR's base is the branch of the step before it, so the PRs stack on
the joined backend line. Nothing is based on `main`, and nothing is pushed to `main` or
`local-main`. No PR is merged by me.

## NOW

**Step 1, joining PR.** Branch `integrate/backend-local-leads`, PR base `local-main`.
Joins the GitHub backend track (M1–M5) into the local track, which leads. The joining work is
committed, the lab test that failed under load is fixed at its cause (see Log), `/code-review`
findings are fixed, and the accessibility, UX writing and UI polish reviews are done. Every check
passes. The PR is being opened now.
Depends on: nothing.

## NEXT

**Step 2, 7-rule pass on the 43 local backend lessons.** Branch `fix/backend-local-seven-rules`,
PR base `integrate/backend-local-leads`. Fixes sources (exact title and date, every claim on the
linked page), figure captions, one bad input per code sample, and version names. Teaching text
is not rewritten. Depends on step 1.

## THEN

| # | Step | Branch | PR base | Builds | Depends on |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 3a | Phase 1 onto the joined line | `spike/phase1-tracer-test-joined` (new PR) | `fix/backend-local-seven-rules` | A new branch on the joined line with PR 9's commits merged in. PR 9 stays open and unchanged, with a comment linking the new PR. Scope unchanged | 2 |
| 3b | Phase 2 onto the joined line | `feat/phase2-fast-track-levels-joined` (new PR) | `spike/phase1-tracer-test-joined` | Same for PR 8, which stays open and unchanged | 3a |
| 4 | Phase 3: trace engine v2 | `feat/phase3-trace-engine-v2` | `feat/phase2-fast-track-levels-joined` | Program mode in the harness, async and thread lanes, output and HTTP log, stop at first failure; real practical traces; golden traces for the 5 spike programs | 3a (spike results) |
| 5 | Phase 4: browser runner | `feat/phase4-browser-runner` | `feat/phase3-trace-engine-v2` | Pyodide in a Web Worker, today's step cap and time limit (D4) | 4 |
| 6 | Phase 5: lesson format v3.1 | `feat/phase5-lesson-v3-1` | `feat/phase4-browser-runner` | `worked_scenario` and `practice` in the schema, validator and renderer; one golden lesson per coding track | 4 |
| 7a | Phase 6: 504 streaming incident module | `feat/phase6-504-streaming` | `feat/phase5-lesson-v3-1` | Incident module "measure where the stream is held before changing config" | 6 |
| 7b–7k | Phase 6: backend lessons to v3.1 | `feat/phase6-backend-v3-1-m1` … `-m10` | the PR before it | One local backend module per PR, converted to v3.1 | 7a |
| 8 | Phase 7: Gen AI incidents and projects | `feat/phase7-genai-incidents-projects` | last 7 branch | 4 traced incidents and 4 projects, scripted model replies only (D3) | 6 |
| 9a | Phase 8: Gen AI retrofit | `feat/phase8-genai-<module>` | the PR before it | One Gen AI module per PR | 8 |
| 9b | Phase 8: DBMS retrofit and the 16 missing SQL problems | `feat/phase8-dbms-<module>` | the PR before it | One DBMS module per PR | 9a |
| 9c | Phase 8: Python and Data | `feat/phase8-python-data-<module>` | the PR before it | One module per PR | 9b |
| 9d | Phase 8: DSA story cards | `feat/phase8-dsa-story-cards-<topic>` | the PR before it | Story cards (D8/D9 naming rule) | 9c |
| 9e | Phase 8: OS and Networking | `feat/phase8-os-<module>`, `feat/phase8-net-<module>` | the PR before it | Scenario and practice using their simulators | 9d |
| 9f | Infra track (D5) | `feat/infra-<module>` | the PR before it | The 11 lessons and 2 simulators from 05 section 2, one module per PR | 9e |
| 9g | Plans only | `docs/plans-system-design-python-capstones` | the PR before it | Plans, not builds, for System Design, Python and Data, and capstones | 9f |

**If a step is blocked:** it opens as a draft titled "BLOCKED: <why>". The next step is based on
the last READY branch, not the blocked one, unless it needs the blocked work; then it is skipped
too, and this report says so. One comment on the joining PR, titled "Overnight PR list", is
edited each time a PR opens or a step finishes.

## Decisions used (owner defaults, marked ASSUMED in each PR)

- D1: revise D12. Archive puzzle labs that copy a simulator; build and incident labs are the main practice. OS and Networking keep simulators.
- D2: learner code runs in the browser first.
- D3: scripted LLM replies only. No live calls, no keys, no spending.
- D4: keep today's step cap and time limit.
- D5: Infra is its own track.
- D7: the fast-track list is generated as a draft for the owner.
- D9: keep D8 (real names only with a public postmortem).

## PRs so far

| # | PR | Base | Status |
| :-: | :--- | :--- | :--- |
| 1 | (opening) | `local-main` | in progress |

## Log

- 19:10 UTC: plan written. Step 1 under way.
- 19:30 UTC: flaky lab test fixed. Cause: SIGALRM landing inside asyncio's own callback code was swallowed by `asyncio.Handle._run`, so the scenario hung until the runner's wall clock. Fix in `lab_harness.py` plus `tests/test_lab_harness_alarm.py`; 48 of 48 runs pass under load, about 1 in 4 failed before.
