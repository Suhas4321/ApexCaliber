# WO-D01: Data-systems registry, pattern file, validator, 05b relabel (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 3 to § 6. Rescopes **WO-B06** (05b § 8): the tag fields move here.
> **Needs the owner's yes on** D1 (one registry), D2 (M10 to M12 in the DBMS track), D5 (six pattern names) before release.
> **Who:** Claude. **Branch:** `wo/d01-registry` cut from `main` after WO-B01/B02 are merged (or from `wo/b01-fastapi-lab` if the owner prefers stacking).
> **Never touch** `backend/patternforge.db`. This order changes **no lesson file, no question file, no API, no UI**.

## Goal

One file that says, for each of the 85 lessons: its home track, tier, status, pace membership and day, primary pattern, 2E chapters, prerequisites, `see_also`, drill, needed fixtures. A validator that keeps it honest. Counts derived, not typed.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/data_systems/registry.yaml` | new: 85 rows, from Appendix A of the plan (ids, tiers, status, patterns, chapters, paces, days) plus prerequisites and `see_also` written by the worker and checked by Claude |
| `content/data_systems/patterns.yaml` | new: the six pattern rows (id, name, priority, order, requires, starters) |
| `backend/app/data_systems_schema.py` | new: Pydantic models `RegistryRow`, `RegistryFile`, `PatternRow` (`extra="forbid"`, same style as `prep_schema.py`) |
| `scripts/validate_data_systems.py` | new: rules DS01 to DS16 (plan § 3.4) |
| `backend/tests/test_data_systems_registry.py` | new: valid file passes; one test per rule with a minimal bad file |
| `docs/curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md` | § 4 chapter labels corrected to 2E (plan Appendix B); § 5.1/5.2 point to the registry; § 6.3 pattern names replaced |
| `docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md` | status line only |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines (§ 4 and § 11 of HANDOFF) |

## Do not touch

`content/dsa/**`, `content/patterns/dsa*.yaml`, `content/prep_sets/**`, `scripts/validate_prep_sets.py`, `scripts/validate_dsa.py`, any `*.lesson.yaml`, `content/curriculum.json`, `backend/app/curriculum_schema.py`, `backend/app/content_schema.py`.

## Spec

1. **Row schema** exactly as plan § 3.3. Keys: `id, home_track, status, tier, tracks, day7, day30, patterns{primary, also}, ddia_2e_chapters, prerequisites, see_also, drill, needs`. `extra="forbid"`.
2. **Excluded list:** `excluded: [{id: dbms-m9-sql-pattern-map, reason: "SQL interview moves, not data systems"}]` (DS15).
3. **`day30` assignment:** a script `scripts/assign_day30.py` (not committed unless useful) sorts the 47 core30 rows by pattern order then prerequisite order and fills days per plan § 4.2 (review days are not rows). The result is committed in the registry; the validator only checks it.
4. **Prerequisites:** DBMS rows copy the lesson file's `prereqs` (read by script); backend and new rows are authored: the minimal chain (for example `backend-m5-lost-update-locking` ← `backend-m5-transactions-acid` ← `dbms-m7-acid`), no edge that violates the track order.
5. **Validator output** ends with `OK 85 rows · fast7 24 · core30 47 · deep 85 · chapters 1-13 covered`; warnings list rows with empty `ddia_2e_chapters`.
6. **Planned rows** (`status: planned` or `new`) have no lesson file; DS02 enforces it, so a new lesson file without flipping its status fails the gate.
7. **Chapter coverage report** `--report` prints the plan § 6 table from the registry (this is how the plan's numbers are regenerated).

## Tests

- good file passes; each of DS01 to DS16 has one failing example;
- `validate_curriculum.py`, `validate_prep_sets.py`, `validate_dsa.py` still pass (no change expected);
- full backend suite passes.

## Acceptance

```bash
cd backend && $PY -m pytest -q tests/test_data_systems_registry.py
$PY scripts/validate_data_systems.py          # OK 85 rows · 24 · 47 · 85
$PY scripts/validate_curriculum.py && $PY scripts/validate_prep_sets.py
$PY scripts/review_gate.py WO-D01 <commit> --base <base>
```

## Questions for the owner

1. Any lesson you want in or out of Tier 1 before the registry is cut?
2. Keep `see_also` free-form across tracks, or restrict to ids that exist today?
