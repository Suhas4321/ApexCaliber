# Sprint 6 — DSA & Python Upgrade

> **Status:** blueprint rewritten 9 Dec 2026 after a full audit and owner brief. **STOP: needs owner approval** of § 13 before any code or content change. Every phase below ends with its own STOP.
> **Track:** `dsa` · Citadel ID `dsa` (unchanged). **No question is archived.** All 116 DSA slugs, IDs and progress rows stay.
> **Order of work (recommended):** D0 → D1 → D2 → D3 → D4 → D5 → D6, with D7 (full review) running world by world alongside D3–D6.
> **Related:** `docs/PYTHON_DSA_UNIFIED_JOURNEY_PLAN.md` (workspace flow), `docs/ui/UI_UX_PLAN.md` § 8.3 (old Python outline, replaced by § 4 here).

---

## 1. Owner brief (9 Dec 2026), in short

1. Brush up the Python a fresher needs for DSA and interviews. This is not a full Python course. Tie each Python idea to the problems that use it.
2. Big-O is not understood even after reading the cheat sheet. Research a simple way to explain it (analogies), then rewrite the cheat sheet and add a lesson.
3. Check whether our questions cover what Indian companies ask freshers, SDE-1, backend and AI roles, including questions that are not on LeetCode.
4. Step 1 asks a beginner to pick the target complexity before they know the trick. Is that the right place? Give proper answers.
5. Check Building Blocks, Core Trick and Write Code for correctness on every question.
6. Support Java and C++ in the editor and runner (Python stays the default for beginners).
7. Solutions: brute force, better and optimal, in Python, Java and C++. Any correct user solution must run and trace.
8. Trace: it should follow the user's own code, including wrong code, and help them see where it goes wrong.
9. Review the interview section of every question.
10. After a run, the next step (next question) must be easy to find.
11. Everything must be beginner friendly: plain words, analogies, and why a number matters.

## 2. What the audit found (9 Dec 2026)

Checked with a script over all 116 DSA files, the content validator, the runner code, and a walk through `majority-element` in the app.

| # | Finding | Evidence | Fix in |
| :--- | :--- | :--- | :--- |
| A1 | All 116 questions pass the validator (reference solution, brute force and drill solutions run against their tests). | `scripts/validate_content.py`: 207 checked, 0 failed | — |
| A2 | **No test is large.** The biggest test argument is ~330 characters. A slow O(N²) answer passes every question, so "too slow" is taught but never checked. | audit script | D3.4 |
| A3 | 4 questions have no `brute_force_code`: `next-permutation`, `invert-binary-tree`, `word-search`, `clone-graph`. | audit script | D0 |
| A4 | `bubble-sort` (lc 9010) is our own question, but the backend builds `leetcode.com/problems/bubble-sort/` for it, a dead link. Non-DSA questions have the same problem. | `progress_service.py:12`, `PracticePage.tsx:16` | D0 |
| A5 | The speed rule "~10⁸ simple operations per second" is a C++ number. Measured on this machine, CPython does ~8.5 × 10⁶ loop steps per second (10⁷ iterations of `s += i` took 1.18 s). The cheat sheet and lessons overstate Python's speed by ~10×. | measured 9 Dec 2026 | D0, D1 |
| A6 | Step 1 asks "what should you aim for?" with options such as "O(N) time, O(1) space". A beginner can't know O(1) space is possible before seeing the trick, and the brute-force explanation sits under the question before it's answered. | `majority-element` step 1 in the app | D1.4 |
| A7 | The trace already follows the user's code. It traces the first failing test and opens on the crash line when there is an exception (`QuestionPage.tsx` `runCode`, `questions.py` `auto_first_failure`). It doesn't say *why* a wrong answer is wrong. | code read | D3.2 |
| A8 | After the first pass, a dialog offers "Next question". Once it's closed, the only way forward is the `⋯` menu. | `VictoryModal.tsx`, `QuestionPage.tsx:598` | D3.3 |
| A9 | The optimal solution is shown in Interview mode only. `brute_force_code` exists but no screen shows it. There is one solution per question, Python only. | code read | D4 |
| A10 | Only Python runs. `function.params[].type` only knows structures (`ListNode`, `TreeNode`…); primitives are `any`, so Java/C++ signatures can't be generated. `g++` is installed locally; no JDK; hosted runs are switched off. | `content_schema.py`, `which javac g++` | D5 |
| A11 | Every question has 3 drills, 3 hints, 3–4 stories, a pitch script and a twist. Content is complete, but it was never human-reviewed for correctness or beginner clarity. | audit script | D7 |
| A12 | Topic gaps: no Tries, no Bit Manipulation, no Math & Matrix, almost no Sorting algorithms (only `bubble-sort`), no basic tree traversals, and no fresher "warm-up" programs. | § 8 | D6 |
| A13 | Some stories may name real companies without a source. Named stories are allowed **only** with a public source (postmortem or engineering blog) linked; otherwise they are made generic and labelled Illustrative. | AGENTS.md, owner 9 Dec 2026 | D0 |

## 3. Beginner-friendly rules (apply to every phase)

1. **Plain words first, the term second.** "How the work grows when the input grows (that's called *time complexity*)."
2. **One everyday analogy per idea**, plus one sentence on where the analogy breaks.
3. **Every big number gets a feeling.** Never write "2.5 × 10⁹ operations" alone. Write "2.5 × 10⁹ steps: about 5 minutes in Python, and the judge stops you after ~2 seconds."
4. **Explain constants honestly.** O(2N) and O(N) are the same *shape*. In practice constants matter: Python is ~10–50× slower than C++ per step, which is why the same N can pass in C++ and fail in Python.
5. **No answer before an attempt.** Hints come in steps. The solution unlocks after a pass or after an explicit "show me" with a warning.
6. **Every check has a "Not sure yet" option** that reveals the answer without counting as a mistake.
7. **Every building block says why it helps** in one line ("You'll need this in the main problem to know when to drop a candidate").
8. **Python traps are named** where they bite (shallow copies in backtracking, `[[0]*n]*m` in DP grids, recursion depth in skewed trees).

## 4. D2 — Python for DSA module (replaces the old 12-item outline)

**Shape:** 12 short lessons, ~6–8 minutes each. Each has: the idea in plain words → an analogy → 3–4 code snippets → the interview trap ("what does this print?") → 2 checks → **"Used in"** links to 2–4 of our problems. Each problem's Building Blocks step shows a small "Python you'll use here" chip linking back to the lesson.

| # | Lesson | Covers | Interview trap | Used in (examples) |
| :--- | :--- | :--- | :--- | :--- |
| P1 | Reading a LeetCode signature | `class Solution`, `self`, type hints `List[int]`, `Optional[TreeNode]`, return vs print | Printing instead of returning | every problem |
| P2 | Lists and what each move costs | index, `append`, `pop()` vs `pop(0)`, `insert(0)`, `in`, slicing makes a copy, `len` | `pop(0)` in a loop is O(N²) | two-sum, move-zeroes, product-of-array-except-self |
| P3 | Strings | immutable, `split`/`join`, `[::-1]`, `isalnum`, `lower`, `ord`/`chr`, f-strings | `s += c` in a loop; `s[0] = 'x'` fails | valid-palindrome, valid-anagram, longest-substring… |
| P4 | Dict and set | `get`, `in`, `setdefault`, hashable keys, `Counter`, `defaultdict` | list as a dict key; `d[k]` KeyError | contains-duplicate, two-sum, group-anagrams, top-k |
| P5 | Loops the Python way | `enumerate`, `zip`, `range` backwards, tuple unpacking, swap `a, b = b, a`, `any`/`all` | `for i in range(len(a))` everywhere; changing a list while looping it | two-pointers world, sliding-window world |
| P6 | Comprehensions | list / dict / set comprehensions, conditions, nested, generator `sum(x for …)` | a comprehension for side effects; unreadable nesting | group-anagrams, top-k, flood-fill grid copies |
| P7 | Sorting | `sorted` vs `.sort()`, `key=`, `lambda`, sort by tuple, `reverse=True`, stability | `.sort()` returns `None` | merge-intervals, k-closest-points, car-fleet, non-overlapping-intervals |
| P8 | Stacks, queues, heaps, binary search tools | list as stack, `deque` for queues, `heapq` (min-heap, negate for max, `heappushpop`, `nlargest`), `bisect` | using a list as a queue; expecting a max-heap | valid-parentheses, rotting-oranges, kth-largest, koko-eating-bananas |
| P9 | Copies, identity and mutation | `is` vs `==`, shallow vs deep copy, `path[:]`, `[[0]*n]*m`, mutable default arguments | appending `path` without copying in backtracking | subsets, permutations, unique-paths, edit-distance |
| P10 | Numbers | `//` vs `/`, `%` with negatives, `float('inf')`, big integers (no overflow in Python, but Java/C++ overflow), `divmod`, `abs` | `(lo + hi) // 2` is safe in Python but not in Java/C++ | binary-search, best-time-to-buy…, koko |
| P11 | Recursion and the call stack | base case, call stack, `nonlocal`, recursion limit (~1000), `functools.cache` | skewed tree of 10⁴ nodes hits `RecursionError` | trees world, backtracking world, climbing-stairs |
| P12 | Small classes | how `ListNode` / `TreeNode` are built, `None` checks, references, `__init__`, `__repr__` | losing the head while reversing a list | linked-list world, trees world |

**Existing lessons are kept** (IDs and progress unchanged) and folded in: `dsa-python-references` → P9, `dsa-arrays-ram` → P2, `dsa-strings-immutability` → P3, `dsa-hash-and-scale` → P4 + Big-O lesson, `dsa-why-production` → module intro. `py-names` and `py-functions` stay in the Python track and are linked as "Start here if you're new to Python". "Drop N:" prefixes are removed.

**Format:** today's lesson format in `content/learning_paths.yaml` (situation / explanation / worked example / misconception / visual / checks). We don't wait for the Sprint 0 pipeline. Lessons move to the v3 format when that lands.

## 5. D1 — Big-O made simple (lesson + cheat sheet + step 1)

### 5.1 The one question

> "If I give you **twice as much input**, how much **more work** does your code do?"

| Answer | Name | Everyday picture | 1,000 items → 1,000,000 items |
| :--- | :--- | :--- | :--- |
| Same work | **O(1)** | Opening locker #417: you walk straight to it, however many lockers there are | 1 step → 1 step |
| One more step | **O(log N)** | Guessing a number from 1 to 1,000,000 when told "higher / lower": halve each time, ~20 guesses | ~10 → ~20 steps |
| Twice the work | **O(N)** | Taking attendance: read every name once | 1,000 → 1,000,000 |
| A bit more than twice | **O(N log N)** | Sorting a pile of exam papers by splitting into piles and merging | ~10,000 → ~20,000,000 |
| Four times the work | **O(N²)** | Every student shakes hands with every other student | 10⁶ → 10¹² (days in Python) |
| Squares the work | **O(2ᴺ)** | Every on/off combination of N light switches; one more switch doubles it | impossible past N ≈ 25 |

*Where the analogies break:* Big-O ignores fixed costs and machine speed; it describes the **shape** of growth, not seconds.

### 5.2 Reading code: six rules

1. One loop over the input → **N**.
2. A loop **inside** a loop → **multiply** (N × N = N²).
3. Loops **one after another** → **add**, then keep only the biggest (N + N² → N²).
4. Something that **halves** each step (binary search, `while n: n //= 2`) → **log N**.
5. **Hidden loops** count too: `x in list`, `list.index`, `list.insert(0, x)`, `pop(0)`, slicing `a[i:j]`, `sorted(...)` (N log N), `s += c` in a loop, `max(list)`.
6. Recursion → (number of calls) × (work per call). Draw the call tree: two calls per level for N levels → 2ᴺ.

**Drop constants, but know why they matter:** O(3N) has the same shape as O(N). In practice a 3× slower loop can still time out, and Python's steps are ~10–50× slower than C++'s.

### 5.3 Size the limit (honest numbers)

Measured on our runner (CPython, 9 Dec 2026): **~10⁷ simple steps per second.** Judges usually allow 1–2 s. So in Python:

| Biggest N in the limits | Fits in Python | Typical tools |
| :--- | :--- | :--- |
| ≤ 10–12 | O(N!) | permutations |
| ≤ 20–25 | O(2ᴺ) | subsets, backtracking, bitmask |
| ≤ ~300 | O(N³) | triple loops, interval DP |
| ≤ ~3,000 | O(N²) | nested loops, 2-D DP |
| ≤ 10⁵ – 10⁶ | O(N log N) or O(N) | sorting, heap, two pointers, sliding window, hashing |
| ≥ 10⁹ (values, not items) | O(log N) or O(1) | binary search on the answer, maths |

C++ and Java fit roughly 10× more. The cheat sheet shows both columns once D5 lands. The numbers are labelled a rule of thumb, not a guarantee.

### 5.4 Step 1 change (answers the owner's question)

**Decision (recommended):** keep a speed check in Step 1, but ask only what a beginner *can* answer from the limits. Move the "exact target" to Step 3, after the trick.

- **Step 1, "Is the simple way fast enough?"** Show the brute force in one plain sentence and the biggest N. Ask: *"Checking every pair means about N × N steps. With N = 50,000, is that fast enough?"* Options: Yes / No / Not sure yet. The reveal: "50,000 × 50,000 = 2.5 billion steps ≈ 4 minutes in Python. The judge stops at ~2 s. So we need roughly N or N log N steps."
- The brute-force explanation is hidden until the learner answers (fixes A6).
- **Step 3, after the trick:** "What did the trick cost?" with time and space options. Space is asked only here.
- "Not sure yet" never blocks progress and never counts as a miss.

### 5.5 Deliverables

- New lesson **"Big-O without the maths"** (first lesson of the DSA track, before P1), with an interactive "double the input" counter that shows real step counts for the six shapes. It uses counted steps, not timers, so the numbers are exact and honest.
- Rewrite of the cheat sheet (`WorldCheatSheet.tsx` `CHEAT_CODES` and `ConstraintsCheatWidget.tsx` tiers) to § 5.1–5.3, with the Python-speed fix (A5).
- `constraint_quiz` rewritten on all 116 questions to the § 5.4 shape (data only; schema unchanged: prompt, options, answer, explanation).

## 6. D3 — Workspace flow fixes

| # | Change | Why |
| :--- | :--- | :--- |
| D3.1 | Step 1 speed check per § 5.4; brute-force text hidden until answered | A6 |
| D3.2 | **Wrong-answer trace banner:** on a failed run the trace opens on the first failing test with "Input · Expected · Your output" at the top. When the function returns, the return step is highlighted; on a crash, the crash line is. Trace tab label before any run: "Run your code to step through it". It stays locked before the first run: there is nothing to trace yet. | A7, owner point 8 |
| D3.3 | **Persistent "Next question →"** in the result bar after a pass (not only in the dialog), plus "Back to topic". On a fail: "Show next hint". | A8 |
| D3.4 | **Large tests and a "Correct, but too slow" verdict.** Each question gets 1–2 generated large tests (seeded generator in YAML, e.g. `gen: {kind: random_int_array, n: 50000, seed: 7}`), run after the small tests pass, with a per-language time limit. Output: "All small tests pass ✓, but 50,000 items took 9.8 s (limit 2 s). Your code does about N² steps." The trace never runs on large tests. | A2 |
| D3.5 | Building Blocks: each drill shows a one-line "Why this helps" (new optional `why` field) and the "Python you'll use here" chip (§ 4). | owner point 5, rule 7 |
| D3.6 | Hints stay 3 levels (nudge → approach → pseudocode). "Show next hint" also appears after a failed run. | owner point 8 |

## 7. D4 — Solutions: the ladder and many correct answers

**Any correct solution passes.** The harness compares outputs, not code (with `unordered` / `float` compare modes where the problem allows), so a different correct approach already passes. D4 adds what is *shown* after solving.

**Solutions tab** (unlocks after a pass, or by opt-in after 2 failed runs with a "this shows the answer" confirmation):

1. **Approaches: Brute → Better → Optimal** as tabs. Each shows code, time/space, a 2–5 sentence proof of the complexity in plain words, and "what changed" from the previous tier. Two tiers where no honest middle exists, with the reason.
2. **Language switch** (Python / Java / C++) on every approach, once D5 lands.
3. **Your solution vs ours:** the learner's passing code is shown next to the optimal one, with its measured complexity class from the large test (D3.4).
4. **Trade-offs** and **interviewer follow-ups** (3–5 with short answers).

**Schema (additive, `backend/app/content_schema.py` + question YAML):**

```yaml
solution:
  code: …                  # existing → Optimal tier (Python) if no ladder
  brute_force_code: …      # existing → Brute tier (Python)
  ladder:                  # NEW, optional until the pilot is approved
    - tier: brute          # brute | better | optimal
      code: {python: |, java: |, cpp: |}
      time: "O(n^2)"
      space: "O(1)"
      proof: >-            # 2–5 sentences, plain words
      changed: "—"
      tests: small         # small | all (brute may be too slow on large tests)
  tradeoffs: [ … ]
  followups: [{q: …, a: …}]
```

**Validator:** every tier in every language must pass the tests its `tests` field selects, and `optimal` must pass `all`, large tests included. Complexity proofs are human-reviewed; a machine can't verify them reliably.

**Pilot (10 problems), then STOP for owner review of every proof and follow-up:**

| # | Slug | Brute → Better → Optimal |
| :--- | :--- | :--- |
| 1 | `two-sum` | nested loops O(n²) → sort + two pointers O(n log n) → hash map O(n) |
| 2 | `product-of-array-except-self` | per-index product O(n²) → prefix & suffix arrays O(n)/O(n) → one output array O(n)/O(1) extra |
| 3 | `3sum` | triple loop O(n³) → hash per pair O(n²)/O(n) → sort + two pointers O(n²)/O(1) extra |
| 4 | `trapping-rain-water` | per-bar scan O(n²) → prefix/suffix max O(n)/O(n) → two pointers O(n)/O(1) |
| 5 | `longest-substring-without-repeating-characters` | all substrings O(n³) → per-start set O(n²) → sliding window O(n) |
| 6 | `daily-temperatures` | scan forward O(n²) → (two tiers, explained) → monotonic stack O(n) |
| 7 | `koko-eating-bananas` | try every speed O(n·max) → (two tiers) → binary search on answer O(n log max) |
| 8 | `kth-largest-element-in-an-array` | sort O(n log n) → min-heap of k O(n log k) → quickselect O(n) average |
| 9 | `coin-change` | plain recursion (exponential) → memoization → bottom-up table |
| 10 | `longest-increasing-subsequence` | all subsequences O(2ⁿ) → DP O(n²) → patience sorting O(n log n) |

## 8. D6 — Question bank: what's missing

**Today: 116 DSA questions** (Easy 29 · Medium 76 · Hard 11) across 12 worlds: Arrays & Hashing 11, Two Pointers 8, Sliding Window 8, Stack 8, Binary Search 10, Linked Lists 9, Trees 12, Heaps 7, Backtracking 8, Graphs 12, Greedy & Intervals 9, DP 14. Python-practical, OOP, backend and AI worlds exist separately (worlds 13–42).

Compared with the common Indian prep lists (Striver SDE sheet, NeetCode 150) and fresher-round reports, these are the gaps, in priority order. The LeetCode numbers are to be verified one by one when each problem is authored.

### 8.1 Warm-up world (new, before Arrays): fresher / service-company round

Asked in TCS, Infosys, Wipro, Accenture and Cognizant style rounds. Mostly not on LeetCode, so they're our own questions: **no LeetCode link** (internal numbers ≥ 9000).

Reverse a string · reverse a number · palindrome (string and number) · Fibonacci (loop and recursion) · factorial · prime check and Sieve of Eratosthenes · GCD/LCM · Armstrong number · sum of digits · count vowels / character frequency · first non-repeating character · second largest without sorting · remove duplicates keeping order · binary ↔ decimal · string compression (`aaabb` → `a3b2`) · reverse words in a sentence · matrix transpose / multiply · pattern printing (pyramid) · leap year.

Target: ~20 short questions with one drill each. Each links to the Python lesson it practises.

### 8.2 Gaps in core DSA (SDE-1 and above)

| Topic (new or extended world) | Problems to add (examples) |
| :--- | :--- |
| **Sorting** (extend W1 or new) | sort-an-array (merge sort, quick sort), insertion and selection sort (own questions), count inversions, merge-sorted-array |
| **Tries** (new) | implement-trie, design-add-and-search-words, word-search-ii |
| **Bit manipulation** (new) | single-number, number-of-1-bits, counting-bits, missing-number, reverse-bits, sum-of-two-integers |
| **Math & matrix** (new) | rotate-image, spiral-matrix, set-matrix-zeroes, pascals-triangle, pow(x, n), plus-one, happy-number |
| **Tree basics** (extend W7) | inorder / preorder / postorder traversal (recursive and iterative), kth-smallest-in-BST, construct tree from preorder + inorder, serialize / deserialize, insert / delete in BST |
| **Strings** (extend W1/W3) | longest-palindromic-substring, longest-common-prefix, string-to-integer (atoi), reverse-words-in-a-string, encode/decode strings, find-the-index-of-the-first-occurrence (KMP as a stretch) |
| **Arrays** (extend W1) | rotate-array, maximum-product-subarray, find-the-duplicate-number, set-mismatch (missing & repeating), longest subarray with sum k, leaders in an array (own) |
| **Linked lists** (extend W6) | add-two-numbers, palindrome-linked-list, intersection-of-two-linked-lists |
| **Stack & queue** (extend W4) | implement-queue-using-stacks, generate-parentheses, sliding-window-maximum (monotonic deque) |
| **Advanced graphs** (extend W10) | min-cost-to-connect-all-points (MST), redundant-connection (union-find), swim-in-rising-water, alien dictionary (own if premium) |
| **2-D DP** (extend W12) | longest-palindromic-subsequence, distinct-subsequences, interleaving-string, burst-balloons (Hard) |

Target: ~50–60 new problems over several batches. Each batch is authored, validated and reviewed one world at a time.

### 8.3 Role-based practical coding (cross-check with existing worlds 13–42)

- **Backend (SDE-1):** LRU cache ✓ (W6), rate limiter ✓ (W14, W20), idempotency ✓, JSON flatten ✓. To add: in-memory key-value store with TTL, retry with exponential backoff, base62 URL shortener encode/decode, log-file top-K (file + heap), k-way merge of sorted logs, a parking-lot machine-coding exercise (OOP world).
- **AI / ML engineer:** cosine similarity top-k (handle zero vectors), numerically stable softmax, k-means (empty-cluster edge case), kNN, scaled dot-product attention in NumPy, text chunking with overlap ✓ (W15), BM25 scoring, Jaccard near-duplicate detection. NumPy 2.5 is available in the runner's environment.
- These stay in their own worlds. D6 only fills gaps and fixes cross-links.

## 9. D5 — Java and C++

**Scope:** run and submit in Java and C++ with per-test results, compiler errors with line numbers, and stdout. **The step-by-step trace stays Python-only** (said plainly in the UI). Tracing compiled languages needs a debugger-based tracer (Python Tutor does it with a heavy custom backend and caps C++ at ~300 steps). That's not worth it here.

1. **Typed signatures.** Add a language-neutral type to every param and return value (`int`, `long`, `double`, `bool`, `string`, `char`, `int[]`, `int[][]`, `string[]`, `char[][]`, `List<List<int>>`, plus the existing `ListNode` / `TreeNode` / …). Data-only pass over 116 files; the validator checks that each test value fits its type.
2. **Starter code per language** generated from the typed signature (LeetCode-style `class Solution`), stored in YAML so it can be hand-tuned.
3. **Driver generation:** for each run, generate a Java/C++ `main` that builds the arguments as literals from the test JSON, calls the method, and prints JSON. The Python harness compares outputs the same way as today, so compare modes and large tests are reused.
4. **Running:** locally with `g++ -O2 -std=c++17` (installed) and a JDK 21 (**owner installs**), inside the same rlimit sandbox as Python. On the hosted site: self-hosted **Judge0 CE** (isolate sandbox, namespaces + cgroups) or **Piston**, chosen in that phase. Hosted runs stay off until then.
5. **Time limits per language** (Python gets more time, as LeetCode does). The "too slow" verdict (D3.4) uses each language's limit.
6. **UI:** the existing native `<select>` next to "Python 3" lists Python 3 / Java / C++. The choice is remembered per user. The beginner flow (Building Blocks drills) stays Python-only.
7. **Overflow lesson:** P10 and each question's notes flag `int` overflow in Java/C++ where it applies (sums of 10⁵ values up to 10⁹ need `long`).

## 10. D7 — Full review of all 116 questions (checklist)

Run world by world. Script checks first, then a human read. Each world is one commit.

- **Problem:** statement matches the LeetCode problem; examples and limits correct; LeetCode number and link correct (own questions get no LeetCode link).
- **Story:** labelled Illustrative unless it cites a public source; no invented company incident.
- **Step 1:** speed check rewritten per § 5.4; the numbers use the Python speed in § 5.3.
- **Building Blocks:** each drill teaches one move that the final solution uses; tests cover the edge case it names; "why this helps" line present.
- **Core Trick:** key insight correct and in plain words; pattern quiz has exactly one defensible answer; dry-run trace matches.
- **Write Code:** tests include the edge cases below plus 1–2 large tests; brute force present and correct.
- **Interview:** pitch script follows Clarify → Brute → Trigger → Optimal → Complexity; complexity claims correct; twist problem number and title correct.
- **Edge cases to look for:** empty input · one element · all equal · duplicates · negatives and zero · already sorted / reverse sorted · max-size input · integer overflow (Java/C++) · Python recursion depth on skewed trees or long lists · float comparison · problems that modify the input in place and return nothing · output order (needs `unordered` compare?).

## 11. D0 — Quick fixes (data only, first)

1. Add `brute_force_code` to `next-permutation`, `invert-binary-tree`, `word-search`, `clone-graph` (A3).
2. No LeetCode link for own questions (lc ≥ 9000), in the backend URL builder and every place that shows `#lc` (A4). This also fixes the fake links on non-DSA questions.
3. Replace "~10⁸ ops/s" with the measured Python figure wherever it appears in lessons, quizzes and cheat sheets (A5).
4. Story audit across 116 questions: named company plus a real public source → keep and add the link; no source → make it generic and Illustrative (A13).

## 12. Sources & fact-check list

| Claim | Source |
| :--- | :--- |
| Python ~10⁷ simple loop steps per second | Measured on this machine, 9 Dec 2026 (10⁷ × `s += i` = 1.18 s). Re-measure on the hosted runner |
| "Double the input" framing; nested loops multiply, sequential loops add, drop constants | [freeCodeCamp: coffee-break intro to time complexity](https://www.freecodecamp.org/news/a-coffee-break-introduction-to-time-complexity-of-algorithms-64df7dd8338e/), [Stanford CS106B Big-O guide](https://web.stanford.edu/class/archive/cs/cs106b/cs106b.1234/resources/bigo_guide.html) |
| Fresher rounds: arrays, strings, sorting, OOP, project walk-through; 10–20 line problems | [FACE Prep: Accenture & Wipro](https://faceprep.in/article/accenture-and-wipro-hot-interview-questions/), [InterviewBit: TCS](https://www.interviewbit.com/tcs-interview-questions), [Internshala: Python coding questions](https://internshala.com/blog/python-coding-interview-questions-and-answers/) (indicative, not official) |
| SDE-1 backend machine-coding rounds: parking lot, rate limiter, LRU | [Meesho SDE-1 LLD round](https://leetcode.com/discuss/post/6702200/meesho-sde-1-backend-lld-machine-coding-uo43b/), [workat.tech parking lot](https://workat.tech/machine-coding/practice/design-parking-lot-qm6hwq4wkhp8/index.html), [Flipkart group startup](https://leetcode.com/discuss/post/7960161/flipkart-group-startup-interview-experie-xbfu/) (self-reported) |
| ML coding rounds: k-means, kNN, stable softmax, cosine top-k | [PracHub ML coding](https://prachub.com/resources/machine-learning-coding-interview-questions-numpy-pandas-and-model-implementation), [Exponent ML coding intro](https://www.tryexponent.com/courses/ml-engineer/ml-coding/ml-coding-intro) |
| Python traps: mutable defaults, shallow vs deep copy, `is` vs `==` | [Toptal Python questions](https://www.toptal.com/python/interview-questions), [roadmap.sh Python](https://roadmap.sh/questions/python) |
| Striver SDE sheet is mostly LeetCode problems | [LeetCode discuss: Striver SDE sheet links](https://leetcode.com/discuss/study-guide/2084075/strivers-sde-sheet-list-leetcode-link) |
| Judge0 / Piston use the isolate sandbox (namespaces, cgroups) | [Judge0 repo](https://github.com/judge0/judge0), [self-hosted sandbox comparison](https://www.pistack.xyz/posts/self-hosted-code-execution-sandbox-judge0-piston-runtipi-guide-2026/) |
| Python Tutor traces Java and C++, caps C/C++ at ~300 steps | [pythontutor.com/llms.txt](https://pythontutor.com/llms.txt) |
| LeetCode stubs are `class Solution` per language; per-language environments | [LeetCode language environments](https://support.leetcode.com/hc/en-us/articles/360011833974-What-are-the-environments-for-the-programming-languages) |
| Quickselect average O(n), worst O(n²); patience sorting LIS O(n log n) | CLRS ch. 9; standard references |
| `list.insert(0, x)` O(n); `deque.appendleft` O(1); `dict`/`set` average O(1) | Python docs (`collections`), Python wiki "TimeComplexity" |

## 13. Owner decisions needed (STOP)

1. **Phase order** D0 → D1 → D2 → D3 → D4 → D5 → D6, with D7 alongside. Approve, or reorder?
2. **Step 1 speed check** per § 5.4: Step 1 asks only "is the simple way fast enough?", and the exact time/space target moves to Step 3. Approve?
3. **Python module**: the 12 lessons in § 4, folding in the existing 5 (IDs kept). Approve, or add/remove topics?
4. **Large tests + "Correct, but too slow"** verdict (D3.4). Approve?
5. **Java/C++**: run and submit only, trace stays Python-only; owner installs JDK 21 locally; hosted runner decided later. Approve?
6. **New questions**: Warm-up world (~20) first, then the § 8.2 gaps in the listed order. Approve the order?
7. **Solution ladder pilot** of 10 (§ 7), then review before the other 106. Keep the list, or swap in trees/graphs?

## Status (overnight run, 9 Dec 2026)

- [x] D0 quick fixes: brute force for 4 problems, no LeetCode link for own questions, honest Python speeds, generic company names (Cloudflare stories cite the public postmortem)
- [x] D1 Big-O: `speed_check` on all 116 DSA questions, Step 1 "Is the simple way fast enough?", the new "Big-O without the maths" lesson with the Double-N counter, rewritten cheat sheet
- [x] D2 Python for DSA: 8 new lessons + 5 renamed (14 in "Start here"), soft `practice` links ("Where you'll use this" on lessons, "Python you'll use" on Step 1). No new locks.
- [x] D3 (part): big generated test with "Correct, but too slow", estimated complexity (line counts at N/2N/4N/8N + `ast` hidden-scan check, labelled Estimated), `scale` on the 10 pilot problems, "Next question" after a pass, expected-vs-yours line above a failing trace
- [x] D3 rest: "Stuck? Open a hint" after a failed run (opens the hints on the Problem tab)
- [ ] D3: drill `why` field (skipped: needs authored text for every drill)
- [x] D4 ladder pilot: `ladder` schema (per-language `code`, Python only; `same_as` reuses the brute force or our solution), 2–3 rungs for the 10 pilot problems, validator runs every rung, Solutions tab (opens after a pass, or after 2 tries with a warning) with "Your solution (estimated) vs ours"
- [x] D6 Warm-up world (world 43, own numbers 9801–9820, no LeetCode link): 20 beginner classics, first in the DSA track
- [x] Rollout, world 1 (Arrays & Hashing): big test on 10 of 11 (next-permutation skipped: N ≤ 100 and an N! brute force), ladder on all 11. The "could be slower" warning now needs evidence from the big test
- [x] Rollout, world 2 (Two Pointers): big test and ladder on all 8 (sort-colors N ≤ 300 and valid-palindrome have linear brute forces, so their big test only confirms the estimate)
- [x] Rollout, world 3 (Sliding Window): big test and ladder on all 8
- [x] Rollout, world 4 (Stack): big test and ladder on all 8 (min-stack is the first design-class big test; methods of a design class now count as repeated work in the estimate)
- [x] Rollout, world 5 (Binary Search): big test and ladder on all 10 (inputs are small, so most linear brute forces pass; the estimate tells O(log N) from O(N))
- [x] Rollout, world 6 (Linked Lists): ladder on all 9, big test on 6 (merge, middle and remove-nth skipped: at most 100 nodes and linear brute forces). The runner's linked-list output cap went from 10,000 to 1,000,000 nodes (real cycles are still caught by the visited set)
- [x] Rollout, world 7 (Trees): ladder on all 12, big test on 9 (right-side-view, invert and same-tree skipped: at most 100 nodes). Big trees use a spine of at most 2,000 nodes plus a bushy part, because the runner's recursion limit is 5,000; so the O(N·H) brute forces still fit in time, and the estimate ("N to N²") is what tells them apart
- [x] Rollout, world 8 (Heaps): ladder on all 7, big test on 6 (last-stone-weight skipped: at most 30 stones). Sorting inside a loop (or a design method) now counts as hidden repeated work in the estimate
- [x] Rollout, world 9 (Backtracking): ladder on all 8, no big test. The inputs are tiny (n ≤ 16) and the work grows exponentially; the estimate only speaks in powers of N, so it would mislabel even our own solutions
- [x] Rollout, world 10 (Graphs): ladder on all 12, big test on 8 (clone-graph, flood-fill, rotting-oranges and network-delay skipped: tiny inputs, or a brute force that is already a standard algorithm). Grid makers keep islands small so recursive DFS stays under the recursion limit
- [x] Rollout, world 11 (Greedy & Intervals): ladder on all 9, big test on 8 (gas-station skipped: an input with a unique answer that is also slow for the brute force is hard to build honestly)
- [x] Rollout, world 12 (Dynamic Programming): ladder on all 14, big test on all 14. The exponential brute forces fail as too slow or, for long inputs, with Python's recursion limit
- [x] Rollout complete: ladder on all 116 original DSA problems, big test on 95. The full validator now takes over 10 minutes; run it in the background
- [x] D6 § 8.2 gaps, batch 1 (Sorting, in world 1 after bubble-sort): insertion-sort (own 9011), selection-sort (own 9012), merge-sorted-array (LC 88), sort-an-array (LC 912), count-inversions (own 9013). Full content: drills, ladder, three Illustrative stories; big test on sort-an-array and count-inversions only (N ≤ 1000 elsewhere)
- [x] D6 § 8.2 gaps, batch 2 (Tries, new world 44 after Trees on the map): implement-trie-prefix-tree (LC 208), design-add-and-search-words-data-structure (LC 211), word-search-ii (LC 212). Full content and big tests on all three
- [x] D6 § 8.2 gaps, batch 3 (Bit manipulation, new world 45 after Arrays & Hashing on the map): single-number (LC 136), number-of-1-bits (LC 191), counting-bits (LC 338), missing-number (LC 268), reverse-bits (LC 190), sum-of-two-integers (LC 371). Big test on single-number only (the rest are fixed 32-bit or small N)
- [x] D6 § 8.2 gaps, batch 4 (Math & matrix, new world 46 after Two Pointers on the map): rotate-image (LC 48), spiral-matrix (LC 54), set-matrix-zeroes (LC 73), pascals-triangle (LC 118), powx-n (LC 50), plus-one (LC 66), happy-number (LC 202). Big test on powx-n only (the rest have tiny limits)
- [x] D6 § 8.2 gaps, batch 5 (Tree basics, added to world 7 Trees): inorder (LC 94), preorder (LC 144) and postorder (LC 145) traversals with an explicit stack, kth-smallest-element-in-a-bst (LC 230), construct-binary-tree-from-preorder-and-inorder-traversal (LC 105), serialize-and-deserialize-binary-tree (LC 297, judged through a fixed `roundTrip`), insert-into-a-binary-search-tree (LC 701, as a new leaf), delete-node-in-a-bst (LC 450, in-order successor rule). No big tests (limits are small; the lesson is recursion depth)
- [x] D6 § 8.2 gaps, batch 6 (Strings): longest-common-prefix (LC 14), string-to-integer-atoi (LC 8), encode-and-decode-strings (own 9014; LC 271 is premium) in world 1; longest-palindromic-substring (LC 5), reverse-words-in-a-string (LC 151), find-the-index-of-the-first-occurrence-in-a-string (LC 28, KMP) in world 2. One drill each from here on. Big test on LC 28 only
- [x] D6 § 8.2 gaps, batch 7 (Arrays): set-mismatch (LC 645), longest-subarray-with-sum-k (own 9015; LC 325 is premium), leaders-in-an-array (own 9016) in world 1; rotate-array (LC 189) in world 2; find-the-duplicate-number (LC 287, Floyd) in world 6; maximum-product-subarray (LC 152) in world 12. Big tests on all but set-mismatch
- [x] D6 § 8.2 gaps, batch 8 (Linked lists, world 6): add-two-numbers (LC 2), palindrome-linked-list (LC 234), intersection-of-two-linked-lists (LC 160, judged through a fixed `check` that builds a shared tail). Big test on LC 160
- [x] D6 § 8.2 gaps, batch 9 (Stack & queue, world 4): implement-queue-using-stacks (LC 232, design), generate-parentheses (LC 22), sliding-window-maximum (LC 239, monotonic deque; big test)
- [x] D6 § 8.2 gaps, batch 10 (Advanced graphs, world 10): min-cost-to-connect-all-points (LC 1584, Prim; big test), redundant-connection (LC 684, union-find), swim-in-rising-water (LC 778, max-cost Dijkstra), alien-dictionary (own 9017; LC 269 is premium; smallest-letter-first rule so the answer is unique)
- [x] D6 § 8.2 gaps, batch 11 (2-D DP, world 12): longest-palindromic-subsequence (LC 516), distinct-subsequences (LC 115), interleaving-string (LC 97), burst-balloons (LC 312, interval DP). § 8.2 complete
- [ ] D5 Java/C++: deferred by the owner
