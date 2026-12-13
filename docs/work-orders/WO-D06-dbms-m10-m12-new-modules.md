# WO-D06: New DBMS modules M10 to M12, 17 concept lessons (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 4.3, § 7.3; digest. Depends on WO-D01 and on the owner's **blueprint approval for each module** (reference-first rule: no content before the outline is approved).
> **Split into three releases:** **D06a** M10 (6 lessons), **D06b** M11 (5), **D06c** M12 (6). Each: outline → owner yes → draft → Claude review → merge.
> **Who:** Antigravity drafts, Claude reviews every number and every engine claim. **Branches:** `wo/d06a-m10-replication-sharding`, `wo/d06b-m11-storage-models`, `wo/d06c-m12-faults-derived`.
> **Never touch** `backend/patternforge.db`. No book text is copied; lessons are written fresh from the digest and official docs.

## Goal

Add the DDIA concepts the DBMS track does not teach yet, as normal DBMS lessons (10-step arc, tiers as in the plan), practised with the **existing** runners, each pointing to its backend drill partner.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/dbms/track.yaml` | add modules `dbms-m10`, `dbms-m11`, `dbms-m12` (only when each is released) |
| `content/dbms/m10-replication-sharding/*.lesson.yaml` | D06a: 6 lessons (plan § 7.3) |
| `content/dbms/m11-storage-models/*.lesson.yaml` | D06b: 5 lessons |
| `content/dbms/m12-faults-derived/*.lesson.yaml` | D06c: 6 lessons |
| `content/questions/17-dbms-storage/*.yaml` or a new world | about 25 `python_practical` / `sql_sqlite` questions (plan § 7.3), slugs chosen at outline time |
| `content/curriculum.json` | worlds and question entries |
| `frontend/src/components/curriculum/ReplicaLagSimulator.tsx` and its registry entry | **only after UI mockups are approved**; until then the lesson ships as Tier B with a coded `FlowDiagram` |
| `content/data_systems/registry.yaml` | flip each lesson `new` → `live` in the same commit as its file |
| `docs/curriculum/04_DBMS_AND_SQL.md` | module list addendum |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

## Spec

1. **Rules** of `docs/curriculum/PEDAGOGY_GUIDE.md` and the DBMS worker brief apply (≤ 8 minutes, ≤ 3 sentences per paragraph, `FlowDiagram` coded, 1 to 2 checks, ≤ 2 resources).
2. **Numbers** printed in a lesson are run with `python3 -I` and the run is noted in the order's result; stories are labelled `illustrative`.
3. **Resources** are official docs or engineering write-ups whose URLs return HTTP 200 on the day of merge; the book is cited by title and edition only, never quoted, and the lesson says to read it from the learner's own copy.
4. **Honest limits:** each lesson that uses a model states in `engineer_note` how real systems differ.
5. **Tier C cards** carry no practice and no simulator.

## Tests

`validate_curriculum.py`, `validate_data_systems.py`, `validate_content.py <each new question>`, backend suite, frontend `tsc` and build if a component is added.

## Acceptance

Per release: all validators green, `review_gate.py` 7/7, owner reads the lessons of that module.

## Questions for the owner

1. Approve the three module outlines (list in plan § 4.3 and § 7.3) before D06a starts?
