# Backend lesson and lab authoring rules (from the WO-B04 review, 14 Dec 2026)

> Binding for every backend content order (WO-B06 batches). Claude reviews against this list. Each rule is here because a pilot broke it.

## Lessons

1. **Shape:** copy the three merged pilots (`content/backend/m2-schemas/response-model`, `m4-asyncio/def-vs-async-def`, `m8-rate-limiting/redis-rate-limiter`) and `docs/work-orders/GOLDEN_REFERENCE.lesson.yaml`. Tier C = reference card, **no labs**; copy a `tier: C` lesson (for example `content/os/m4-deadlocks/livelock-starvation.lesson.yaml`) and the order's note for it.
2. **Numbers:** any number in prose is run (`python3 -I` or the lab runner) before it is written. **Timings and counts that change from run to run (heartbeat ticks, milliseconds) are written as a rough size ("thousands", "a handful") never an exact figure.** Exact numbers are only for deterministic results (status codes, "10 pass vs 3 pass", query counts).
3. **Stories** are labelled `illustrative`. No real company names, no invented statistics.
4. **Docs card:** every signature and URL is copied from the official page you fetched (not memory); `as_of: 2026-12`. If a page cannot be fetched, say so in the report ("not fetched") and write only what the order gives. Never invent a parameter.
5. **Prerequisites:** `prereqs` in the lesson **and** `prerequisites` in the registry row must be identical (rule DS03) and may only name lessons that are **live** (a planned lesson makes `validate_curriculum.py` fail). Add the edge only if the prerequisite is already live or built earlier in your branch. Where the roadmap names a prerequisite that is not live yet, leave it out and put `# edge to <id> restored when that lesson goes live` on the registry row. **At the end of your batch, for every earlier live lesson whose registry prerequisites are now all live, restore them in both places.**
6. **Tier A lessons** (`cors-preflight`, `refresh-rotation`, `rate-limit-algorithms`, `def-vs-async-def`) ship as **Tier B** (a coded diagram, no simulator). Set the registry row's `tier: B` in the same commit. Simulators are a later order; ids do not change.
7. **Track file:** `content/backend/track.yaml` lists a module only when that module has at least one lesson file. Add the module entry (`title`, `summary`, `position`, `cue_card`, same shape as the existing m2/m4/m8 entries) in the commit that adds its first lesson.
8. **Registry:** flip `planned` -> `live` in the same commit as the lesson file. `validate_data_systems.py` must still print `OK 85 rows`.

## Labs

9. **The task text never gives the answer.** `statement.clean` says the scenario and the goal in plain words; `statement.constraints` lists *behaviours* ("the fourth request answers 429", "no response contains the PIN"). It must **not** name the function, call or decorator that solves the lab (`asyncio.gather`, `response_model=`, `pipeline`, `Depends(...)`), and for a **review** lab it must **not** list the planted bugs: the learner finds them. Check names of scenarios may describe a behaviour; they may not give code.
9b. **The `# TODO` comment inside the slot of `starter_code` is task text too.** It says what the slot must do in behaviour words (status codes, headers, counters), never the API or call that does it (`for_update=True`, `return_exceptions=True`, `to_thread`, `yield`, an index's column list, an eager-loading option). Claude found this in batches A to C after the labs were merged.
9c. **Review-lab titles name the topic, never the planted bugs.** Good: `Orders PR Review: HTTP Methods`. Bad: `Orders PR Review: Unsafe GET & Unset Patch`. The title shows on the lesson page and above the editor. (Found in batches A to C; Claude renamed 21.)
10. **Hints climb:** hint 1 = a question or a nudge about *what* to look at; hint 2 = the idea and where to read (the Docs tab); hint 3 = the shape of the fix, still not pasteable code. The full code belongs only to the skeleton and the solution.
11. **Plain text only** in `statement.clean`: one to three short sentences. No Markdown lists (they are rendered as one paragraph); put the list in `constraints`.
12. `statement.trigger_keywords` must be phrases that really occur in `statement.clean` (the validator warns otherwise); pick words that describe the situation, not the solution's API.
13. **Build lab:** one `# TODO-BEGIN core` / `# TODO-END core` slot, reference body 15 to 30 non-blank lines, at least 3 visible scenarios, hidden at most half. **Review lab:** `kind: review`, a working `review.base_code`, the "AI-written PR" `starter_code` with 2 to 3 planted defects, each defect in `bugs[]` with the check it fails.
14. **Honest checks:** reference passes everything; the stub (`pass`) fails the named scenarios; each slot is needed; the broken PR fails exactly the named checks; five runs of the reference give identical results (ignore `http[].ms` and heartbeat ticks).
15. **Allowed imports** are the runner's allow-list (`backend/app/runner/fastapi_runner.py`). No `fake_redis` import: use `import redis.asyncio as redis`. No `threading`.
16. **World 47** (`content/questions/47-fastapi-labs/`, `citadel_id: backend_apis`): entries go in `content/curriculum.json`; `lc` = next free number (pilots used 9827 to 9832; check the file, do not guess).

## Review checklist Claude runs on every batch

Gate G1 to G6; `validate_curriculum`, `validate_data_systems`, `validate_content` on every new lab; spot-fetch 3 docs pages and compare signatures; grep for exact timings; read every `statement`, `constraints` and `hints` block for spoilers; open one lesson and one build and one review lab in the app on a scratch server.
