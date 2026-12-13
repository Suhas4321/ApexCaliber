# WO-D01: Data-systems registry, pattern file, validator, 05b relabel (SPEC ONLY)

> **Status: BUILT 13 Dec 2026 by Claude on `wo/d01-registry` (stacked on `wo/b01-fastapi-lab`; unmerged). Owner approved D1 to D12 the same day.** Result notes at the end. Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 3 to § 6. Rescopes **WO-B06** (05b § 8): the tag fields move here.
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
| `docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md` | status line; pattern and tier counts corrected after the validator found placement errors; Appendix A regenerated from the registry |
| `docs/work-orders/WO-D01-registry-and-validator.md` | status line and result notes |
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

## Result notes (13 Dec 2026)

- Built as specified: 85 rows, 6 patterns, schema, validator (DS00 to DS16), 32 tests. `assign_day30` was a throw-away script (not committed); the days are in the registry and the validator checks them.
- `supported_fixtures` is a constant in the validator (`SUPPORTED_FIXTURES = {"fake_redis"}`), not a registry field: WO-D03/D04/B05 extend it when their fixtures land.
- The first run of the validator found four placement mistakes in the plan, now fixed in registry and plan: `dbms-m9-theory-map` is Tier B (not C); `dbms-m6-connection-pooling` is a prerequisite of `dbms-m7-acid`, so it is in the storage view; `dbms-m7-wal-recovery` requires `dbms-m7-acid`, so it is in the transactions view; `dbms-m7-mvcc` moved before `dbms-m7-isolation-levels` in the 7-day plan.
- Two DBMS lessons have no DDIA chapter (`m3-sql-injection`, `m3-sublanguages`): 2 warnings, by design (DS05).
- Real-lesson prerequisites reach into DBMS M0 to M2, which are outside the registry; DS06 accepts them when the lesson is live.
- Day-order check (DS09) only compares lessons that are both in the pace; a 7-day learner can still skip a registry-only prerequisite (for example `dbms-m5-pages-heap` before `m5-btree`). Accepted for a fast track; noted for the UI copy.
