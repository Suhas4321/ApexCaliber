# WO-08: M7 "Trees and heaps" (6 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m3-linear/` for shape. Never copy their words.
> Branch: `wo/08-m7-trees` **cut from `wo/07-m5-m6-recursion`** once WO-07 passes its own acceptance (M7's first lesson builds on M6). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`). Use them exactly.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m7-trees-heaps/binary-trees.lesson.yaml` | **New** |
| 2 | `content/dsa/m7-trees-heaps/tree-dfs.lesson.yaml` | **New** |
| 3 | `content/dsa/m7-trees-heaps/tree-bfs.lesson.yaml` | **New** |
| 4 | `content/dsa/m7-trees-heaps/bst.lesson.yaml` | **New** |
| 5 | `content/dsa/m7-trees-heaps/heaps.lesson.yaml` | **New** |
| 6 | `content/dsa/m7-trees-heaps/tries.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude checked on 11 Dec 2026: every problem exists, and the Easy → Medium → Hard order holds); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, including the M3–M6 lesson folders.

## Rules that apply to all 6 lessons

- Plan rows: `content/dsa/plan.yaml`, module `dsa-m7`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly. None of these lessons has a legacy id.
- `tier: B`, `minutes: 5`. **Levels:** `dsa-m7-binary-trees` is `beginner`; `tree-dfs`, `tree-bfs`, `bst` and `heaps` are `builder`; `dsa-m7-tries` is `advanced`.
- Core reading **380–420 words** (validator range 300–480).
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`). Each figure must **run on its own** (validator D25): define `TreeNode` inside every figure that uses it, as `class TreeNode:` with `__init__(self, val, left=None, right=None)`.
- The sample tree, used everywhere a small tree is needed: `1` at the root, `2` and `3` as its children, `4` and `5` as the children of `2`. Build it in one line: `root = TreeNode(1, TreeNode(2, TreeNode(4), TreeNode(5)), TreeNode(3))`.
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** `tree-dfs`, `tree-bfs` and `heaps` are Core pattern lessons → `signals: TODO(owner)` (the validator prints `INCOMPLETE`; that is expected). The other 3 get 3–5 written signals (suggestions are given).

## Lesson 1: `dsa-m7-binary-trees`

- **Hook (exact):** "A family tree, a folder of folders and a tournament bracket all branch out from one top item. How do you store a shape where each item can have up to two children?"
- **The one idea:** a binary tree node holds a value and two links, `left` and `right`, either of which can be `None`. The top node is the **root**; a node with no children is a **leaf**. Three depth-first orders visit every node once, O(N): **preorder** (node, left, right), **inorder** (left, node, right), **postorder** (left, right, node).
- **Idea figure** (`kind: code`, `lang: text`): the sample tree drawn with `/` and `\`, then `preorder  1 2 4 5 3`, `inorder   4 2 5 1 3`, `postorder 4 5 2 3 1`.
- **Analogy (fixed):** a knockout tournament bracket: every match feeds one match above it. `breaks`: in a bracket every match has exactly two players; a tree node can have 0, 1 or 2 children.
- **Example figure** (`lang: python`): `TreeNode`, the sample tree, and `inorder(node)` that returns `[]` for `None`, else `inorder(node.left) + [node.val] + inorder(node.right)`; `print(inorder(root))` (prints `[4, 2, 5, 1, 3]`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Levels needed to hold 1,000,000 nodes". Bars: `balanced tree` = 20, `chain (one child each)` = 1000000. Caption: the same nodes can make a short bushy tree or a long chain; the shape decides the cost.
- **Predict 1:** about how many levels a balanced tree needs for 1,000,000 nodes (choices about 20 / about 1,000 / about 500,000; answer about 20). Reveal: each level doubles the room, and 2^20 is just over a million.
- **Predict 2 (exact):** "For the sample tree (1 with children 2 and 3; 2 with children 4 and 5), what is the **preorder**?" Choices `[4, 2, 5, 1, 3]` / `[1, 2, 4, 5, 3]` / `[4, 5, 2, 3, 1]`; `answer: 1`.
- **Checks:** (1) trap: leaving out `if node is None` → `AttributeError: 'NoneType' object has no attribute 'left'`. (2) task fit: "delete a folder tree, removing every file before its folder" → postorder (vs preorder, vs inorder).
- **When not to use:** flat data with only "is X here?" lookups → a set or dict (M3).
- **Story (illustrative):** a hostel complaints app kept its category menu as a flat list of (name, parent) rows and rescanned the list to find each item's children; storing the children on each node built the menu in one walk.
- **Deck card:** "What are preorder, inorder and postorder, and when would you pick each?"
- **deeper:** height vs depth; a complete tree stored in a list (index `i` has children `2i + 1` and `2i + 2`, used by heaps in lesson 5); `@dataclass` for node classes.
- **resources:** `https://docs.python.org/3/tutorial/classes.html`, `https://docs.python.org/3/library/dataclasses.html`.
- **Signals (write 3–5):** for example "a node with left and right children", "the problem names a traversal order", "a hierarchy: parents, children, brackets", "print or rebuild a tree".

## Lesson 2: `dsa-m7-tree-dfs`

- **Hook (exact):** "A manager wants the longest chain of command in a company of 5,000 people. Asking every employee to count upward repeats work. What if each person reported only the longest chain below them?"
- **The one idea:** solve the left subtree, solve the right subtree, then combine the two answers at the node (postorder). The function's **return value** carries information up the tree. When the best answer can sit anywhere (like the longest path between two leaves), also keep a running best outside the return value. O(N) time, O(H) stack, where H is the height.
- **Idea figure** (`kind: code`, `lang: text`): the sample tree with each node labelled by `depth = 1 + max(left, right)`: leaves 1, node 2 → 2, root → 3.
- **Analogy (fixed):** a census where each household head adds up the counts handed in from below and reports one number upward. `breaks`: a census report is one number; some tree problems return one thing (height) and record another (the best path so far).
- **Example figure** (`lang: python`): `max_depth(node)` (0 for `None`, else `1 + max(...)`), then `diameter(root)` with a `best` updated by `left + right` at each node via `nonlocal`; on the sample tree print `3` and `3`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps to find the longest chain of command in a 5,000-person chain". Bars: `each person counts up to the top` = 12502500, `one DFS from the top` = 5000.
- **Predict 1:** about how many steps one DFS takes on 5,000 people (choices about 5,000 / about 12,500,000 / about 50; answer about 5,000).
- **Predict 2 (exact):** "In the sample tree, the diameter is the number of **edges** on the longest path between any two nodes. What is it?" Choices `2` / `4` / `3`; `answer: 2`. Reveal: 4 → 2 → 1 → 3 has 3 edges.
- **Checks:** (1) trap: assuming the longest path passes through the root; it can sit entirely inside one subtree, which is why `best` is checked at every node. (2) task fit: "is this tree height-balanced?" → DFS that returns each subtree's height (vs level-by-level BFS, vs sorting values).
- **When not to use:** the answer is about levels or the nearest node to the root → BFS (next lesson).
- **Story (illustrative):** a club website worked out each member's team size by walking down from every member separately; one postorder walk filled in every count at once.
- **Deck card:** "How does a DFS function pass answers up the tree?"
- **deeper:** iterative DFS with an explicit stack; very deep (chain-shaped) trees and the recursion limit; `nonlocal` vs returning a pair.
- **resources:** `https://docs.python.org/3/reference/simple_stmts.html#the-nonlocal-statement`, `https://docs.python.org/3/library/sys.html#sys.getrecursionlimit`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 3: `dsa-m7-tree-bfs`

- **Hook (exact):** "At a wedding, the photographer calls guests up row by row: first the couple, then the parents, then the cousins. How would you visit a tree one level at a time, nearest first?"
- **The one idea:** keep a queue (`collections.deque`). Start with the root. For each level, read `len(q)` once, pop exactly that many nodes from the left, and append their children on the right. O(N) time; the queue holds at most one level, O(W) where W is the widest level.
- **Idea figure** (`kind: code`, `lang: text`): the sample tree and the queue after each level: `[1]` → `[2, 3]` → `[4, 5]`, giving `[[1], [2, 3], [4, 5]]`.
- **Analogy (fixed):** ripples from a stone dropped in a pond, spreading ring by ring. `breaks`: ripples grow evenly; a tree level can hold far more nodes than the one above, and the queue holds that whole level at once.
- **Example figure** (`lang: python`): `level_order(root)` with `deque`, the `for _ in range(len(q))` loop and `popleft()`; on the sample tree print `[[1], [2, 3], [4, 5]]`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Item moves to empty a 100,000-item queue from the front". Bars: `list.pop(0)` = 4999950000, `deque.popleft()` = 100000. Caption: `list.pop(0)` shifts every remaining item left; the deque count is one step per pop.
- **Predict 1:** about how many item moves `list.pop(0)` makes for 100,000 items (choices about 100,000 / about 5,000,000,000 / about 10,000,000; answer about 5,000,000,000). Reveal: 99,999 + 99,998 + … + 1 = 4,999,950,000.
- **Predict 2 (exact):** "Looking at the sample tree from the right, you see the last node of each level. What do you see?" Choices `[1, 3, 5]` / `[1, 2, 4]` / `[1, 3]`; `answer: 0`.
- **Checks:** (1) trap: reading the queue length again inside the loop, instead of fixing `len(q)` before it, mixes the next level into the current one. (2) task fit: "find the minimum depth of a tree" → BFS, which stops at the first leaf it meets (vs a DFS that visits the whole tree, vs sorting).
- **When not to use:** the node needs answers from both subtrees combined (height, balance, diameter) → DFS.
- **Story (illustrative):** a school notice app sent an urgent alert to the principal, then the heads of department, then the teachers, by walking the staff tree level by level with a queue.
- **Deck card:** "When would you choose BFS over DFS on a tree?"
- **deeper:** why `deque` and not `list`; zigzag order; BFS on graphs with a visited set (M8).
- **resources:** `https://docs.python.org/3/library/collections.html#collections.deque`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 4: `dsa-m7-bst`

- **Hook (exact):** "A library shelves books so that every shelf to the left holds smaller call numbers and every shelf to the right holds larger ones. Why can you find any book by turning left or right only a few times?"
- **The one idea:** in a binary search tree (BST), **every** value in a node's left subtree is smaller and **every** value in its right subtree is larger. Search and insert follow one path down: O(H). A balanced tree has H about log₂ N; inserting values already in order makes a chain with H = N. An inorder walk gives the values sorted.
- **Idea figure** (`kind: code`, `lang: text`): the BST built from `8, 3, 10, 1, 6, 14`, with the search path for 6: `8 → 3 → 6`.
- **Analogy (fixed):** the "higher or lower" number-guessing game. `breaks`: a good guesser always halves the range; a BST only halves it when it is balanced, and inserting sorted values makes every answer "higher".
- **Example figure** (`lang: python`): a small `insert(node, v)` (returns a new node for `None`, else recurses left or right) and an `inorder` that returns a list; insert `[8, 3, 10, 1, 6, 14]` and print `[1, 3, 6, 8, 10, 14]`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Height after inserting the numbers 1 to 1,023". Bars: `in sorted order` = 1023, `middle first, then each half` = 10.
- **Predict 1:** the height after inserting 1 to 1,023 in sorted order (choices 10 / 512 / 1,023; answer 1,023). Reveal: every new number is the largest so far, so it always goes right.
- **Predict 2 (exact):** "Root 5 has left child 1 and right child 6; node 6 has left child 3 and right child 7. Each node is bigger than its left child and smaller than its right child. Is it a valid BST?" Choices `Yes: every parent-child pair is in order` / `Yes: 7 is the largest value` / `No: 3 sits in 5's right subtree`; `answer: 2`. Reveal: the inorder walk gives `1, 5, 3, 6, 7`, which is not sorted.
- **Checks:** (1) trap: validating by comparing each node only with its own children; pass down a `(low, high)` range instead. (2) task fit: "find the k-th smallest value in a BST" → an inorder walk that stops after k nodes (vs BFS, vs a heap of every value).
- **When not to use:** you only need "is X here?" → a set is O(1) on average. Python has no built-in balanced BST; for sorted data, `bisect` on a sorted list is often enough.
- **Story (illustrative):** a canteen token system kept tokens in a BST in arrival order; tokens only ever increase, so the tree became a long chain and lookups slowed; a sorted list with `bisect` fixed it.
- **Deck card:** "Why can a BST become as slow as a list, and what prevents it?"
- **deeper:** self-balancing trees (AVL, red-black) by name only; deleting a node with two children; `bisect.insort`.
- **resources:** `https://docs.python.org/3/library/bisect.html`, `https://wiki.python.org/moin/TimeComplexity`.
- **Signals (write 3–5):** for example "the problem says binary search tree", "k-th smallest or largest in a tree", "check that a tree is ordered", "lowest common ancestor in a BST".

## Lesson 5: `dsa-m7-heaps`

- **Hook (exact):** "A hospital emergency desk must always call the most urgent patient next, while new patients keep arriving. Re-sorting the waiting list on every arrival is slow. What keeps just the next patient ready?"
- **The one idea:** a heap keeps the smallest item at the front (`heap[0]`, O(1)); `heapq.heappush` and `heapq.heappop` are O(log N). The rest of the list is only loosely ordered. For the **K largest** of N items, keep a min-heap of size K and pop whenever it grows past K: O(N log K). For a max-heap, push negated values.
- **Idea figure** (`kind: code`, `lang: text`): `heapify([3, 1, 2])` → `[1, 3, 2]` drawn as a tree (index `i` has children `2i + 1` and `2i + 2`), with "the front is the smallest; the rest is not sorted".
- **Analogy (fixed):** a trophy shelf that keeps only the 3 best scores: a new score gets on only if it beats the weakest trophy, which is always easy to see. `breaks`: the shelf is fully ordered; a heap only promises the front is right.
- **Example figure** (`lang: python`): `heapq.heappush`, `heapq.heappop`, then top-2 of `[4, 1, 7, 3, 8]` with a size-2 heap (push, then pop when `len(heap) > 2`); print `heap[0]` (prints 7), then `heapq.nlargest(2, nums)`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Rough comparisons to find the top 10 of 1,000,000 scores". Bars: `sort everything` = 19931569, `heap of size 10` = 3321928. Caption must say both are estimates (N log₂ N and N log₂ 10).
- **Predict 1 (exact):** "`h = [3, 1, 2]`, then `heapq.heapify(h)` and `print(h)`. What prints?" Choices `[1, 2, 3]` / `[1, 3, 2]` / `[3, 2, 1]`; `answer: 1`. Reveal: only the front is guaranteed smallest; the list is not sorted.
- **Predict 2 (exact):** "Push `4, 1, 7, 3, 8` one by one into a min-heap, popping whenever it holds more than 2. What is `heap[0]` at the end?" Choices `7` / `8` / `3`; `answer: 0`. Reveal: the heap keeps the two largest, 7 and 8, and its front is the smaller one, so it is the 2nd largest.
- **Checks:** (1) trap: `heapq` is a **min**-heap, so popping gives the smallest; for largest-first, push `-x` and negate on the way out. (2) task fit: "the K points closest to the origin" → a size-K heap (vs sorting every point, which also works but costs O(N log N); vs binary search).
- **When not to use:** you need the whole order → sort once; you need the minimum of a fixed list once → `min()`.
- **Story (illustrative):** a coding contest leaderboard re-sorted 50,000 scores on every submission just to show the top 10; a size-10 heap updated on each new score kept the page fast.
- **Deck card:** "How do you find the top K items with a heap, and what does it cost?"
- **deeper:** `heapq.heapify` is O(N); merging K sorted lists; tuples `(priority, item)` and ties.
- **resources:** `https://docs.python.org/3/library/heapq.html`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 6: `dsa-m7-tries`

- **Hook (exact):** "As you type three letters into a search box, it suggests plan, plane and player at once. Checking every saved word on each keystroke is slow. How do words that share a beginning help?"
- **The one idea:** a trie stores words letter by letter, so words with the same start share one path. Each node is a dict of children plus an "a word ends here" flag. Insert, search and prefix checks cost the length of the word, not the number of words stored.
- **Idea figure** (`kind: code`, `lang: text`): `plan`, `plane`, `play` as one path `p → l → a`, splitting into `n (end) → e (end)` and `y (end)`.
- **Analogy (fixed):** a printed dictionary's thumb tabs: open at P, then the PL pages, then PLA. `breaks`: a dictionary prints each word in full; a trie stores the shared start only once.
- **Example figure** (`lang: python`): a dict-based trie with `insert(word)` (walk with `node.setdefault(ch, {})`, then set an end key such as `"$"`) and `starts_with(prefix)`; insert `cat` and print `search("ca")`, `starts_with("ca")` (prints `False True`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Letter checks to find words starting with p-l-a among 100,000 words". Bars: `check every word` = 300000, `walk the trie` = 3. Caption: listing the matching words afterwards costs extra in both cases.
- **Predict 1:** how many nodes (not counting the root) the words `car`, `cat` and `cart` need (choices 5 / 7 / 10; answer 5). Reveal: `c → a` is shared, then `r`, `t`, and the `t` after `car`.
- **Predict 2 (exact):** "Only `cat` was inserted. What do `search(\"ca\")` and `starts_with(\"ca\")` print?" Choices `True True` / `False False` / `False True`; `answer: 2`. Reveal: `ca` is a path in the trie but no word ends there.
- **Checks:** (1) trap: without the end-of-word flag, inserting `cart` makes `search("car")` wrongly return `True`. (2) task fit: "find which of 10,000 words appear on a letter board" → a trie plus backtracking (Word Search II) (vs searching the board once per word, vs sorting the words).
- **When not to use:** only whole-word lookups → a `set` is simpler.
- **Story (illustrative):** a college library catalogue's search box filtered every title on each keystroke and lagged; a trie of title words returned matches as fast as the user typed.
- **Deck card:** "What does a trie make fast that a hash set cannot?"
- **deeper:** a `TrieNode` class vs nested dicts; memory cost of many small dicts; wildcard search with `.` (Design Add and Search Words).
- **resources:** `https://docs.python.org/3/library/stdtypes.html#mapping-types-dict`, `https://docs.python.org/3/library/collections.html#collections.defaultdict`.
- **Signals (write 3–5):** for example "prefix or starts with", "autocomplete or suggestions", "many words searched on one board", "add and search words with a wildcard".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m7-trees-heaps
```
Must end with `6 checked · 0 failed · 3 incomplete (TODO(owner) signals)`. The incomplete lessons must be `dsa-m7-tree-dfs`, `dsa-m7-tree-bfs` and `dsa-m7-heaps`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-08 wo/08-m7-trees --base wo/07-m5-m6-recursion
```
Must end with `0 failed`.

Also: run every Python snippet in the 6 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline wo/07-m5-m6-recursion..wo/08-m7-trees`. Nothing else.
