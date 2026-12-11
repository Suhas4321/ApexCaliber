# WO-05: M3 "Linear data structures" (6 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml).
> Branch: `wo/05-m3-linear` from `feat/dsa-concept-first`. Released by the owner on: 11 Dec 2026
>
> **Review 11 Dec 2026 · gate 7/7 · ACCEPT WITH FIXES.** Rejects: none. Fixed in place (`51134ef`): 2 jargon words, the hook's coupling count and the queue story (both errors were in this order). New validator rules: none.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m3-linear/arrays.lesson.yaml` | **Convert** `arrays.lesson.draft.yaml` (changes listed in § Lesson 1) |
| 2 | `content/dsa/m3-linear/strings.lesson.yaml` | **New** |
| 3 | `content/dsa/m3-linear/hash-map-set.lesson.yaml` | **Copy** the golden reference (changes listed in § Lesson 3) |
| 4 | `content/dsa/m3-linear/linked-list.lesson.yaml` | **New** |
| 5 | `content/dsa/m3-linear/stack.lesson.yaml` | **Convert** `stack.lesson.draft.yaml` (changes listed in § Lesson 5) |
| 6 | `content/dsa/m3-linear/queue-deque.lesson.yaml` | **New** |
| 7 | `content/dsa/m3-linear/*.lesson.draft.yaml` (3 files) | **Delete** in the last commit |

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist.
- Problem slugs, the 14 old lesson ids in `content/learning_paths.yaml`, and every other track's `content/<track>/` folder.

## Rules that apply to all 6 lessons

- Plan rows: `content/dsa/plan.yaml`, module `dsa-m3`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there.
- `level: beginner`, `tier: B`, `minutes: 5`.
- Core reading **380–420 words** (validator range 300–480).
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- `deck`: exactly 1 card, `level: core`.
- `resources`: exactly 2, both `kind: docs`, from: `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`.
- Analogies are fixed below. Use exactly the scene given, in your own words.

## Lesson 1: `dsa-m3-arrays` (convert the draft)

Keep the draft's text. Make exactly these changes:
1. `prereqs: [dsa-m2-constraints]` (plan).
2. Add a **second predict** after the first, exactly:
   - prompt: `"nums = [5, 1, 4]`, then `nums.sort()`, then `print(nums[-1])`. What prints?"` (write the code parts in backticks)
   - choices: `"4"`, `"5"`, `"1"`; `answer: 1`
   - reveal (≤ 3 sentences): `sort()` orders the list in place, smallest first, and `[-1]` is the last item, so the largest, 5.
3. `practice.signals`: keep the draft's 4 signals, but rewrite them in **block style** (`- when:` / `think:` on separate lines). Never use `{ }`.
4. Delete the header comments and the "Proposed extension" comment.

Core pattern? **No.** Write signals.

## Lesson 2: `dsa-m3-strings` (new)

- **Hook (`question`)**, use exactly: "You build a 10,000-line report by adding each line to a string with `+=`. The last lines take far longer to add than the first. Why would adding text get slower?"
- **The one idea:** a Python string can never change in place, so every "change" builds a new string. Collect the pieces in a list and `"".join()` them once.
- **Idea figure** (`kind: code`, `lang: text`, ≤ 5 lines): `s = "cat"` → `s.upper()` gives a new `"CAT"` → `s` is still `"cat"`. Show the two strings side by side.
- **Analogy (fixed):** a printed notice on a college notice board. To fix one typo you print a whole new notice; the old one doesn't change. `breaks`: Python sometimes reuses memory for `+=` as a shortcut, but you can't rely on it, and slicing still copies.
- **Example figure** (`lang: python`, a cost comment on every line except the first). Include exactly these operations: `len(s)` O(1), `s[i]` O(1), `s + t` O(N+M), `"".join(parts)` O(total length), `s.split()` O(N), `s[::-1]` O(N), `"ab" in s` "O(N) usually".
- **Visual figure** (`kind: bars`, `unit: plain`): "Characters copied to build 10,000 lines of 10 characters". Bars: `+= (worst case)` = 500050000, `join` = 100000. Caption must say "worst case", because CPython's shortcut can make `+=` faster.
- **Predict 1:** about how many characters the worst-case `+=` loop copies (choices about 100,000 / about 1,000,000 / about 500,000,000; answer the last). The reveal shows 10 × (1 + 2 + … + 10,000) ≈ 500 million.
- **Predict 2 (exact):** "`s = "abc"`, `t = s`, `s += "d"`, then `print(t)`. What prints?" choices `abc` / `abcd` / `an error`; `answer: 0`. Reveal: `+=` built a new string for `s`; `t` still names the old one.
- **Checks:** (1) concept trap: "What does `s[0] = "B"` do when `s = "cat"`?" → TypeError (strings can't change in place). (2) task fit: reversing the words in a sentence → `" ".join(reversed(s.split()))` vs alternatives.
- **When not to use** (`real_life.use` paragraph 2): for many edits to one text, use a list of characters, then join.
- **Story (illustrative):** a log exporter that used `+=` in a loop and timed out on large days; switching to a list plus join fixed it.
- **Deck card:** "Why are Python strings immutable, and what does it cost you?"
- **deeper:** `str.join` vs `+=` shortcut details; slicing copies; `ord`/`chr` for character arithmetic.
- Core pattern? **No.** Write 3–5 signals, for example around "palindrome", "reverse words", "longest substring", "anagram".

## Lesson 3: `dsa-m3-hash-map-set` (copy the golden reference)

1. Copy `docs/work-orders/GOLDEN_REFERENCE.lesson.yaml` to `content/dsa/m3-linear/hash-map-set.lesson.yaml`.
2. Delete every comment line.
3. Replace the whole `signals:` list with exactly: `signals: TODO(owner)`
4. Change nothing else.

Core pattern? **Yes** → `signals: TODO(owner)`. The validator will print `INCOMPLETE`. That is expected.

## Lesson 4: `dsa-m3-linked-list` (new)

- **Hook (exact):** "A train has 12 coaches. To reach coach 9 you walk through coaches 1 to 8, yet adding a coach in the middle only means changing two couplings. Why is one move slow and the other fast?"
- **The one idea:** each node holds a value and an arrow (`next`) to the next node. You can't jump to position k, you walk. But once you're at a node, linking a new one after it is one step.
- **Idea figure** (`kind: code`, `lang: text`): `head -> [3 | •] -> [7 | •] -> [1 | None]`, with the line "walk: follow next until None".
- **Analogy (fixed):** a college treasure hunt where each clue says where the next clue is hidden. `breaks`: real clues can't be re-pointed in one move; in code, changing `next` is one assignment, and losing the only arrow to the rest loses the rest.
- **Example figure** (`lang: python`, ≤ 16 lines): a `ListNode` class with `val` and `next`; build 3 → 7 → 1; walk it with `while node:`. Cost comments: read the head O(1), reach the k-th node O(k), insert after a node you hold O(1), search by value O(N).
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps on 10,000 items". Bars: `list: item 9,000` = 1, `linked: item 9,000` = 9000, `list: insert at front` = 10000, `linked: insert at front` = 1.
- **Predict 1:** steps to reach the 9,000th node (choices 1 / about 9,000 / about 100,000,000; answer about 9,000).
- **Predict 2 (exact):** the list 3 → 7 → 1, with code `node = head`, `total = 0`, `while node: total += node.val; node = node.next`, then `print(total)` (show it on separate lines). Choices `3` / `11` / `21`; `answer: 1`.
- **Checks:** (1) trap: why `node.next = new` before saving the old `node.next` loses the rest of the list. (2) task fit: frequent inserts in the middle of a playlist while you hold the position → linked list, vs list, vs dict.
- **When not to use:** you need item k by index often → a Python list.
- **Story (illustrative):** a music player whose "play next" insert into a list of 50,000 songs shifted every song; a linked list of the queue made it one step.
- **Deck card:** "When would you choose a linked list over an array?"
- **deeper:** doubly linked lists; the dummy head node trick; why Python's list is not a linked list.
- Core pattern? **No.** Write signals (for example: "reverse a linked list", "merge two sorted lists", "middle node", "cycle").

## Lesson 5: `dsa-m3-stack` (convert the draft)

Keep the draft's text. Make exactly these changes:
1. `prereqs: [dsa-m3-linked-list]` (plan).
2. `practice.asked`: copy the plan's order exactly: `[valid-parentheses, implement-queue-using-stacks, min-stack, evaluate-reverse-polish-notation, daily-temperatures, asteroid-collision]`.
3. Add a **second predict**, exactly:
   - prompt: "`s = []`, then for each `ch` in `"abc"` the code runs `s.append(ch)`. What does `print(s.pop() + s.pop())` show?"
   - choices: `"ab"`, `"cb"`, `"bc"`; `answer: 1`
   - reveal: the first `pop` takes the newest item, `"c"`, and the second takes `"b"`, so the result is `"cb"`.
4. Replace the `signals:` list with exactly `signals: TODO(owner)`.
5. Delete the header comments.

Core pattern? **Yes** (the stack pattern starts here) → `signals: TODO(owner)`.

## Lesson 6: `dsa-m3-queue-deque` (new)

- **Hook (exact):** "At a railway ticket counter, the first person in line is served first. If you kept the line in a Python list, why would serving each person get slower as the line grows?"
- **The one idea:** a queue serves the oldest item first (FIFO, first in, first out). `collections.deque` adds and removes at both ends in one step. A list's `pop(0)` shifts every item.
- **Idea figure** (`kind: code`, `lang: text`): `front <- [ a | b | c | d ] <- back`, with "popleft() takes a, append(e) adds at the back".
- **Analogy (fixed):** a city bus where people board at the back door and leave by the front door. `breaks`: a deque also lets you add and remove at the front, which a bus doesn't; and reading the middle, `q[i]`, is slow.
- **Example figure** (`lang: python`): `from collections import deque`; `q = deque()`; `append` O(1), `popleft` O(1), `appendleft` O(1), `pop` O(1), `q[0]` O(1), `q[i]` in the middle O(N); then a contrast line `lst.pop(0)  # O(N) shifts every item`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Item shifts to serve 100,000 people". Bars: `list.pop(0)` = 4999950000, `deque.popleft()` = 0. Caption: the list shifts 0 + 1 + … + 99,999 items; the deque shifts none.
- **Predict 1:** total shifts for the list (choices about 100,000 / about 5,000,000,000 / 0; answer about 5,000,000,000).
- **Predict 2 (exact):** "`q = deque([1, 2, 3])`, then `q.append(4)`, then `q.popleft()`. What does `print(list(q))` show?" Choices `[1, 2, 3]` / `[2, 3, 4]` / `[1, 2, 3, 4]`; `answer: 1`.
- **Checks:** (1) trap: why `list.pop(0)` in a loop is O(N²) in total. (2) task fit: "process print jobs in the order they arrive" → deque, vs stack, vs set.
- **When not to use:** you need the newest item first → stack; you need the smallest first → heap (later lesson).
- **Story (illustrative):** a backlog large enough that the O(N) shift really dominates (reviewed: a college results portal with 2 million queued events; a small print queue can't stall on `pop(0)`).
- **Deck card:** "Why use collections.deque instead of a list for a queue?"
- **deeper:** BFS uses a queue (later lessons); `maxlen=` for a sliding window of recent items; `queue.Queue` is for threads, not algorithms.
- Core pattern? **No.** Write signals (for example: "process in order of arrival", "level by level", "minimum steps", "last K items").

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m3-linear
```
Must end with `6 checked · 0 failed · 2 incomplete (TODO(owner) signals)`. The two incomplete lessons must be `dsa-m3-hash-map-set` and `dsa-m3-stack`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
git diff --name-only feat/dsa-concept-first...HEAD
```
Must list only the 6 `*.lesson.yaml` files and the 3 deleted `*.lesson.draft.yaml` files.

```bash
ls content/dsa/track.yaml
```
Must fail ("No such file").

Also: run every Python snippet in the 6 lessons, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 4 command outputs, the snippet outputs, and the list of commits (`git log --oneline feat/dsa-concept-first..HEAD`). Nothing else.
