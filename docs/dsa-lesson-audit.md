# DSA lesson audit: can a complete beginner learn from these? (27 Dec 2026)

**What was checked:** all 47 lessons in `content/dsa/`, read in the order of `content/dsa/plan.yaml`, on `main` at `bfcdc8a`.
**Against:** the owner's 8 beginner-first rules (short list below).
**Status:** audit done. Pilots rewritten twice. After the first rewrite the owner said the primes and GCD page still made no sense to a fresher, so the pilots were read again as a first-time reader. Number programs is now three lessons (digits, primes, GCD), and Big-O is simpler. The track has 49 lessons. The other 45 old lessons are untouched. The tables below describe the 47 lessons as they were, with their old numbers.

**The fresher test (use it for every next lesson):** read the page as someone who has only finished the lesson before it. For each line ask: do I know every word? Do I know why this step happens, not only what it does? Is there only one new idea? Can I do the next line by hand? If one answer is no, rewrite. And: the Step 5 picture is hidden until the first guess is answered, so the text and the guesses must work without it.

Severity: **High** = a beginner gets stuck, or is taught or quizzed on something the lesson never explained. **Medium** = slows them down or confuses. **Low** = polish.

| Rule | Short name |
|---|---|
| R1 | One core idea, no duplicates |
| R2 | Intuition first, then rules, then "how to spot it" |
| R3 | One running example, Step 1 to Step 5 |
| R4 | Step 4 is a real dry run, with clean code |
| R5 | No Big-O before the Big-O lesson, no quiz on later rules |
| R6 | No unexplained word, symbol or jump; no broken promise |
| R7 | Safe analogy limits; Step 5 sizes match |
| R8 | Interview talk only in Step 9; Step 10 links fit |

---

## 1. Track-level findings

### 1.1 The lesson promises a rule, then never shows it (High, 23 lessons)

This is the biggest problem. "The rules" at the top list things that Step 4 never does. Often the first practice problem needs exactly the missing part.

| Lesson | Promised, not shown in Step 4 | First practice problem |
|---|---|---|
| Sorting | Any sorting method. Bubble, insertion and selection sort are not mentioned anywhere in the teaching text | `bubble-sort` |
| Think recursively | Reversing a linked list (Steps 1 and 2 are about it; the code is fast power) | `reverse-linked-list` |
| Design | Dict + linked list (LRU), queue from two stacks. The code is MinStack | `implement-queue-using-stacks` |
| Heaps | Max-heap by storing negatives | `last-stone-weight` (needs it) |
| Constraint search | Marking and unmarking a grid cell | `word-search` |
| Maths and matrices | `% M`, the spiral walk, carrying a digit | `plus-one` (needs the carry) |
| Graph BFS and DFS | BFS (it is in the title; only DFS is coded) | `number-of-islands` |
| Loops | `enumerate`, `zip` and `range` (none is in the Step 4 code) | `best-time-to-buy-and-sell-stock` |
| Sliding window | The shrinking window ("while the rule breaks, move `l`") | fine, but most later problems need it |
| Two pointers | The `read` / `write` shape | fine, `move-zeroes` needs it |
| List pointers | The loop check (`slow is fast`) | fine |
| Binary search | Searching the answer (in the title) | fine |
| Intervals | Sort by end, drop the fewest | fine |
| Linked list | `prev`, `cur`, `nxt` and the dummy node | `merge-two-sorted-lists` (uses the dummy) |
| BST | Checking with a low and high limit (quizzed twice) | fine |
| Union-find | `union` as a function, union by size | fine |
| Knapsack | The upward loop for unlimited copies | fine |
| String programs | Two-index palindrome, counting with a plain dict, list + `join` | `palindrome-string` |
| Strings | Collecting pieces in a loop, then one `join` | fine |
| Hash map | "Pair with a target" (look up what you need) | fine |
| Stack | Popping when the match arrives | `valid-parentheses` (needs it) |
| Numbers | `float("inf")` | fine |
| Graphs | The visited set | `flood-fill` (needs it) |

### 1.2 Rules before the idea (Medium, 40 lessons)

40 lessons open Step 2 with "How to spot it" and "The rules". Only the 6 "Start here" lessons and pattern printing do not. It hurts most where the rules use words that are explained later: "keep a min-heap of size k" comes before "heap" is explained (Heaps), "transpose" before a grid is explained (Maths and matrices), "the heap of `(distance, node)`" (Shortest paths).

This was done on purpose on 20 Dec (commit `23fc666`, owner request). **No validator, schema or test asks for it**; only `docs/curriculum/DSA_EASY_LESSONS.md` § 3 describes it. The new rubric keeps the same content and moves it below the intuition.

### 1.3 Big-O used before it is taught (High, 9 lessons)

Big-O is taught in `dsa-m2-big-o`. All 9 lessons before it already use it:

- **In the text, quizzes or interview cards (7 lessons):** Why DSA, Loops (10 times), Comprehensions, Numbers, References, Number programs, String programs. Loops even uses `O(N²)` in its interview card. Signature uses it only in code comments.
- **In code comments (all 9)**, including pattern printing.
- **Quiz on a later rule:** the Big-O lesson asks "N can reach 100,000, which speed is safest?". That is the next lesson's topic (`dsa-m2-constraints`), which asks nearly the same question again.

### 1.4 Things used before they are taught (order bugs)

| Used in | What | Taught in |
|---|---|---|
| Signature (lesson 2) | `enumerate`, a dict of seen numbers, Two Sum | Loops (3), Hash map (14) |
| Loops (lesson 3) | `float("inf")` | Numbers (5) |
| References (lesson 6) | backtracking and `path` (Step 2 and a quiz) | Backtracking (29) |
| String programs (lesson 9) | dict counting, `Counter` | Hash map (14) |
| Constraints (lesson 11) | `O(2^N)`, `O(N!)`, "backtracking" | Backtracking (29) |
| Recursion (lesson 27) | `fib` is quizzed but never introduced | nowhere |
| Bits (lesson 46) | binary place values are assumed (`bin(13)` is `0b1101`) | nowhere |

The order itself (`plan.yaml`) is mostly sound. These are fixes inside lessons, not a reorder.

### 1.5 Duplicated lessons, examples and quizzes

| Overlap | What repeats | Suggested split |
|---|---|---|
| **String programs** (M1) and **Strings** (M3) | Immutable strings, `+=` against `join` (same bar chart idea, both at 10,000), palindrome, reverse words, letter counting. Both have a quiz on `s[0] = ...` | M1: hands-on patterns with plain loops (two-index palindrome, dict count, runs). M3: how strings work (fixed text, what a copy costs, slices, `join`) |
| **Number programs** (M1), **Numbers** (M0), **Maths and matrices** (M10) | `% 10` and `// 10` taught three times | M0: what `%` and `//` mean. M1: the digit loop. M10: only the carry (`plus-one`) and grids |
| **Queue** (M3) and **Tree BFS** (M7) | Same `list.pop(0)` chart, same quiz, same 4,999,950,000 | Tree BFS should show the queue holding one level |
| **Why DSA** (M0), **Loops** (M0), **Arrays** (M3), **Hash map** (M3) | "`in` on a list is slow, use a set", four times. Arrays and Hash map share the same numbers (1,000 checks on 100,000 items) | Teach it once in Why DSA, explain why in Hash map, one line elsewhere |
| **Comprehensions, Arrays, DP on grids** | The `[[0] * 3] * 3` shared-row trap, three times | Teach in References, link from the others |
| **Dictionary book analogy** | Big-O, Binary search, Tries | Keep in Binary search |

### 1.6 Three or more topics in one 5-minute page (High for the first four)

Number programs (digits, primes, GCD) · Maths and matrices (digits, rotation, spiral) · Numbers (6 topics) · Knapsack (0/1, subset sum, unlimited) · Design (MinStack, LRU, two-stack queue) · Loops (5 tools) · List pointers (middle, loop, reverse) · References (5 topics).

Splitting a lesson needs a new row in `plan.yaml`, so it needs the owner's yes. One shared thread through the parts was tried first on number programs. It passed the 8 rules and still confused a first-time reader, so splitting is the better fix.

### 1.7 Step 4 is finished code, not a dry run (High, 46 lessons)

- Only pattern printing shows what the loop produces turn by turn. A few lessons have a trace in Step 2 instead (Monotonic stack, Union-find, Tree BFS); that is worth copying.
- Every lesson has `# O(...)` on its code lines. In **30 lessons it sits on `def`, `return` or `break` lines** (82 lines in total), for example `def total(nums):  # O(1)` in the Big-O lesson, which says the wrong thing about the function.
- Tight code to unpack: Tree DFS, Tree BFS, Constraint search, Graph BFS and DFS, Topological sort, Shortest paths (several statements per line, `;`, one-line `if`).

### 1.8 Labels and links (Medium, all 47)

- Step 10 is titled "Watch and read next" in every lesson, but **no DSA lesson links a video**. 28 lessons link the same Python wiki "TimeComplexity" table, which is not beginner reading.
- Step 7 is titled "AI engineer must know" in every track, also in DSA. In 20 lessons the note is interview wording ("Say: ...").
- Both titles are in `frontend/src/components/curriculum/sections.ts` and shared by all tracks. Not changed.

### 1.9 Plain mistakes found on the way

| Lesson | Mistake | Severity |
|---|---|---|
| Constraints | Its own table breaks its own budget. At 10 million steps a second, `N = 500` with `O(N³)` is 125 million steps, about 12 seconds. `N = 5,000` with `O(N²)` is 25 million, about 2.5 seconds. Our own `06_DSA_UPGRADE.md` says about 300 and 3,000 | High |
| Maths and matrices | The analogy flips the photo "over its diagonal from top-right to bottom-left". Read that way, the picture turns the wrong way (counter-clockwise). It must be the top-left to bottom-right diagonal | High |
| Linked list, Recursion, Think recursively | A quiz puts a code block inside the question. The page can't draw it there: the code runs together on one line with loose backticks | High |
| Number programs | "Once the bag size passes 9, the number of bags would be smaller than 9": 97 sweets in bags of 10 is 9.7 bags | Medium (fixed in the pilot) |
| Arrays | Says sets come in the "next lesson". It is two lessons later | Low |
| String programs | A chart caption tells the learner "run by Claude, 11 Dec 2026" | Low |
| Binary trees | A stray `#` at the end of a code line | Low |

---

## 2. Clashes with today's checks and docs

Nothing was weakened. These need a decision.

1. **`scripts/validate_dsa.py` rule D17** fails a lesson unless at least half its Step 4 lines carry `# O(...)`. The new R4 bans that, and R5 bans it completely before the Big-O lesson. So **both pilots fail D17, and only D17**. CI does not run this script; `scripts/review_gate.py` does. Suggested new D17: Step 4 is a Python figure, no `# O(` on `def`, `return` or `break` lines, and no `O(` anywhere in a lesson placed before `dsa-m2-big-o`.
2. **Word limits:** at most 400 words before the first guess (schema) and 480 in the core (D12). Step 4 code is at most 16 lines. This is fine for one idea and tight for three. It is the best argument for splitting the lessons in § 1.6.
3. **`docs/curriculum/DSA_EASY_LESSONS.md` § 3 and § 4** still describe "How to spot it" first. Update after the pilots are approved.
4. **Exactly 2 checks** (D13) and saved progress by check number (`passed_checks`): keep 2 checks, and keep the topic at each position where possible.

---

## 3. Every lesson, in order

`[H]`, `[M]`, `[L]` mark each bug. To save space, these are true for the lessons named and not repeated:

- **C1 (R2, M):** Step 2 opens with "How to spot it" and "The rules". Lessons 8 to 47.
- **C2 (R4, H):** Step 4 has no state trace, and its code lines carry `# O(...)`. All except 7, which has the comments but does show its output.
- **C3 (R8, M):** Step 10 says "Watch" and has only docs. All 47.
- **C4 (R8, M):** Step 7 is interview wording. Lessons 7, 8, 9, 12 to 17, 21, 22, 24, 25, 27, 28, 29, 31, 33, 34, 35.

### M0 Start here

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 1 | Why engineers need DSA | High | R5 [H] `O(N)`, `O(1)` in code, a quiz answer and the interview card. R6 [M] `N × (N - 1) ÷ 2` with no reason for the ÷ 2; "bucket" and "quadratic" not explained. R3 [M] 100 tickets, then `[7, 3, 7]`, then class registers |
| 2 | Reading a problem signature | High | R6 [H] Step 4 teaches the signature with a full Two Sum: dict, `enumerate`, `seen[need]`, all taught later. R6 [M] `Optional[ListNode]` is quizzed, explained only in "Go deeper". R4 [M] `# O(1)` on `class` and `def` lines |
| 3 | Loops the Python way | High | R6 [H] Step 4 uses none of `range`, `enumerate`, `zip`. R5 [H] Big-O 10 times outside the code. R6 [M] `float("inf")` comes 2 lessons early. R1 [M] 5 tools; Step 5 and the story repeat Why DSA |
| 4 | Comprehensions | High | R5 [H] `O(N)` in Step 2 and a quiz, `O(R * C)` with `R`, `C` unexplained. R4 [M] the four-line loop from Step 1 is never shown beside the one-line version. R6 [M] a grid with `_` appears unexplained. R3 [M] 4 different inputs |
| 5 | Numbers | High | R1 [H] 6 topics: `//`, `%`, `divmod`, infinity, big ints, floats. R6 [H] infinity is in the title, not in the code; `n * (n + 1) // 2` has no reason; `**` not introduced. R5 [M] `O(N)` in a quiz. R3 [M] 7 sweets, `[3, 0, 1]`, `2 ** 64` |
| 6 | Names, references and copies | Medium | R6 [M] backtracking and `path` in Step 2 and a quiz, 23 lessons early. R1 [M] aliases, shallow copy, deep copy, `is`, default arguments. R5 [M] `O(N)` in a caption and a quiz. Good: Step 4 prints the state after each change |

### M1 Coding-round basics

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 7 | Printing patterns | Low | The best lesson for a beginner today. R5 [M] `O(1)`, `O(n)`, `O(i)` in comments. R6 [L] no turn-by-turn values of `i` and `j` |
| 8 | **Number programs (pilot)** | High | R1 [H] three programs side by side with nothing joining them. R3 [H] 1234, 97, 48 and 18, 1,000,003, 153. R4 [H] `math.gcd` in the code, Euclid's loop only in a picture; `while n:`; `# O(1)` on `def` and `return`. R5 [H] `O(sqrt N)`, `O(log N)`, `O(D)`. R6 [H] "a divisor above the root pairs with one below it" is stated, not shown. R7 [H] "you have to trust the square-root rule" |
| 9 | String programs | High | R1 [H] repeats the Strings lesson. R4 [H] `s[::-1]` and `Counter` before any loop. R6 [H] two-index palindrome, plain dict and list + `join` promised, not coded; run-length compression quizzed, never taught. R3 [M] swiss, banana, racecar, "I love Python", hello, aaabbc. R5 [M] Big-O in a quiz and the card |

### M2 How fast is fast enough

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 10 | **Big-O (pilot)** | High | R4 [H] `def total(nums):  # O(1)`. R6 [H] `O(2^N)`, `O(N log N)` and `log N ≈ 10` appear with no explanation; `499500` prints with no arithmetic. R7 [H] Step 5 text says 1,000,000 and its question says 1,000. R5 [H] quizzes the constraints rule. R3 [M] sorting names, a dictionary, `[10, 20]`, `range(1000)` |
| 11 | Constraints to a target speed | High | R6 [H] the table breaks its own budget (§ 1.9). R6 [H] `O(N³)`, `O(2^N)`, `O(N!)` quizzed, never introduced. R4 [H] Step 4 times a loop; nobody reads a limit and picks a speed |

### M3 Linear data structures

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 12 | Arrays | Medium | R4 [M] list never shown after `append`, `insert`, `pop`. R6 [M] "keep a running answer" promised, not coded (`second-largest` needs it). R3 [M] 4 lists. R6 [L] wrong "next lesson" |
| 13 | Strings | High | R7 [H] the analogy limit is about CPython's `+=` shortcut, so the reader doubts the main rule. R1 [H] repeats String programs. R6 [M] `reversed()` and `.reverse()` only appear in a quiz; `O(N+M)` has no `M`. R3 [M] 4 texts |
| 14 | Hash map and set | Medium | R6 [M] "pair with a target" not coded. R4 [M] `Counter` shown before the counting loop, which only appears in a quiz. R1 [M] same quiz numbers as Arrays |
| 15 | Linked list | High | R6 [H] `prev`/`cur`/`nxt` and dummy node promised, not coded. R6 [H] broken code block in a quiz. R4 [M] list not shown after the insert (3, 5, 7, 1) |
| 16 | Stack | Medium | R6 [M] bracket matching is a picture, never code. R4 [M] stack not shown after each push and pop. Otherwise clear |
| 17 | Queue and deque | Medium | R4 [M] queue not shown after each move. R7 [M] the analogy limit talks about deque "blocks" (move to Go deeper). R3 [L] 3 small queues |

### M4 Patterns on linear data

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 18 | Sorting | High | R6 [H] first 3 practice problems are bubble, insertion and selection sort; none is taught. R4 [H] only built-ins. R6 [M] "Timsort", `N log₂ N`. R3 [M] sheets, 3 lists, words |
| 19 | Two pointers | High | R6 [H] `read`/`write` promised, not coded. R4 [M] no table of `l`, `r`, sum. R7 [M] "skips whole rows of pairs" needs a grid nobody drew. R3 [M] racecar, then a number list |
| 20 | Sliding window | High | R6 [H] shrinking window promised, only the fixed size is coded. R5 [L] a quiz answer leans on the next lesson. Good: one list from Step 2 to Step 5 |
| 21 | Prefix sums | High | R6 [H] `seen = {0: 1}` and `cur - k` arrive with no picture. R1 [M] two ideas, range sums and counting. R6 [M] first problem, `leaders-in-an-array`, gets one sentence. Good: one list all through |
| 22 | List pointers | High | R1 [H] middle, loop check and reversal. R6 [H] loop check not coded. R4 [M] no table of `prev`, `cur`, `nxt` |
| 23 | Monotonic stack | Medium | R6 [M] "amortized" in a code comment. Good: a real trace in Step 2, which Step 4 should repeat |
| 24 | Binary search | High | R6 [H] "searching the answer" is in the title, not in the code. R6 [H] a quiz is about `while lo < hi` with `lo = mid`, a version shown only in Go deeper. R4 [M] no `lo`, `mid`, `hi` table; "runs in C". R3 [M] 1 to 1,000,000, then `[1, 3, 3, 5]` |
| 25 | Intervals | High | R6 [H] "sort by end" promised and quizzed, not coded. R4 [M] `out` not shown after each interval. Good: one example all through |
| 26 | Design a data structure | High | R6 [H] talks about LRU, codes MinStack, quizzes a two-stack queue. R4 [H] `# O(1)` on 7 `def` and `return` lines; `;`. R1 [H] three designs |

### M5 Recursion

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 27 | Recursion | High | R6 [H] `fib(25)` quizzed, `fib` never introduced. R6 [H] broken code block in a quiz. R6 [M] "tail-call optimisation". R3 [M] queue, `factorial(4)`, `factorial(5)`, `fib(25)`, `f(4)` |
| 28 | Think recursively | High | R6 [H] list reversal promised, fast power coded. R6 [H] broken code block in a quiz. R3 [H] list, `power(2, 10)`, `total([2, 4, 6])`. R6 [M] "27 multiplications" with no count |

### M6 Backtracking

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 29 | Backtracking | High | R4 [H] the one lesson that most needs `path` after each choose and undo has no trace. R3 [M] 4 toppings (16), then 3 numbers (8), then 10 items. R6 [M] "leaves", "mutate" |
| 30 | Constraint search | High | R6 [H] grid marking promised, not coded. R4 [H] 3 statements per line. R6 [H] why `r - c` names a diagonal is first explained in Step 7, after the code |

### M7 Trees and heaps

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 31 | Binary trees | Medium | R6 [M] preorder and postorder named, only inorder coded; `log2 N`. R4 [L] stray `#`. Good: one tree all through |
| 32 | Tree DFS | High | R4 [H] `T = TreeNode; root = ...`, one-line `if`, `;`. R6 [H] `nonlocal` explained only in Go deeper. R1 [M] depth and diameter together |
| 33 | Tree BFS | High | R1 [H] Step 5 and its quiz are the Queue lesson's. R4 [M] one line builds, filters and extends the queue |
| 34 | Binary search trees | High | R6 [H] the low/high limit check is a rule and is quizzed twice, never coded. R4 [M] one-line `if` and `else`. Good: the same numbers in Step 4 output |
| 35 | Heaps | High | R2 [H] rules use "min-heap" before it is explained. R6 [H] storing negatives promised and quizzed, not coded. R6 [M] parent and child places only in a caption. R3 [M] 4 lists |
| 36 | Tries | Medium | R4 [M] `;` and `bool(n and "$" in n)`; `setdefault` unexplained. R3 [M] plan/plane/player, then cat, then car/cat/cart |

### M8 Graphs

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 37 | Graphs and grids | High | R6 [H] visited set promised, not coded (`flood-fill` needs it). R6 [M] "sparse", "dense". R4 [M] `adj` not shown while it fills |
| 38 | Graph BFS and DFS | High | R6 [H] BFS is in the title, only DFS is coded; "multi-source BFS" quizzed, only in Go deeper. R4 [H] 3 statements on a line, 6 levels deep. R1 [M] two walks |
| 39 | Topological sort | High | R4 [H] `;` on 3 lines, no table of counts and queue. Good: clear analogy, one small graph |
| 40 | Union-find | High | R6 [H] union by size promised, not coded; "path compression" in the text, "halving" in the code; `union` never written. R6 [M] Step 7 joins `a` under `b`, the code does the opposite. Good: the trace in Step 2 |
| 41 | Shortest paths | High | R4 [H] no table of the heap and `dist`; `;`. R6 [M] `10**9`, "settle", "stale". Good: one road map all through |

### M9 Greedy and dynamic programming

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 42 | Greedy | Medium | R1 [M] cookies and coins. R6 [M] Kadane and Jump Game (practice, quiz) get one sentence. R4 [M] no trace of `i` |
| 43 | DP on a line | High | R6 [H] House Robber's `max(cur, prev + x)` is never explained. R1 [M] two problems. R3 [M] 40, 5 and 30 steps |
| 44 | DP on grids and strings | High | R1 [H] grid paths and LCS in 16 packed lines. R6 [H] LCS table never filled by hand; "diagonal cell". Good: one 3 by 7 grid |
| 45 | Knapsack | High | R1 [H] three variants. R2 [H] starts at "the state `dp[c]`". R6 [H] why downward is only explained in quizzes; upward loop not coded. R4 [M] `seen` updated by a one-line set comprehension |

### M10 Extras

| # | Lesson | Worst of its own | Bugs of its own |
|---|---|---|---|
| 46 | Bit manipulation | High | R6 [H] binary place values never taught. R4 [H] no bits shown while XOR runs. R3 [M] 5 and 3, `[4, 1, 2, 1, 2]`, 13, 12 and 11 |
| 47 | Maths and matrices | High | R1 [H] "packs two small toolkits". R6 [H] `% M` never explained or used; spiral not coded; `plus-one` not covered. R7 [H] wrong diagonal in the analogy (§ 1.9) |

---

## 3b. The fresher read: where does a beginner get stuck? (27 Dec 2026)

Read again, in order, as someone who knows only the lessons before it. This is about Steps 1 to 8, the main page. "Stuck line" is the first place where that reader gives up. Status **fixed** means rewritten on this branch.

| Lesson | Stuck line | Why | Status |
|---|---|---|---|
| Why DSA | `N × (N - 1) ÷ 2` | No reason given. "set", "bucket" and "on average" not explained | fixed |
| Signature | the Two Sum code | Needs dict and `enumerate`, taught later. "type hint", "online judge" | fixed |
| Loops | `lowest, best = float("inf"), 0` | The code uses none of enumerate or zip, which the page is about | fixed |
| Comprehensions | `[expr for x in items if condition]` | The normal loop is not next to it. `%` used one lesson early | fixed |
| Numbers | "toward minus infinity" | Six topics. `n * (n + 1) // 2` with no reason | fixed |
| References | "aliases", "snapshots", "backtracking" | Words from later lessons. Three cases in one code block | fixed |
| Pattern printing | "In this pyramid, how many stars?" | Best old lesson. But the pyramid is hidden until the guess is made, and `2 * i - 1` needs a small table | **fixed** |
| Digits, Primes, GCD, Big-O | | Rewritten earlier on this branch | fixed |
| String programs | `s[::-1]`, `Counter` | Shortcuts first, no loop. Three unrelated words | fixed |
| Constraints | "N <= 20 allows O(2^N) backtracking" | `2^N` and backtracking are far ahead. The code only times a loop | **fixed** |
| Arrays | "references, which are arrows" | A list of nine commands, no job is solved with them | **fixed** |
| Strings | `s, t, parts = "ab cd", "!", ["a", "b"]` | Eight commands on one packed line of names. Repeats String programs | **fixed** |
| Hash map and set | "turns a key into a number" | How does "ravi" become 5? Never shown. Rules before the idea | **fixed** |
| Linked list | `prev`, `cur`, `nxt` in the rules | Named before the reader knows what a node is, and not used in the code | **fixed** |
| Stack | "nearest one before me" | Otherwise clear. The bracket checker is drawn but never coded | **fixed** |
| Queue | "deque walks its blocks" | Engine detail. Eight commands, no real queue job in the code | **fixed** |
| Sorting | "Timsort finishes in O(N log N)" | How sorting works is never shown, but practice starts with bubble sort | **fixed** |
| Two pointers | "every step rules out an impossible choice" | Why may I move `r`? Only answered in the interview line | **fixed** |
| Sliding window | `nums[r] - nums[r - k]` | Why `r - k`? No turn-by-turn. The shrinking window is promised, not coded | **fixed** |
| Prefix sums | `seen = {0: 1}`, `cur - k` | Two ideas in one block. The second one is not explained at all | **fixed** |
| List pointers | `prev, cur = cur, nxt` | Reversal has no drawing. Two ideas in 15 packed lines | **fixed** |
| Monotonic stack | `temps[stack[-1]] < t` | A place inside a place. The word "monotonic" is never explained | **fixed** |
| Binary search | "flips from no to yes once" | Search on the answer comes before the reader has done one plain search | **fixed** |
| Intervals | `out[-1][1]` | Not explained: the end of the last range. `intervals[0][:]` too | **fixed** |
| Design | `min(val, self.st[-1][1]) if self.st else val` | Three things in one line. The idea talks about LRU, the code is MinStack | **fixed** |
| Recursion | "active frames holding local variables" | "frame" not explained. Waiting calls are drawn, but not the way back | **fixed** |
| Think recursively | "recursive leap of faith" | Tells the reader to trust it. The example is a different problem from the picture | **fixed** |
| Backtracking | `bt(i + 1)` twice | Nobody says why it is called twice. No trace of `path` | **fixed** |
| Constraint search | `c in col or r-c in d1 or r+c in d2` | Why `r - c` is the same on a diagonal is never shown | **fixed** |
| Binary trees | `inorder(node.left) + [node.val] + inorder(node.right)` | Three orders at once, no walk through one of them | **fixed** |
| Tree DFS | `nonlocal best`, `1+max(l,r)` | Diameter is a second, harder problem packed into the first | **fixed** |
| Tree BFS | `q.extend(c for c in (n.left,n.right) if c)` | Packed line. The queue is drawn well, the code does not look like it | **fixed** |
| BST | `node.left = insert(node.left, v)` | Why assign the result back? Not said | **fixed** |
| Heaps | "children 2i+1 and 2i+2" | How a push moves up is never shown. Min-heap for the *largest* needs a slow example | **fixed** |
| Tries | `node.setdefault(ch, {})` | Dicts inside dicts are never printed, so the reader can't picture them | **fixed** |
| Graphs | "O(V + E) memory" | V and E come before a small picture with names | **fixed** |
| BFS and DFS | `if 0<=nx<R and 0<=ny<C and g[nx][ny]` | Six levels deep. BFS is in the title, but only DFS is coded | **fixed** |
| Topological sort | "indegree", "seed the deque" | Good example, but the counts are never shown going down | **fixed** |
| Union-find | `parent[x] = parent[parent[x]]` | Hard line with no picture. `union` is never written as a function | **fixed** |
| Shortest paths | `if d > dist[u]: continue` | "Stale" entry: how can an old entry be in the heap? Not shown | **fixed** |
| Greedy | "Check safety by swapping choices" | A proof idea with no example | **fixed** |
| DP on a line | `max(cur, prev + x)` | House Robber's choice is never put in words | **fixed** |
| DP on grids | `dp[i-1][j-1]+1` | The letter table is never filled by hand | **fixed** |
| Knapsack | "dp[c] stores the best value that fits" | Starts with the table. Why the loop goes down is only in a quiz | **fixed** |
| Bits | `bin(13)` gives `0b1101` | How 13 becomes 1101 is never taught | **fixed** |
| Maths and matrices | "Use % M at every step" | Never explained or used. Two topics on one page | **fixed** |

**The same five habits cause most of it:**

1. A list of commands instead of one small job done step by step.
2. The rule comes before the reader has seen why.
3. Two or three steps packed into one line of code.
4. New words used as if known.
5. The hardest line of the code is the one that is not explained.

---

## 4. Order of the work

**Status 28 Dec 2026: all 49 lessons are rewritten or fixed on this branch.** The list below was the plan.

1. **M1 and M0**: done on this branch, except a small fix in pattern printing.
2. **M2 Constraints**, because its table is wrong.
3. **M3**, then **M4**: fix the broken promises in § 1.1, starting with Sorting.
4. **M5 to M10** in order.

One module at a time, with validators, tests and build after each.

**Decisions needed from the owner**

- D17: change it to match the new rubric? (§ 2)
- Split the other crowded lessons too (§ 1.6)? Suggested: yes, the number programs split shows why.
- Step titles "AI engineer must know" and "Watch and read next": change them for DSA?

## 5. Second round: written for 18+, not for children (28 Dec 2026)

The owner read the live lesson on digits and stopped at "`482 % 10` gives 2. The `%` sign means what is left over." The word **remainder** was missing, and so was the division. The first rewrite had replaced technical words with vague ones. That was a mistake in the writing, not a decision of the owner.

**The standard for every lesson and question from now on**

1. The reader is a fresher, 18 or older. They know school maths and normal English, and are new to coding.
2. Technical words stay. A new one gets its meaning in brackets right after it.
3. Say the operation, show the calculation, then name the result.
4. No childish tone. Easy means clear steps in the right order.

| Before | Now |
|---|---|
| `%` means "what is left over" | `482 % 10` divides 482 by 10 and gives the **remainder** (the part left after dividing): 10 × 48 = 480, 482 − 480 = 2 |
| the boss of a group | the **root** (the representative of the group) |
| cut the list, take a piece | slice the list, take a **subarray** or **substring** |
| a round of the loop | an **iteration** (one run of the loop) |
| the partner number | the **complement** (the number that is missing for the target) |
| a number goes in, comes out | it is **pushed**, **popped**, added or removed |

**Result:** all 49 lessons edited, local only. Code, checks and links are unchanged.
