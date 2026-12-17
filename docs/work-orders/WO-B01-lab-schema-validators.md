# WO-B01: FastAPI lab schema and validators

> **Status: built by Claude 12 Dec 2026, commit `c2ac65d`, branch `wo/b01-fastapi-lab` (unmerged).** Written after the fact so the gate and a new agent can see exactly what was done. Plan: [`05a_FASTAPI_ACTIVE_LOOP_PLAN.md`](../curriculum/05a_FASTAPI_ACTIVE_LOOP_PLAN.md) §§ 2, 4. Runner: [WO-B02](./WO-B02-fastapi-lab-runner.md).
> **Work-Order trailer:** `Work-Order: WO-B01`. **Base for the gate:** `87c14de` (the docs commit this branch starts from).

## Goal

Teach the content pipeline what a **FastAPI lab question** and a **backend active-loop lesson** are, and make the validators reject bad ones before they reach the database. No runner here (that is WO-B02), no UI, no content.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/content_schema.py` | Lab models, slot helpers, `QuestionContent` fields + `_lab` validator |
| `backend/app/curriculum_schema.py` | `AnnotatedExample`, `DocsCard`, `Labs`, `LIFECYCLE_STAGES`, new `LessonV3` fields |
| `scripts/validate_content.py` | `validate_lab`, `failed_checks`: stub and broken PR must really fail |
| `scripts/validate_curriculum.py` | `check_labs`: labs exist, right kind, other domain |

## Do not touch

`backend/app/runner/*`, routers, frontend, `content/**`, `content/curriculum.json`, the real DB.

## What was built

### 1. `content_schema.py`: lab models

| Model | Fields (all `extra="forbid"`) |
| :--- | :--- |
| `LabRequest` | `method` (GET…HEAD, default GET), `path` (must start `/`), `body` (sent as JSON), `headers`, `params` |
| `LabExpect` | `status`, `json_subset` (dict subset, lists compared whole), `json_equals`, `json_lacks` (keys that must appear **nowhere** in the body), `headers` (case-insensitive name, exact value), `header_absent` |
| `LabStep` | either `request` + `expect`, or `advance` (1–86400 s, moves the fake clock). Never both |
| `LabScenario` | `name` (3–80 chars), `steps`, `concurrent` (1–50), `status_counts`, `min_heartbeat`, `redis`, `redis_ttl`. Rules: concurrent > 1 means exactly one request step; `status_counts` needs concurrent > 1; `min_heartbeat` needs a request; a scenario needs **at least one real check** |
| `LabBug` | `line`, `label`, `fails` (name of the scenario or rule the broken code must fail) |
| `Lab` | `domain` (3–40 chars), `fixtures` (`fake_redis`), `scenarios` (≥ 1, unique names), `rules` (`blocking_call_in_async`, `cors_wildcard_credentials`, unique). `check_names()` = scenario names, then `rule: <name>` |

Slot helpers (module level): `lab_slots(code)` → `{slot id: body}`; `lab_scaffold(code)` → code with every slot body emptied; `lab_with_slot(code, id, body)` → one slot replaced. Markers are whole-line comments `# TODO-BEGIN <id>` / `# TODO-END <id>` (`id` = `[a-z0-9_]+`); unpaired, duplicated or reversed markers raise `ValueError`.

### 2. `QuestionContent`

New fields: `lab: Lab | None`, `kind: "build" | "review"` (default build), `bugs: list[LabBug]`. `tests` is no longer `min_length=3` by itself; the new `_lab` validator does:

- **No `lab`:** at least 3 tests (as before); `kind=review` and `bugs` are rejected.
- **With `lab`:** `runner_type` must be `fastapi_lab`; `function.name` must be `app`; `tests` are **generated** (one `TestCase(args=[check name], expected=True)` per check, so routers and `validate_content` need no special case). A hand-written `tests` list is rejected unless identical.
- **`build`:** at least one slot; starter and solution have the same slot ids; every starter slot body contains `TODO`; every **solution** slot body has **15–30 non-blank lines**; `lab_scaffold(starter) == lab_scaffold(solution)` (the learner cannot be graded against a different scaffold); `bugs` forbidden.
- **`review`:** `bugs` required, each `fails` names a real check; no TODO slots (the learner patches the whole file).

### 3. `curriculum_schema.py`: backend lesson fields (all optional)

| Field | Rule |
| :--- | :--- |
| `lifecycle` | one of `server, middleware, routing, dependencies, validation, handler, transaction, serialization` (`LIFECYCLE_STAGES`) |
| `annotated_example` | `{title, domain (3–40), lines[8..45]}`; each line `code` ≤ 64 columns, `note` ≤ 160; **at least one note per 3 lines** |
| `docs_card` | `{title, as_of "YYYY-MM", entries[1..6]}`; entry `{signature ≤ 120, params ≤ 6 {name, meaning ≤ 120}, gotcha ≤ 160, url}`; url host must be in `DOCS_HOSTS` (official docs only) |
| `practice.labs` | `{transfer: slug, review: slug}` |

Cross rule in `LessonV3.teaching_contract`: if any of `annotated_example`, `docs_card`, `practice.labs` is set then `track == "backend"`, tier is A or B, and **all four** (`lifecycle`, `annotated_example`, `docs_card`, `practice.labs`) are present. Old lessons are unaffected.

### 4. Validators

- `validate_content.py`: for a lab question, the reference must pass every check (existing `check_solution`); **build:** the starter must fail ≥ 1 check, and replacing **each slot alone** in the solution by its stub must fail ≥ 1 check (every slot matters); **review:** the starter (the broken PR) must fail every check named in `bugs[].fails`.
- `validate_curriculum.py`: for each lesson with `practice.labs`, both question files exist (`content/questions/*/<slug>.yaml`), `transfer` is `kind: build`, `review` is `kind: review`, both have `lab`, and **both labs use a different `domain` than the lesson's `annotated_example`** (case-insensitive).

## Edge cases handled

Markers with the same id twice; END before BEGIN; starter slot without `TODO`; solution slot of 14 or 31 lines; starter/solution differ outside slots; `bugs` on a build lab; `kind=review` on a normal question; a concurrent scenario with two request steps; empty `expect: {}` on a scenario with no other check.

## Known gaps (picked up by later orders)

- No `hidden` flag on scenarios, no structured failure list, no `status_in`, no sqlite fixture, no fault injection: [WO-B03](./WO-B03-lab-ux-and-mastery-gate.md), [WO-B05](./WO-B05-sqlite-fixture-and-legacy-migration.md).
- No typed-recall check (promised in plan 05a § 2): [WO-B03](./WO-B03-lab-ux-and-mastery-gate.md) § 7.
- The `DOCS_HOSTS` list is not fetched by CI; each `docs_card` is checked by a human against the live page (WO-B04 § 0).

## Acceptance

Run from the worktree root with the main checkout's venv (`PY=/home/suhas/Desktop/DSA/backend/.venv/bin/python`):

```bash
cd backend && $PY -m pytest tests/test_fastapi_lab.py -q          # 26 passed (the last 6 test functions are schema tests)
$PY scripts/validate_curriculum.py | tail -1                       # OK 255 lessons in 51 modules
$PY scripts/validate_content.py idempotency-key-store | tail -1    # 1 checked, 0 failed, 0 without content yet
```

Scratch end-to-end (not committed): a build lab (wallet `GET /users/{id}` with a 14-line-plus slot) and a review lab (leaky PR) both returned `([], [warnings only])` from `validate_content.validate`, and the stub failed exactly `missing is 404`.

## Report back

Commit `c2ac65d`; 4 files; tests above; the gaps list.
