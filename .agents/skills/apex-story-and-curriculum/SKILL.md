---
name: apex-story-and-curriculum
description: Enforces ApexCaliber's pedagogy, <StoryDeck/> 4-card production story standard, source synthesis workflow (GfG + Refactoring Guru + war stories simplified into human terms), and strict Pydantic schema safety. Activate when authoring or structuring lessons, DSA stories, micro-drills, or System Design/Backend modules.
---

# ApexCaliber Story & Curriculum Standard

**Core Law ("Drop by Drop Fills the Pond"):** Never present definitions like a college exam syllabus. Teach *why* engineers need the construct in production, *what* it is physically/mechanically, and *where* it breaks before introducing algorithms or patterns.

## 1. The "Why Before What" Lesson Blueprint
Before throwing a learner into a topic (e.g., Arrays, Hash Sets, B-Trees, Seat Locking, Deadlocks, GIL):
1. **Why Engineers Need It in Production:** Show the real software problem (e.g., duplicate API payment retries, 7-minute movie seat holds, 2 AM server freeze).
2. **Mechanical Reality Under the Hood:** Explain how it actually works in RAM/disk/CPU (e.g., Python `list` holds pointers to heap objects in contiguous slots; `set`/`dict` hash keys into $O(1)$ buckets; `list.pop(0)` shifts $N$ items).
3. **Interleaved Micro-Drill:** Practice one atomic code mechanic (`k % len(nums)`, `x in seen` before `seen.add(x)`, `SELECT FOR UPDATE` vs `version` check) before assembling the full solution.

## 2. `<StoryDeck/>` Authoring Standard (3–4 Cards Max, Expand-on-Click)
Every concept or pattern ships 3–4 concise `StoryCase` entries rendered via `frontend/src/components/ui/StoryDeck.tsx` (never stacked vertically):
- **`2 AM BUG` (`production-bug`):** A dev ships a feature, prod fails/hangs/double-charges, and debugging exposes the exact root cause.
- **`WRONG PATTERN` (`wrong-pattern`):** Over-engineering or forcing a design pattern/DB/lock where it didn't fit—making code worse until reverted.
- **`CLEAN WIN` (`architecture-win`):** Why the right structure, index, lock, or pattern cleanly solved the constraint.
- **`PRODUCTION MAP` (`system-map`, for DSA):** Where the DSA pattern lives inside real production software (Redis `SET NX`, Kafka consumer dedup, Git blobs, ring buffers, Uber H3) so learners mind-map straight to the answer in interviews.

**Per-Card Tightness:** `title` (1 punchy line) · `context` (2–3 sentences) · `trap` (2–3 sentences) · `resolution` (2–3 sentences) · `takeaway` (optional 1-line interview rule).

## 3. Source Distillation & Copyright-Safe Synthesis
- **GeeksforGeeks / Docs:** Extract mechanics, complexity limits, and edge cases—rewrite completely in short, plain English. Never paste encyclopedia prose.
- **Refactoring Guru:** Extract *Messy Code Smell → Clean Refactor → When NOT to Use*—simplify into compact Python before/after diffs plus a `WRONG PATTERN` story.
- **War Stories (Stack Overflow / Dev Communities):** Ground stories in authentic production failure patterns without copying external articles verbatim.

## 4. Strict Backend Schema Guardrail
- `backend/app/content_schema.py` and `backend/app/lesson_schema.py` use `Strict(BaseModel)` with `ConfigDict(extra="forbid")`.
- **Never** add unknown YAML fields (such as `stories:` or `complexity_story:`) to `content/questions/**/*.yaml` or `content/learning_paths.yaml` without first updating the Pydantic models and verifying with `backend/.venv/bin/python scripts/validate_content.py`.
- During UI-only checkpoints, place story data in typed frontend modules (`frontend/src/lib/storySeeds.ts` or `frontend/src/lib/systemDesignData.ts`).
