# DSA question audit: can a complete beginner follow them? (28 Dec 2026)

**What was checked:** all 197 DSA questions in `content/questions/` (worlds 1 to 12, 43 to 46).
**How:** each one was read as a fresher who has only finished the lessons before it, with the same test as the lessons: do I know every word, do I know why this step happens, is there only one new idea, can I do the next line by hand?
**Result:** all 197 were rewritten in plain words. In 7 the task text itself was already clear, so there only the examples, hints and explanation changed. Branch `content/dsa-beginner-pilots`, local only.

## 1. Where a fresher got stuck

These came up in almost every world:

| # | Problem | Example (before) | Now |
|---|---|---|---|
| 1 | Words nobody explained | "contiguous", "invariant", "sentinel", "amortized", "memoised" | A new word is explained where it first stands in the question, or it is gone |
| 2 | The slow way was criticised, not explained | "It wastes work because…" | First it says in one or two sentences what the simple way does |
| 3 | The idea came as a formula | `dp[i][j] = max(dp[i][k] + …)` | The idea in words, with small numbers |
| 4 | Hint 1 gave a name or a rule | "Kahn's algorithm", "This is a minimum spanning tree" | Hint 1 is a question about a small case that you can answer on paper |
| 5 | Hint 3 was packed | several steps in one line with `;` | Easy pseudo-code, one step per line |
| 5b | Hint 3 was squashed on the page | the file had one step per line, the page showed one long line (found in the browser, 196 questions) | Marked as a code block, so every step has its own line |
| 6 | No walk through by hand | proof and options, but no numbers | Each explanation follows a small example, then says why the tricky lines are there |
| 7 | Examples without a reason | input and output only | Every example says why this is the answer |
| 8 | Names without meaning | Floyd, Kadane, Dijkstra, Prim | The idea first, the name at the end |

## 2. World by world

| World | Questions | What was hardest for a fresher |
|---|---|---|
| 43 Warm-up | 26 | Short texts that jumped over the first step; `%` and `//` used without a word |
| 1 Arrays and hashing | 22 | "Hash map" as a magic word; prefix and suffix products; bucket by count |
| 2 Two pointers | 12 | Why a pointer may move and nothing is lost |
| 3 Sliding window | 8 | "Window", "at most k", when the left side moves |
| 4 Stack | 11 | "Monotonic stack"; what waits on the stack and why |
| 5 Binary search | 10 | Searching for an answer and not for a place in a list |
| 6 Linked lists | 13 | Order of the arrow changes; the helper node; the circle proof |
| 7 Trees | 20 | What a call returns, and what it only remembers |
| 8 Heaps | 7 | Why the smallest is on top when you want the biggest; minus signs |
| 9 Backtracking | 8 | Undo; why a copy is saved; skipping equal numbers |
| 10 Graphs | 16 | Graph words (edge, indegree, component); named algorithms with no picture |
| 11 Greedy and intervals | 9 | Why the greedy choice is safe; sort by start or by end |
| 12 Dynamic programming | 19 | What one table entry means; loop order; formulas first |
| 44 Tries | 3 | A path is not yet a word |
| 45 Bits | 6 | XOR, `&`, shifts without a small binary example |
| 46 Math and matrix | 7 | In-place steps without a picture of the grid |

## 3. What was changed and what not

**Changed:** the task text, the reason under each example, the simple way, the idea, the 3 hints, and the explanation of the solution.

**Not changed:** code, tests, limits, examples (input and output), quizzes, practice drills, stories, the interview script, complexity lines, and all ids and links. A script compared every file with the old one: only the fields above differ. The key phrases that the "spot the pattern" part looks for are still in every task text.

**So these parts can still be hard for a fresher:** the quizzes, the drills, the interview script, the comments in the solution code, and the one-line cost notes. They were not reviewed in this pass.

**Traces:** the ones with longer number rows (coins, heaps, stock with cooldown, robber, circle search, powers, bits and others) were checked with code. The shorter ones were worked out by hand.

## 4. Checks

- Question checker (`scripts/validate_content.py`), all 16 worlds: 197 checked, 0 failed. After the code-block change to hint 3, all 197 were checked against the schema again.
- Tests: see `docs/HANDOFF.md` § 4.78.
- Browser (test copy): a few question pages at desktop and phone width, nothing sticks out; the 38 lessons from the same branch were measured at phone width, nothing sticks out. Not every question page was opened.

## Second round: written for 18+ (28 Dec 2026)

All 197 questions were edited again to the standard in `docs/dsa-lesson-audit.md` § 5: technical words stay and get their meaning in brackets, and the calculation is shown. Changed fields: task, reasons for the examples, simple way, key idea, hints 1 and 2, explanation. One drill hint now says "remainder".

**Not reviewed:** stories, interview scripts, twists, the other drills, quizzes and the notes in the step-by-step viewer.
