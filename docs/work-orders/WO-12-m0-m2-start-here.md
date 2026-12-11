# WO-12: M0 "Start here" (6) + M2 "How fast is fast enough" (2): 8 concept lessons

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m3-linear/` for shape. Never copy their words.
> Branch: `wo/12-m0-m2-start-here` from `feat/dsa-concept-first` (these modules come **before** M3, so they do not wait for WO-07…WO-11). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`, Python 3.14.4). Use them exactly.

**7 of these lessons replace old lessons** (the `legacy_ids` in each plan row). The old text lives in `content/learning_paths.yaml` under those ids. Read it **only** to see which topics the old lesson covered, so nothing a learner relied on goes missing. Do not copy its sentences or its numbers: several are unverified (for example "~10 seconds" and "measured" with no source). Do not edit `content/learning_paths.yaml`; the switch (WO-14) retires the old lessons.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m0-start-here/why-dsa.lesson.yaml` | **New** |
| 2 | `content/dsa/m0-start-here/signature.lesson.yaml` | **New** |
| 3 | `content/dsa/m0-start-here/loops.lesson.yaml` | **New** |
| 4 | `content/dsa/m0-start-here/comprehensions.lesson.yaml` | **New** |
| 5 | `content/dsa/m0-start-here/numbers.lesson.yaml` | **New** |
| 6 | `content/dsa/m0-start-here/references.lesson.yaml` | **New** |
| 7 | `content/dsa/m2-complexity/big-o.lesson.yaml` | **New** |
| 8 | `content/dsa/m2-complexity/constraints.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude checked on 11 Dec 2026: every problem exists, and the Easy → Medium → Hard order holds); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/learning_paths.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, including `content/dsa/m3-linear/`.

## Rules that apply to all 8 lessons

- Plan rows: `content/dsa/plan.yaml`, modules `dsa-m0` and `dsa-m2`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly. Each `legacy_ids` id must appear in exactly one lesson (D22).
- `tier: B`, `minutes: 5`, `level: beginner` for all 8. Readers may be new to Python: explain every term in plain words before using it.
- Core reading **380–420 words** (validator range 300–480). Every paragraph has at most 3 sentences (D01), including the hook.
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`). Each figure must **run on its own** (validator D25).
- No banned words (D19): "simply", "basically", "obviously", "of course", em-dashes and the rest of `BANNED` in `scripts/validate_dsa.py`.
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** none of these is a pattern lesson, so all 8 get 3–5 written signals (suggestions are given). Expect no `INCOMPLETE`.

## Lesson 1: `dsa-m0-why-dsa` (replaces `dsa-why-production`)

- **Hook (exact):** "A ticket app checks each new code against every code already issued. It feels instant with 100 tickets in testing. Why does the same code crawl on launch day with 100,000 tickets?"
- **The one idea:** correct code can still be too slow, because the work grows with the input. Comparing every pair of N items takes N × (N − 1) ÷ 2 checks: 4,950 for 100 items but 4,999,950,000 for 100,000. The data structure decides the cost: `x in a_list` reads the list item by item, while `x in a_set` jumps straight to the answer on average.
- **Idea figure** (`kind: code`, `lang: text`): `100 codes → 4,950 pair checks` and `100,000 codes → 4,999,950,000 pair checks`, with "1,000 times the input, about a million times the work".
- **Analogy (fixed):** finding a name in a class register written in random order, line by line, versus a register arranged by roll number where you turn straight to the page. `breaks`: the arranged register costs effort to set up and keep in order; a set also uses extra memory.
- **Example figure** (`lang: python`): two duplicate checks on `[7, 3, 7]`: nested loops over pairs, and one loop with a `seen` set; print the duplicate both ways (prints 7 twice).
- **Visual figure** (`kind: bars`, `unit: plain`): "Checks to find a repeated code among 100,000". Bars: `compare every pair` = 4999950000, `one pass with a set` = 100000.
- **Predict 1:** how many pair checks 100 codes need (choices 100 / 4,950 / 10,000; answer 4,950). Reveal: 100 × 99 ÷ 2.
- **Predict 2 (exact):** "`codes = [7, 3, 7]`. A loop prints a code if it is already in `seen`, and otherwise adds it to `seen`. What prints?" Choices `7` / `3` / `nothing`; `answer: 0`.
- **Checks:** (1) trap: `if x in some_list` inside a loop looks like one pass but hides a second loop over the list. (2) task fit: "check many times whether a value was seen before" → a set (vs a list, vs sorting before every check).
- **When not to use:** the input is tiny and fixed (say 10 items) → the clearest code wins.
- **Story (illustrative):** a college fest ticket desk worked well in rehearsal with 50 passes and stalled at the gate with thousands; storing issued codes in a set made each scan instant.
- **Deck card:** "Why can correct code still fail when the input grows?"
- **deeper:** average vs worst case for sets; why interviewers ask about scale; a preview of Big-O (M2).
- **resources:** `https://wiki.python.org/moin/TimeComplexity`, `https://docs.python.org/3/tutorial/datastructures.html#sets`.
- **Signals (write 3–5):** for example "the input can be very large", "the same lookup happens many times", "a nested loop over the same list", "the problem asks for better than the obvious way".

## Lesson 2: `dsa-m0-signature` (replaces `py-dsa-signature`)

- **Hook (exact):** "A practice problem opens with a class called Solution and one method full of type hints. Which parts tell you what you are given, and what exactly must your method hand back?"
- **The one idea:** the judge creates `Solution()` and calls your method with test inputs. `self` is the object itself; ignore it. The type hints after each name (`nums: List[int]`) and after the arrow (`-> List[int]`) describe the inputs and the value you must **return**. Hints are not checked when the code runs, and printing is not returning. `-> None` means "change the input in place".
- **Idea figure** (`kind: code`, `lang: text`): `def twoSum(self, nums: List[int], target: int) -> List[int]:` with labels under `self`, `nums`, `target` and `-> List[int]`.
- **Analogy (fixed):** a recipe card: the ingredients list says what you start with, and the "serves 4" line says what must come out. `breaks`: a cook notices a wrong ingredient at once; Python does not check type hints, so a wrong type fails later, somewhere else.
- **Example figure** (`lang: python`): `from typing import List`, a `Solution` class with a hash-map `twoSum`, then `s = Solution()` and `print(s.twoSum([2, 7, 11, 15], 9))` (prints `[0, 1]`).
- **Visual figure** (`kind: bars`, `unit: plain`): "What the 191 DSA problems in this app return". Bars: `int` = 77, `list of ints` = 28, `bool` = 22, `list of lists of ints` = 15, `None (change the input)` = 13. Caption: counted from each problem's starter code on 11 Dec 2026.
- **Predict 1 (exact):** "A method ends with `print(answer)` instead of `return answer`. What does the judge receive?" Choices `the answer` / `None` / `an error`; `answer: 1`. Reveal: a Python function with no `return` gives back `None`.
- **Predict 2 (exact):** "The signature is `def moveZeroes(self, nums: List[int]) -> None`. What should the method do?" Choices `change nums in place and return nothing` / `return a new list` / `return how many zeros moved`; `answer: 0`.
- **Checks:** (1) trap: type hints are not enforced, so passing a string where `List[int]` is hinted runs until something else breaks. (2) task fit: `-> Optional[ListNode]` → return a node, or `None` for an empty list (vs always a node, vs a list of values).
- **When not to use:** not a technique: always read the signature first.
- **Story (illustrative):** a student's solutions kept failing although the printed output looked right; the method printed the answer and returned `None`, and changing `print` to `return` passed every test.
- **Deck card:** "How do you read a problem signature before you start coding?"
- **deeper:** `Optional`, `List` vs `list[int]`; what `ListNode` and `TreeNode` classes look like; why judges call methods on an object.
- **resources:** `https://docs.python.org/3/library/typing.html`, `https://docs.python.org/3/tutorial/classes.html`.
- **Signals (write 3–5):** for example "`-> None` means change the input in place", "`Optional[...]` means the answer can be empty", "a return type of `bool`, `int` or a list", "a class and method given in the starter code".

## Lesson 3: `dsa-m0-loops` (replaces `py-dsa-loops`)

- **Hook (exact):** "You need both the position and the value of each item in a list. Writing range(len(nums)) and then nums[i] works but reads clumsily. Which built-ins hand you both at once, and what can a loop quietly hide?"
- **The one idea:** `for x in nums` walks the values. `range(start, stop, step)` counts and **stops before** `stop`. `enumerate(nums)` gives `(index, value)` pairs; `zip(a, b)` walks two lists side by side and stops at the shorter. A loop can hide extra work: `x in a_list`, `a_list.index(x)`, slicing and `insert(0, x)` each cost O(N) inside every pass.
- **Idea figure** (`kind: code`, `lang: text`): `enumerate(["a", "b"])` → `(0, 'a') (1, 'b')`; `zip([1, 2, 3], "ab")` → `(1, 'a') (2, 'b')`.
- **Analogy (fixed):** a teacher calling the roll reads each roll number and name together, which is what `enumerate` does. `breaks`: a roll call never skips a student, but `zip` quietly stops at the shorter list.
- **Example figure** (`lang: python`): Best Time to Buy and Sell Stock in one loop with `low = float("inf")` and `best = 0`; print it for `[7, 1, 5, 3, 6, 4]` (prints 5).
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps for a 10,000-item loop that checks `in` against a growing list". Bars: `in on a list` = 49995000, `in on a set` = 10000.
- **Predict 1 (exact):** "What does `print(list(range(2, 10, 3)))` show?" Choices `[2, 5, 8]` / `[2, 5, 8, 11]` / `[3, 6, 9]`; `answer: 0`.
- **Predict 2 (exact):** "What does `print(list(zip([1, 2, 3], \"ab\")))` show?" Choices `an error` / `[(1, 'a'), (2, 'b')]` / `[(1, 'a'), (2, 'b'), (3, None)]`; `answer: 1`.
- **Checks:** (1) trap: removing items from a list while looping over it skips the item after each removal. (2) task fit: "compare each day's price with the lowest price so far" → one loop that keeps a running minimum (vs two nested loops, vs sorting the prices).
- **When not to use:** a built-in already does the loop (`sum`, `max`, `min`, `sorted`) → use it.
- **Story (illustrative):** a hostel mess report looped over 10,000 meal records and checked each name against a growing list of names already counted; the report took minutes until the list became a set.
- **Deck card:** "What do enumerate and zip do, and how can a loop hide extra work?"
- **deeper:** `reversed()`; `range` objects take no memory for their numbers; `zip(strict=True)` in Python 3.10 and later.
- **resources:** `https://docs.python.org/3/library/functions.html#enumerate`, `https://docs.python.org/3/library/functions.html#zip`.
- **Signals (write 3–5):** for example "need the index and the value together", "walk two lists side by side", "keep a running best while scanning", "a lookup inside a loop".

## Lesson 4: `dsa-m0-comprehensions` (replaces `py-dsa-comprehensions`)

- **Hook (exact):** "Squaring every even number in a list takes four lines with a loop, an if and an append. Python can say the same thing in one line. When does that one line help, and when does it hurt?"
- **The one idea:** `[expr for x in items if condition]` builds a list in one readable line; `{...}` builds a set, and `{k: v for ...}` builds a dict. It does the same O(N) work as the loop. With round brackets inside a call, as in `sum(x * x for x in nums)`, it becomes a generator, which hands out one value at a time and never builds the list.
- **Idea figure** (`kind: code`, `lang: text`): `[x * x for x in nums if x % 2 == 0]` with labels "what to keep", "where from", "which ones".
- **Analogy (fixed):** an order slip that says "two veg sandwiches, no onion": one line says what you want, not each step of making it. `breaks`: an order slip cannot explain steps; a comprehension with three nested `for` parts becomes harder to read than the loop.
- **Example figure** (`lang: python`): squares of the even numbers; `{w: len(w) for w in words}`; `[[0] * 3 for _ in range(2)]` for a grid; `sum(x * x for x in range(4))` (prints 14).
- **Visual figure** (`kind: bars`, `unit: plain`): "Bytes held to add up 1,000,000 squares". Bars: `list comprehension (the list object)` = 8448728, `generator` = 208. Caption: measured with `sys.getsizeof` on Python 3.14.4; the list number counts only the list's slots, not the numbers inside it.
- **Predict 1 (exact):** "What does `print([x * 2 for x in range(4) if x != 2])` show?" Choices `[0, 2, 4, 6]` / `[0, 2, 6]` / `[2, 6]`; `answer: 1`.
- **Predict 2 (exact):** "What does `print({c: 0 for c in \"abca\"})` show?" Choices `{'a': 0, 'b': 0, 'c': 0}` / `{'a': 0, 'b': 0, 'c': 0, 'a': 0}` / `an error`; `answer: 0`. Reveal: dict keys are unique, so the second `a` overwrites the first.
- **Checks:** (1) trap: `[print(x) for x in nums]` used only for its side effect builds a useless list of `None`s; use a plain loop. (2) task fit: "collect the distinct first letters of a list of words" → a set comprehension (vs a list, then removing repeats by hand).
- **When not to use:** the logic needs several steps, `try`/`except`, or more than two `for` parts → a plain loop is clearer.
- **Story (illustrative):** a student's 40-line marks-processing script shrank to a few clear comprehensions, then grew back to readable loops where one line had to hold three conditions.
- **Deck card:** "When would you use a comprehension, and when a plain loop?"
- **deeper:** nested comprehensions for grids; why `[[0] * 3] * 2` shares one row (M9 shows the bug); generator expressions with `any` and `all`.
- **resources:** `https://docs.python.org/3/tutorial/datastructures.html#list-comprehensions`, `https://docs.python.org/3/reference/expressions.html#generator-expressions`.
- **Signals (write 3–5):** for example "build a new list from an old one", "filter items by a rule", "map keys to values in one step", "sum or count over items without storing them".

## Lesson 5: `dsa-m0-numbers` (replaces `py-dsa-numbers`)

- **Hook (exact):** "Sharing 7 sweets between 2 children, each gets 3 and 1 is left over. Python has one operator for each part. Which ones are they, and what happens with negative numbers?"
- **The one idea:** `//` divides and rounds **down** (`7 // 2` is 3); `%` gives the remainder (`7 % 2` is 1); `divmod(7, 2)` gives both. With negatives, `//` still rounds down, so `-7 // 2` is -4 and `-7 % 2` is 1. `float("inf")` is a handy start value for "smallest so far". Python integers never overflow (`2 ** 64` prints exactly), but floats are approximate, so `0.1 + 0.2 == 0.3` is `False`.
- **Idea figure** (`kind: code`, `lang: text`): `7 // 2 = 3`, `7 % 2 = 1`, `-7 // 2 = -4`, `-7 % 2 = 1`.
- **Analogy (fixed):** sharing sweets: whole sweets per child, and the ones left in the bag. `breaks`: you cannot share minus 7 sweets; Python rounds negative results down, towards minus infinity, not towards zero.
- **Example figure** (`lang: python`): `divmod(7, 2)`; Missing Number with `n * (n + 1) // 2 - sum(nums)` for `[3, 0, 1]` (prints 2); `print(2 ** 64)` (prints `18446744073709551616`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Digits a whole number can hold". Bars: `64-bit integer (many languages)` = 19, `Python, 2 ** 1000` = 302. Caption: Python keeps adding digits as needed; 302 is just the size of this example.
- **Predict 1 (exact):** "What does `print(-7 // 2, -7 % 2)` show?" Choices `-3 -1` / `-4 1` / `-3 1`; `answer: 1`.
- **Predict 2 (exact):** "What does `print(0.1 + 0.2 == 0.3)` show?" Choices `False` / `True` / `an error`; `answer: 0`. Reveal: 0.1 and 0.2 cannot be stored exactly in binary, so the sum is a tiny bit off.
- **Checks:** (1) trap: using `/` for an index gives a float, and `nums[7 / 2]` raises `TypeError: list indices must be integers or slices, not float`. (2) task fit: "find the one missing number from 0 to n" → the sum formula with `//` (vs sorting, vs a nested search).
- **When not to use:** money or exact decimals → `decimal.Decimal` or whole numbers of paise, not floats.
- **Story (illustrative):** a canteen bill splitter used floats and showed totals like 59.99999 rupees; storing amounts as whole paise and dividing with `//` and `%` fixed it.
- **Deck card:** "What do // and % do with negative numbers in Python?"
- **deeper:** `math.isclose` for floats; `(lo + hi) // 2` is safe in Python because there is no overflow; `math.inf`.
- **resources:** `https://docs.python.org/3/library/stdtypes.html#numeric-types-int-float-complex`, `https://docs.python.org/3/tutorial/floatingpoint.html`.
- **Signals (write 3–5):** for example "split into groups and a remainder", "digits or divisibility", "start with the smallest or largest possible value", "very large numbers or exact money".

## Lesson 6: `dsa-m0-references` (replaces `dsa-python-references`)

- **Hook (exact):** "You save a list of answers, keep changing your working list, and later every saved answer has changed too. Nothing was copied. What did Python actually store when you saved it?"
- **The one idea:** a name points to an object; `b = a` makes a second name for the **same** list, so a change through `b` shows through `a`. `a[:]`, `list(a)` and `a.copy()` make a new outer list (a shallow copy), but inner lists are still shared; `copy.deepcopy` copies everything. `is` asks "same object?", `==` asks "equal values?". This is why backtracking saves `path[:]`.
- **Idea figure** (`kind: code`, `lang: text`): `a ──► [1, 2] ◄── b`, then after `b.append(3)` both names show `[1, 2, 3]`.
- **Analogy (fixed):** two people holding the same shared-document link: an edit by one is seen by the other. `breaks`: a shared document says it is shared; nothing in Python marks a list as having two names, so you have to know.
- **Example figure** (`lang: python`): `a = [1, 2]`, `b = a`, `b.append(3)`, `print(a)`; `c = a[:]`, `c.append(4)`, `print(a, c)`; then a shallow copy of a 2 × 2 grid where `g2[0][0] = 9` also changes the original.
- **Visual figure** (`kind: bars`, `unit: plain`): "Items copied for a 1,000,000-item list". Bars: `b = a` = 0, `a[:]` = 1000000. Caption: a new name is free; a copy costs O(N).
- **Predict 1 (exact):** "`a = [1, 2]`, `b = a`, `b.append(3)`. What does `print(a)` show?" Choices `[1, 2]` / `[1, 2, 3]` / `an error`; `answer: 1`.
- **Predict 2 (exact):** "`grid = [[0, 0], [0, 0]]`, `g2 = grid[:]`, `g2[0][0] = 9`. What does `print(grid[0][0])` show?" Choices `9` / `0` / `an error`; `answer: 0`. Reveal: `grid[:]` copies the outer list, but both still share the same inner rows.
- **Checks:** (1) trap: `def add(x, seen=[])` makes one list when the function is defined, so every call shares it: `add(1)` then `add(2)` returns `[1, 2]`; default to `None` and create the list inside. (2) task fit: "save each finished path during backtracking" → `res.append(path[:])` (vs `res.append(path)`, vs `copy.deepcopy` of everything each time).
- **When not to use:** not a technique: know it so that bugs make sense.
- **Story (illustrative):** a timetable generator saved each valid timetable into a results list, and at the end all saved timetables were identical; saving a copy of the working timetable fixed it.
- **Deck card:** "What is the difference between b = a, a[:], and copy.deepcopy(a)?"
- **deeper:** immutable objects (ints, strings, tuples) can be shared safely; `id()`; why `+=` on a list changes it in place.
- **resources:** `https://docs.python.org/3/library/copy.html`, `https://docs.python.org/3/faq/programming.html#why-did-changing-list-y-also-change-list-x`.
- **Signals (write 3–5):** for example "a list changes after you saved it", "save a snapshot of the current state", "nested lists copied", "a default argument that is a list or dict".

## Lesson 7: `dsa-m2-big-o` (replaces `dsa-big-o`)

- **Hook (exact):** "Two programs both sort a class list correctly. With 1,000 names they finish together, but with a million names one is still running long after the other. What describes how each one's work grows?"
- **The one idea:** Big-O describes how the number of steps grows as the input N grows, ignoring constant factors and small terms. The common ones, slowest-growing first: O(1), O(log N), O(N), O(N log N), O(N²), O(2^N). Steps one after another **add** (O(N) + O(N) is O(N)); a loop inside a loop **multiplies** (O(N) × O(N) is O(N²)).
- **Idea figure** (`kind: code`, `lang: text`): for N = 1,000: `log N ≈ 10`, `N = 1,000`, `N log N ≈ 9,966`, `N² = 1,000,000`.
- **Analogy (fixed):** finding a word in a dictionary: opening near the right page and halving (log N), reading every page (N), or comparing every page with every other page (N²). `breaks`: a dictionary has a fixed size; Big-O is only about how the work grows, not about exact seconds.
- **Example figure** (`lang: python`): three small functions: `first(nums)` O(1), `total(nums)` O(N), `pairs(nums)` O(N²) counting pairs; print `pairs(list(range(1000)))` (prints 499500).
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps when N = 1,000,000". Bars: `O(N)` = 1000000, `O(N log N)` = 19931569, `O(N²)` = 1000000000000.
- **Predict 1:** how many steps an O(N²) loop takes at N = 1,000 (choices 2,000 / 1,000,000 / 1,000; answer 1,000,000).
- **Predict 2 (exact):** "`for i in range(n):` with `for j in range(10):` inside it. What is the Big-O?" Choices `O(N)` / `O(N²)` / `O(10N²)`; `answer: 0`. Reveal: the inner loop always runs 10 times, a constant, so the total is 10 × N, which is O(N).
- **Checks:** (1) trap: two loops one **after** another are O(N + N) = O(N), not O(N²). (2) task fit: "N can be 100,000 in Python: is O(N log N) or O(N²) the safer target?" → O(N log N) (vs O(N²), vs O(2^N)).
- **When not to use:** comparing two O(N) solutions → Big-O says they grow the same way; measure if the constant matters.
- **Story (illustrative):** two students' attendance scripts gave the same answers in class tests; on the whole college's records one finished in seconds and the other was still running at lunch, and its nested loop was the difference.
- **Deck card:** "Explain Big-O in plain words, with an example."
- **deeper:** best, average and worst case; space complexity; amortized O(1) for `list.append`.
- **resources:** `https://wiki.python.org/moin/TimeComplexity`, `https://docs.python.org/3/howto/sorting.html`.
- **Signals (write 3–5):** for example "the question asks for time or space complexity", "a loop inside a loop", "input size given as a power of ten", "compare two approaches by how they grow".

## Lesson 8: `dsa-m2-constraints` (new)

- **Hook (exact):** "A problem says the list can hold up to 100,000 numbers. Before you write any code, what does that one line tell you about which approaches will pass and which will run out of time?"
- **The one idea:** read the largest N from the constraints, then pick a speed. Plain Python does roughly 10 million simple steps a second (Claude measured 8.9 million additions a second on the owner's laptop, Python 3.14.4, 11 Dec 2026). So, as a rough guide: N ≤ 20 allows O(2^N); N ≤ 500, O(N³); N ≤ 5,000, O(N²); N up to 1,000,000, O(N log N) or O(N). Say "roughly" every time: machines and judges differ.
- **Idea figure** (`kind: code`, `lang: text`): the four-row guide above as a small table, `largest N → slowest Big-O that usually passes`.
- **Analogy (fixed):** planning a road trip from the distance on the map before choosing to walk, cycle or drive. `breaks`: road distance is exact; the step budget is a rough guide, so stay well inside it.
- **Example figure** (`lang: python`): time a loop of 1,000,000 additions with `time.perf_counter()` and print the seconds. The printed time depends on the computer; say so in a comment.
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps at N = 100,000". Bars: `O(N²)` = 10000000000, `O(N log N)` = 1660964, `about 1 second of Python` = 10000000.
- **Predict 1:** about how long O(N²) takes at N = 100,000 with 10 million steps a second (choices about 1 second / about 1,000 seconds / about 10 seconds; answer about 1,000 seconds). Reveal: 10,000,000,000 ÷ 10,000,000.
- **Predict 2 (exact):** "The constraints say N ≤ 20. Which is the slowest approach that still passes?" Choices `O(2^N)` / `O(N!)` / `O(N³)`; `answer: 0`. Reveal: 2^20 is 1,048,576 steps, fine; 20! is 2,432,902,008,176,640,000, far too many; O(N³) passes too, but it is not the slowest that does.
- **Checks:** (1) trap: a constraint like `1 ≤ nums[i] ≤ 10^9` is about the **values**, not how many there are; the loop count comes from the length limit. (2) task fit: "N ≤ 100,000" → aim for O(N log N) or better (vs O(N²), vs O(2^N)).
- **When not to use:** no constraints are given (a real job, not a judge) → ask about the expected size, then use the same guide.
- **Story (illustrative):** a student spent 30 minutes polishing an O(N²) answer for N ≤ 100,000 and timed out on the last tests; reading the constraint first would have pointed to sorting plus one pass.
- **Deck card:** "How do you pick a target time complexity from the constraints?"
- **deeper:** `timeit` for fair timings; why compiled languages get a bigger budget; memory limits as a second constraint.
- **resources:** `https://wiki.python.org/moin/TimeComplexity`, `https://docs.python.org/3/library/timeit.html`.
- **Signals (write 3–5):** for example "the constraints give N up to a power of ten", "a time limit is mentioned", "N is tiny (≤ 20), so trying everything is fine", "values are large but N is small".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m0-start-here content/dsa/m2-complexity
```
Must end with `8 checked · 0 failed · 0 incomplete (TODO(owner) signals)`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-12 wo/12-m0-m2-start-here
```
Must end with `0 failed`.

Also: run every Python snippet in the 8 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims (the timing snippet in lesson 8 will differ; paste what it printed).

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline feat/dsa-concept-first..wo/12-m0-m2-start-here`. Nothing else.
