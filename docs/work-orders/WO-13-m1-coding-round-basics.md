# WO-13: M1 "Coding-round basics" (3 lessons) + 6 star-pattern problems

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m0-start-here/` for shape. Never copy their words.
> Branch: `wo/13-m1-basics` from `feat/dsa-concept-first` **after WO-14a is merged** (WO-14a changes `plan.yaml` and `prep_sets/dsa.yaml`; starting after it avoids conflicts). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, row and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`, Python 3.14.4). Use them exactly.

M1 is the module for first-round campus tests: printing patterns, number programs and string programs. It is a side branch: its first lesson needs `dsa-m0-references`, and no other lesson needs an M1 lesson.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/questions/43-warm-up/pyramid-pattern.yaml` | **New** problem |
| 2 | `content/questions/43-warm-up/inverted-pyramid-pattern.yaml` | **New** problem |
| 3 | `content/questions/43-warm-up/diamond-pattern.yaml` | **New** problem |
| 4 | `content/questions/43-warm-up/floyds-triangle.yaml` | **New** problem |
| 5 | `content/questions/43-warm-up/number-pyramid.yaml` | **New** problem |
| 6 | `content/questions/43-warm-up/hollow-square-pattern.yaml` | **New** problem |
| 7 | `content/curriculum.json` | Add the 6 problems to world 43 only (after `right-triangle-pattern`). Nothing else. |
| 8 | `content/patterns/dsa.yaml` | Add the 6 slugs under `problems:` as `pattern: building-blocks`, `also: []`, in alphabetical place. Nothing else. |
| 9 | `content/dsa/plan.yaml` | Two `asked` lists only (see "Plan changes"). |
| 10 | `content/dsa/m1-coding-round-basics/pattern-printing.lesson.yaml` | **New** lesson |
| 11 | `content/dsa/m1-coding-round-basics/number-programs.lesson.yaml` | **New** lesson |
| 12 | `content/dsa/m1-coding-round-basics/string-programs.lesson.yaml` | **New** lesson |

Commits, in this order: (1) one commit for rows 1–8, the 6 problems; (2) one for row 9; (3) one per lesson. `Work-Order: WO-13` trailer on each.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml`: Claude adds M1 to it after review (owner decision 11 Dec 2026: per-module switch).
- `content/prep_sets/`, `content/learning_paths.yaml`, every other `content/questions/` file, every other `content/dsa/` folder.

## Part 1: the 6 problems

Copy the shape of `content/questions/43-warm-up/right-triangle-pattern.yaml` (same keys, same style). Every problem:

- returns `List[str]`, one string per row, **no trailing spaces** on any row (say so in the statement: "Rows have no trailing spaces");
- `difficulty: Easy`, `visualizer: array_pointer`, `patterns: ['loops']` in `curriculum.json`, `world_id: 43`;
- `lc` numbers are this app's own ids for non-LeetCode problems: use 9821–9826 in the table order. Do not claim a LeetCode number anywhere;
- at least 5 tests including `n = 1` and the largest `n`; the reference solution and the brute force (character by character) must pass all of them;
- a `constraint_quiz`, `speed_check`, `pattern_quiz`, 3 hints (the third is the one-line answer), `pitch_script`, and a `twist` pointing to `lc: 118` Pascal's Triangle **only** where it fits (Floyd's triangle, number pyramid); otherwise to another problem in world 43.

| lc | Slug | Title | Function | n range | Exact rows Claude ran |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 9821 | `pyramid-pattern` | Star Pyramid | `pyramidPattern(n)` | 1–50 | n = 3: `"  *"`, `" ***"`, `"*****"` |
| 9822 | `inverted-pyramid-pattern` | Inverted Star Pyramid | `invertedPyramid(n)` | 1–50 | n = 3: `"*****"`, `" ***"`, `"  *"` |
| 9823 | `diamond-pattern` | Star Diamond | `diamondPattern(n)` | 1–50 | n = 3: `"  *"`, `" ***"`, `"*****"`, `" ***"`, `"  *"` (2n − 1 rows; n = 50 gives 99 rows) |
| 9824 | `floyds-triangle` | Floyd's Triangle | `floydsTriangle(n)` | 1–30 | n = 4: `"1"`, `"2 3"`, `"4 5 6"`, `"7 8 9 10"` (numbers joined by one space) |
| 9825 | `number-pyramid` | Number Pyramid | `numberPyramid(n)` | 1–9 | n = 3: `"  1"`, `" 121"`, `"12321"` |
| 9826 | `hollow-square-pattern` | Hollow Star Square | `hollowSquare(n)` | 1–50 | n = 4: `"****"`, `"*  *"`, `"*  *"`, `"****"`; n = 1: `"*"`; n = 2: `"**"`, `"**"` |

Row rule (pyramid): row `i` (from 1) is `n − i` spaces then `2i − 1` stars. Facts for quizzes: a 50-row pyramid has 2,500 stars and 1,225 leading spaces (3,725 characters); `number-pyramid` stops at 9 because 10 would need two digits.

Run before committing:

```bash
backend/.venv/bin/python scripts/validate_content.py pyramid-pattern inverted-pyramid-pattern diamond-pattern floyds-triangle number-pyramid hollow-square-pattern
```

## Plan changes (`content/dsa/plan.yaml`, the only edit)

A lesson's `asked` list holds at most 6 problems (schema rule).

- `dsa-m1-pattern-printing` → `asked: [right-triangle-pattern, pyramid-pattern, inverted-pyramid-pattern, diamond-pattern, floyds-triangle, hollow-square-pattern]`, `first: right-triangle-pattern`. (`matrix-transpose` and `matrix-multiplication` leave this list: grid work is taught in M10.)
- `dsa-m1-string-programs` → append `number-pyramid` as the 6th item (it builds a palindrome string per row).

## Rules that apply to all 3 lessons

- Plan rows: module `dsa-m1`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids` (empty), `practice.first/asked/patterns` from `plan.yaml` **after** your plan commit.
- `tier: B`, `minutes: 5`, `level: beginner`. Readers may be new to programming: explain every term before using it.
- Core reading **380–420 words**. At most 3 sentences per paragraph, including the hook.
- 2 checks and 2 predicts, 3 choices each; at least two different answer positions across the 4.
- Python figures: at most 16 lines, at most 64 characters a line, a cost comment on every line but the first, and **every figure prints its result** (and runs on its own, D25).
- No banned words (D19). `deck`: 1 card, `level: core`. `resources`: exactly 2, `kind: docs`, from `docs.python.org/3/` or `wiki.python.org/moin/TimeComplexity`. Stories `label: illustrative`, no real company or person.
- Hooks are **exact**. Analogies are fixed scenes in your own words.
- **Signals:** `building-blocks` is not a Core pattern, so write 3–5 signals for each lesson. Expect no `INCOMPLETE`.
- **Overlap to avoid:** M0 "Numbers" already teaches what `//` and `%` do, and M10 teaches the digit loop and matrices. Here, refer back in one sentence ("You met `%` in Start here") and spend the words on the **programs**.

## Lesson 1: `dsa-m1-pattern-printing`

- **Hook (exact):** "A test asks you to print a pyramid of stars, five rows tall, centred on the screen. Where do you start: with the stars, or with the spaces before them?"
- **The one idea:** the outer loop picks the row; for each row, work out two counts from the row number, then build the row. Pyramid row `i` of `n` is `n − i` spaces then `2i − 1` stars, as `" " * (n - i) + "*" * (2 * i - 1)`. Write the counts for rows 1, 2 and 3 in a small table first; the formula falls out. Returning a list of row strings lets a judge check every character.
- **Idea figure** (`kind: code`, `lang: text`): for n = 4: `row 1: 3 spaces, 1 star` … `row 4: 0 spaces, 7 stars`, next to the drawn pyramid.
- **Analogy (fixed):** seating students in a hall for a photo: each row is centred, so you count the empty seats on the left before seating anyone. `breaks`: the hall has a fixed width; the pyramid's width grows with `n`.
- **Example figure** (`lang: python`): `pyramid(n)` with a list comprehension over `range(1, n + 1)`; `for row in pyramid(4): print(row)`, which prints the 4-row pyramid.
- **Visual figure** (`kind: bars`, `unit: plain`): "Characters in a 50-row pyramid". Bars: `stars` = 2500, `leading spaces` = 1225.
- **Predict 1 (exact):** "In a pyramid with 4 rows, how many stars are in the last row?" Choices `4` / `7` / `8`; `answer: 1`. Reveal: `2 × 4 − 1 = 7`.
- **Predict 2 (exact):** "A diamond is a pyramid of n rows followed by the same pyramid upside down without repeating the middle row. How many rows does it have for n = 50?" Choices `100` / `99` / `50`; `answer: 1`.
- **Checks:** (1) trap: `range(1, n)` stops before `n`, so the last row goes missing; the loop needs `range(1, n + 1)`. (2) task fit: "a hollow square" → a row is full when it is the first or last row, otherwise a star, `n − 2` spaces and a star (vs printing a full square and erasing, vs recursion).
- **When not to use:** not a technique to avoid; but outside tests, text layout belongs to a formatting library, not hand-counted spaces.
- **Story (illustrative):** a student lost marks on a pattern question because each row ended with extra spaces that the checker counted; building rows from exact counts fixed it.
- **Deck card:** "How do you work out the spaces and stars for row i of a pyramid?"
- **deeper:** `str.center(width)`; Floyd's triangle (a running counter across rows); why the output size, not the loop, sets the cost (n² characters).
- **resources:** `https://docs.python.org/3/library/stdtypes.html#str.center`, `https://docs.python.org/3/library/stdtypes.html#common-sequence-operations`.
- **Signals (write 3–5):** for example "print a shape row by row", "rows grow or shrink by a fixed amount", "centred or right-aligned output", "the output is a list of strings".

## Lesson 2: `dsa-m1-number-programs`

- **Hook (exact):** "Testing whether 1,000,003 is prime by trying every smaller divisor takes about a million checks. Why is it enough to stop at 1,000, and what other number questions hide a shortcut like that?"
- **The one idea:** three classic programs, each with one key step. **Digits:** reverse a number with `rev = rev * 10 + n % 10` and `n //= 10` (1234 → 4321). **Primes:** if `n` has a divisor bigger than `√n`, it also has one smaller, so checking 2 to `√n` is enough (`math.isqrt`). **GCD** (greatest common divisor) by remainders, Euclid's method: `gcd(48, 18)`: 48 % 18 = 12, 18 % 12 = 6, 12 % 6 = 0, so the GCD is 6; `lcm = a * b // gcd` = 144.
- **Idea figure** (`kind: code`, `lang: text`): the GCD trace `(48, 18) → (18, 12) → (12, 6) → (6, 0)`, answer 6.
- **Analogy (fixed):** checking whether a box of 97 sweets can be packed into equal bags: once a bag size passes 9, the number of bags would be smaller than 9, a case you already tried. `breaks`: you can see the sweets; with numbers you trust the square-root rule instead.
- **Example figure** (`lang: python`): `reverse_number(1234)` (prints 4321), `is_prime(97)` with `range(2, math.isqrt(n) + 1)` (prints True), `math.gcd(48, 18)` (prints 6).
- **Visual figure** (`kind: bars`, `unit: plain`): "Divisions to test whether 1,000,003 is prime". Bars: `every number below it` = 1000001, `up to its square root` = 999. Caption: 1,000,003 is prime, so neither loop stops early.
- **Predict 1 (exact):** "Which numbers does a prime check of 97 try, if it stops at the square root?" Choices `2 to 96` / `2 to 9` / `2 to 48`; `answer: 1`. Reveal: `math.isqrt(97)` is 9.
- **Predict 2 (exact):** "A 3-digit number is an Armstrong number when the cubes of its digits add up to it. Which of these is one?" Choices `153` / `123` / `100`; `answer: 0`. Reveal: 1 + 125 + 27 = 153. The 3-digit ones are 153, 370, 371 and 407.
- **Checks:** (1) trap: `n ** 0.5` is a float that can be slightly off for very large numbers; `math.isqrt(n)` gives the exact whole square root. (2) task fit: "least common multiple of 12 and 18" → `a * b // gcd(a, b)` = 36 (vs counting up from 18, vs listing all multiples).
- **When not to use:** many primes at once (all primes up to n) → the Sieve of Eratosthenes (deeper), not one check per number.
- **Story (illustrative):** a college quiz app checked each roll number for primality by trying every smaller number; with six-digit numbers it lagged, and stopping at the square root made it instant.
- **Deck card:** "Why does a prime check only need to go up to the square root?"
- **deeper:** the sieve (there are 25 primes up to 100); `math.gcd` and `math.lcm`; Fibonacci with two variables instead of recursion.
- **resources:** `https://docs.python.org/3/library/math.html#math.isqrt`, `https://docs.python.org/3/library/math.html#math.gcd`.
- **Signals (write 3–5):** for example "digits of a number", "prime, divisor or factor", "greatest common divisor or least common multiple", "a number described by its own digits (Armstrong, palindrome number)".

## Lesson 3: `dsa-m1-string-programs`

- **Hook (exact):** "In the word swiss, one letter appears only once. Scanning the whole word again for every letter gets slow on long text. What could you count once, up front, to find it fast?"
- **The one idea:** strings are sequences of characters you can index (`s[0]`), slice (`s[::-1]` reverses) and loop over. Strings cannot be changed in place, so building a result with `+=` in a loop copies the string every time; collect pieces in a list and `"".join(...)` them. For "how many times" questions, count once with a dict or `collections.Counter`, then answer from the counts.
- **Idea figure** (`kind: code`, `lang: text`): `Counter("banana")` → `a: 3, n: 2, b: 1`.
- **Analogy (fixed):** a class register tally: one pass through the attendance sheet puts a mark next to each name, then any "who came only once" question reads the tally. `breaks`: a tally sheet has a fixed list of names; a dict adds a key the first time it sees a character.
- **Example figure** (`lang: python`): `"racecar" == "racecar"[::-1]` (prints True); `" ".join("I love Python".split()[::-1])` (prints `Python love I`); first unique character of `"swiss"` with a `Counter` (prints `w`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Characters copied to build a 10,000-character string one character at a time". Bars: `result = ch + result in a loop` = 50005000, `collect in a list, then join` = 10000.
- **Predict 1 (exact):** "What does `print(\"hello\"[::-1])` show?" Choices `olleh` / `hello` / `an error`; `answer: 0`.
- **Predict 2 (exact):** "Run-length compression writes each run of the same character as the character and the run length. What is `\"aaabbc\"` compressed?" Choices `abc3` / `a3b2c1` / `a3b2c`; `answer: 1`.
- **Checks:** (1) trap: `s[0] = "x"` raises `TypeError: 'str' object does not support item assignment`; build a new string or work on a list of characters. (2) task fit: "first character that appears exactly once" → count all characters first, then scan for the first with count 1 (vs `s.count(ch)` inside the loop, which rescans the string each time, vs sorting, which loses the order).
- **When not to use:** comparing two strings for equality or a fixed substring → use `==` and `in`; do not hand-write a loop.
- **Story (illustrative):** a feedback form tool reversed and cleaned each comment by adding one character at a time; on long comments it slowed down, and joining a list of characters fixed it.
- **Deck card:** "How would you find the first non-repeating character in a string?"
- **deeper:** `str.split()` with no argument also drops repeated spaces; `str.isalnum()` for palindrome checks that ignore punctuation (M3 Strings); why `Counter` is a dict.
- **resources:** `https://docs.python.org/3/library/collections.html#collections.Counter`, `https://docs.python.org/3/library/stdtypes.html#str.join`.
- **Signals (write 3–5):** for example "reverse a string or its words", "palindrome", "count characters or words", "first character that appears once", "compress repeated characters".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_content.py pyramid-pattern inverted-pyramid-pattern diamond-pattern floyds-triangle number-pyramid hollow-square-pattern
```
All 6 pass (reference and brute-force solutions pass every test).

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m1-coding-round-basics
```
Must end with `3 checked · 0 failed · 0 incomplete (TODO(owner) signals)`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_prep_sets.py
```
`OK`, then `1 checked · 0 failed`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-13 wo/13-m1-basics
```
Must end with `0 failed` (G6 runs `test_patterns.py`, which fails if a new problem has no pattern tag).

Also: run every Python snippet in the 3 lessons with `python3 -I` and paste each output next to the value the lesson claims.

## Report back

The command outputs, the snippet outputs, and `git log --oneline feat/dsa-concept-first..wo/13-m1-basics`. Nothing else.
