# WO-07: M5 "Recursion" + M6 "Backtracking" (4 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m3-linear/` (and `content/dsa/m4-linear-patterns/` once WO-06 is merged) for shape. Never copy their words.
> Branch: `wo/07-m5-m6-recursion` from `feat/dsa-concept-first`. Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`). Use them exactly.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m5-recursion/recursion.lesson.yaml` | **New** |
| 2 | `content/dsa/m5-recursion/think-recursively.lesson.yaml` | **New** |
| 3 | `content/dsa/m6-backtracking/backtracking.lesson.yaml` | **New** |
| 4 | `content/dsa/m6-backtracking/constraint-search.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude checked on 11 Dec 2026: every problem exists, and the Easy → Medium → Hard order holds); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, including `content/dsa/m3-linear/` and `content/dsa/m4-linear-patterns/`.

## Rules that apply to all 4 lessons

- Plan rows: `content/dsa/plan.yaml`, modules `dsa-m5` and `dsa-m6`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly. `dsa-m5-recursion` claims the legacy id `py-dsa-recursion`; the other three have none.
- `tier: B`, `minutes: 5`. **Levels:** `dsa-m5-recursion` and `dsa-m5-think-recursively` are `beginner`; `dsa-m6-backtracking` is `builder`; `dsa-m6-constraint-search` is `advanced`.
- Core reading **380–420 words** (validator range 300–480).
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`). Each figure must **run on its own** (validator D25): define `ListNode` or anything else it uses inside the figure.
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** only `dsa-m6-backtracking` is a Core pattern lesson → `signals: TODO(owner)` (the validator prints `INCOMPLETE`; that is expected). The other 3 get 3–5 written signals (suggestions are given).

## Lesson 1: `dsa-m5-recursion`

- **Hook (exact):** "You are deep in a cinema queue and want your position, but cannot see the front. You ask the person ahead, who asks the person ahead of them. How does the answer travel back to you?"
- **The one idea:** a recursive function calls itself on a smaller input and stops at a **base case**. Each call waits on the **call stack** (a pile of unfinished calls) until the smaller call returns, then finishes its own step. N nested calls hold N frames, so depth costs O(N) memory. Python stops at about 1,000 nested calls by default (`sys.getrecursionlimit()` returns 1000).
- **Idea figure** (`kind: code`, `lang: text`): `factorial(4)` → `4 * factorial(3)` → `3 * factorial(2)` → `2 * factorial(1)` → `1`, then the answers coming back: `1, 2, 6, 24`.
- **Analogy (fixed):** the cinema queue: each person asks the one ahead, waits, then adds 1 to the answer they get back. `breaks`: a real queue can be any length; Python refuses to go deeper than about 1,000 calls and raises `RecursionError`.
- **Example figure** (`lang: python`): `factorial(n)` with `if n <= 1: return 1` and `return n * factorial(n - 1)`; `print(factorial(5))` (prints 120); then `import sys` and `print(sys.getrecursionlimit())` (prints 1000).
- **Visual figure** (`kind: bars`, `unit: plain`): "Calls made to work out fib(25)". Bars: `plain recursion` = 242785, `with a cache` = 49. Caption: the plain version solves the same smaller cases again and again; the cache (a dict of answers already found) is a preview of dynamic programming in M9.
- **Predict 1:** about how many calls plain recursion makes for `fib(25)` (choices about 25 / about 240,000 / about 600; answer about 240,000). Reveal: 242,785 calls, because `fib(n)` calls both `fib(n - 1)` and `fib(n - 2)`.
- **Predict 2 (exact):** "`def f(n):` / `if n == 0: return 0` / `return n + f(n - 1)`. What does `print(f(4))` show?" (Show the function as a small code block in the question.) Choices `4` / `10` / `24`; `answer: 1`. Reveal: 4 + 3 + 2 + 1 + 0 = 10.
- **Checks:** (1) trap: what happens when the base case is missing or never reached → `RecursionError: maximum recursion depth exceeded`. (2) task fit: "add up the size of a folder that holds folders, nested to an unknown depth" → recursion (vs one `for` loop, vs sorting).
- **When not to use:** a plain walk over a long list (say 100,000 items) → a loop; Python has no tail-call optimisation, so deep recursion hits the limit.
- **Story (illustrative):** a college notes app showed folder sizes with a loop that only looked one level down, so nested folders showed as empty; a function that called itself on each sub-folder counted everything.
- **Deck card:** "What happens on the call stack when a recursive function runs?"
- **deeper:** why raising `sys.setrecursionlimit` is risky (a real stack overflow can crash Python); turning recursion into a loop with your own stack; `functools.cache`.
- **resources:** `https://docs.python.org/3/library/sys.html#sys.getrecursionlimit`, `https://docs.python.org/3/library/functools.html#functools.cache`.
- **Signals (write 3–5):** for example "the structure holds smaller copies of itself (folders, trees)", "the answer for n is built from the answer for n − 1", "nesting of unknown depth", "the problem defines f(n) using f(n − 1)".

## Lesson 2: `dsa-m5-think-recursively`

- **Hook (exact):** "Reversing a 1,000-node linked list by hand feels like juggling a thousand pointers. What if you could assume the rest of the list is already reversed and only fix the first node?"
- **The one idea:** write recursion in three steps and never trace every call. (1) Base case: the smallest input, answered directly. (2) Trust: assume the call on the smaller input already returns the right answer. (3) Step: write only the code that turns the smaller answer into the full one. Test it on inputs of size 0, 1 and 2.
- **Idea figure** (`kind: code`, `lang: text`): `reverse(1 -> 2 -> 3)`: trust `reverse(2 -> 3)` to give `3 -> 2`; then put `1` after `2`: `3 -> 2 -> 1`.
- **Analogy (fixed):** a team captain who hands "the rest of the job" to a teammate, trusts it comes back done, and only does their own part. `breaks`: a captain can check a teammate's work afterwards; in code the trust only holds if the base case and the step are both right, so you check those two, not every call.
- **Example figure** (`lang: python`): fast power: `power(x, n)` with `if n == 0: return 1`, `half = power(x, n // 2)`, return `half * half`, times `x` when `n` is odd; `print(power(2, 10))` (prints 1024).
- **Visual figure** (`kind: bars`, `unit: plain`): "Multiplications to work out x to the power 1,000,000". Bars: `multiply x again and again` = 999999, `halve n each call` = 27.
- **Predict 1:** about how many multiplications halving needs for n = 1,000,000 (choices about 27 / about 1,000 / about 500,000; answer about 27). Reveal: 20 squarings plus one extra multiply for each odd step, 27 in all.
- **Predict 2 (exact):** "`def total(nums):` / `if not nums: return 0` / `return nums[0] + total(nums[1:])`. What does `print(total([2, 4, 6]))` show?" Choices `12` / `6` / `2`; `answer: 0`.
- **Checks:** (1) trap: why `total(nums[1:])` is slow on long lists (each slice copies the rest of the list, so 1,000 items copy 499,500 items in all) → pass an index instead of a slice. (2) task fit: "are two binary trees identical?" → same root value, then trust the calls on the left pair and the right pair (vs comparing lengths, vs sorting the values).
- **When not to use:** the smaller calls repeat the same work many times (like `fib`) → add a cache, or use dynamic programming (M9).
- **Story (illustrative):** a student debugging a recursive tree printer traced every call on paper for an hour; checking only the base case and one step found the missing `return` in minutes.
- **Deck card:** "How do you write a recursive function without tracing every call?"
- **deeper:** the link to proof by induction; why `nums[1:]` is O(N); passing an index or using a helper function.
- **resources:** `https://docs.python.org/3/tutorial/controlflow.html#defining-functions`, `https://wiki.python.org/moin/TimeComplexity`.
- **Signals (write 3–5):** for example "the whole answer combines answers for smaller parts", "linked lists or trees where each part is a smaller instance", "halving n (powers, exponents)", "compare two structures piece by piece".

## Lesson 3: `dsa-m6-backtracking`

- **Hook (exact):** "A pizza shop offers 4 toppings and you want to list every possible pizza, from plain to fully loaded. How do you list all 16 without missing or repeating one?"
- **The one idea:** build an answer one choice at a time. At each step: **choose** (add an item to `path`), **explore** (recurse), **un-choose** (remove it with `path.pop()`). Save a copy (`path[:]`) whenever a full answer is reached. N items have 2^N subsets and N! orderings, so this is only for small N.
- **Idea figure** (`kind: code`, `lang: text`): the choice tree for `[1, 2]`: "take 1?" yes / no → "take 2?" yes / no → leaves `[1, 2]`, `[1]`, `[2]`, `[]`.
- **Analogy (fixed):** walking a hedge maze with chalk: mark each turn as you enter, rub the mark off as you walk back to the last junction, then try the next path. `breaks`: in a maze you only find exits by walking; backtracking can also stop early when a rule already fails (the next lesson).
- **Example figure** (`lang: python`): subsets of `[1, 2, 3]` with `res`, `path` and a helper `bt(i)`: at the end save `path[:]`; else take `nums[i]`, recurse, `path.pop()`, then recurse without it. `print(len(res))` (prints 8).
- **Visual figure** (`kind: bars`, `unit: plain`): "How many answers a full search lists for 10 items". Bars: `subsets` = 1024, `orderings` = 3628800. Caption: this is why backtracking is used on small inputs.
- **Predict 1:** how many subsets 10 items have (choices 100 / 1,024 / 3,628,800; answer 1,024).
- **Predict 2 (exact):** "The subsets code saves `res.append(path)` instead of `res.append(path[:])`. What does it print for `[1, 2]`?" Choices `[[1, 2], [1], [2], []]` / `[[1, 2]]` / `[[], [], [], []]`; `answer: 2`. Reveal: all four entries are the same list object, which is empty after the last `pop()`.
- **Checks:** (1) trap: forgetting `path.pop()` after the recursive call → later answers still hold earlier choices. (2) task fit: "list every way to make 7 from coins 2, 3 and 5" → backtracking (vs a greedy pick of the biggest coin, vs sorting). If only the **number** of ways were asked, dynamic programming would be faster.
- **When not to use:** only a count or a best value is needed → dynamic programming (M9) is usually far faster.
- **Story (illustrative):** a fest committee listed every 3-judge panel from 12 judges with three nested loops, then needed 4-judge panels and wrote a fourth loop; one backtracking function handled any panel size.
- **Deck card:** "What are the three steps of backtracking, and why do you undo each choice?"
- **deeper:** `itertools.combinations` and `itertools.permutations`; why subsets cost O(N · 2^N); pruning (next lesson).
- **resources:** `https://docs.python.org/3/library/itertools.html#itertools.combinations`, `https://docs.python.org/3/library/itertools.html#itertools.permutations`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 4: `dsa-m6-constraint-search`

- **Hook (exact):** "Placing 8 queens on a chessboard so that none attack each other, you could try every board. Why does checking each queen the moment you place it save almost all the work?"
- **The one idea:** backtracking that checks the rules **before** each choice, so a dead end is dropped at once (pruning). For N-Queens, place one queen per row and keep three sets: used columns, used `r - c` diagonals and used `r + c` diagonals. Each check is O(1). On grids, mark a cell as used before you step in and unmark it on the way back.
- **Idea figure** (`kind: code`, `lang: text`): a 4×4 board, row by row, showing one placement rejected because its `r - c` is already used.
- **Analogy (fixed):** filling a sudoku in pencil: you erase a digit the moment it clashes with its row, column or box, instead of finishing the grid first. `breaks`: good sudoku players also deduce digits; plain backtracking only guesses and checks.
- **Example figure** (`lang: python`): count N-Queens solutions with `cols`, `d1`, `d2` sets and a `place(r)` helper; `print(count(4), count(8))` (prints `2 92`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Work to solve 8 queens". Bars: `every board with one queen per row` = 16777216, `squares tried with checks` = 15720. Caption: the second number counts every square the search tests, including rejected ones.
- **Predict 1:** how many solutions the 4-queens puzzle has (choices 0 / 2 / 4; answer 2).
- **Predict 2 (exact):** "Two queens sit at (row 0, column 1) and (row 2, column 3). Using `r - c` and `r + c`, do they attack?" Choices `Yes: same r - c` / `No: different rows and columns` / `Yes: same r + c`; `answer: 0`. Reveal: 0 − 1 = −1 and 2 − 3 = −1, so they share a diagonal; `r + c` gives 1 and 5.
- **Checks:** (1) trap: in Word Search, not marking a cell as used lets the path reuse it, so "ABA" is "found" with one A used twice. (2) task fit: "fill a 9×9 sudoku" → backtracking with a clash check at each cell (vs a greedy fill that never undoes, vs sorting).
- **When not to use:** a formula, greedy rule or dynamic programming already gives the answer (for example, counting paths in a grid).
- **Story (illustrative):** a college timetable tool tried every assignment of 30 lectures to slots and never finished; checking room and teacher clashes at each placement let it finish quickly.
- **Deck card:** "How does pruning make backtracking practical?"
- **deeper:** bitmasks for the queen sets; why Word Search II adds a trie (M7); worst cases stay exponential.
- **resources:** `https://docs.python.org/3/tutorial/datastructures.html#sets`, `https://wiki.python.org/moin/TimeComplexity`.
- **Signals (write 3–5):** for example "place items so that no two clash", "a grid path that may not reuse a cell", "every valid arrangement under rules", "sudoku, N-Queens or a word on a board".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m5-recursion content/dsa/m6-backtracking
```
Must end with `4 checked · 0 failed · 1 incomplete (TODO(owner) signals)`. The only incomplete lesson must be `dsa-m6-backtracking`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-07 wo/07-m5-m6-recursion
```
Must end with `0 failed`.

Also: run every Python snippet in the 4 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline feat/dsa-concept-first..wo/07-m5-m6-recursion`. Nothing else.
