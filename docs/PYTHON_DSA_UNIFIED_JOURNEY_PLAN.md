# Python + DSA Unified Journey & Workspace UI Plan

> **Curriculum v3 note (7 Dec 2026):** still the reference for the `/q/:slug` DSA workspace flow and Python↔DSA coupling. The post-solve **Solution Ladder** is specified in [curriculum/06_DSA_UPGRADE.md](./curriculum/06_DSA_UPGRADE.md). Concept-lesson format, tiers and the "Drop N:" title-prefix removal follow [curriculum/PEDAGOGY_GUIDE.md](./curriculum/PEDAGOGY_GUIDE.md). Workspace UI details here will be revisited in the separate UI pass.


> **Scope:** Deep curriculum, pedagogy, and UI/UX specification exclusively for ApexCaliber's **Unified Python + DSA Track** (`Foundations` + Worlds `W01`–`W16`, 136 problems) and the **`/q/:slug` Workspace**.
> **Companion Document:** [APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md](./APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md) (covers all 8 citadels + global checkpoints).
> **Status:** Reviewed & approved with 4 architectural refinements (ready for Checkpoint 3.5+).

---

## 1. Why Unify Python & DSA (And Why Existing Platforms Fail)

### 1.1 The Core Diagnosis
Beginners rarely fail DSA because recursion or hash maps are intellectually impossible. They fail because two realities are taught in separate silos:
1. **Syntax-Only Python Courses** teach `my_list = [1, 2, 3]` and `my_dict = {}` without explaining **what happens in RAM** (`list` stores object pointers contiguously; `insert(0, x)` shifts $N$ pointers; `s[l:r]` allocates a new slice; `+=` on `str` inside a loop copies the string $O(N^2)$ times).
2. **LeetCode / Blind 75 Grinders** drop the student into an empty editor on `Two Sum` or `Contains Duplicate` without teaching **why DSA exists in real software engineering** or **the atomic building blocks** required to solve it. Result: students peek at the solution, memorize `if x in seen:`, and forget everything a week later.

### 1.2 The "Drop by Drop Fills the Pond" Rule
Instead of separating "Learn Python" and "Practice DSA," ApexCaliber merges them into **one continuous ramp**:
- **Drop by Drop:** Teach a small Python/memory primitive → ground it in **why software engineers need it in real production** → practice an atomic 5-line micro-drill → apply it inside a production-framed DSA problem → anchor it with `<StoryDeck/>` real-world systems.
- **No College Syllabus Tone:** Never open with *"An array is a homogeneous linear data structure..."*. Open with *"Why does your app freeze when you scan 100,000 items inside a loop, and how does contiguous memory or a hash bucket fix it in 1 millisecond?"*

---

## 2. UI & Pedagogy Research Synthesis (Workspace & Error UX)

To design `/q/:slug` properly before writing code, this blueprint synthesizes four proven industry/academic models:

| Source / Benchmark | Core Mechanism Borrowed | How ApexCaliber Adapts It |
| :--- | :--- | :--- |
| **Brilliant.org** | Single-focus interactive cards; zero spoilers before active prediction. | **Step 1 uses a single centered card** (`max-w-[72ch]`) with no split-pane and no visible solution trace. |
| **PRIMM Pedagogy** *(Predict → Run → Investigate → Modify → Make)* | Build code-reading and small-step modification fluency before authoring full solutions. | **Building-Block Micro-Drills (Step 2)** + **Dry-Run Prediction (Step 3)** precede **Full Code (Step 4)**. |
| **Python Tutor** | Visualize stack frames, heap references, and pointers step-by-step on *user* execution. | **`Runtime Trace` visualizes the USER'S code only after they click `Run`**—never preloading the reference solution trace at Step 1. |
| **Constructive Error UX** *(Denny et al., Brown/ETH CSEd)* | Avoid "angry red tracebacks" that induce helplessness; chunk *What happened + Where + Concrete values + Actionable hint*. | Add a **Plain-English Error & Failure Explainer** above raw tracebacks inside `RunResults`, paired with tracing the user's failing run up to the crash/wrong-output line. |
| **Cognitive Load Theory** | Minimize *extraneous load* during reading; keep spec visible during coding to lower *recall load*. | **Adaptive layout:** Single column for thinking (Step 1) → Split-pane for coding & debugging (Steps 2–4), with zero problem repetition between Left and Right panes. |

---

## 3. Exact Workspace UI Design (`/q/:slug`)

### 3.1 Solving the 4 Current Workspace Flaws
Currently in `QuestionPage.tsx`, `PersistentVisualAnchor.tsx`, `UnifiedRightStage.tsx`, and `RunResults.tsx`:
1. `api.demoTrace(slug)` preloads `solution.code` on mount and opens `leftView = 'trace'`, spoiling `seen: set` and solution lines immediately.
2. `Problem Spec` is duplicated on both Left (`Problem Spec` tab) and Right (`Beat 1`).
3. `Drills (0/3)` is hidden in a Left tab that users overlook or skip.
4. `RunResults.tsx` prints raw `SyntaxError` / `TypeError` / `IndexError` strings without beginner-friendly diagnosis.

### 3.2 Screen-by-Screen State Machine

#### STATE 1 — Step 1: Understand & Why Naive Code Freezes *(Single Centered Card — NO Split Pane)*
- **Layout:** Centered `max-w-[72ch]` opaque reading surface (`bg-panel`, 1px hairline border). **Left Pane and Trace Canvas are hidden.** Persist active step state in `sessionStorage`/`localStorage` (keyed by question `slug`) so accidental refreshes keep the learner on their active step rather than resetting to Step 1.
- **UI Primitives:** Compact **segmented pill stepper** at top (`1. Problem & Limit` → `2. Building Blocks` → `3. Core Trick & Dry-Run` → `4. Write Full Code`) + a clean **Popover** for clickable constraint/jargon explainers.
- **What User Sees:**
  1. **Clean Problem Statement** (`statement.clean`) + **1 Input/Output Example** (`statement.examples[0]`).
  2. **Optional Context Toggle:** `View Real-World Story` button (`statement.oa_story`, collapsed by default).
  3. **Clickable Constraint Popover:** e.g., `N ≤ 10^5` *(interactive pill)* → clicking opens a clean `Popover` explaining: *"Why does N = 10⁵ matter? Two nested loops check 10¹⁰ pairs (~10s timeout); one hash-set pass runs 10⁵ checks (~1ms)."*
  4. **Interactive Gate ("Why Naive Code Freezes"):** One 1-click check (`constraint_quiz`, or reveal prompt if absent). Answering/revealing concisely displays the naive failure (`O(N²)` nested loops) without leaking the optimal pattern (`Hash Set`).
- **Primary CTA:** `Start Building Blocks →` *(transitions smoothly into Split-Pane Steps 2–4; if `drills.length === 0`, routes straight to Step 3).*

#### STATE 2 — Steps 2–4: Guided Execution *(Adaptive 2-Pane Split Opens)*

```text
+--------------------------------------------------+--------------------------------------------------+
| LEFT PANE (Contextual Reference & 2-Tier Trace)  | RIGHT PANE (Linear Guided Flow — NO Spec Repeat) |
+--------------------------------------------------+--------------------------------------------------+
| Tabs: [Problem Spec (Default)] [Runtime Trace 🔒]| Segmented Stepper: 1. Problem ✓ > 2. Blocks      |
|                                                  |                    > 3. Trick > 4. Full Code   |
| • Defaults to CLEAN Problem Spec:                |                                                  |
|   - Clean statement, all examples, constraints   | STEP 2: Building-Block Micro-Drills (Spoiler-Free)|
|   - Progressive Hints (reveal 1 by 1)            | • Framed around raw atomic mechanics ONLY        |
|   - "Stuck? Ask Socratic Coach"                  |   (e.g. "Wrap index with %", NEVER pattern name!)|
|                                                  | • Compact Monaco Editor + [Run Drill]            |
| • [Runtime Trace 🔒] 2-Tier Architecture:        | • Subtle link: "Skip drills →" (for veterans)    |
|   TIER 1 (User Code — Safe Universal Snapshot):  | ------------------------------------------------ |
|   - Locked until user clicks [Run]               | STEP 3: The Core Trick & Dry-Run                 |
|   - On [Run]: Streams capped sys.settrace        | • Reveals "The Core Trick" + speed/memory note   |
|     (max 200 steps) into Line-by-Line Variables  | • <StoryDeck/> Expandable Cards (Esc/focus-return|
|     & Memory Snapshot panel (works on ANY code,  |   with reduced-motion safe fade, no layout jump) |
|     even crashes or wrong answers)               | • 1 Dry-Run Prediction ("What happens if...?")   |
|   TIER 2 (Reference Animation — Locked):         | ------------------------------------------------ |
|   - Curated demo-trace visualizer stays locked   | STEP 4: Write Full Code & Verify                 |
|     until solved OR user clicks "Compare with    | • Full Monaco Editor + Test Cases + Custom Input |
|     Reference Walkthrough" after 2+ failed runs  | • [Run] -> 3-Line Diagnosis Card + Tier 1 Trace  |
+--------------------------------------------------+--------------------------------------------------+
```

### 3.3 "Why Did My Code Fail?" — 2-Tier Trace & Constructive Error UX (`RunResults` Upgrade)
- **Why 2-Tier Tracing Matters:** Custom visualizers like `ArrayPointerVisualizer` rely on problem-specific `viz` variable mappings (`arrays: [nums]`, `maps: [seen]`). Arbitrary user code may use completely different variable names or brute-force loops. Therefore, **Tier 1** streams the capped `sys.settrace` frame (`max_steps: 200` from `harness.py`) into a universal **Line-by-Line Variables & Memory Snapshot** panel (safe on syntax errors, crashes, or timeouts), while **Tier 2** keeps the curated `demo-trace` animation locked until solved (or after 2+ failed attempts via *"Compare with Reference Walkthrough"*).
- **3-Line Constructive Diagnosis Card (`RunResults`):** Above a collapsed `<details>Raw traceback</details>` block, render a concise 3-line diagnosis card (**1. What broke**, **2. Where + actual data**, **3. Next check**):

| Failure Mode | What Current UI Does | New 3-Line Constructive Diagnosis + Trace Behavior |
| :--- | :--- | :--- |
| **Syntax / Indentation Error** *(e.g. `SyntaxError`, `IndentationError`)* | Prints raw red line `SyntaxError on line 4: invalid syntax`. | **Diagnosis Card:** *"Python couldn't parse line 4 before running — check for a missing `:` after `if`/`for`, unclosed `( )`, or uneven indentation."* Highlights line 4 in Monaco; raw error stays collapsed below. |
| **Runtime Crash** *(e.g. `IndexError`, `KeyError`, `TypeError`, `NameError`)* | Prints `IndexError: list index out of range` in `RunResults`. | **Diagnosis Card + Tier 1 Trace:** Explains *"On line 6, `nums[i + 1]` read index 4 on a 4-item list."* Left Pane Tier 1 Variables/Memory snapshot stops right at the step *before* the crash (`i = 3`, `len(nums) = 4`). |
| **Wrong Answer (Logic Bug)** | Shows `Expected: true, Output: false`. | **Diagnosis Card + Tier 1 Trace:** Pinpoints first failing test (`nums = [1, 2, 3, 1]`) and opens Tier 1 Variables snapshot so the user scrubs their own loop and spots early `return False` on index 0! |
| **Time Limit / Infinite Loop** | Generic timeout error. | **Diagnosis Card:** *"Took >2s — usually a `while` loop whose pointer never advances or nested loops running ~10¹⁰ checks."* Stops Tier 1 trace cleanly at the 200-step cap. |

---

## 4. Complete Python + DSA Unified Curriculum Script

### 4.1 Entry Gate on `/app` (Beginner vs. Experienced Respect)
When opening the **Python & DSA Unified Path** for the first time:
- **Path A (Guided Foundations — Recommended for Beginners):** Starts at **Drop 0 (Why DSA Matters in Production)** → **Drops 1–4 (Python & Memory Foundations)** → seamlessly flows into **`W01 Contains Duplicate`**.
- **Path B (Fast-Track Readiness Bypass):** A subtle *"I already write Python fluently and understand hash/list costs — skip to `W01`"* button lets experienced engineers jump straight to DSA while keeping Foundations accessible in the track index anytime.

### 4.2 Part A — Pre-DSA "Drop by Drop" Foundation Lessons (`content/learning_paths.yaml`)

Each foundation module follows the strict 4-beat recipe (**1. Why Engineers Need It in Production → 2. Mechanical Reality in RAM → 3. Interactive Prediction / Trace → 4. Mini Code Drill**):

1. **Drop 0 — Why Do Software Engineers Even Need DSA?**
   - *Production Hook:* Why an API endpoint works cleanly for 10 test users in localhost and melts the database/CPU at 8:00 PM with 100,000 live users.
   - *Real Map:* Shows 4 everyday building blocks in plain terms—**Lists/Arrays** (buffers, timelines), **Hash Sets/Maps** (idempotency keys, caches), **Queues** (background jobs), **Trees/Indexes** (database B-Tree lookups).
2. **Drop 1 — Python Variables, References & Why Aliasing Breaks Recursion** *(Upgrades existing `py-names`, `py-functions`)*
   - *Mechanical Reality:* Python variables are **name tags attached to heap objects**, not isolated boxes (`b = a` shares the same list).
   - *DSA Bridge:* Explains why `res.append(path)` in backtracking stores empty lists at the end unless you snapshot `path[:]`!
3. **Drop 2 — Arrays in RAM vs. Python `list` (Indexing, Shifting & Slice Traps)**
   - *Mechanical Reality:* Contiguous lockers (`base + i * stride`) make `nums[5000]` take $O(1)$ instant jump, while `nums.insert(0, x)` or `nums.pop(0)` shifts every item right/left ($O(N)$). In Python, `list` holds pointers to heap objects, and `nums[l:r]` allocates a **brand-new copy** of size `r - l`.
   - *Production Use:* Ring buffers, sliding metrics, pagination slices.
   - *Atomic Drill:* Spot why slicing inside a loop degrades to $O(N^2)$ and implement index wrap-around `(i + k) % len(nums)`.
4. **Drop 3 — Python Strings & Immutability (`+=` vs `"".join()`)**
   - *Mechanical Reality:* Python strings cannot be modified in place. Writing `out += ch` inside a loop allocates and copies a growing string every iteration.
   - *DSA Bridge:* Prepares learners for `Valid Anagram`, `Valid Palindrome`, and `Sliding Window` string problems (`ord(ch) - ord('a')` frequency arrays vs. `collections.Counter`).
5. **Drop 4 — How `set` & `dict` Cheat Linear Scans (And Why `N = 10^5` Matters)**
   - *Mechanical Reality:* Hash functions convert a value (`"user_42"` or `17`) directly into a bucket slot—turning "scan all previous items" ($O(N)$) into a single $O(1)$ check. Explains why mutable `list` cannot be a dict key/set item (`TypeError: unhashable type`), while `tuple` can (`Group Anagrams`!).
   - *The $10^8$ Ops/Sec Reflex:* Teaches how to read `N ≤ 10^5` constraints in 5 seconds (nested loop = $10^{10}$ checks ≈ 10s freeze; single pass with set = $10^5$ checks ≈ 1ms).

---

### 4.3 Part B — Complete Python ↔ DSA World Coupling Map (`W01`–`W16`, 136 Questions)

Every DSA world in ApexCaliber explicitly surfaces the **exact Python container/language rule** it depends on and anchors it with `<StoryDeck/>` production memory maps:

| World (`curriculum.json`) | # Qs | Exact Python Mechanic Taught / Reinforced | Core DSA Pattern & Hidden Building Blocks | `<StoryDeck/>` Production Memory Map |
| :--- | :---: | :--- | :--- | :--- |
| **W01 Arrays & Hashing** | 11 | `set()`, `dict.get()`, `defaultdict(list)`, `tuple(counts)` as hashable key, `enumerate()` | Seen-set membership before insert, complement lookup, frequency counting | Stripe/Razorpay Idempotency Keys, Kafka Event Dedup, Git Blob Hashing |
| **W02 Two Pointers** | 8 | In-place swap (`a, b = b, a`), `str.isalnum()`, avoiding slice copies `s[::-1]` when $O(1)$ space matters | Opposite-end squeeze, slow/fast write pointer, modulo wrap `(i + k) % n` | In-place audio/buffer compaction, sorted stream merge, Dutch flag partitioning |
| **W03 Sliding Window** | 8 | Window indices `[l, r]` vs. slicing `nums[l:r]`, `dict` char counter cleanup (`del count[ch]`) | Fixed-width window, dynamic shrinkable window invariant | API Sliding-Window Rate Limiter, Real-Time P99 Telemetry Window |
| **W04 Stack & Monotonic Stack** | 8 | Python `list` as LIFO stack (`append()`/`pop()` $O(1)$ at tail), tuple pairs `(val, idx)` | Bracket matching, monotonic decreasing stack for "next warmer/greater" | Compiler syntax parser, Browser Undo/History stack, Stock span peaks |
| **W05 Binary Search** | 10 | Integer overflow-safe midpoint `(l + r) // 2` vs `/`, `bisect_left` semantics | Classic target search, lower/upper bound, binary search on monotonic answer range | Git `bisect` commit regression finder, Database B-Tree page binary search |
| **W06 Linked Lists** | 9 | Object reference reassignment (`prev, cur = cur, nxt`), dummy sentinel node, `OrderedDict` / custom node | Pointer reversal, Floyd's tortoise-hare cycle, LRU Cache (`dict` + doubly linked list) | OS kernel process queues, Redis LRU eviction cache, Undo/Redo doubly linked chain |
| **W07 Trees (BFS & DFS)** | 12 | Recursion call stack depth (`sys.getrecursionlimit`), `collections.deque` for level-order BFS (NOT `list.pop(0)`) | Pre/In/Post-order DFS, bottom-up subtree return vs. top-down state, BST range bounds | DOM tree diffing, File-system directory walk, Autocomplete/AST evaluation |
| **W08 Heaps / Priority Queue** | 7 | `heapq` (min-heap only!), negating numbers `(-val)` for max-heap, tuple tie-breaking `(priority, tie, item)` | Top-K stream maintenance, two-heap running median, cooldown scheduling | OS CPU task scheduler, Timer wheel / delayed job queue, Top-K error leaderboard |
| **W09 Backtracking** | 8 | `path.append()` + `path.pop()` cleanup, **copying `path[:]` on leaf capture**, `nonlocal` vs mutable accumulator | Decision tree choice/skip, visited pruning, constraint-checked pruning (N-Queens) | Regex engine backtracking, Route/Constraint solver, Config dependency resolver |
| **W10 Graphs** | 12 | `deque` $O(1)$ `popleft()`, `set()` visited tracking *on enqueue* (avoiding duplicate queue entries), `defaultdict(list)` adj | Grid flood-fill, multi-source BFS, Kahn's topological sort, Dijkstra (`heapq`) | Package manager dependency DAG (`npm`/`pip`), Google Maps routing, Social friend hops |
| **W11 Greedy & Intervals** | 9 | `intervals.sort(key=lambda x: x[0])` custom sorting & Timsort stability | Local optimal invariant, interval merge/overlap sweep, Kadane's running reset | Calendar conflict detector, Video timeline track merger, Cloud VM bin-packing |
| **W12 Dynamic Programming** | 14 | `@functools.lru_cache` / `@cache` memoization vs. bottom-up `dp` list, 2D matrix init `[[0]*C for _ in range(R)]` (NOT `[[0]*C]*R` aliasing bug!) | Overlapping subproblems, state transition recurrence, space-compressed 1D rolling array | Spell-checker edit distance (`diff`), Financial trade cooldown, Route grid optimizer |
| **W13 Python Internals** | 6 | Mutable default args (`def f(x=[])`), `yield` generators, `__enter__`/`__exit__`, `@wraps` decorators, late-binding closures | Streaming gigabyte logs in $O(1)$ RAM, safe resource cleanup, backoff retry wrappers | FastAPI middleware decorators, Streaming S3 log processors, DB session context managers |
| **W14 OOP & Patterns** | 6 | `__eq__`/`__lt__` dunders, `ABC` / `Protocol` structural typing, Strategy & Observer decoupling | Replacing brittle `if/elif` chains with clean extensible interfaces | Multi-LLM provider router (`OpenAI`/`Anthropic`/`Gemini`), Event bus hooks |
| **W15 File Processing** | 5 | `json`, `csv`, streaming iterators, recursive tree flattening | Nested JSON flattening, XML pruning, resilient malformed-CSV parsing | ETL ingestion pipelines, RAG PDF semantic chunkers, Telemetry normalizers |
| **W16 Practical Pandas** | 6 | Boolean masks `.loc`, avoiding `SettingWithCopyWarning`, vectorized aggregations vs `.iterrows()` | Filtering, imputation, `groupby` rollups, relational merges, window ranking | Data science feature pipelines, Latency P95 analytics dashboards |

---

## 5. Concrete "Book-Style" Walkthrough Scripts (2 Worked Examples)

### 5.1 Script A — From Array Foundations to `W01 #217 Contains Duplicate`
1. **Prerequisite Check (`Drop 2 + Drop 4`, Skippable by Experienced Devs):**
   - Beginner reads a 60-second visual card: *"Why does `x in my_list` scan from left to right ($O(N)$), while `x in my_set` jumps straight to a hash bucket ($O(1)$)?"*
2. **Opens `/q/contains-duplicate` → Step 1 (*Single Centered Card — Zero Spoilers*):**
   - **Problem:** *"Given an array `nums`, return `true` if any number appears at least twice."* Example: `[1, 2, 3, 1] -> true`.
   - **Clickable `N ≤ 10^5` Pill:** Opens micro-story: *"At 100,000 concert pass codes, comparing every pair `(i, j)` runs ~5 billion checks and stalls checkout gates for seconds."*
   - **Gate Check:** *"With N up to 10⁵, what speed do we need?"* → User clicks **`One pass (O(N))`** → Reveals concisely why nested loops freeze (`O(N²)`).
3. **Step 2 (*Split-Pane Opens: Left = Problem Spec | Right = Inline Micro-Drills*):**
   - **Drill 1/3 (`countDistinct` — framed as "Record distinct items in a loop", spoiler-free):** Write a 4-line `for` loop tracking distinct items without relying on a shortcut or naming the Step 3 pattern prematurely.
   - **Drill 2/3 (`firstRepeatedValue` — framed as "Check before saving"):** Practice the exact ordering move: check `if x in seen:` **before** saving `x`. *(If the user saves before checking, their Tier 1 Variables snapshot shows every number matching itself!)*
   - **Drill 3/3 (`extraCopies`) *(or soft skip to Core Trick)*:** Reinforce set size vs. list size.
4. **Step 3 (*The Core Trick + `<StoryDeck/>` + Dry-Run*):**
   - **The Core Trick:** *"Keep a `seen` set of everything to your left. Check membership first, then insert—so the first repeat stops immediately."*
   - **`<StoryDeck/>`:** 3 expandable cards (*Stripe/Razorpay Idempotency Keys*, *Kafka Redelivery Dedup*, *Git Content-Addressable Blobs*).
   - **Dry-Run Check:** Predict which pattern fits unsorted duplicate checks.
5. **Step 4 (*Write Full Code & User Trace*):**
   - User writes `containsDuplicate` and clicks **`Run`**.
   - **Left Pane auto-switches to `Runtime Trace`**, animating *their* exact `seen` set growing `{1} -> {1, 2} -> {1, 2, 3}` and halting on index `3`!
   - If the user writes a bug (e.g., `return False` indented inside the `for` loop), `RunResults` explains in plain English: *"On Test 1 (`[1, 2, 3, 1]`), your loop returned `False` after checking only `nums[0] = 1`—check if `return False` is indented inside your `for` loop!"* and the Left Trace highlights their early exit on line 5!

### 5.2 Script B — Hidden Mechanics Inside `W02` (*Array Rotation / Pointer Mechanics*)
- **Why Naive Fails:** Rotating an array `[1,2,3,4,5,6,7]` right by `k = 10` one step at a time (`nums.insert(0, nums.pop())`) shifts all elements $k$ times ($O(N \cdot k)$) and crashes when `k > len(nums)`.
- **Building-Block Drill 1 (Modulo Wrap-Around):** Before touching array reversals, the user writes a 3-line helper computing `(index + k) % len(nums)` so `k = 10` on length `7` naturally collapses to `10 % 7 = 3` (wrapping cleanly around a circular ring buffer!).
- **Building-Block Drill 2 (In-Place Two-Pointer Slice Reverse):** Practice swapping `nums[l], nums[r] = nums[r], nums[l]` between indices `l` and `r` in $O(1)$ extra space (connecting back to Python's tuple-unpacking swap and avoiding `nums[l:r]` copy allocation).
- **Full Assembly:** Now the famous 3-reverse rotation (`reverse all` → `reverse first k` → `reverse rest`) feels obvious rather than memorized magic!

---

## 6. Adversarial Edge Cases & Risks to Verify Before Coding

1. **Zero-Drill or Non-Python Questions (`sql_pipeline`, `http_lifecycle`, future topics):** If `content.drills` is empty, Step 2 must auto-skip (`1. Problem & Limit` → `3. Core Trick & Dry-Run`) without showing a dead/empty editor step.
2. **Infinite Loops & Syntax Errors During User Tracing:** Stopping `api.demoTrace(slug)` preload means `Runtime Trace` depends on `POST /api/questions/{slug}/run`. If user code fails to compile (`compile_error`) or hits timeout (`fatal_error`), the Left Pane must gracefully remain on `Problem Spec` (or show an actionable inline diagnostic) rather than rendering an empty broken stage.
3. **Experienced Developer Friction:** Both the Pre-DSA Python Foundations gate and Step 2 multi-drill sequences must allow a clean, honest opt-out (*"I already know Python basics"* / *"Skip remaining drills → Core Trick"*) while clearly displaying what was skipped.
4. **Already-Solved / Review Mode (`?mode=review`):** Returning users reviewing a previously solved question must have free step navigation and `Runtime Trace` available without re-gating, while blind review (`?mode=review`) hides reference code/hints until attempted.
5. **Mobile & Narrow Viewports (`<= 760px`):** Transitioning from single-column Step 1 to split-pane Steps 2–4 must map cleanly on mobile into segmented view toggles (`Problem Spec` | `User Trace` | `Active Step`) without losing Monaco drafts (`useDraft`).
6. **Backend `Strict` Schema Compatibility:** Because `backend/app/content_schema.py` and `lesson_schema.py` set `ConfigDict(extra="forbid")`, UI refactor checkpoints (Checkpoint 4) must keep any new story/explainer metadata in typed frontend packs until the dedicated schema-extension checkpoint (Checkpoint 7a).

---

## 7. Phased Implementation Plan (Python + DSA Focus)

1. **Checkpoint 3.5 — Housekeeping & Sidebar Polish:** Commit Checkpoint 3; refine the `Studio` track dropdown UI (`StudyNavigation.tsx`, `StudyPages.css`).
2. **Checkpoint 4 — `/q/:slug` Anti-Spoiler Workspace & Plain-English Flow:**
   - Implement **2-Tier Runtime Trace**: keep curated `demo-trace` animation locked until solved (or *"Compare with Reference Walkthrough"* after 2+ failed attempts); stream capped `sys.settrace` (`max_steps: 200`) into a line-by-line Variables/Memory snapshot panel on user `Run`.
   - Implement Single-Card Step 1 → Split-Pane Steps 2–4 with compact segmented pill stepper + persisted step state (`sessionStorage`/`localStorage`), eliminate left/right problem duplication, surface spoiler-free raw-mechanic `Micro-Drills` inline (with skip option), and add plain-English labels + clickable `N ≤ 10^5` `Popover` micro-explainers.
   - Add a **3-Line Constructive Diagnosis Card** above a collapsed raw traceback in `RunResults.tsx` for syntax/index/key/early-return/timeout bugs.
3. **Checkpoint 6 — Python + DSA Unified Foundations Ramp:**
   - Author `Drops 0–4` (`content/learning_paths.yaml`: Why DSA, Python References/Aliasing, Arrays in RAM vs `list` Pointers, String Immutability, Hash Sets & `10^5` Constraints) + 1-click experienced skip on `/app` and prerequisite gates.
4. **Checkpoint 7b (Vertical Slice First!) — Foundations + `W01` (6 Core Problems) + 2 System Design Topics:**
   - Extend `content_schema.py` with optional `stories` + `complexity_story` fields; author full high-craft `<StoryDeck/>`, popover explainers, and spoiler-free micro-drills for **Foundations (Drops 0–4) + `W01` (6 core problems) + 2 System Design topics** first so the founder can test the real end-to-end learning loop before scaling across all 136 problems.

---

## 8. Review Prompt for Gemini Neon (Gemini App)
When reviewing this document with Gemini Neon, check specifically:
1. **Pedagogy & Pacing:** Does the 4-step DSA workspace (`Problem & Limit` → `Building-Block Drills` → `Core Trick + <StoryDeck/> + Dry-Run` → `Full Code + User Trace`) strike the right balance between preventing memorization and avoiding tedium?
2. **UI Layout Transitions:** Is switching from **Single-Column (Step 1)** to **Split-Pane (Steps 2–4)** intuitive, or are there layout-shift risks?
3. **Error Diagnosis UX:** Are the 4 failure translations (`SyntaxError`, `Runtime Crash`, `Wrong Answer Trace`, `TLE`) clear enough for a beginner debugging solo without giving away the solution?
4. **Python ↔ DSA Coupling Table:** Are any critical Python pitfalls missing from `Drops 0–4` or `W01`–`W16` before we write the foundation lessons?
