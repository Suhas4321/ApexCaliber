# Python & DSA: concept-first curriculum, patterns and interview sets (one proposal)

> **Status:** proposal, 11 Dec 2026. Combines Brief 1 (interview sets), Brief 2 (patterns) and Brief 3 (concept-first). **STOP: owner approval needed before writing the other 44 lessons or any app code.**
> **Read in this order:** this file → the 3 sample lessons in [`content/dsa/m3-linear/`](../../content/dsa/m3-linear/) → details when needed: [INTERVIEW_SPRINT_PLAN.md](./INTERVIEW_SPRINT_PLAN.md) (Annex A: set tables, sources, first two UX passes), [PATTERN_TAGS.md](./PATTERN_TAGS.md) (Annex B: all 191 tags), [`content/patterns/dsa.draft.yaml`](../../content/patterns/dsa.draft.yaml) (Annex C: pattern page drafts, which become lessons).
> **Order of this file:** audit → curriculum → concept lessons → patterns → sets → UX → build plan → edge cases → decisions.

**The idea in one line:** every data structure and pattern starts with a ~5-minute concept lesson, then goes straight into its first easy problem. The roadmap, the Top N sets and the Pattern Path are three views of **the same lessons and problems**.

---

## 1. Audit: what teaches concepts today

The track has one lesson module (`dsa-foundations`, 14 lessons, 430–910 words each, about 2–5 minutes) and 16 problem worlds. Each world has a ~25-word "core idea" and about 6 "triggers" (its cheat sheet). Each problem has its own mini-concept (`concept:` block) and a "pick the pattern" quiz.

| Topic | Concept lesson before its problems? | Length | Covers "when to use"? | Missing |
| :--- | :--- | :--- | :--- | :--- |
| Why DSA, Big-O | Yes (`dsa-why-production`, `dsa-big-o`) | About right (780–870 words) | Yes | "From constraints to a target speed" |
| Python for problems (signature, loops, comprehensions, numbers, references) | Yes (5 lessons) | About right (430–660) | Partly | — |
| Coding-round basics (star patterns, number and string programs) | **No.** 20 warm-up problems with no lesson | — | — | Pattern printing, number programs, string programs |
| Arrays | Yes (`dsa-arrays-ram`) | Slightly long (910) | Costs yes; **problem clues no** | Clues section |
| Strings | Yes (`dsa-strings-immutability`) | About right | Partly | Clues |
| Hash map / set | Yes (`dsa-hash-and-scale`) | Slightly long (900) | Partly ("seen before") | Count and group clues |
| Linked list | **Partial**: `py-dsa-classes` teaches `ListNode` syntax only | Too short for the idea | No | A linked-list concept lesson |
| Stack, queue/deque, heap | **Partial**: one lesson (`py-dsa-collections`) for 4 structures | **Too short** (428) | No | Separate stack, queue/deque and heap lessons |
| Sorting | Yes (`py-dsa-sorting`, `key=` only) | Short | No | How sorting works and when it helps |
| Two pointers, sliding window, prefix sums, binary search, list pointers, monotonic stack, intervals | **No.** World cheat sheet only (~25 words) | — | Triggers only | All 7 pattern lessons |
| Recursion | Yes (`py-dsa-recursion`) | Short (464) | Partly | "Think recursively" + a call-tree picture |
| Backtracking | **No** | — | — | Lesson |
| Trees, BST | **No** (only `TreeNode` syntax) | — | — | Binary trees, tree DFS, tree BFS, BST |
| Heaps / top K | Partial (in collections) | Too short | No | Lesson |
| Tries, graphs, topological sort, union-find, shortest paths | **No** | — | — | 5 lessons |
| Greedy, DP | **No** | — | — | Greedy, 1D DP, 2D DP, knapsack |
| Bits, maths/matrix | **No** | — | — | 2 lessons |

**Verdict:** the Python and Big-O on-ramp exists. **Almost every data structure and pattern has no concept lesson.** Newer tracks (Networking, OS, GenAI) already use a better lesson format, **v3**, with a strict reading-time contract, so DSA should move to it.

## 2. Curriculum order

### 2.1 What's asked in Indian coding rounds (for stage M1)

| Finding | Source (date) | Strength |
| :--- | :--- | :--- |
| TCS NQT 2022–2025: most coding questions fall in a few clusters, including number theory (prime, Armstrong, factorial, GCD/LCM), strings (palindrome, reversal) and **pattern printing with nested loops**. 2 questions in 45 minutes | [FACE Prep](https://www.faceprep.in/article/tcs-coding-questions-and-answers-latest-face-prep/) (covers 2022–25) | Medium (one prep site, but specific) |
| Pattern printing (pyramids, triangles) as a standard category | [Unstop TCS NQT](https://unstop.com/blog/tcs-nqt-coding-questions), [CCBP](https://www.ccbp.in/blog/articles/tcs-nqt-coding-questions) | Medium |
| Wipro set: pattern printing, Armstrong, string reversal | [Studocu upload](https://www.studocu.com/in/document/anna-university/computer-science/wipro-coding-questions-standard-format-solutions/136227426) | Weak (user upload) |
| Factorial, prime, reverse a string in a fresher round | [GfG, Aloha Technology](https://www.geeksforgeeks.org/aloha-technology-interview-experience-off-campus/amp/) (undated) | Weak |
| TCS Ninja (May 2025): binary search and linked lists | [r/developersIndia mirror](https://redlib.ssps.io/r/developersIndia/comments/1kyctfz/tcs_ninja_interview_experience_28th_may_2025_tr) | Weak (one post) |
| Zoho (Sep 2025): round 1 had 10 "what does this code print?" questions | [LeetCode Discuss](https://leetcode.com/discuss/post/7190422/interview-experience-zoho-software-devel-hjhe/) | Weak (one post), but it supports our "predict the output" checks |
| "Practise 10–50 basic programs" before a campus drive | [Glassdoor, Calibraint, Jul 2025](https://www.glassdoor.ca/Interview/Calibraint-Software-Developer-Web-Applications-Entry-Level-Interview-Questions-EI_IE1547859.0,10_KO11,58.htm) | Weak |

**Not reached:** AmbitionBox (no results), PrepInsta (no results), most r/developersIndia threads. The evidence for M1 is consistent but thin.

### 2.2 Final order: 11 stages (modules), 47 concept lessons

Changes from your draft order, with reasons:
1. **Python moves to M0, before the coding-round basics.** Star patterns need loops first.
2. **Big-O comes after the basics.** A pyramid of N rows prints about N²/2 stars, which gives a felt example of N² right before the Big-O lesson.
3. **"Nonlinear" splits into Trees & heaps (M7) and Graphs (M8).** One stage would hold 11 lessons, which is a wall.
4. **Design a data structure** (LRU and similar) goes at the end of M4, because it needs a hash map and a linked list.

| Stage | Title | Level | Concept lessons (★ = sample written; ↻ = rework of an old lesson, progress kept) | Problems that follow |
| :--- | :--- | :--- | :--- | :-: |
| M0 | Start here: Python for problems | Core | ↻ why DSA · ↻ reading a signature · ↻ loops · ↻ comprehensions · ↻ numbers · ↻ names and copies | practice links |
| M1 | **Coding-round basics** (skippable) | Core for service-company rounds | pattern printing (nested loops) · number programs (digits, primes, GCD, Armstrong) · string programs (reverse, palindrome, count, compress) | 20 + 6 to add |
| M2 | How fast is fast enough | Core | ↻ Big-O · from constraints to a target speed | — |
| M3 | Linear data structures | Core | ★↻ arrays · ↻ strings · ★↻ hash map and set · ↻ linked list · ★↻ stack · queue and deque | 19 |
| M4 | Patterns on linear data | Core | ↻ sorting · two pointers · sliding window · prefix sums · list pointers (fast & slow, reversal) · monotonic stack · binary search · intervals · design a data structure | 59 |
| M5 | Recursion | Core | ↻ recursion and the call stack · think recursively (trust the smaller call) | (feeds M6–M9) |
| M6 | Backtracking | Core / Adv. | backtracking (subsets → permutations → combinations) · constraint search (N-Queens, Sudoku) *Adv.* | 9 |
| M7 | Trees and heaps | Core / Adv. | binary trees · tree DFS · tree BFS · BST · heaps and top K · tries *Adv.* | 31 |
| M8 | Graphs | Core / Adv. | graphs and grids (how to store them) · graph BFS/DFS (incl. matrix traversal) · topological sort · union-find *Adv.* · shortest paths *Adv.* | 16 |
| M9 | Greedy and dynamic programming | Core / Adv. | greedy · DP on a line · DP on grids and strings · knapsack *Adv.* | 24 |
| M10 | Extras | Advanced | bit manipulation · maths and matrices | 13 |

The count is 47 lessons: **14 reworked (their IDs and progress carry over) + 33 new**. Every lesson ends with **its first easy problem**. The roadmap never shows two lessons in a row without a problem between them. M0's lessons keep their existing `practice:` links.

## 3. The concept-lesson template

**Use the v3 format that already exists** (`backend/app/curriculum_schema.py`, used by Networking/OS/GenAI). It already enforces: max 3 sentences per paragraph, ≤8 minutes of core reading, a first guess within ~2 minutes, one picture per 300 words, ≤16-line code, and a collapsed "deeper" section. Your 8 steps map onto it like this:

| Your step | v3 field | Note |
| :--- | :--- | :--- |
| 1 What it is + picture | `question` (unique hook) + `idea` with a `figure` | The figure needs a written `alt` text (accessibility) |
| 2 Why / when to use | `analogy` (+ where it breaks) + `real_life.use` + an illustrative story | Stories are labelled "Illustrative" |
| 3 Python + costs | `example` with a `code` figure | Each line commented with its cost |
| 4 Recognition signals | **new** `practice.signals` | "If it says X → think Y" |
| 5 Patterns that use it | **new** `practice.patterns` | Links to pattern lessons (one source, no copies) |
| 6 What gets asked | **new** `practice.asked` + `practice.first` | Our problem slugs; `first` = the problem opened next |
| 7 Quick check | `visual.predict` (1) + `checks` (2) = **3 questions** | These 3 are also the "I already know this" test |
| 8 Read more (collapsed) | `deeper` + `resources` (≤2 trusted links) | — |

**The one schema change:** add an optional `practice:` block to `LessonV3`. It's generic (any track can use it).

**Samples written and checked (Linear DS: arrays, hash map + set, stack):**
- All three pass the real v3 teaching-contract validator (`practice:` is checked separately, since it's the proposed addition).
- Core reading is 383–405 words (about 2 minutes). With code, picture and 3 questions, that comes to **about 5 minutes**. The interview cards and "deeper" are optional extras.
- Every linked problem and pattern exists. The code facts in the snippets were checked by running them.
- Each sample lists its old lesson in `legacy_ids`, so existing progress moves to it.
- The stack lesson's first problem is **Valid Parentheses**: the `( [ { } ] )` bracket question you remembered.

## 4. Patterns, now inside the curriculum

- The 20 canonical patterns from Brief 2 stay. **Each pattern now *is* a concept lesson** in its stage (two pointers → M4, tree BFS → M7, …). The pattern-page drafts (Annex C) become the starting text for those lessons. Nothing is written twice.
- **Data structures that are also patterns share one lesson.** "Hash map lookup" is the M3 hash map lesson. "Heap / top K" is the M7 heaps lesson. "Stack" basics are M3, with the monotonic stack as its own M4 lesson.
- **Pattern Path** = the same pattern lessons, ordered by the Brief 2 learning order, each followed by its problems. **Patterns guide intro** = one short page (Annex C `intro`).
- Problem tags (Annex B) are unchanged: one primary pattern, optional "also" patterns.

## 5. Interview sets on top of the curriculum

The sets are unchanged (Annex A § 2; nested Top 30 → 120, all Core patterns in every set). New: each set shows **which concept lessons it needs**.

| Set | Problems from stages | Concept lessons needed (M3–M10, counted from the tags) | Extra reading (5 min each) |
| :--- | :--- | :-: | :-: |
| Top 30 | M3 8 · M4 8 · M6 1 · M7 6 · M8 3 · M9 4 | 25 | ~2 h |
| Top 50 | M3 9 · M4 18 · M6 3 · M7 9 · M8 4 · M9 7 | 27 | ~2.2 h |
| Top 75 | M3 9 · M4 27 · M6 5 · M7 16 · M8 6 · M9 10 · M10 2 | 30 | ~2.5 h |
| Top 100 | M3 9 · M4 39 · M6 6 · M7 20 · M8 8 · M9 14 · M10 4 | 32 | ~2.7 h |
| Top 120 | M3 14 · M4 45 · M6 8 · M7 21 · M8 12 · M9 16 · M10 4 | 32 | ~2.7 h |

- Even Top 30 needs 25 of the 33 M3–M10 lessons, because it covers every Core pattern. That is the point of the set: one problem per idea, not one topic deep.
- The time on each set card becomes "~16 h practice + ~2 h concepts (X already done)".
- An unread concept lesson **appears inline before its first problem in the set** ("Concept · 5 min. Read it, or skip it"). It never blocks.
- **M1 (coding-round basics) is not in any set.** It stays the optional "Warm-up" add-on for service-company candidates.

## 6. UX

### 6.1 Three ways in (from Brief 2, option C, unchanged)

One question ("Where are you starting?") picks Roadmap, Interview sets or Patterns. All three tabs stay. A new rule from this brief: **"New to DSA" always starts at M0 Start here**, and the M1 basics are offered with "Skip if you can already write loops".

### 6.2 New in this brief

- **Roadmap rows have two kinds:** a concept row (book icon + "Concept · 5 min", reading done when its checks pass) and a problem row (code icon + difficulty). Concept rows sit right before their first problem.
- **"I already know this"** on every concept row and page. It opens the lesson's 3 questions (2 checks + 1 predict) in a Radix Dialog. **3 of 3** marks the lesson done. Anything less shows "Read it, it's 5 minutes", with the missed answers explained. Retry is allowed after reading.
- **Refresher link on every problem:** "Need a refresher? Arrays · 5 min" (from `practice.asked` / tags).
- **Nudge after 2 failed runs** on the same problem: "The *Sliding window* lesson may help (5 min)." It's shown once per problem, can be dismissed, and is never shown in Mixed Review before the guess (that would be a spoiler).
- **M1 framing:** titled "Coding-round basics", with the line "Asked in many service-company and campus online tests. Skip if you've written these before." A single "Skip stage" button runs a 3-question check for the whole stage.

### 6.3 Wireframes

**Roadmap with concept lessons**
```
M3 · Linear data structures                                  6 lessons · 19 problems   ▾
  📖 Arrays: a numbered row of items        Concept · 5 min      ✓ done
  </> Second largest                         Easy                 ✓
  📖 Strings                                 Concept · 5 min      [I already know this]
  </> Reverse words                          Easy
  📖 Hash map and hash set                   Concept · 5 min      ← next
  </> Contains Duplicate                     Easy
  </> Two Sum                                Easy
  …
(📖 and </> are Lucide icons BookOpen and Code, not emoji)
```

**Concept lesson page** (existing v3 lesson layout: opaque reading column, dark code stage)
```
Track › M3 Linear data structures › Lesson 3 of 6                       5 min
Hash map and hash set: find by key in one step
[hook question]
What it is ………………   [figure: key → hash → slot]  (alt text read by screen readers)
Picture it: hostel mail room ………   Where this breaks: collisions ……
In Python  [code stage, costs in comments]
Predict: "Which part costs more…?"  ( ) ( ) ( )   → reveal
When to use it ……   Story (Illustrative) ……
You'll see it when: • "seen before?" → set • "count" → dict • "group by" → dict of lists
Patterns that use it: [Pattern: Prefix sums] [Pattern: Sliding window]
Asked in interviews: Contains Duplicate · Two Sum · Valid Anagram · Group Anagrams …
Quick check (2) ……
▸ Read more (3 min)          ▸ Interview answers
[ Start: Contains Duplicate (Easy) → ]
```

**Skip check**
```
┌ I already know hash maps ─────────────────┐
│ 3 quick questions. Get all 3 right and     │
│ this lesson is marked done.                │
│ 1/3  Which can't be a dict key? ( ) ( ) ( )│
│ …                                          │
│ 3/3 correct → "Marked done." [Next: Contains Duplicate →]
│ 2/3 → "One to review: lists can't be keys  │
│        because …"  [Read the lesson] [Try again]
└────────────────────────────────────────────┘
```

**Mobile (390 px):** concept rows show icon + title, with "5 min" under it. "I already know this" moves into the row's `⋯` menu. On the lesson page, figures stack below their text (the v3 layout already does this). The skip check is full-screen with full-width choices.

## 7. Build plan

### 7.1 Content layout and migration (no progress lost)

- New folder `content/dsa/` with `track.yaml` + `m0-…` to `m10-…`, like `content/networking/`.
- The old `dsa-foundations` module stays live until the switch.
- **IDs:** new lessons use the v3 scheme `dsa-m<N>-<slug>`. Each of the 14 old lessons is named in exactly one new lesson's `legacy_ids`:
  - `dsa-why-production`→m0-why-dsa
  - `py-dsa-signature`→m0-signature
  - `py-dsa-loops`→m0-loops
  - `py-dsa-comprehensions`→m0-comprehensions
  - `py-dsa-numbers`→m0-numbers
  - `dsa-python-references`→m0-references
  - `dsa-big-o`→m2-big-o
  - `dsa-arrays-ram`→m3-arrays
  - `dsa-strings-immutability`→m3-strings
  - `dsa-hash-and-scale`→m3-hash-map-set
  - `py-dsa-classes`→m3-linked-list
  - `py-dsa-collections`→m3-stack
  - `py-dsa-sorting`→m4-sorting
  - `py-dsa-recursion`→m5-recursion
- The existing startup sync (`learning_paths.py`, already used for OS) moves progress rows and retires the old IDs in one transaction. Old lesson URLs redirect.
- **Problem slugs never change**, so solved problems, drafts, notes and reviews are untouched.
- `challenges:` (problem → lesson links) point at the new IDs.
- Before switching, run `scripts/migrate_lesson_aliases.py` as a dry run and show the row counts (approval gate).

### 7.2 Order of work

| # | Step | Who | Effort |
| :-: | :--- | :--- | :-: |
| 1 | **You review the 3 samples** (tone, length, depth) | owner | — |
| 2 | Schema: optional `practice:` block + validator checks (slugs exist, patterns exist, `first` is Easy) | Claude | 0.5 d |
| 3 | `content/dsa/track.yaml` + M3 (6 lessons) from the approved samples | worker → Claude review | 1 d |
| 4 | M4 (9) → M5–M6 (4) → M7 (6) → M8 (5) → M9 (4) → M10 (2) → M0/M2 rework (8) → M1 (3) + 6 star-pattern problems. One module per commit, each reviewed | worker → Claude | ~8–10 d |
| 5 | Migration dry run → STOP → switch | Claude | 0.5 d |
| 6 | Data: pattern tags on `curriculum.json`, `content/prep_sets/dsa.yaml`, pattern index | Claude | 1 d |
| 7 | Backend: sets API, patterns API, Mixed Review API, 3 tables (sprint choice, pattern guesses, events) | Claude/worker | 2 d |
| 8 | **Mockups first** (reference-first rule) → owner picks | together | 1 d |
| 9 | Frontend: path picker + tabs, roadmap concept rows, skip check, refresher link, 2-fail nudge, set view, Pattern Path, mastery grid, Mixed Review | worker → Claude | 5 d |
| 10 | QA gate: `tsc`, `npm run build`, 1440/390, light/dark, reduced motion, Back/refresh | Claude | 0.5 d |
| | **Total** | | **~20–22 working days** (content is half) |

"Worker" means the Antigravity worker writes and Claude reviews on its own branch, as agreed.

### 7.3 Files touched

- **Content:** `content/dsa/**` (new), `content/learning_paths.yaml` (old module removed at the switch, `challenges` updated), `content/curriculum.json` (`pattern`/`also`), `content/prep_sets/dsa.yaml`, `content/patterns/dsa.yaml`.
- **Backend:** `curriculum_schema.py` (`practice`), `services/learning_paths.py` (DSA aliases), new `services/prep_sets.py` and `services/patterns.py`, `routers/learning.py` (endpoints), `models.py` (3 tables), tests.
- **Frontend:** `pages/TrackPage.tsx`, `pages/LessonPage.tsx` (practice block, skip check), `pages/QuestionPage.tsx` (refresher, nudge, `?mode=mixed`), `pages/PatternFinder.tsx` (revive), new `components/sprint/*` and `components/patterns/*`.

### 7.4 Analytics (all first-party)

Events from Briefs 1 and 2, plus:
- `concept_viewed`, `concept_completed` (lesson, minutes)
- `concept_skip_check` (lesson, score)
- `refresher_opened` (problem, lesson)
- `fail_nudge_shown` / `fail_nudge_opened`
- `stage_skipped` (stage, score)

## 8. Edge cases (this brief)

| Case | Handling |
| :--- | :--- |
| Users partway through the old order | Old lesson progress moves through `legacy_ids`. Solved problems stay solved. **Continue** goes to the first stage that has unsolved problems. Unread concept lessons in stages they've already practised show as "optional refresher", not as the next step, so nobody is sent back to the start |
| Skipping all theory | Allowed everywhere. The only push is the 2-fail nudge, once per problem |
| Lessons growing too long | The validator already fails a lesson over 8 minutes of core reading or 400 words before the first guess. Extra material goes into `deeper` |
| Basics feeling childish | Named "Coding-round basics", says who it's for, one-click "Skip stage" check, and never part of a set |
| One source of truth | Lessons live once in `content/dsa/`. The roadmap, sets and Pattern Path reference them by ID. Pattern pages *are* lessons |
| Accessibility | Every figure has required `alt` text (schema). Bar charts also state their numbers in the caption. Code is selectable text |
| Star-pattern problems need printed output | They return a list of lines (`["*", "**"]`), so the existing function runner can test them. No new runner |
| A concept lesson whose `first` problem is missing | The validator fails the build. Lessons point only at existing slugs |

## 9. Decisions needed (all three briefs)

1. **The 3 sample lessons:** right tone, length and depth? (Everything else is written to match them.)
2. **Stage order** in § 2.2, including the 4 changes to your draft order?
3. Use the **v3 lesson format** + the small `practice:` block (not a new format)?
4. **Patterns become concept lessons** (no separate pattern pages)?
5. Name **Interview Sprint** / "Top N set", and UX **option C** (one question, three tabs)?
6. **Primary-only** counting for pattern mastery, and the pattern hidden on unsolved problems in sets?
7. The **M1 coding-round basics** stage + 6 star-pattern problems to add?
8. Who does the LeetCode Premium spot-check of the Top 50?
9. New branch `feat/dsa-concept-first` off `main` for all of this?
