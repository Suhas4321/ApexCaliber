# Antigravity task: WO-D07b: DDIA chapter overlay for DSA problems (small: one data file, one schema model, one validator rule, one test file)

> Written 15 Dec 2026 by Claude. Owner approved the outline (DSA only, no API or UI, drill 10 needs no new lab). Binding order: `docs/work-orders/WO-D07b-overlay-outline.md` (shape, candidate table, file table). If this prompt and the order disagree, stop and report. Do not stop to ask about anything else; decide, and list the choice in the report.

Read first:
1. `docs/work-orders/WO-D07b-overlay-outline.md` (all of it).
2. `scripts/validate_data_systems.py` (rule codes DS00 to DS16, how `check()` returns `errs`, `warns`, `stats`, and the `--registry/--patterns/--content-root` test options) and `backend/app/data_systems_schema.py` (how `RegistryFile` and `PatternFile` are strict).
3. `backend/tests/test_data_systems_registry.py` (how the registry tests build a small good file in `tmp_path` and break it one rule at a time). Copy that style.
4. `docs/knowledge/ddia-2e-digest.md` § 4 row "DSA track" and § 2 (chapter titles 1 to 14; paraphrase only).

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod07b -b wo/d07b-overlay main
cd /home/suhas/Desktop/DSA-wod07b
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always `backend/.venv/bin/python`. Never commit `backend/.venv` (explicit-path `git add`). Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, HANDOFF or MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md`. No DSA lesson or question file may change.

## Do (one commit, message `feat(data-systems): DDIA chapter overlay for DSA problems`, blank line, `Work-Order: WO-D07b`)
1. `content/data_systems/overlay.yaml`: top key `dsa:`, slug → `{ddia_2e_chapters: [...], echoes: "..."}`. Start from the 9 rows of the outline's candidate table, with the chapters and ideas as given. You may add **up to 6 more** DSA problems that clearly echo a chapter (digest § 4 "DSA track" row: skip lists, Bloom filters via hashing, ID generators, heaps for scheduling, consistent hashing) but **only slugs that exist** as `content/questions/<folder>/<slug>.yaml` in a DSA folder `01` to `12`, `44` to `46`. Put the reason for each added row in your report. `echoes` rules: one plain sentence, ≤ 140 characters, says what the **data-systems idea** is, never how to solve the problem, no `?`, no code, no em dash, never the word `simply`.
2. `backend/app/data_systems_schema.py`: add `OverlayFile` (and an entry model), strict like the others (unknown keys fail, `ddia_2e_chapters` is a non-empty list of integers, `echoes` is a string).
3. `scripts/validate_data_systems.py`: add rule **DS17**, wired into `check()` and the module docstring's rule list, with a new `--overlay` option (default `content/data_systems/overlay.yaml`; if the file is absent, skip the rule, so the old tests keep passing). It fails when: a slug is not a question file under `content/questions/*/` (use the `--content-root` parent of `questions`, like the other rules locate files; check how DS15 finds lessons and do the same for questions); a chapter is outside 1 to 14; `echoes` is longer than 140 characters or contains `?`; a slug appears twice (the YAML loader keeps the last, so detect duplicates by loading with a small `yaml.SafeLoader` subclass that raises on duplicate keys, or by reading the text; pick one and say which). Print a line `DS17 N DSA problems tagged` next to DS16.
4. `backend/tests/test_data_systems_overlay.py`: a good overlay passes; an unknown slug, a chapter 0 and 15, an `echoes` of 141 characters, an `echoes` with `?`, a duplicate slug, and an unknown key each fail with the `DS17` or `DS00` code you chose. Do not edit existing tests.
5. `docs/work-orders/QUEUE.md`: set the WO-D07 row's overlay text to `D07b implemented <date> (wo/d07b-overlay), awaiting Claude review`.

## Hard rules
- Hint: nothing in `overlay.yaml` may name an answer or a technique for solving a problem; it names the systems idea only (rule 9 spirit).
- No unmeasured claims (no "x times faster"). Plain words, ≤ 3 sentences (here ≤ 1).
- If an existing test breaks because it assumes the file list or the validator output, stop on that and list the test name in the report (Claude fixes it).

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_data_systems.py | tail -4
cd backend && .venv/bin/python -m pytest -q tests/test_data_systems_overlay.py tests/test_data_systems_registry.py tests/test_data_systems_api.py ; cd ..
cd backend && .venv/bin/python -m pytest -q ; cd ..    # ONCE and alone, about 15 min; the gate runs it again
backend/.venv/bin/python scripts/review_gate.py WO-D07b wo/d07b-overlay --base main
git diff --name-only main...HEAD
```
The last list must be only the 5 files of the outline's table. Do not merge.

## Report (short, plain)
Commit; output of each command; the final list of tagged slugs with chapter and `echoes`; the reason for each row you added; how DS17 finds questions and detects duplicates; anything skipped. Wait for Claude.
