# WO-06: M4 "Patterns on linear data" (9 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the 6 reviewed M3 lessons in `content/dsa/m3-linear/` for shape (never copy their words).
> Branch: `wo/06-m4-patterns` from `feat/dsa-concept-first`. Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`). Use them exactly.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m4-linear-patterns/sorting.lesson.yaml` | **New** |
| 2 | `content/dsa/m4-linear-patterns/two-pointers.lesson.yaml` | **New** |
| 3 | `content/dsa/m4-linear-patterns/sliding-window.lesson.yaml` | **New** |
| 4 | `content/dsa/m4-linear-patterns/prefix-sums.lesson.yaml` | **New** |
| 5 | `content/dsa/m4-linear-patterns/list-pointers.lesson.yaml` | **New** |
| 6 | `content/dsa/m4-linear-patterns/monotonic-stack.lesson.yaml` | **New** |
| 7 | `content/dsa/m4-linear-patterns/binary-search.lesson.yaml` | **New** |
| 8 | `content/dsa/m4-linear-patterns/intervals.lesson.yaml` | **New** |
| 9 | `content/dsa/m4-linear-patterns/design.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude fixed the sorting and design problem lists on 11 Dec 2026); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, and `content/dsa/m3-linear/`.

## Rules that apply to all 9 lessons

- Plan rows: `content/dsa/plan.yaml`, module `dsa-m4`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly.
- `level: beginner`, `tier: B`, `minutes: 5`.
- Core reading **380–420 words** (validator range 300–480).
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`), like M3.
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** 8 lessons are Core or Important patterns → `signals: TODO(owner)` (the validator prints `INCOMPLETE`; that is expected). Only lesson 1 (sorting) gets 3–5 written signals.

## Lesson 1: `dsa-m4-sorting`

- **Hook (exact):** "A teacher gets 600 answer sheets in random order and must check that no roll number appears twice. Comparing every sheet with every other takes ages. How does sorting the pile first make it quick?"
- **The one idea:** sorting costs O(N log N) once. Afterwards, equal items sit side by side and ranges are contiguous, so one scan finds duplicates, pairs and overlaps.
- **Idea figure** (`kind: code`, `lang: text`): `[7, 2, 9, 2, 5]` → `sorted` → `[2, 2, 5, 7, 9]`, with the line "duplicates are now neighbours".
- **Analogy (fixed):** the teacher arranging answer sheets by roll number before checking. `breaks`: sorting loses the original order; if you need the original positions, sort `(value, index)` pairs.
- **Example figure** (`lang: python`): `sorted(nums)` O(N log N) new list; `nums.sort()` O(N log N) in place, returns `None`; `sorted(words, key=len)`; `reverse=True`; then a duplicate check comparing `nums[i] == nums[i + 1]` in one O(N) loop.
- **Visual figure** (`kind: bars`, `unit: plain`): "Comparisons to find a repeat among 600 roll numbers". Bars: `every pair` = 179700, `sort, then scan` = 6136. Caption must say the sort count is an estimate (N log₂ N plus one scan).
- **Predict 1:** about how many comparisons "every pair" needs for 600 sheets (choices about 600 / about 180,000 / about 360,000; answer about 180,000). Reveal: 600 × 599 ÷ 2 = 179,700.
- **Predict 2 (exact):** "`nums = [3, 1, 2]`, then `print(sorted(nums), nums)`. What prints?" Choices `[1, 2, 3] [3, 1, 2]` / `[1, 2, 3] [1, 2, 3]` / `[3, 1, 2] [1, 2, 3]`; `answer: 0`. Reveal: `sorted` returns a new list and leaves `nums` alone.
- **Checks:** (1) trap: what `nums = nums.sort()` leaves in `nums` → `None`, because `sort()` sorts in place and returns `None`. (2) task fit: "do any two meetings overlap?" → sort by start, then compare neighbours (vs compare every pair, vs a set of start times).
- **When not to use:** a single lookup ("is 7 in the list?") is O(N) without sorting; sorting first only pays off when you then ask many questions or need neighbours.
- **Story (illustrative):** a college fest registration desk checked 20,000 sign-ups for repeat phone numbers by comparing every pair; sorting by phone number and comparing neighbours finished at once.
- **Deck card:** "When is sorting first worth its O(N log N) cost?"
- **deeper:** Python's sort is stable (equal items keep their order), and why that matters when sorting twice by different keys; `key=` functions; counting sort when values are small whole numbers.
- **resources:** `https://docs.python.org/3/howto/sorting.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **No.** Write 3–5 signals, for example "duplicates", "closest pair", "group equal items", "meeting overlap".

## Lesson 2: `dsa-m4-two-pointers`

- **Hook (exact):** "To check that "racecar" reads the same both ways, you could reverse it and compare the copy. How could you check it with no copy at all, walking in from both ends?" (In YAML, write the inner quotes as `\"racecar\"` inside a double-quoted string, or use single quotes outside.)
- **The one idea:** two indexes walk the data, and every step rules something out, so the whole job is O(N) time and O(1) extra space. Two shapes: from both ends towards the middle (palindrome, pair sum on sorted data), and both from the left at different speeds (a "read" and a "write" pointer, as in move-zeroes).
- **Idea figure** (`kind: code`, `lang: text`): `r a c e c a r` with `l` under the first `r` and `r` under the last, and "compare, then l += 1, r -= 1".
- **Analogy (fixed):** two wardens checking a long hostel corridor, one from each end, meeting in the middle. `breaks`: the wardens can skip no room, but in a sorted pair search, moving one pointer safely skips many pairs; that only works because the data is sorted.
- **Example figure** (`lang: python`): pair sum on a sorted list: `l, r = 0, len(nums) - 1`; `while l < r:` compare `nums[l] + nums[r]` to `target`; move `l` up if too small, `r` down if too big.
- **Visual figure** (`kind: bars`, `unit: plain`): "Checks to find a pair with a given sum in 10,000 sorted numbers". Bars: `every pair` = 49995000, `two pointers (at most)` = 9999.
- **Predict 1:** at most how many steps two pointers takes on 10,000 numbers (choices about 10,000 / about 50,000,000 / about 100; answer about 10,000).
- **Predict 2 (exact):** "`nums = [1, 3, 4, 6, 9]`, `target = 7`. The loop starts with `l = 0`, `r = 4`, moves `l` right when the sum is too small and `r` left when it is too big. Which `(l, r)` does it stop at?" Choices `(0, 3)` / `(1, 2)` / `(2, 3)`; `answer: 0`. Reveal: 1 + 9 = 10 is too big, so `r` moves to 3; 1 + 6 = 7 matches. The pair 3 + 4 is never reached.
- **Checks:** (1) trap: running the both-ends pair search on an **unsorted** list can miss the answer, because moving a pointer no longer rules anything out. (2) task fit: "move every 0 to the end, keep the other numbers in order, no new list" → a read pointer and a write pointer (vs sorting, vs a new list).
- **When not to use:** unsorted data where you need a pair sum → a hash map (M3) is O(N) without sorting.
- **Story (illustrative):** a photo app removed blank frames from a burst by building a new list each time; a write pointer that copied only the kept frames forward did it in place in one pass.
- **Deck card:** "How do you know two pointers is safe to use on a problem?"
- **resources:** `https://docs.python.org/3/tutorial/datastructures.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 3: `dsa-m4-sliding-window`

- **Hook (exact):** "A shop owner wants the best 7-day sales total in a year of daily figures. Adding up 7 fresh days for every start day repeats work. What can you reuse from one week to the next?"
- **The one idea:** keep a window `[l, r]` over a contiguous run. Add the item entering on the right; when the window breaks its rule (or grows past size k), remove the item leaving on the left. Each item enters once and leaves once, so it is O(N).
- **Idea figure** (`kind: code`, `lang: text`): `2 [1 5 1] 3 2` → slide → `2 1 [5 1 3] 2`, with "add 3, drop 1".
- **Analogy (fixed):** the view from a train window: as the train moves, one scene enters on the right and one leaves on the left; you never repaint the whole view. `breaks`: a train window has a fixed width, but many window problems grow and shrink the window to keep a rule true.
- **Example figure** (`lang: python`): best sum of `k` consecutive numbers: sum the first `k` once, then for each `r` from `k`, `window += nums[r] - nums[r - k]` and keep the best.
- **Visual figure** (`kind: bars`, `unit: plain`): "Numbers read to find the best 1,000-day run in 100,000 days". Bars: `re-add each window` = 99001000, `slide the window` = 199000.
- **Predict 1:** about how many numbers re-adding each window reads (choices about 200,000 / about 100,000,000 / about 1,000; answer about 100,000,000). Reveal: 99,001 windows × 1,000 numbers.
- **Predict 2 (exact):** "`nums = [2, 1, 5, 1, 3, 2]` and the window size is 3. What is the largest window sum?" Choices `8` / `9` / `10`; `answer: 1`. Reveal: the windows sum to 8, 7, 9 and 6; the best is 5 + 1 + 3 = 9.
- **Checks:** (1) trap: why a shrinking window fails for "longest run with sum K" when **negative** numbers appear (removing an item can raise the sum, so the rule never settles) → prefix sums with a hash map (next lesson). (2) task fit: "longest stretch of days with at most 2 absences" → a variable window (vs sorting, vs binary search).
- **When not to use:** the items you need are not next to each other (any subset, not a run) → a different pattern.
- **Story (illustrative):** a fitness app recomputed each user's 30-day step total from scratch every night; keeping a running total that added today and dropped day 31 made the nightly job a few additions per user.
- **Deck card:** "What makes a problem a sliding window problem?"
- **resources:** `https://docs.python.org/3/library/collections.html#collections.deque`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 4: `dsa-m4-prefix-sums`

- **Hook (exact):** "A cricket scorer is asked 1,000 times how many runs came between two overs. Adding the overs each time is slow. What single running number turns each answer into one subtraction?"
- **The one idea:** `prefix[i]` is the sum of the first `i` items, with `prefix[0] = 0`, so a list of N items has N + 1 prefix values. The sum of items `l` to `r` is `prefix[r + 1] - prefix[l]`. With a hash map of prefix values seen so far, you can count runs that sum to K in one pass, even with negative numbers.
- **Idea figure** (`kind: code`, `lang: text`): `nums   = [3, 1, 4, 1, 5]` / `prefix = [0, 3, 4, 8, 9, 14]` / `sum of 1, 4, 1 = 9 - 3 = 6`.
- **Analogy (fixed):** a car's odometer: the distance between two towns is the second reading minus the first; nobody re-measures the road. `breaks`: subtraction only works for things you can undo, like sums and counts; there is no "prefix maximum" you can subtract.
- **Example figure** (`lang: python`): build `prefix` in one loop; answer a range query with one subtraction; then the counting version with a dict `seen = {0: 1}`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Additions to answer 1,000 range questions on 100,000 numbers (worst case)". Bars: `add each range` = 100000000, `prefix sums` = 101000. Caption: building the prefix list once costs 100,000; each answer is then one subtraction.
- **Predict 1:** worst-case additions for "add each range" (choices about 100,000 / about 100,000,000 / about 1,000; answer about 100,000,000).
- **Predict 2 (exact):** "`nums = [3, 1, 4, 1, 5]` and `prefix = [0, 3, 4, 8, 9, 14]`. What does `print(prefix[4] - prefix[1])` show?" Choices `6` / `9` / `5`; `answer: 0`. Reveal: it is the sum of `nums[1]` to `nums[3]`, which is 1 + 4 + 1 = 6.
- **Checks:** (1) trap: why the prefix list starts with an extra 0 (so ranges that start at index 0 work: `prefix[r + 1] - prefix[0]`). (2) task fit: "count runs that sum to K; numbers can be negative" → prefix sums plus a hash map (vs sliding window, vs sorting).
- **Practice note:** the plan's first problem, `leaders-in-an-array`, keeps a running value from the **right** (the largest so far). Say so in one sentence in `real_life.use`, as the gentlest example of "keep a running value instead of rescanning".
- **When not to use:** the data changes between questions → rebuilding the prefix list each time loses the benefit.
- **Story (illustrative):** a hostel mess dashboard answered "meals served between two dates" by adding daily counts on every request; storing a running total per day made each request one subtraction.
- **Deck card:** "How do prefix sums turn a range question into O(1)?"
- **resources:** `https://docs.python.org/3/library/itertools.html#itertools.accumulate`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? Important → `signals: TODO(owner)`.

## Lesson 5: `dsa-m4-list-pointers`

- **Hook (exact):** "You stand at the start of a hiking trail of unknown length. How can two friends find its midpoint in one walk, without measuring the trail first?"
- **The one idea:** two pointers move along a linked list at different speeds. When `fast` (2 steps) reaches the end, `slow` (1 step) is at the middle. If the list loops, `fast` laps `slow` and they land on the same node (Floyd's cycle check). Reversal rewires `next` with three names: `prev`, `cur`, `nxt`.
- **Idea figure** (`kind: code`, `lang: text`): `1 -> 2 -> 3 -> 4 -> None` with `slow` and `fast` positions after each step, ending "slow is at 3".
- **Analogy (fixed):** two friends on a jogging track, one running twice as fast. On a straight trail the fast one reaches the end when the slow one is halfway; on a closed loop the fast one catches up from behind. `breaks`: friends can see each other, but pointers only know they met by checking it is the **same node** (`slow is fast`), not the same value.
- **Example figure** (`lang: python`): the middle (`while fast and fast.next: slow, fast = slow.next, fast.next.next`), then the 4-line reversal with `prev`, `cur`, `nxt`. Reuse the M3 `ListNode` name.
- **Visual figure** (`kind: bars`, `unit: plain`): "Loop steps to find the middle of 10,000 nodes". Bars: `count, then walk half` = 15000, `slow and fast` = 5000.
- **Predict 1:** how many loop steps slow-and-fast takes on 10,000 nodes (choices about 5,000 / about 10,000 / about 20,000; answer about 5,000).
- **Predict 2 (exact):** "The list is `1 -> 2 -> 3 -> 4`. With `slow = fast = head` and `while fast and fast.next: slow, fast = slow.next, fast.next.next`, what is `slow.val` at the end?" Choices `2` / `3` / `4`; `answer: 1`. Reveal: with an even count, this loop stops on the second of the two middle nodes, 3.
- **Checks:** (1) trap: checking for a cycle by comparing **values** fails when two nodes hold the same number; compare nodes with `is`. (2) task fit: "detect a cycle using O(1) extra memory" → slow and fast pointers (vs a set of visited nodes, vs counting to a limit).
- **When not to use:** you can afford O(N) memory and want the simplest code → a set of visited nodes is fine.
- **Story (illustrative):** a playlist feature's "next song" links accidentally looped back after an edit, and the player spun forever; a slow/fast check on save caught the loop before it shipped.
- **Deck card:** "Explain how slow and fast pointers find a cycle."
- **resources:** `https://docs.python.org/3/tutorial/classes.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 6: `dsa-m4-monotonic-stack`

- **Hook (exact):** "For each day's temperature you want the number of days until a warmer one. Looking ahead from every day is slow. What if each day waited on a pile until a warmer day answered it?"
- **The one idea:** keep a stack of indexes still waiting for an answer, ordered so their values only go down. Each new item pops every smaller waiting item (answering it), then waits itself. Every index is pushed once and popped at most once, so the nested `while` is still O(N) in total.
- **Idea figure** (`kind: code`, `lang: text`): temps `30 28 29 35`; show the stack after each day and which days get answered by 29 and by 35.
- **Analogy (fixed):** students standing in a row for a class photo, each looking right for the first taller student. `breaks`: in the photo everyone looks at once; the stack walks left to right and answers people only when the taller one arrives.
- **Example figure** (`lang: python`): days-until-warmer: `ans = [0] * len(temps)`, `stack = []`, the `for` loop with the inner `while stack and temps[stack[-1]] < t:` pop and fill `ans[j] = i - j`, then `stack.append(i)`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Comparisons on 10,000 days that only get colder (worst case)". Bars: `look ahead from each day` = 49995000, `monotonic stack (at most)` = 20000. Caption: at most 10,000 pushes and 10,000 pops.
- **Predict 1:** worst-case comparisons when looking ahead from each day (choices about 20,000 / about 50,000,000 / about 10,000; answer about 50,000,000).
- **Predict 2 (exact):** "`temps = [30, 28, 29, 35]`. For each day, how many days until a warmer day (0 if none)?" Choices `[3, 1, 1, 0]` / `[1, 1, 1, 0]` / `[3, 2, 1, 0]`; `answer: 0`. Reveal: 30 waits until 35 (3 days); 28 is answered by 29 the next day; 29 by 35; 35 never.
- **Checks:** (1) trap: pushing **values** instead of indexes loses how far away the answer is. (2) task fit: "for each share price, the next higher price" → monotonic stack (vs sorting, vs binary search).
- **When not to use:** you need the k-th largest overall, not "next greater" → a heap (M7).
- **Story (illustrative):** a weather widget computed "days until warmer" by scanning ahead from every day; with a year of hourly readings it timed out, and a single stack pass fixed it.
- **Deck card:** "Why is a monotonic stack O(N) even though it has a while loop inside a for loop?"
- **resources:** `https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 7: `dsa-m4-binary-search`

- **Hook (exact):** "A friend picks a number from 1 to 1,000,000 and only answers "higher" or "lower". At most how many guesses do you need, and why so few?" (Quote handling as in lesson 2.)
- **The one idea:** each guess halves what is left, so N items need about log₂ N steps: 20 for a million. It needs sorted data, or a yes/no question that flips only once as the answer grows ("can I finish at speed s?"). The second use is called "binary search on the answer".
- **Idea figure** (`kind: code`, `lang: text`): `lo=1 hi=1,000,000 → mid=500,000 → "lower" → hi=499,999 …`, ending "about 20 halvings".
- **Analogy (fixed):** looking up a word in a printed dictionary: open near the middle, then keep only the half that can hold the word. `breaks`: you never open exactly the middle page, and for "search on the answer" the "dictionary" is the list of possible answers, not the input.
- **Example figure** (`lang: python`): a `while lo <= hi:` loop on a sorted list with `mid = (lo + hi) // 2`, then `from bisect import bisect_left` and one call.
- **Visual figure** (`kind: bars`, `unit: plain`): "Guesses to find one number among 1,000,000 (worst case)". Bars: `check one by one` = 1000000, `halve each time` = 20.
- **Predict 1:** at most how many guesses (choices 20 / 1,000 / 500,000; `answer: 0`).
- **Predict 2 (exact):** "`from bisect import bisect_left`, then `print(bisect_left([1, 3, 3, 5], 3))`. What prints?" Choices `1` / `2` / `3`; `answer: 0`. Reveal: `bisect_left` gives the first position where 3 could go, before the existing 3s: index 1.
- **Checks:** (1) trap: with `while lo < hi:` and `lo = mid`, two items left can loop forever, because `mid` keeps landing on `lo`; move past `mid` (`lo = mid + 1`) or round the other way. (2) task fit: "smallest eating speed that finishes all piles in h hours" → binary search on the answer (vs sorting, vs sliding window).
- **When not to use:** unsorted data searched once → a single O(N) scan; sorting first costs more than it saves.
- **Story (illustrative):** a delivery planner tried every truck capacity from 1 upward to find the smallest that met the deadline; halving the range of capacities found it in under 30 checks.
- **Deck card:** "What does 'binary search on the answer' mean?"
- **resources:** `https://docs.python.org/3/library/bisect.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 8: `dsa-m4-intervals`

- **Hook (exact):** "Your college hall has 5 seminar bookings, each with a start and an end time. If you first line them up by start time, how can one pass find every clash?"
- **The one idea:** sort intervals by start. Walk once, keeping the current merged interval: if the next one starts before the current one ends, they overlap, so extend the end to the **larger** of the two ends; otherwise start a new interval. To drop the fewest intervals so none overlap, sort by **end** instead and keep each interval that starts after the last kept one ends.
- **Idea figure** (`kind: code`, `lang: text`): `[1,4] [3,5] [7,8]` → `[1,5] [7,8]`, with "3 ≤ 4, so merge".
- **Analogy (fixed):** booking the college auditorium on a wall calendar, slots in time order. `breaks`: real calendars have rules about whether a 10:00 end and a 10:00 start clash; in code, the problem statement decides whether touching intervals overlap (`<` or `<=`).
- **Example figure** (`lang: python`): merge: `intervals.sort()`, `out = [intervals[0]]`, loop, `if start <= out[-1][1]: out[-1][1] = max(out[-1][1], end)` else append.
- **Visual figure** (`kind: bars`, `unit: plain`): "Checks to find clashes among 1,000 bookings". Bars: `every pair` = 499500, `sort, then sweep` = 10965. Caption: the sort count is an estimate (N log₂ N plus one pass).
- **Predict 1:** comparisons for "every pair" on 1,000 bookings (choices about 1,000 / about 500,000 / about 1,000,000; answer about 500,000).
- **Predict 2 (exact):** "Merging `[[1, 4], [3, 5], [7, 8]]` (already sorted by start) gives what?" Choices `[[1, 5], [7, 8]]` / `[[1, 4], [3, 5], [7, 8]]` / `[[1, 8]]`; `answer: 0`. Reveal: 3 is before 4, so the first two merge into `[1, 5]`; 7 is after 5, so `[7, 8]` stays apart.
- **Checks:** (1) trap: setting the end to the **next** interval's end instead of the larger end breaks on `[1, 10]` then `[2, 3]`. (2) task fit: "cancel the fewest meetings so none overlap" → sort by end and keep greedily (vs sort by start and merge, vs a hash map).
- **Practice note:** the plan has no Easy intervals problem (`first_not_easy`), so the first problem, `merge-intervals`, is Medium. Say in `real_life.use` that it is the first Medium you meet and the lesson's example is its core.
- **When not to use:** you need to answer "is time t booked?" for many t → a sorted list of starts with binary search.
- **Story (illustrative):** a lab booking sheet showed double bookings only after both groups arrived; sorting each day's bookings by start and sweeping once flagged every clash when the sheet was saved.
- **Deck card:** "Walk me through merging overlapping intervals."
- **resources:** `https://docs.python.org/3/howto/sorting.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? Important → `signals: TODO(owner)`.

## Lesson 9: `dsa-m4-design`

- **Hook (exact):** "A browser keeps your 100 most recent pages. Opening a page must be fast, and when the list is full the oldest page drops out. Which two structures together make both moves one step?"
- **The one idea:** a design problem asks for a class whose every method meets a time limit. You pick structures that each do one job and keep them in sync: a hash map to find things in O(1), plus a list, stack or linked list to keep order. Check every method's cost before writing code.
- **Idea figure** (`kind: code`, `lang: text`): the LRU cache as two parts: `dict: key → node` and `order: oldest … newest`, with "get = find + move to newest; put when full = drop oldest".
- **Analogy (fixed):** a college library's returns desk: a register tells you instantly where any book is, and the pile on the desk keeps books in the order they came back. `breaks`: a librarian can keep the two in sync by eye; in code, every method must update both, or they disagree.
- **Example figure** (`lang: python`): a min stack that stores `(value, smallest_so_far)` pairs: `push`, `pop`, `top`, `get_min`, each O(1).
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps for one get_min on a stack of 10,000 items". Bars: `scan the stack` = 10000, `min stack` = 1.
- **Predict 1:** steps for `get_min` with a scan (choices 1 / about 100 / about 10,000; answer about 10,000).
- **Predict 2 (exact):** "An LRU cache holds 2 items. You `put('a')`, `put('b')`, `get('a')`, then `put('c')`. Which key is dropped?" Choices `a` / `b` / `c`; `answer: 1`. Reveal: `get('a')` made `a` the newest, so `b` is the least recently used.
- **Checks:** (1) trap: a min stack that keeps one `min` variable breaks after `pop` removes the minimum, because the old minimum is gone. (2) task fit: "a queue built from two stacks" → push to one, pour into the other only when it is empty; each item moves at most twice (vs one stack, vs a list with `pop(0)`).
- **Practice note:** the plan dropped `kth-largest-element-in-a-stream` from this lesson (it needs a heap, taught in M7). The first problem is `implement-queue-using-stacks`.
- **When not to use:** a single method with no time limit stated → the simplest correct code is fine.
- **Story (illustrative):** a campus app cached recent timetable lookups in a dict that only grew, until it ran out of memory; an LRU cache with a fixed size kept the newest 1,000 and dropped the rest.
- **Deck card:** "How would you design an LRU cache with O(1) get and put?"
- **deeper:** `collections.OrderedDict` and `move_to_end`; amortized cost (why the two-stack queue is O(1) on average); `functools.lru_cache`.
- **resources:** `https://docs.python.org/3/library/collections.html#collections.OrderedDict`, `https://docs.python.org/3/library/functools.html#functools.lru_cache`.
- Core pattern? Important → `signals: TODO(owner)`.

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m4-linear-patterns
```
Must end with `9 checked · 0 failed · 8 incomplete (TODO(owner) signals)`. The only complete lesson must be `dsa-m4-sorting`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-06 wo/06-m4-patterns
```
Must end with `0 failed`.

Also: run every Python snippet in the 9 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline feat/dsa-concept-first..wo/06-m4-patterns`. Nothing else.
