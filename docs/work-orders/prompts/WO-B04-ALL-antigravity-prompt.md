# Antigravity task: WO-B04 all three pilots (A, B, C) in ONE branch

> Written 14 Dec 2026 by Claude. Paste this **or** let the master prompt pick it. The order file [WO-B04](../WO-B04-pilot-three-lessons.md) is binding: **read § 0b first (it overrides older lines), § 0, then § 1, § 2, § 3, then § 4**. If this prompt and the order disagree, stop and report.

> **Background:** `docs/knowledge/ddia-2e-digest.md` is context only (api contracts and schema evolution, ch. 5; pilot 1 needs only a glance). Never copy book text.

You are the implementation worker for **WO-B04 (pilots A, B and C)**. You start with no memory. This order is **content**: three lesson YAMLs and six lab YAMLs, built in order A, B, C. Claude reviews every scenario, number and docs signature. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob04 -b wo/b04-pilots main
cd /home/suhas/Desktop/DSA-wob04
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, `HANDOFF.md` or `MASTER_PLAN.md`; edit only your row in `docs/work-orders/QUEUE.md`.

## Needs (pilot B and C only need pilot A's files from this same branch, not a merge)
WO-B03 parts a and b and WO-B05 (all merged to `main`: check `docs/work-orders/QUEUE.md`). This is the **first** pilot: it also creates `content/backend/track.yaml` and the world `47 fastapi-labs` in `content/curriculum.json` (order § 0b.3, § 0b.4).

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`, `UX-CONTRACT.md`, `GOLDEN_REFERENCE.lesson.yaml` (the shape of a lesson), `docs/curriculum/PEDAGOGY_GUIDE.md`, `docs/HANDOFF.md` § 2 (hard rules) and § 6 (review routine).
2. WO-B04 § 0b, § 0, § 1, § 4.
3. A finished v3 lesson with labs-free shape for style: one from `content/dbms/m7-transactions/` (read two). Lab YAML shape: `backend/tests/test_lab_mastery.py` and `backend/tests/test_lab_scenarios_e2e.py` (real examples), `backend/app/content_schema.py` (`Lab`, `LabScenario`, `LabExpect`), `content/questions/20-backend-fastapi/` (old questions, for the question-file shape only).
4. `content/data_systems/registry.yaml` (your lesson's row).
5. `content/dbms/track.yaml` and `content/curriculum.json` world 20 (shape for the new track and world).
6. `backend/app/services/curriculum.py` (how tracks and missing modules load) and `scripts/validate_curriculum.py` before you write the track file.

### steps: pilot A, then pilot B, then pilot C, all on this one branch

After **each pilot** run the validators below and pytest before starting the next. Commit often (message `feat(content): <what>` + blank line + `Work-Order: WO-B04`). If a pilot cannot pass its validators, **stop there**, commit what passes, and report.

### Pilot A
1. Do **not** create the track first. Write the lesson file (step 2) and **then** `content/backend/track.yaml` listing **only** `backend-m2` (folder `m2-schemas`), plus the world 47 entry (world 35 is taken; the new world is `47 fastapi-labs`, folder `content/questions/47-fastapi-labs/`). Run `validate_curriculum.py` and `validate_data_systems.py`; if either still fails, **stop and report** with the exact message. Use `prereqs: []` and registry `prerequisites: []` as § 0b.2 now says. This replaces the old step 1; the lesson commit comes first.
2. The lesson `content/backend/m2-schemas/response-model.lesson.yaml` and the registry flip for `backend-m2-response-model`.
3. Lab `lab-response-model-wallet` (build) + entry in `curriculum.json`.
4. Lab `lab-response-model-pr-clinic` (review) + entry in `curriculum.json`.
5. `backend/tests/test_backend_pilot.py` with the pilot-1 tests of § 4 (create the file; later pilots append).
6. `QUEUE.md` row.


### Pilot B
1. The lesson `content/backend/m4-asyncio/def-vs-async-def.lesson.yaml`, the module entry for `backend-m4` (folder `m4-asyncio`) in `content/backend/track.yaml`, and the registry flip for `backend-m4-def-vs-async-def` (set the row `tier: B`).
2. Lab `lab-async-availability-clinic` (build) + `curriculum.json` entry.
3. Lab `lab-async-pr-courier` (review) + `curriculum.json` entry.
4. Append the pilot-2 tests to `backend/tests/test_backend_pilot.py` (§ 4: reference passes, stub fails, each slot needed, broken PR fails named checks, 5-run determinism, heartbeat below 100 for the blocking variant).
5. `QUEUE.md` row.


### Pilot C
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
backend/.venv/bin/python scripts/validate_content.py lab-response-model-wallet lab-response-model-pr-clinic lab-async-availability-clinic lab-async-pr-courier lab-rate-limit-transfers lab-rate-limit-pr-saas
```
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B04 wo/b04-pilots --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Set your row in `QUEUE.md` to `pilots A, B, C implemented <date>, awaiting Claude review`.

## Report (short, plain)
1. One line per commit with hash. 2. Pasted output of every command above. 3. The list of docs pages **fetched** and **not fetched**. 4. Every place the order was open and what you chose. 5. Anything you could not do. Do not merge. Wait for Claude.
