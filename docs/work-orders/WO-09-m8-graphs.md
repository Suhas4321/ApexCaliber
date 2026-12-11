# WO-09: M8 "Graphs" (5 concept lessons)

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines). Then read every `# RULE` and `# STYLE` comment in [`GOLDEN_REFERENCE.lesson.yaml`](./GOLDEN_REFERENCE.lesson.yaml). Then read the reviewed lessons in `content/dsa/m3-linear/` for shape. Never copy their words.
> Branch: `wo/09-m8-graphs` **cut from `wo/08-m7-trees`** once WO-08 passes its own acceptance (M8's first lesson builds on M7). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.

Every number, trace and predict answer below was run by Claude on 11 Dec 2026 (`python3 -I`). Use them exactly.

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/m8-graphs/graphs.lesson.yaml` | **New** |
| 2 | `content/dsa/m8-graphs/bfs-dfs.lesson.yaml` | **New** |
| 3 | `content/dsa/m8-graphs/topological-sort.lesson.yaml` | **New** |
| 4 | `content/dsa/m8-graphs/union-find.lesson.yaml` | **New** |
| 5 | `content/dsa/m8-graphs/shortest-paths.lesson.yaml` | **New** |

One commit per lesson, in this order. `content/dsa/plan.yaml` is already correct (Claude checked on 11 Dec 2026: every problem exists, and the Easy → Medium → Hard order holds); don't edit it.

## Do not touch

- Everything in README "Where things are" marked **No**.
- `content/dsa/track.yaml` must not exist. `content/dsa/plan.yaml`, `content/patterns/`, `content/prep_sets/` stay as they are.
- Every other folder under `content/`, including the M3–M7 lesson folders.

## Rules that apply to all 5 lessons

- Plan rows: `content/dsa/plan.yaml`, module `dsa-m8`. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first/asked/patterns` from there exactly. None of these lessons has a legacy id.
- `tier: B`, `minutes: 5`. **Levels:** `graphs`, `bfs-dfs` and `topological-sort` are `builder`; `union-find` and `shortest-paths` are `advanced`.
- Core reading **380–420 words** (validator range 300–480).
- The 2 checks and 2 predicts: 3 choices each. Across the 4 questions, use **at least two different answer positions**.
- Python figures: at most 16 lines, at most 64 characters a line. Every line except the first carries a cost comment (`# O(...)`). Each figure must **run on its own** (validator D25).
- Use V for the number of nodes and E for the number of edges, and say so once per lesson in plain words.
- Grid neighbours are always listed in this order: up, down, left, right (`(-1, 0), (1, 0), (0, -1), (0, 1)`).
- `deck`: exactly 1 card, `level: core`, with `weak`, `s15`, `s45` and a `followup`.
- `resources`: exactly 2, both `kind: docs`, from `https://docs.python.org/3/...` or `https://wiki.python.org/moin/TimeComplexity`. Suggested ones are given per lesson.
- `real_life.story.label: illustrative` on every story. No real company or person.
- The hooks below are **exact**; copy them word for word. Analogies are fixed scenes; write them in your own words.
- **Signals:** `bfs-dfs` (Core) and `topological-sort` (Important) → `signals: TODO(owner)` (the validator prints `INCOMPLETE`; that is expected). The other 3 get 3–5 written signals (suggestions are given).

## Lesson 1: `dsa-m8-graphs`

- **Hook (exact):** "A city map has 500 bus stops, and each stop links to about 3 others. A 500 by 500 table of every pair is mostly empty. What is a leaner way to store who connects to whom?"
- **The one idea:** a graph is **nodes** (V of them) joined by **edges** (E of them). Edges can be two-way (undirected, like friendships) or one-way (directed, like "course A before course B"). Store it as an **adjacency list**: a dict from each node to the list of its neighbours, O(V + E) memory. A grid is a graph too: each cell's neighbours are up, down, left and right, if they are inside the grid.
- **Idea figure** (`kind: code`, `lang: text`): edges `(0, 1) (0, 2) (1, 2) (2, 3)` → `{0: [1, 2], 1: [0, 2], 2: [0, 1, 3], 3: [2]}`.
- **Analogy (fixed):** a phone's contact list: each person keeps a list of the people they know, not a giant table of everyone against everyone. `breaks`: saved contacts are one-way, but a friendship graph is two-way, so each undirected edge goes into **both** lists.
- **Example figure** (`lang: python`): build `adj` with `defaultdict(list)` from the edge list above, adding both directions; `print(dict(adj))`; then a `neighbours(r, c, rows, cols)` helper and `print(neighbours(0, 0, 3, 3))` (prints `[(1, 0), (0, 1)]`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Entries stored for 500 stops with 3 links each". Bars: `500 × 500 table` = 250000, `adjacency list` = 1500.
- **Predict 1:** how many list entries the adjacency list holds (choices 1,500 / 250,000 / 500; answer 1,500). Reveal: 500 stops × 3 neighbours each.
- **Predict 2 (exact):** "In a 3 × 3 grid, list the neighbours of cell (0, 2) in the order up, down, left, right, skipping any outside the grid." Choices `[(1, 2), (0, 3)]` / `[(1, 2), (0, 1)]` / `[(-1, 2), (1, 2), (0, 1)]`; `answer: 1`.
- **Checks:** (1) trap: adding an undirected edge in one direction only, so node 1 never sees node 0. (2) task fit: "count groups of students who are connected through friendships" → a graph with an adjacency list, then a traversal (vs sorting the names, vs a heap).
- **When not to use:** almost every pair is connected, or you need "is there an edge from A to B?" thousands of times → a table (matrix) or a set of pairs.
- **Story (illustrative):** a campus navigation app stored a 2,000 by 2,000 table of which buildings link, and nearly all of it was empty; an adjacency list held the same links in a small fraction of the memory.
- **Deck card:** "How do you store a graph, and when would you use a table instead of a list?"
- **deeper:** weighted edges as `(neighbour, cost)` pairs; edge lists vs adjacency lists; implicit graphs (word ladders, lock combinations).
- **resources:** `https://docs.python.org/3/library/collections.html#collections.defaultdict`, `https://wiki.python.org/moin/TimeComplexity`.
- **Signals (write 3–5):** for example "connections given as pairs", "a grid of cells with neighbours", "friends, flights, roads or prerequisites", "count or explore connected things".

## Lesson 2: `dsa-m8-bfs-dfs`

- **Hook (exact):** "A grid map shows land and water, and you must count the separate islands. Starting a walk from every land cell would count the same island again and again. How do you remember the land you have already explored?"
- **The one idea:** a graph walk is a tree walk plus a **visited** set, because graphs can loop back. DFS (a stack or recursion) explores everything connected to a start; BFS (a queue) reaches nodes in order of fewest steps. In BFS, mark a node visited **when you add it** to the queue. Both are O(V + E).
- **Idea figure** (`kind: code`, `lang: text`): the grid `1 1 0 / 0 1 0 / 0 0 1` with the first island's three cells marked A and the corner cell marked B: "2 islands; diagonal cells do not touch".
- **Analogy (fixed):** news spreading through a hostel: each person who hears it tells their friends who have not heard yet, round by round. `breaks`: in real life someone might hear the news twice; the visited set makes sure each person is told exactly once.
- **Example figure** (`lang: python`): `num_islands(grid)` with a `seen` set and an explicit stack (DFS), using the up, down, left, right neighbour order; on the grid above print `2`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Steps from one corner of an open 100 × 100 grid to the other". Bars: `first path DFS finds` = 9900, `BFS (fewest steps)` = 198. Caption: with the neighbour order up, down, left, right, DFS snakes through almost every cell; BFS always finds the fewest steps when every step costs the same.
- **Predict 1:** the fewest steps from (0, 0) to (99, 99) in an open 100 × 100 grid (choices 198 / 100 / 9,999; answer 198). Reveal: 99 moves down plus 99 moves right.
- **Predict 2 (exact):** "Grid rows are `1 1 0`, `0 1 0` and `0 0 1`. Cells touch only up, down, left and right. How many islands are there?" Choices `1` / `2` / `3`; `answer: 1`.
- **Checks:** (1) trap: in BFS, marking a node visited only when you pop it lets the same node join the queue many times. (2) task fit: "how many minutes until every orange in the box is rotten?" → BFS from all rotten oranges at once, level by level (vs one DFS, vs sorting).
- **When not to use:** edges have different costs → Dijkstra (lesson 5).
- **Story (illustrative):** a college fest app showed "how many friend hops to the organiser" using DFS and sometimes showed long, odd chains; switching to BFS gave the true fewest hops.
- **Deck card:** "When do you pick BFS over DFS on a graph?"
- **deeper:** recursive DFS and the recursion limit on big grids; multi-source BFS; marking visited by changing the grid in place (and why that edits the input).
- **resources:** `https://docs.python.org/3/library/collections.html#collections.deque`, `https://wiki.python.org/moin/TimeComplexity`.
- Core pattern? **Yes** → `signals: TODO(owner)`.

## Lesson 3: `dsa-m8-topological-sort`

- **Hook (exact):** "Your degree has 40 courses, and many of them need other courses first. In what order can you take them all, and how would you notice an impossible loop of prerequisites?"
- **The one idea:** in a directed graph, count each node's **indegree** (how many edges point into it). Put every node with indegree 0 in a queue. Pop one, add it to the order, and lower the indegree of its neighbours; any that reach 0 join the queue (Kahn's algorithm). If the order ends shorter than V, a cycle blocked some nodes. O(V + E).
- **Idea figure** (`kind: code`, `lang: text`): edges `0→1 0→2 1→3 2→3`, indegrees `[0, 1, 1, 2]`, order `0, 1, 2, 3`.
- **Analogy (fixed):** getting dressed: socks before shoes, shirt before tie; at each moment you put on anything with nothing left blocking it. `breaks`: getting dressed has one sensible order; a graph can have many valid orders, and the queue just picks one of them.
- **Example figure** (`lang: python`): `kahn(n, edges)` with `defaultdict(list)`, an `indeg` list and a `deque`; print `kahn(4, [(0, 1), (0, 2), (1, 3), (2, 3)])` (prints `[0, 1, 2, 3]`) and `kahn(3, [(0, 1), (1, 2), (2, 0)])` (prints `[]`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Work to order 10 courses with 12 prerequisite links". Bars: `try every ordering` = 3628800, `Kahn's algorithm (V + E)` = 22.
- **Predict 1:** how many orderings 10 courses have (choices 100 / 3,628,800 / 1,024; answer 3,628,800). Reveal: 10 × 9 × … × 1.
- **Predict 2 (exact):** "Edges are `0→1`, `1→2` and `2→0`. How many nodes does Kahn's algorithm put in the order?" Choices `0` / `1` / `3`; `answer: 0`. Reveal: every node has indegree 1, so the queue starts empty: the graph has a cycle.
- **Checks:** (1) trap: in Course Schedule, the pair `[1, 0]` means "take 0 before 1", so the edge is `0 → 1`; reading it backwards gives a reversed order. (2) task fit: "install software packages so each comes after the packages it needs" → topological sort (vs sorting by name, vs BFS shortest path).
- **When not to use:** the graph is undirected, or has a cycle you must keep → there is no topological order.
- **Story (illustrative):** a hackathon build script installed libraries in alphabetical order and failed whenever a library needed another one first; ordering them by their dependencies fixed every build.
- **Deck card:** "How does Kahn's algorithm find an order and detect a cycle?"
- **deeper:** the DFS version (postorder, then reverse); `graphlib.TopologicalSorter` in the standard library; finding one cycle to show the user.
- **resources:** `https://docs.python.org/3/library/graphlib.html`, `https://docs.python.org/3/library/collections.html#collections.deque`.
- Important pattern → `signals: TODO(owner)`.

## Lesson 4: `dsa-m8-union-find`

- **Hook (exact):** "Friend requests arrive one at a time in a hostel of 1,000 students, and after each one you must say whether two students now share a circle. Rebuilding every circle each time is slow. What could you update instead?" (Changed 11 Dec 2026: 3 sentences, so it passes D01.)
- **The one idea:** keep a `parent` for every item; following parents up leads to the group's **root**. `find(x)` returns the root; `union(a, b)` joins the two roots. Two tricks keep it fast: **path compression** (point nodes straight at the root after a find) and **union by size** (attach the smaller group under the larger). Then each operation is almost O(1). If two ends of a new edge already share a root, that edge closes a cycle.
- **Idea figure** (`kind: code`, `lang: text`): items 0–3; after `union(0, 1)`, `union(2, 3)`, `union(1, 3)` show the parent list and "all four share one root".
- **Analogy (fixed):** every group picks a leader; to check two people, you ask each "who is your leader?"; to merge two groups, one leader starts reporting to the other. `breaks`: a person usually knows their leader at once; in code, `find` may climb several parents, which is why path compression points everyone at the leader directly.
- **Example figure** (`lang: python`): a `parent` dict, `find` with path halving (`parent[x] = parent[parent[x]]`), and a loop over `[(1, 2), (1, 3), (2, 3)]` that prints the first edge whose ends already share a root: `(2, 3)`.
- **Visual figure** (`kind: bars`, `unit: plain`): "Parent hops for 1,000 finds from the bottom of a 1,000-item chain". Bars: `no compression` = 999000, `path compression` = 1998.
- **Predict 1:** about how many hops 1,000 finds take without compression (choices about 2,000 / about 1,000,000 / about 1,000; answer about 1,000,000). Reveal: each find climbs all 999 parents again.
- **Predict 2 (exact):** "Edges arrive as `[1, 2]`, `[1, 3]`, `[2, 3]`. Which one is redundant (its ends are already connected)?" Choices `[1, 2]` / `[1, 3]` / `[2, 3]`; `answer: 2`.
- **Checks:** (1) trap: writing `parent[a] = b` instead of `parent[find(a)] = find(b)` moves one item and leaves the rest of its group behind. (2) task fit: "after each new road, are cities X and Y connected?" → union-find (vs a fresh BFS for every question).
- **When not to use:** you need the actual path or the distance → BFS or Dijkstra; union-find also cannot split a group apart.
- **Story (illustrative):** a study-group app re-ran a full search of everyone's connections after every new link to show group sizes; union-find made each new link near-instant.
- **Deck card:** "What two tricks keep union-find fast?"
- **deeper:** Kruskal's minimum spanning tree (sort edges, union the cheap ones); counting components; the inverse Ackermann bound by name only.
- **resources:** `https://wiki.python.org/moin/TimeComplexity`, `https://docs.python.org/3/tutorial/datastructures.html#dictionaries`.
- **Signals (write 3–5):** for example "same group after merges", "the edge that creates a cycle", "count components as edges arrive", "connect all points as cheaply as possible".

## Lesson 5: `dsa-m8-shortest-paths`

- **Hook (exact):** "A delivery rider can take a short road jammed with traffic or a longer clear one. Counting roads no longer finds the fastest route. How do you choose the next place to settle when roads have different travel times?"
- **The one idea:** Dijkstra's algorithm keeps a heap of `(distance so far, node)`. Pop the closest node; if the popped distance is out of date, skip it; otherwise try each road out of it and push any neighbour that just got cheaper. It needs costs that are never negative. O((V + E) log V).
- **Idea figure** (`kind: code`, `lang: text`): roads `A–B 4`, `A–C 1`, `C–B 2`, `B–D 1` (one-way, A outward), and settled distances `A 0, C 1, B 3, D 4`.
- **Analogy (fixed):** water poured in at one end of a network of pipes reaches the nearest junctions first. `breaks`: water flows everywhere at once; Dijkstra settles one junction at a time, always the closest one not yet settled.
- **Example figure** (`lang: python`): `dijkstra(graph, start)` with `heapq`, a `dist` dict and the "skip if out of date" check, on the graph above as `{'A': [('B', 4), ('C', 1)], 'C': [('B', 2)], 'B': [('D', 1)], 'D': []}`; print the result (prints `{'A': 0, 'B': 3, 'C': 1, 'D': 4}`).
- **Visual figure** (`kind: bars`, `unit: plain`): "Travel time from A to D on the figure's roads". Bars: `fewest roads (A, B, D)` = 5, `cheapest (A, C, B, D)` = 4.
- **Predict 1 (exact):** "On the figure's roads, what is the cheapest travel time from A to D?" Choices `5` / `4` / `2`; `answer: 1`.
- **Predict 2 (exact):** "If you used BFS, which counts roads and ignores times, which route would it pick from A to D, and what would it cost?" Choices `A, B, D: 5` / `A, C, B, D: 4` / `A, C, D: 2`; `answer: 0`. Reveal: BFS finds the route with 2 roads; C has no road to D.
- **Checks:** (1) trap: with a **negative** road cost, a node already settled could later get cheaper, so Dijkstra can give a wrong answer → use Bellman-Ford. (2) task fit: "how long until a signal sent from one node reaches every node?" (Network Delay Time) → Dijkstra, then take the largest distance (vs BFS, vs DFS).
- **When not to use:** every edge costs the same → BFS is simpler and O(V + E).
- **Story (illustrative):** a food-delivery prototype chose routes with the fewest turns and kept sending riders through slow market lanes; giving each road its usual travel time and running Dijkstra produced faster routes.
- **Deck card:** "How does Dijkstra's algorithm work, and when does it fail?"
- **deeper:** Bellman-Ford and the "at most K stops" twist (Cheapest Flights); Prim's algorithm (Min Cost to Connect All Points); why the heap may hold stale entries.
- **resources:** `https://docs.python.org/3/library/heapq.html`, `https://wiki.python.org/moin/TimeComplexity`.
- **Signals (write 3–5):** for example "edges with costs, times or weights", "cheapest or fastest path", "a signal spreading through a network", "the least effort route on a grid".

## Acceptance (paste the output of each into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/m8-graphs
```
Must end with `5 checked · 0 failed · 2 incomplete (TODO(owner) signals)`. The incomplete lessons must be `dsa-m8-bfs-dfs` and `dsa-m8-topological-sort`.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-09 wo/09-m8-graphs --base wo/08-m7-trees
```
Must end with `0 failed`.

Also: run every Python snippet in the 5 lessons with `python3 -I`, and paste each one's actual output next to the value the lesson claims.

## Report back

Send the 3 command outputs, the snippet outputs, and `git log --oneline wo/08-m7-trees..wo/09-m8-graphs`. Nothing else.
