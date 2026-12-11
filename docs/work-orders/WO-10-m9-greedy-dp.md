# WO-10: M9 "Greedy and dynamic programming" (4 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m3-linear/` for shape. Never copy their words.
> Branch: `wo/10-m9-greedy-dp` **cut from `wo/09-m8-graphs`** once WO-09 passes its own acceptance (M9's first lesson builds on M8). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`). Use them exactly.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m9-greedy-dp/greedy.lesson.yaml` | **New** |
| 2 | `content/dsa/m9-greedy-dp/dp-line.lesson.yaml` | **New** |
| 3 | `content/dsa/m9-greedy-dp/dp-grid.lesson.yaml` | **New** |
| 4 | `content/dsa/m9-greedy-dp/knapsack.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude checked on 11 Dec 2026: every problem exists, and the Easy → Medium → Hard order holds); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, including the M3–M8 lesson folders.

## Rules that apply to all 4 lessons

- Plan rows: `content/dsa/plan.yaml`, module `dsa-m9`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly. None of these lessons has a legacy id.
- `tier: B`, `minutes: 5`. **Levels:** `greedy`, `dp-line` and `dp-grid` are `builder`; `knapsack` is `advanced`.
- Core reading **380–420 words** (validator range 300–480).
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`). Each figure must **run on its own** (validator D25).
- Every DP lesson names the same four parts, in plain words: the **state** (what `dp[i]` means), the **rule** (how `dp[i]` comes from smaller answers), the **base case**, and the **order** you fill the table in.
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** `greedy` (Important), `dp-line` and `dp-grid` (Core) → `signals: TODO(owner)` (the validator prints `INCOMPLETE`; that is expected). `knapsack` gets 3–5 written signals (suggestions are given).

## Lesson 1: `dsa-m9-greedy`

- **Hook (exact):** "You have cookies of different sizes and children who each need a cookie at least as big as their appetite. Which child should get which cookie so that the most children are happy?"
- **The one idea:** a greedy algorithm takes the choice that looks best right now and never undoes it. It is only correct when you can argue the choice never blocks the best answer (swap any other choice for it and the result is no worse). Greedy problems often start with a sort, so most cost O(N log N).
- **Idea figure** (`kind: code`, `lang: text`): appetites `[1, 2, 3]`, cookies `[1, 2]`, both sorted; the smallest cookie that fits goes to the smallest appetite: "2 children happy".
- **Analogy (fixed):** a shop cashier giving change with 1, 2, 5 and 10 rupee coins takes the biggest coin that fits each time, and it always uses the fewest coins. `breaks`: with an odd coin set such as 1, 3 and 4, biggest-first makes 6 as 4 + 1 + 1 (3 coins) while 3 + 3 uses 2. Greedy needs a reason, not a hunch.
- **Example figure** (`lang: python`): `happy(g, s)` that sorts both lists and walks the cookies with one index into the children; print `happy([1, 2, 3], [1, 2])` (prints 2); then a `greedy_coins` function and `print(greedy_coins([1, 3, 4], 6))` (prints 3).
- **Visual figure** (`kind: bars`, `unit: plain`): "Coins used to make 6 from coins 1, 3 and 4". Bars: `biggest coin first (greedy)` = 3, `best possible` = 2.
- **Predict 1 (exact):** "Appetites are `[1, 2, 3]` and cookies are `[1, 1]`. At most how many children can be happy?" Choices `0` / `1` / `2`; `answer: 1`. Reveal: a cookie of size 1 only satisfies the appetite of 1, and no child can take two cookies.
- **Predict 2 (exact):** "Making 6 from coins 1, 3 and 4, biggest coin first, how many coins does greedy use?" Choices `3` / `2` / `6`; `answer: 0`.
- **Checks:** (1) trap: using biggest-coin-first for Coin Change with any coin set; it can fail, so Coin Change needs dynamic programming (lesson 2). (2) task fit: "can you reach the last index if each number is your maximum jump?" → greedy: keep the furthest index reachable so far (vs trying every path with backtracking, vs sorting).
- **Practice note:** the plan includes `maximum-subarray`. Say in one sentence in `real_life.use` that Kadane's method is greedy: drop the running sum as soon as it goes below zero.
- **When not to use:** you cannot argue that the local choice is safe → dynamic programming.
- **Story (illustrative):** fest volunteers gave the biggest rooms to the first events that asked and ran out of space for the large events; sorting events by size and giving each the smallest room that fits seated every event.
- **Deck card:** "How do you know a greedy choice is safe?"
- **deeper:** the exchange argument; interval scheduling (sort by end time); why 1, 2, 5, 10 coins work with greedy and 1, 3, 4 do not.
- **resources:** `https://docs.python.org/3/howto/sorting.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Important pattern → `signals: TODO(owner)`.

## Lesson 2: `dsa-m9-dp-line`

- **Hook (exact):** "A staircase has 40 steps, and you climb 1 or 2 steps at a time. Plain recursion makes over 300 million calls to count the routes. What if you wrote down how many ways reach each step?"
- **The one idea:** dynamic programming (DP) stores the answer to each smaller case once and builds bigger answers from it. On a line: the **state** `dp[i]` is the answer for the first `i` steps; the **rule** builds it from `dp[i - 1]`, `dp[i - 2]` and so on; the **base case** fills `dp[0]` and `dp[1]`; the **order** is left to right. O(N) time, and often O(1) space with two variables.
- **Idea figure** (`kind: code`, `lang: text`): steps `0 1 2 3 4 5` over `dp = [1, 1, 2, 3, 5, 8]`, with "dp[i] = dp[i - 1] + dp[i - 2]".
- **Analogy (fixed):** filling a times-table chart row by row: each new entry uses one you have already written, so nothing is worked out twice. `breaks`: a times table has no choices; most DP rules pick the best of several smaller answers with `max` or `min`.
- **Example figure** (`lang: python`): `climb(n)` with a list of size `n + 1`, then House Robber with two variables (`prev`, `cur` and `max(cur, prev + x)`); print `climb(5)` (prints 8) and `rob([2, 7, 9, 3, 1])` (prints 12).
- **Visual figure** (`kind: bars`, `unit: plain`): "Function calls to count the ways up 30 steps". Bars: `plain recursion` = 2692537, `DP table` = 31. Caption: the table fills one entry for each step from 0 to 30.
- **Predict 1 (exact):** "House Robber: houses hold `[2, 7, 9, 3, 1]`, and you may not rob two houses next to each other. What is the most you can take?" Choices `11` / `12` / `10`; `answer: 1`. Reveal: 2 + 9 + 1 = 12.
- **Predict 2 (exact):** "`dp[0] = dp[1] = 1` and `dp[i] = dp[i - 1] + dp[i - 2]`. What is `dp[5]`?" Choices `8` / `5` / `13`; `answer: 0`.
- **Checks:** (1) trap: making the list `[0] * n` and then reading `dp[n]` → `IndexError`; the table needs `n + 1` entries. (2) task fit: "fewest coins to make an amount, with any coin set" → DP over amounts (vs biggest coin first, vs sorting).
- **When not to use:** the smaller cases do not repeat (each is used once) → plain recursion is enough.
- **Story (illustrative):** an exam-practice app recomputed "ways to score exactly N marks" from scratch whenever a student changed N; storing the answer for every mark made each change instant.
- **Deck card:** "What are the four parts of a DP solution?"
- **deeper:** top-down with `functools.cache` vs bottom-up tables; Longest Increasing Subsequence in O(N²) and with `bisect` in O(N log N); Word Break.
- **resources:** `https://docs.python.org/3/library/functools.html#functools.cache`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 3: `dsa-m9-dp-grid`

- **Hook (exact):** "A robot starts at the top-left of a 3 by 7 grid and can only move right or down. How many different paths reach the bottom-right corner, and can each cell's count come from its neighbours?"
- **The one idea:** some problems need two indexes, so the table is 2D. For grid paths, `dp[r][c] = dp[r - 1][c] + dp[r][c - 1]`, with the top row and left column all 1. For two strings, `dp[i][j]` is the answer for the first `i` letters of one and the first `j` of the other; Longest Common Subsequence adds 1 on a match and takes the `max` of the two neighbours otherwise. O(R × C) or O(M × N).
- **Idea figure** (`kind: code`, `lang: text`): the 3 × 7 table of path counts, rows `1 1 1 1 1 1 1`, `1 2 3 4 5 6 7`, `1 3 6 10 15 21 28`.
- **Analogy (fixed):** counting routes across a city grid by writing, at each crossing, the sum of the counts at the crossing above and the crossing to the left. `breaks`: real streets have one-way roads and closures; in the table a blocked cell is simply 0.
- **Example figure** (`lang: python`): `unique_paths(r, c)` built with `[[1] * c for _ in range(r)]`, then `lcs(a, b)`; print `unique_paths(3, 7)` (prints 28) and `lcs("abcde", "ace")` (prints 3).
- **Visual figure** (`kind: bars`, `unit: plain`): "Work to count the paths across an 18 × 18 grid". Bars: `walk every path` = 2333606220, `fill the table` = 324. Caption: there are 2,333,606,220 paths, but the table has only 18 × 18 cells.
- **Predict 1:** how many right-or-down paths cross a 3 × 3 grid (choices 4 / 6 / 9; answer 6).
- **Predict 2 (exact):** "What is the length of the Longest Common Subsequence of `\"abcde\"` and `\"ace\"`?" Choices `3` / `2` / `5`; `answer: 0`. Reveal: `a`, `c` and `e` appear in both, in order.
- **Checks:** (1) trap: `[[0] * 3] * 2` makes two references to **one** row, so changing `g[0][0]` also changes `g[1][0]` (prints `[[1, 0, 0], [1, 0, 0]]`); build rows with a list comprehension. (2) task fit: "fewest edits to turn one word into another" (Edit Distance) → a 2D table over prefixes of both words (vs greedy, vs sorting the letters).
- **When not to use:** moves can go in any direction and loop back → BFS or Dijkstra, because there is no safe filling order.
- **Story (illustrative):** a spell-check feature compared each typed word with thousands of dictionary words by trying edits one by one; filling a small edit-distance table per word made it fast.
- **Deck card:** "How do you set up a 2D DP table for two strings?"
- **deeper:** keeping only the previous row to save memory; Interleaving String and Distinct Subsequences; obstacles in Unique Paths II.
- **resources:** `https://docs.python.org/3/faq/programming.html#how-do-i-create-a-multidimensional-list`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 4: `dsa-m9-knapsack`

- **Hook (exact):** "A trekking bag holds 7 kilograms, and each item has a weight and a value. Trying every set of items doubles the work with each new item. How can one table of capacities decide each item once?"
- **The one idea:** the **state** `dp[c]` is the best value that fits in capacity `c`. For each item, every capacity either skips it (`dp[c]`) or takes it (`dp[c - w] + v`). In **0/1 knapsack** each item is used at most once, so loop the capacity **downward**; for unlimited copies (unbounded, like Coin Change II), loop **upward**. O(N × C) time, O(C) space. Partition Equal Subset Sum is "can I fill exactly half the total?".
- **Idea figure** (`kind: code`, `lang: text`): items `(weight, value)` = `(1, 1) (3, 4) (4, 5) (5, 7)`, capacity 7: "best = 9, from the items weighing 3 and 4".
- **Analogy (fixed):** packing the trekking bag: for each item you ask "is the best bag with it better than the best bag without it?" for every size of bag. `breaks`: a real packer could cut a loaf in half; in 0/1 knapsack each item is whole: take it or leave it (if items can be split, a greedy pick by value per kilogram works).
- **Example figure** (`lang: python`): `knapsack(items, cap)` with `dp = [0] * (cap + 1)` and the downward loop; print `knapsack([(1, 1), (3, 4), (4, 5), (5, 7)], 7)` (prints 9); then `can_partition` with a set of reachable sums; print `can_partition([1, 5, 11, 5])` (prints `True`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Choices checked for 30 items and a capacity of 100". Bars: `every set of items` = 1073741824, `knapsack table` = 3030. Caption: 2^30 sets, against 30 items × 101 capacities.
- **Predict 1 (exact):** "One item weighs 3 and is worth 4; the capacity is 7. Looping capacity **upward** (the wrong way for 0/1), what does `dp[7]` become?" Choices `4` / `8` / `12`; `answer: 1`. Reveal: the upward loop reuses the item: `dp[6] = dp[3] + 4 = 8`, so the single item is counted twice; the downward loop gives 4.
- **Predict 2 (exact):** "Can `[1, 2, 5]` be split into two groups with equal sums?" Choices `Yes` / `No` / `Only with 3 groups`; `answer: 1`. Reveal: the total is 8, so each half needs 4, and no subset of 1, 2 and 5 adds up to 4.
- **Checks:** (1) trap: the 0/1 knapsack loop running capacity upward uses an item more than once. (2) task fit: "count the ways to make an amount with unlimited coins" (Coin Change II) → knapsack with the upward loop (vs biggest coin first, vs backtracking that lists every way).
- **When not to use:** items can be split into fractions → greedy by value per kilogram; capacity is huge (billions) → the table is too large.
- **Story (illustrative):** a college club's budget tool tried every combination of 25 event proposals to fit a fixed budget and froze; a knapsack table over budget amounts answered at once.
- **Deck card:** "What changes in the code between 0/1 and unbounded knapsack, and why?"
- **deeper:** Target Sum as a subset-sum count; the 2D table version and why the 1D version must loop downward; pseudo-polynomial time.
- **resources:** `https://wiki.python.org/moin/TimeComplexity`, `https://docs.python.org/3/tutorial/datastructures.html#sets`.
- **Signals (write 3–5):** for example "a capacity or budget with take-or-leave items", "split into two equal sums", "assign + or − to each number to hit a target", "count the ways to make an amount with coins".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m9-greedy-dp
```
Must end with `4 checked · 0 failed · 3 incomplete (TODO(owner) signals)`. The only complete lesson must be `dsa-m9-knapsack`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-10 wo/10-m9-greedy-dp --base wo/09-m8-graphs
```
Must end with `0 failed`.

Also: run every Python snippet in the 4 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline wo/09-m8-graphs..wo/10-m9-greedy-dp`. Nothing else.
