# WO-11: M10 "Extras" (2 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m3-linear/` for shape. Never copy their words.
> Branch: `wo/11-m10-extras` **cut from `wo/10-m9-greedy-dp`** once WO-10 passes its own acceptance (M10's first lesson builds on M9). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`, Python 3.14.4). Use them exactly.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m10-extras/bits.lesson.yaml` | **New** |
| 2 | `content/dsa/m10-extras/math-matrix.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude checked on 11 Dec 2026: every problem exists, and the Easy → Medium → Hard order holds); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, including the M3–M9 lesson folders.

## Rules that apply to both lessons

- Plan rows: `content/dsa/plan.yaml`, module `dsa-m10`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly. Neither lesson has a legacy id.
- `tier: B`, `minutes: 5`. **Levels:** `dsa-m10-bits` is `advanced`; `dsa-m10-math-matrix` is `builder`.
- Core reading **380–420 words** (validator range 300–480). Every paragraph has at most 3 sentences (D01), including the hook.
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`). Each figure must **run on its own** (validator D25).
- No banned words (D19): "simply", "basically", "obviously", "of course", em-dashes and the rest of `BANNED` in `scripts/validate_dsa.py`.
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** neither lesson is a Core or Important pattern, so both get 3–5 written signals (suggestions are given). Expect no `INCOMPLETE`.

## Lesson 1: `dsa-m10-bits`

- **Hook (exact):** "Every number in a list appears twice except one. You could count them all in a dictionary. How can a single running number, with no extra memory, reveal the odd one out?"
- **The one idea:** a whole number is stored as bits (0s and 1s); `bin(13)` shows `0b1101`. The operators work bit by bit: `&` (both 1), `|` (either 1), `^` XOR (exactly one is 1), `<<` and `>>` (shift left or right). Two facts do most of the work: `x ^ x == 0` and `x ^ 0 == x`, so XOR-ing every number cancels the pairs; and `n & (n - 1)` clears the lowest 1 bit.
- **Idea figure** (`kind: code`, `lang: text`): `5 = 101`, `3 = 011`, `5 ^ 3 = 110 = 6`, with "XOR keeps the bits that differ".
- **Analogy (fixed):** a row of light switches: flipping the same switch twice leaves it as it was, which is what XOR does to a repeated number. `breaks`: you flip real switches one at a time; XOR flips every bit of the number in one step.
- **Example figure** (`lang: python`): `single_number(nums)` with `ans = 0` and `ans ^= x` in a loop; print it for `[4, 1, 2, 1, 2]` (prints 4); then count the 1 bits of 13 with `while n: n &= n - 1` (prints 3) and `print((13).bit_count())` (prints 3).
- **Visual figure** (`kind: bars`, `unit: plain`): "Extra memory to find the single number among 1,000,001 numbers". Bars: `dict of counts (entries)` = 500001, `XOR (variables)` = 1.
- **Predict 1 (exact):** "What does `print(5 ^ 3)` show?" Choices `6` / `8` / `2`; `answer: 0`. Reveal: `101 ^ 011 = 110`, which is 6.
- **Predict 2 (exact):** "What does `print(12 & 11)` show?" Choices `4` / `8` / `11`; `answer: 1`. Reveal: `1100 & 1011 = 1000`, which is 8; this is `n & (n - 1)` for n = 12, so the lowest 1 bit is gone.
- **Checks:** (1) trap: `^` is XOR, not "to the power": `2 ^ 3` is 1; powers use `**`. (2) task fit: "count the 1 bits of every number from 0 to n" → reuse earlier answers with `bits[i] = bits[i >> 1] + (i & 1)` (for n = 5 that gives `[0, 1, 1, 2, 1, 2]`) (vs calling `bin(i).count("1")` for each, vs sorting).
- **When not to use:** a set or dict states the idea more clearly and speed is fine → readable code wins over bit tricks.
- **Story (illustrative):** a hostel attendance tool stored 30 yes/no flags per student as a list of booleans; packing the flags into the bits of one integer made each record far smaller and the "who was present on both days" check a single `&`.
- **Deck card:** "Why does XOR-ing all the numbers find the one that appears once?"
- **deeper:** `~5` is `-6` in Python (unbounded integers act like two's complement); masks such as `1 << k`; `int.bit_count()` needs Python 3.10 or later.
- **resources:** `https://docs.python.org/3/library/stdtypes.html#bitwise-operations-on-integer-types`, `https://docs.python.org/3/library/stdtypes.html#int.bit_count`.
- **Signals (write 3–5):** for example "every element appears twice except one", "count the 1 bits", "powers of two", "add or compare numbers without arithmetic operators", "constant extra memory with only numbers".

## Lesson 2: `dsa-m10-math-matrix`

- **Hook (exact):** "Rotating a photo by 90 degrees moves every pixel to a new row and column. Copying into a second grid is easy but doubles the memory. Can two simple flips rotate it in place instead?"
- **The one idea:** two small toolkits. **Digits:** `n % 10` is the last digit and `n // 10` drops it, so a loop reads a number digit by digit. **Grids:** `grid[r][c]` is row `r`, column `c`; `len(grid)` is the row count and `len(grid[0])` the column count. A clockwise rotation of a square grid is a **transpose** (swap `grid[r][c]` with `grid[c][r]`) followed by reversing each row, O(N²) time and O(1) extra memory.
- **Idea figure** (`kind: code`, `lang: text`): `[[1, 2, 3], [4, 5, 6], [7, 8, 9]]` → transpose → reverse each row → `[[7, 4, 1], [8, 5, 2], [9, 6, 3]]`.
- **Analogy (fixed):** turning a printed photo: flip it over its diagonal, then mirror it left to right. `breaks`: a paper flip happens once; in code the transpose must swap only the cells above the diagonal, or every pair is swapped twice and nothing changes.
- **Example figure** (`lang: python`): a digit loop on `4321` that collects `[1, 2, 3, 4]`; then `rotate(m)` with the transpose loop `for c in range(r + 1, n)` and `row.reverse()`; print the rotated 3 × 3 grid above.
- **Visual figure** (`kind: bars`, `unit: plain`): "Extra cells to rotate a 1,000 × 1,000 image". Bars: `copy into a new grid` = 1000000, `two flips in place (one temporary value)` = 1.
- **Predict 1 (exact):** "Rotate `[[1, 2], [3, 4]]` 90 degrees clockwise. What is the result?" Choices `[[3, 1], [4, 2]]` / `[[2, 4], [1, 3]]` / `[[4, 3], [2, 1]]`; `answer: 0`.
- **Predict 2 (exact):** "`n = 4321`. What does `print(n % 10, n // 10)` show?" Choices `4 321` / `1 432` / `1 432.1`; `answer: 1`.
- **Checks:** (1) trap: a transpose that loops over **every** `(r, c)` swaps each pair twice, so `[[1, 2], [3, 4]]` comes back unchanged; start `c` at `r + 1`. (2) task fit: "is 19 a happy number (repeat: sum of the squares of the digits, until 1 or a loop)?" → a digit loop plus a set of numbers already seen (vs recursion with no stop, vs sorting digits). Facts: 19 is happy, 2 is not.
- **When not to use:** outside interviews, a tested library function is safer than hand-written grid code.
- **Story (illustrative):** a class photo app rotated uploads by copying each one into a new grid, which doubled memory for large photos; rotating in place kept memory flat.
- **Deck card:** "How do you rotate an N by N matrix in place?"
- **deeper:** `divmod(n, 10)`; spiral order with four shrinking boundaries; Set Matrix Zeroes using the first row and column as markers; Pascal's triangle row by row.
- **resources:** `https://docs.python.org/3/library/functions.html#divmod`, `https://docs.python.org/3/tutorial/datastructures.html#nested-list-comprehensions`.
- **Signals (write 3–5):** for example "digits of a number", "rotate, transpose or spiral a matrix", "a grid read by row and column", "repeat a step until 1 or a loop".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m10-extras
```
Must end with `2 checked · 0 failed · 0 incomplete (TODO(owner) signals)`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-11 wo/11-m10-extras --base wo/10-m9-greedy-dp
```
Must end with `0 failed`.

Also: run every Python snippet in the 2 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline wo/10-m9-greedy-dp..wo/11-m10-extras`. Nothing else.
