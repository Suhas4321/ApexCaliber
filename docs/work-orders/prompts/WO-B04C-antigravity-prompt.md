# Antigravity task: WO-B04 pilot C (Redis rate limiter, lesson + 2 labs)

> Written 14 Dec 2026 by Claude. Paste this **or** let the master prompt pick it. The order file [WO-B04](../WO-B04-pilot-three-lessons.md) is binding: **read § 0b first (it overrides older lines), § 0, then § 3, then § 4**. If this prompt and the order disagree, stop and report.

> **Background:** `docs/knowledge/ddia-2e-digest.md` is context only (caching and rate limits, ch. 2; the DBMS Redis lesson is a see_also). Never copy book text.

You are the implementation worker for **WO-B04 pilot C**. You start with no memory. This order is **content**: one lesson YAML and two lab YAMLs. Claude reviews every scenario, number and docs signature. Touch only the files in the order's table that belong to pilot C.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob04c -b wo/b04c-redis-limiter main
cd /home/suhas/Desktop/DSA-wob04c
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, `HANDOFF.md` or `MASTER_PLAN.md`; edit only your row in `docs/work-orders/QUEUE.md`.

## Needs
Pilots A and B merged to `main`. WO-B05 part A merged (faults `drop`, `EXPIRE` flags, pipelines) and WO-B03 merged.

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`, `UX-CONTRACT.md`, `GOLDEN_REFERENCE.lesson.yaml` (the shape of a lesson), `docs/curriculum/PEDAGOGY_GUIDE.md`, `docs/HANDOFF.md` § 2 (hard rules) and § 6 (review routine).
2. WO-B04 § 0b, § 0, § 3, § 4.
3. A finished v3 lesson with labs-free shape for style: one from `content/dbms/m7-transactions/` (read two). Lab YAML shape: `backend/tests/test_lab_mastery.py` and `backend/tests/test_lab_scenarios_e2e.py` (real examples), `backend/app/content_schema.py` (`Lab`, `LabScenario`, `LabExpect`), `content/questions/20-backend-fastapi/` (old questions, for the question-file shape only).
4. `content/data_systems/registry.yaml` (your lesson's row).
5. `backend/app/runner/lab_harness.py` FakeRedis (`expire` flags, `ttl`, pipelines, `drop` faults) and `backend/tests/test_fastapi_lab.py` B05a tests: your scenarios must match how the harness really behaves (a dropped pipeline applies none of its commands).

## Do, in this order (one commit each; message `feat(content): <what>` then a blank line then `Work-Order: WO-B04`)
1. The lesson `content/backend/m8-rate-limiting/redis-rate-limiter.lesson.yaml`, the module entry for `backend-m8` (folder `m8-rate-limiting`) in `content/backend/track.yaml`, and the registry flip for `backend-m8-redis-rate-limiter`.
2. Lab `lab-rate-limit-transfers` (build) + `curriculum.json` entry. Before you freeze the scenarios, run the **three alternative correct bodies and two wrong ones** from the order; the correct ones must pass every scenario and the wrong ones must fail the named ones. If a scenario cannot tell them apart in the real harness, stop and report which.
3. Lab `lab-rate-limit-pr-saas` (review) + `curriculum.json` entry.
4. Append the pilot-3 tests to `backend/tests/test_backend_pilot.py`, including the five alternative bodies.
5. `QUEUE.md` row.

## Hard rules
- **Honesty:** every number, status code and timing in prose is run (`python3 -I` or the lab runner) and the lesson says "illustrative" for stories. Never invent a number. A measured value (timing, heartbeat count) is written only after you ran it, with the command in your report; Claude re-runs it before merge. If you cannot run it, write the lesson without the number and say so in the report.
- **Docs card:** fetch each official page if you can; copy the signature as printed; set `as_of: 2026-12`. Anything you could not fetch is listed in your report as "not fetched".
- **Lab quality bar:** the reference solution passes every scenario; the stub (`pass`) fails the named scenarios; each slot is needed; the broken PR fails exactly the checks the order names; the reference runs 5 times with identical results (no flakiness).
- UI is not your job. No frontend, runner or schema edits. If a field you need does not exist in `content_schema.py`, stop and report.
- Copy rules: plain words, define a term the first time, no real companies, no invented statistics, fintech/e-commerce/healthcare/logistics stories labelled `illustrative`.

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
```
```bash
backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/validate_content.py lab-rate-limit-transfers lab-rate-limit-pr-saas
```
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B04 wo/b04c-redis-limiter --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Set your row in `QUEUE.md` to `pilot C implemented <date>, awaiting Claude review`.

## Report (short, plain)
1. One line per commit with hash. 2. Pasted output of every command above. 3. The list of docs pages **fetched** and **not fetched**. 4. Every place the order was open and what you chose. 5. Anything you could not do. Do not merge. Wait for Claude.
