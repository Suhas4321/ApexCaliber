# Annex A: Interview Sprint + Patterns (details for UNIFIED_PROPOSAL.md)

> **Superseded as the entry point by [UNIFIED_PROPOSAL.md](./UNIFIED_PROPOSAL.md) (Brief 3).** The set tables, sources and pattern research here still apply.


> **Status:** plan, 11 Dec 2026. **STOP: needs owner approval before any code or content change.**
> **Scope:** Part 1 = Interview Sprint brief (Phases 0–4). Part 2 = Patterns add-on (Phases A–E, § 6–10), which also refines Part 1's sets and UX (§ 3 option B becomes § 10 option C). Decisions for both are in § 11. No app code written. Drafts: [PATTERN_TAGS.md](./PATTERN_TAGS.md), [`content/patterns/dsa.draft.yaml`](../../content/patterns/dsa.draft.yaml).
> **Next step after approval:** collect reference screens and make mockups (reference-first UI rule), then build.

---

## 0. What the codebase says (Phase 0)

| Thing | Where | What it means for this feature |
| :--- | :--- | :--- |
| The 191 problems | `content/curriculum.json` → 16 `dsa` worlds: W01–W12 (155) + W43 warm-up (20) + W44 tries (3) + W45 bits (6) + W46 math/matrix (7) | Mix: **70 Easy / 103 Medium / 18 Hard**. Each has `slug`, `lc`, `difficulty` and `patterns`. Our own problems use `lc` 9000+ (no LeetCode page). |
| Problem content | `content/questions/<NN-world>/<slug>.yaml` | Statements are already rewritten in our own words (`statement.clean` + `oa_story`). Nothing is copied. |
| Lessons on the track | `content/learning_paths.yaml`, module `dsa-foundations`: **14 lessons** (Big-O, arrays and RAM, strings, hashing, loops, sorting, collections, recursion, classes …) | The "~14 Arrays lessons" in the brief is really this one foundations module. **There are no per-topic lessons** (no "Trees lesson"). Prerequisites can only point to these 14 lessons, plus easier problems. |
| Problem → lesson links | `challenges:` in the same file → `challenge_prerequisites` table | Only **1** DSA link exists (`contains-duplicate` → `dsa-hash-and-scale`). Each sprint problem needs its prerequisite lesson added. |
| Progress | `student_progress` (`user_id`, `question_slug`, `solved`, `solved_at`, `next_review_at` …) | Progress is **per problem, not per list**. A sprint can read it directly, so solved problems count everywhere with no migration. |
| Track page | `frontend/src/pages/TrackPage.tsx`: intro, one "next step" button, progress bar, then the **Roadmap** (Radix Accordion, one node per topic) | The sprint is added here. `nextStep()` already picks the next problem, and it can be made sprint-aware. |
| Components | `ds-btn`, `ds-roadmap`, `ds-roadmap-bar`, Choice radio cards (UI_UX_PLAN § 4.4), Radix Dialog/Accordion, Lucide | We build with these. No new UI library. |
| Analytics | **None** in the app | Events need a new small first-party table (§ 4.5). |
| Planned "goal" feature | UI_UX_PLAN § 3.8: deadline + hours/day → daily plan (later) | The sprint's "When is your interview?" question is the first, small piece of that plan. We should build it so it can be reused there. |

### Conflicts with the brief (please decide)

1. **Name clash.** In our vocabulary, "Track" means DSA, SQL and so on (`PRODUCT.md`). So "Interview Prep **Tracks**" inside a Track will confuse learners. **Proposal:** call the feature **Interview Sprint** and each tier a **set** ("Top 30 set").
2. **Company tiers.** `PRODUCT.md` lists company-specific prep as a non-goal. The schema below leaves room for it, but nothing gets built for it.
3. **Prerequisites.** The brief asks for a "prerequisite lesson" per problem. Today only 14 foundation lessons exist, so the column maps to those. Per-topic DSA lessons would be a separate content sprint.
4. **Branch.** The current branch is `curriculum/sprint-3-networks`. This work should get its own branch, `feat/interview-sprint`.

---

## 1. Research (Phase 1)

### 1.1 What the evidence can and cannot tell us

- **Nobody publishes real per-problem frequency for 2025–2026.** LeetCode's company frequency is behind Premium. Third-party "frequency %" sites (hackmnc, Interview Browser, magicsheet) disagree with each other and even with themselves. A Google page on one site gives two different counts for Two Sum.
- So the **strongest signal we can defend is agreement between independent curated lists, plus recent first-hand interview reports.** Every score below is built that way and labelled as such.
- **Honest UI wording follows from this:** "most frequently reported in 2025–2026 interviews", never "will be asked".

### 1.2 Sources

| Code | Source | Date | Reached? | Use |
| :--- | :--- | :--- | :--- | :--- |
| B | Blind 75 ([teamblind](https://www.teamblind.com/post/is-blind-75-still-the-best-list-xsejfamy), [Educative history](https://educative.io/blog/where-did-blind-75-come-from)) | 2018 list | Discussion pages yes. List from the public list | Baseline, ageing |
| G | Grind 75 ([techinterviewhandbook.org/grind75](https://www.techinterviewhandbook.org/grind75/)) | built on 2021–22 data ([Educative](https://www.educative.io/blog/grind-75-vs-leetcode-patterns-for-meta-coding-interviews)) | The page renders by JavaScript, so the fetch got an empty shell. List from the public list | Baseline |
| N | NeetCode 150 ([Educative comparison](https://www.educative.io/blog/neetcode-150-vs-leetcode-patterns)) | static list | Yes (secondary) | Baseline; the community's default upgrade from B |
| S | Striver SDE Sheet ([LeetCode-linked mirror](https://leetcode.com/discuss/study-guide/2084075/strivers-sde-sheet-list-leetcode-link), [GitHub mirror](https://www.github.com/chetan6780/Striver-SDE-Sheet)) | ~2021, still widely used in India | Mirrors only, takeuforward.org itself not reached | India signal |
| W | Weekday "DSA Interview Questions 2026: 60 must-know" ([link](https://www.weekday.works/post/dsa-interview-questions)) | Oct 2026 | Yes, list read in full | The only dated 2026 list; aimed at India and startups |
| R | First-hand 2025–26 reports: [Amazon intern Oct 2025 (Rotting Oranges)](https://www.naukri.com/code360/interview-experiences/amazon/amazon-interview-experience-on-campus-oct-2025), [Amazon SDE-1 (LRU Cache)](https://www.geeksforgeeks.org/amazon-interview-experience-for-sde-1-on-campus-5/amp/), [Flipkart SDE-1 2025 (connected components)](https://leetcode.com/discuss/post/6949492/cracked-flipkart-interview-role-sde-1-at-iogn/), [Flipkart on-campus (Min Window, Daily Temperatures)](https://leetcode.com/discuss/post/6122468/flipkart-2024-oncampus-ama-by-anonymous_-tt91/), [1point3acres 2025 recap (Merge Intervals, Number of Islands)](https://www.1point3acres.com/interview/post/7417074), [Amazon SDE-2 2025 (DP, graph, binary search)](https://leetcode.com/discuss/post/6585102/amazon-interview-sde-2-march-2025-by-ano-9nha/) | 2024–2026 | Search snippets | Recency boost |
| — | Trend pieces: [Blind "LC staples barely show up now"](https://www.teamblind.com/post/anyone-else-feel-like-lc-staples-barely-show-up-in-interviews-now-idwwz168), [Blind "Meta asks variants of tagged questions"](https://www.teamblind.com/post/how-often-does-meta-ask-variants-of-tagged-questions-during-on-site-rounds-4boew3lh), [dev.to "Blind 75 is outdated in 2026"](https://dev.to/skill_flow_dev/the-blind-75-problem-list-is-outdated-in-2026-here-is-what-to-practice-instead-5aml) (a vendor post with no data), [Jobright Meta 2026 (one AI-enabled round)](https://jobright.ai/blog/meta-technical-interview-questions-complete-2026-guide/) | 2025–26 | Yes | Trends only |

**Not reached:** LeetCode Discuss "most asked 2025" post (HTTP 403), LeetCode Premium company tags (paywall), AmbitionBox (no search results), Reddit r/leetcode and r/developersIndia (no results), Glassdoor (only sparse snippets), Love Babbar 450 (not checked). **This is the biggest gap.** Before launch, a person with LeetCode Premium should spot-check the Top 50 against the 6-month company tags for 3–4 companies (§ 4.4 step 0).

**A note on list membership:** B, G, N and S are well-known public lists. I recorded each problem's membership from those lists and did not re-fetch every one in this session. Step 0 of the build re-checks each row against the live lists.

### 1.3 Trends (2025–2026)

| Trend | Evidence | Strength | What we do |
| :--- | :--- | :--- | :--- |
| Companies ask **variants** of well-known problems, not the exact text | Blind Meta threads, Glassdoor ("can contain variants") | Medium (many anecdotes) | Every sprint problem already has a `twist` section. Show it as "Variant to try" after a solve. |
| Graph BFS/DFS, sliding window, DP and trees lead the pipelines | 1point3acres 2025 recap, Amazon SDE-2 2025 reports | Medium | Graphs and DP get a larger share in Top 75 and above. |
| Monotonic stack, Dijkstra/topological sort and multi-dimensional DP are "rising" | dev.to vendor post only | **Weak (single source)** | Included from Top 75 / Top 100 only. Not pushed into Top 30. |
| Design-style coding (LRU Cache) is common at Amazon | GfG Amazon SDE-1, aggregators | Medium | LRU Cache goes in Top 50. |
| Indian freshers also get **LLD / machine coding** (URL shortener, library system) | Glassdoor Flipkart intern Jul 2025 | Weak | Out of scope here (it belongs to the LLD track). Mentioned on the completion screen. |
| Meta piloting **one AI-enabled coding round** | Jobright 2026 guide | Weak | No change for now. Revisit at the first review. |
| Faded: Blind 75's premium-only items (Meeting Rooms, Graph Valid Tree, Alien Dictionary) are less practised because they are paywalled | Structural fact | — | We use our own free versions where we have them. |

---

## 2. The sets (Phase 2)

### 2.1 Rules used

- **Nested:** Top 30 ⊂ 50 ⊂ 75 ⊂ 100 ⊂ 120. Progress carries over, and "level up" only ever adds problems. Separate sets would force re-solving and hide the finish line, so I don't recommend them.
- **Coverage:** every set touches every core topic from Top 30 onwards, except tries and bits, which join at Top 75 because they are rarely asked.
- **Order:** not topic by topic. Each set runs in **three passes** so that a learner who stops halfway has still seen every topic:
  - **Pass A, Warm-up across all topics** (Easy, one or two per topic)
  - **Pass B, Core patterns** (Medium, every topic again)
  - **Pass C, Stretch** (harder Mediums and Hards)
  - Inside a pass, topics follow the roadmap order (arrays → … → greedy), so prerequisites come first.
- **Score** = the number of independent sources (B, G, N, S, W) that list the problem, **+2 if a 2025–26 first-hand report (R) names it**. Range 0–7. ≥4 counts as strong agreement. Rows marked † have only one source.
- **Prerequisite lesson** IDs are from `dsa-foundations`: `hash` = dsa-hash-and-scale, `arr` = dsa-arrays-ram, `str` = dsa-strings-immutability, `sort` = py-dsa-sorting, `coll` = py-dsa-collections (deque, heapq, Counter), `rec` = py-dsa-recursion, `cls` = py-dsa-classes (nodes), `num` = py-dsa-numbers, `big` = dsa-big-o (applies to all).

### 2.2 Difficulty mix and time

| Set | Easy / Medium / Hard | Est. hours* | At 2 h/day | Suggested when interview is… |
| :--- | :--- | :--- | :--- | :--- |
| Top 30 | 13 / 17 / 0 | ~16 h | ~8 days | about a week away |
| Top 50 | 14 / 35 / 1 | ~29 h | ~2 weeks | 2 weeks away |
| Top 75 | 16 / 55 / 4 | ~46 h | ~3 weeks | 3 weeks away |
| Top 100 | 17 / 74 / 9 | ~64 h | ~4.5 weeks | about a month away |
| Top 120 | 23 / 83 / 14 | ~77 h | ~5.5 weeks | 6+ weeks, or you finished 100 |

\* An **estimate**, not a measurement: Easy 20 min, Medium 40 min, Hard 60 min per first solve, including reading the lesson parts. The UI says "about", and the estimate gets replaced by real median `time_spent_seconds` once we have data.

### 2.3 Top 30: the minimum viable interview set

| # | Pass | Problem | Topic | Pattern | Diff | Score | Sources | Prereq | Status |
| --: | :-: | :--- | :--- | :--- | :-: | :-: | :--- | :--- | :--- |
| 1 | A | contains-duplicate | Arrays & hashing | Hash map | E | 4 | B G N W | hash | exists |
| 2 | A | two-sum | Arrays & hashing | Hash map | E | 5 | B G N S W | hash | exists |
| 3 | A | valid-anagram | Arrays & hashing | Hash map | E | 4 | B G N S | hash, str | exists |
| 4 | A | valid-palindrome | Two pointers | Two pointers | E | 4 | B G N W | str | exists |
| 5 | A | best-time-to-buy-and-sell-stock | Sliding window | Sliding window | E | 5 | B G N S W | arr | exists |
| 6 | A | valid-parentheses | Stack | Stack | E | 5 | B G N S W | coll | exists |
| 7 | A | binary-search | Binary search | Binary search | E | 3 | G N W | num | exists |
| 8 | A | reverse-linked-list | Linked list | List pointers | E | 5 | B G N S W | cls | exists |
| 9 | A | merge-two-sorted-lists | Linked list | List pointers | E | 5 | B G N S W | cls | exists |
| 10 | A | linked-list-cycle | Linked list | List pointers | E | 5 | B G N S W | cls | exists |
| 11 | A | invert-binary-tree | Trees | Tree DFS | E | 3 | B G N | rec, cls | exists |
| 12 | A | maximum-depth-of-binary-tree | Trees | Tree DFS | E | 5 | B G N S W | rec, cls | exists |
| 13 | A | climbing-stairs | DP | DP | E | 4 | B G N W | rec | exists |
| 14 | B | group-anagrams | Arrays & hashing | Hash map | M | 4 | B N S W | hash, sort | exists |
| 15 | B | top-k-frequent-elements | Arrays & hashing | Heap / top K | M | 4 | B N S W | coll | exists |
| 16 | B | 3sum | Two pointers | Two pointers | M | 5 | B G N S W | sort | exists |
| 17 | B | longest-substring-without-repeating-characters | Sliding window | Sliding window | M | 5 | B G N S W | hash | exists |
| 18 | B | daily-temperatures | Stack | Stack | M | 5 | G N W +R | coll | exists |
| 19 | B | search-in-rotated-sorted-array | Binary search | Binary search | M | 5 | B G N S W | num | exists |
| 20 | B | binary-tree-level-order-traversal | Trees | Tree BFS | M | 5 | B G N S W | coll | exists |
| 21 | B | validate-binary-search-tree | Trees | Tree DFS | M | 5 | B G N S W | rec | exists |
| 22 | B | kth-largest-element-in-an-array | Heaps | Heap / top K | M | 3 | N W (+S variant) | coll | exists |
| 23 | B | subsets | Backtracking | Backtracking | M | 3 | G N S | rec | exists |
| 24 | B | number-of-islands | Graphs | Graph BFS/DFS | M | 7 | B G N S W +R | rec, coll | exists |
| 25 | B | rotting-oranges | Graphs | Graph BFS/DFS | M | 6 | G N S W +R | coll | exists |
| 26 | B | course-schedule | Graphs | Topological sort | M | 4 | B G N W | coll | exists |
| 27 | B | house-robber | DP | DP | M | 3 | B N W | rec | exists |
| 28 | B | coin-change | DP | DP | M | 5 | B G N S W | rec | exists |
| 29 | C | maximum-subarray | Greedy | Greedy | M | 5 | B G N S W | arr | exists |
| 30 | C | merge-intervals | Intervals | Intervals | M | 7 | B G N S W +R | sort | exists |

Borderline picks:
- **Kth Largest** beats **LRU Cache** for the 30th slot because heaps need one seat, and LRU fits better at 50, after linked lists and hashing are both done.
- **Diameter of Binary Tree** is Meta-heavy, but trees already have 4 seats, so it moves to 50.
- **Subsets** is the cleanest first backtracking problem (score 3, but the pattern value is high).

### 2.4 Top 50 adds 20

| # | Pass | Problem | Topic | Pattern | Diff | Score | Sources | Prereq | Status |
| --: | :-: | :--- | :--- | :--- | :-: | :-: | :--- | :--- | :--- |
| 31 | A | diameter-of-binary-tree | Trees | Tree DFS | E | 4 | G N S W | rec | exists |
| 32 | B | product-of-array-except-self | Arrays & hashing | Prefix sums | M | 4 | B G N W | arr | exists |
| 33 | B | longest-consecutive-sequence | Arrays & hashing | Hash map | M | 4 | B N S W | hash | exists |
| 34 | B | subarray-sum-equals-k | Arrays & hashing | Prefix sums | M | 2 | N W (+S variant) | hash | exists |
| 35 | B | two-sum-ii-input-array-is-sorted | Two pointers | Two pointers | M | 2 | N W | arr | exists |
| 36 | B | container-with-most-water | Two pointers | Two pointers | M | 4 | B G N W | arr | exists |
| 37 | B | longest-repeating-character-replacement | Sliding window | Sliding window | M | 3 | B N W | hash | exists |
| 38 | B | min-stack | Stack | Design | M | 4 | G N S W | cls | exists |
| 39 | B | koko-eating-bananas | Binary search | Binary search | M | 2 | N W | num | exists |
| 40 | B | find-minimum-in-rotated-sorted-array | Binary search | Binary search | M | 2 | B N | num | exists |
| 41 | B | remove-nth-node-from-end-of-list | Linked list | List pointers | M | 5 | B N S W +? | cls | exists |
| 42 | B | lru-cache | Linked list / design | Design | M | 6 | G N S W +R | cls, hash | exists |
| 43 | B | lowest-common-ancestor-of-a-binary-search-tree | Trees | Tree DFS | M | 4 | B G N S | rec | **equivalent** for LCA of a binary tree (236, in G S W). Add 236 later (§ 2.8). |
| 44 | B | combination-sum | Backtracking | Backtracking | M | 4 | B G N S | rec | exists |
| 45 | B | permutations | Backtracking | Backtracking | M | 3 | G N S | rec | exists |
| 46 | B | clone-graph | Graphs | Graph BFS/DFS | M | 4 | B G N W | coll, cls | exists |
| 47 | B | longest-increasing-subsequence | DP | DP | M | 4 | B N S W | rec | exists |
| 48 | B | word-break | DP | DP | M | 4 | B G N S | rec, hash | exists |
| 49 | B | jump-game | Greedy | Greedy | M | 2 | B N | arr | exists |
| 50 | C | merge-k-sorted-lists | Heaps | Heap / top K | H | 5 | B G N S W | coll, cls | exists |

### 2.5 Top 75 adds 25

| # | Pass | Problem | Topic | Pattern | Diff | Score | Sources | Prereq | Status |
| --: | :-: | :--- | :--- | :--- | :-: | :-: | :--- | :--- | :--- |
| 51 | A | same-tree | Trees | Tree DFS | E | 3 | B N S | rec | exists |
| 52 | A | single-number | Bits | Bits | E | 1 † | N | num | exists |
| 53 | B | encode-and-decode-strings | Arrays & hashing | Design | M | 2 | B N | str | **our own free version** (LeetCode 271 is Premium) |
| 54 | B | spiral-matrix | Math & matrix | Building block | M | 4 | B G N S | arr | exists |
| 55 | B | longest-palindromic-substring | Two pointers | Two pointers | M | 4 | B G N S | str | exists |
| 56 | B | permutation-in-string | Sliding window | Sliding window | M | 1 † | N | hash | exists |
| 57 | B | generate-parentheses | Backtracking | Backtracking | M | 1 † | N | rec | exists |
| 58 | B | find-first-and-last-position-of-element-in-sorted-array | Binary search | Binary search | M | 1 † | W | num | exists |
| 59 | B | insert-interval | Intervals | Intervals | M | 3 | B G N | sort | exists (swapped in for search-a-2d-matrix: intervals had 1 problem) |
| 60 | B | reorder-list | Linked list | List pointers | M | 2 | B N | cls | exists |
| 61 | B | add-two-numbers | Linked list | List pointers | M | 2 | N S | cls | exists |
| 62 | B | kth-smallest-element-in-a-bst | Trees | Tree DFS | M | 5 | B G N S W | rec | exists |
| 63 | B | construct-binary-tree-from-preorder-and-inorder-traversal | Trees | Tree DFS | M | 4 | B G N S | rec | exists |
| 64 | B | binary-tree-right-side-view | Trees | Tree BFS | M | 2 | G N | coll | exists |
| 65 | B | task-scheduler | Heaps | Heap / top K | M | 2 | G N | coll | exists |
| 66 | B | word-search | Backtracking | Backtracking | M | 3 | B G N | rec | exists |
| 67 | B | pacific-atlantic-water-flow | Graphs | Graph BFS/DFS | M | 2 | B N | rec | exists |
| 68 | B | course-schedule-ii | Graphs | Topological sort | M | 1 † | N | coll | exists |
| 69 | B | unique-paths | DP | DP | M | 4 | B G N S | rec | exists |
| 70 | B | longest-common-subsequence | DP | DP | M | 4 | B N S W | rec | exists |
| 71 | B | house-robber-ii | DP | DP | M | 2 | B N | rec | exists |
| 72 | B | implement-trie-prefix-tree | Tries | Trie | M | 4 | B G N S | cls | exists |
| 73 | C | trapping-rain-water | Two pointers | Two pointers | H | 4 | G N S +? | arr | exists |
| 74 | C | minimum-window-substring | Sliding window | Sliding window | H | 6 | B G N W +R | hash | exists |
| 75 | C | find-median-from-data-stream | Heaps | Heap / top K | H | 5 | B G N S W | coll | exists |

### 2.6 Top 100 adds 25

| # | Pass | Problem | Topic | Pattern | Diff | Score | Sources | Prereq | Status |
| --: | :-: | :--- | :--- | :--- | :-: | :-: | :--- | :--- | :--- |
| 76 | B | longest-subarray-with-sum-k | Prefix sum | Prefix sums | M | 1 † | S (common GfG fresher problem) | hash | our own version (swapped in for move-zeroes: prefix sum was thin) |
| 77 | A | subtree-of-another-tree | Trees | Tree DFS | E | 2 | B N | rec | exists |
| 78 | B | sort-colors | Arrays | Two pointers | M | 3 | G N S | sort | exists |
| 79 | B | set-matrix-zeroes | Math & matrix | Building block | M | 2 | B S | arr | exists |
| 80 | B | rotate-image | Math & matrix | Building block | M | 3 | B N S | arr | exists |
| 81 | B | next-permutation | Arrays | Two pointers | M | 1 † | S | arr | exists |
| 82 | B | evaluate-reverse-polish-notation | Stack | Stack | M | 2 | G N | coll | exists |
| 83 | B | asteroid-collision | Stack | Stack | M | 0 † | none of the lists; monotonic-stack trend | coll | exists (borderline) |
| 84 | B | capacity-to-ship-packages-within-d-days | Binary search | Binary search | M | 1 † | S (books-allocation variant) | num | exists |
| 85 | B | copy-list-with-random-pointer | Linked list | List pointers | M | 2 | N S | cls, hash | exists |
| 86 | B | find-the-duplicate-number | Linked list | List pointers | M | 2 | N S | cls | exists |
| 87 | B | k-closest-points-to-origin | Heaps | Heap / top K | M | 2 | G N | coll | exists |
| 88 | B | palindrome-partitioning | Backtracking | Backtracking | M | 2 | N S | rec | exists |
| 89 | B | number-of-provinces | Graphs | Graph BFS/DFS | M | +R | Flipkart 2025 "connected components" | coll | **equivalent** for 323 (Premium) |
| 90 | B | network-delay-time | Graphs (Dijkstra) | Weighted graphs | M | 2 | N S (Dijkstra) | coll | exists |
| 91 | B | edit-distance | DP | DP | M | 2 | N S | rec | exists |
| 92 | B | partition-equal-subset-sum | DP | DP | M | 3 | G N S | rec | exists |
| 93 | B | coin-change-ii | DP | DP | M | 1 † | N | rec | exists |
| 94 | B | non-overlapping-intervals | Intervals | Intervals | M | 2 | B N | sort | exists |
| 95 | B | gas-station | Greedy | Greedy | M | 1 † | N | arr | exists |
| 96 | C | sliding-window-maximum | Sliding window | Sliding window | H | 2 | N S | coll | exists |
| 97 | C | largest-rectangle-in-histogram | Stack | Stack | H | 3 | G N S | coll | exists |
| 98 | C | median-of-two-sorted-arrays | Binary search | Binary search | H | 2 | N S | num | exists |
| 99 | C | binary-tree-maximum-path-sum | Trees | Tree DFS | H | 4 | B G N S | rec | exists |
| 100 | C | serialize-and-deserialize-binary-tree | Trees | Tree DFS | H | 5 | B G N S W | rec | exists |

### 2.7 Top 120 adds 20

| # | Pass | Problem | Topic | Pattern | Diff | Score | Sources | Prereq | Status |
| --: | :-: | :--- | :--- | :--- | :-: | :-: | :--- | :--- | :--- |
| 101 | A | merge-sorted-array | Arrays | Two pointers | E | 1 † | S (common in fresher tests) | arr | exists |
| 102 | A | longest-common-prefix | Strings | Building block | E | 1 † | S | str | exists |
| 103 | A | palindrome-linked-list | Linked list | List pointers | E | 1 † | S | cls | exists |
| 104 | A | intersection-of-two-linked-lists | Linked list | List pointers | E | 1 † | S | cls | exists |
| 105 | A | balanced-binary-tree | Trees | Tree DFS | E | 3 | G N W | rec | exists |
| 106 | B | string-to-integer-atoi | Strings | Building block | M | 2 | G S | str | exists |
| 107 | B | reverse-words-in-a-string | Strings | Two pointers | M | 1 † | S | str | exists |
| 108 | B | minimum-number-of-arrows-to-burst-balloons | Intervals | Intervals | M | 1 † | N | sort | exists (swapped in for rotate-array) |
| 109 | B | max-consecutive-ones-iii | Sliding window | Sliding window | M | 1 † | S | hash | exists |
| 110 | A | majority-element | Arrays & hashing | Hash map | E | 2 | G S | hash | exists (swapped in for delete-node-in-a-bst: trees were over-weighted) |
| 111 | B | subsets-ii | Backtracking | Backtracking | M | 2 | N S | rec | exists |
| 112 | B | cheapest-flights-within-k-stops | Graphs | Weighted graphs | M | 1 † | N | coll | exists |
| 113 | B | redundant-connection | Graphs (union-find) | Weighted graphs | M | 1 † | N; union-find named by W | coll | exists |
| 114 | B | jump-game-ii | Greedy | Greedy | M | 1 † | N | arr | exists |
| 115 | B | target-sum | DP | DP | M | 1 † | N | rec | exists |
| 116 | C | split-array-largest-sum | Binary search | Binary search | H | 1 † | S (allocate books) | num | exists |
| 117 | C | reverse-nodes-in-k-group | Linked list | List pointers | H | 2 | N S | cls | exists |
| 118 | C | n-queens | Backtracking | Backtracking | H | 2 | N S | rec | exists |
| 119 | C | word-ladder | Graphs | Graph BFS/DFS | H | 2 | G N | coll | exists |
| 120 | C | alien-dictionary | Graphs (topological sort) | Topological sort | H | 2 | B N | coll | **our own free version** (LeetCode 269 is Premium) |

**Not in any set:** the 20 W43 warm-ups (reverse a number, primes, leap year …). These are what service-company tests ask (TCS, Infosys style; GfG/Masai guides say service companies "rarely" ask DP). **Proposal:** offer an optional **"Warm-up 10"** add-on above Top 30 for service-company candidates. It's shown as optional and never counts toward set completion.

### 2.8 Recommended additions (missing from our 191, not added)

| Problem | Why | Evidence | Free? | Fills |
| :--- | :--- | :--- | :-: | :--- |
| Lowest Common Ancestor of a Binary Tree (236) | In G, S, W. Our BST version is only a stand-in | 3 lists | yes | Top 50 slot 43 |
| Find Peak Element (162) | Named by W (2026) | W only † | yes | Binary search, Top 75 |
| Remove Duplicates from Sorted Array (26) | W and S; classic fresher question | 2 lists | yes | Two pointers, Top 50/75 |
| Decode Ways (91) | B and N | 2 lists | yes | DP, Top 75 |
| Palindromic Substrings (647) | B and N | 2 lists | yes | Two pointers / DP, Top 75 |
| Binary Tree Zigzag Level Order (103) | S | S only † | yes | Trees, Top 100 |
| Valid Palindrome II (680), Minimum Remove to Make Valid Parentheses (1249), Basic Calculator II (227) | Widely said to be Meta-tagged favourites | **Not confirmed this session** † | yes | Top 100/120 after verification |
| Meeting Rooms II (253) | In B, but Premium | B | **no** | Write our own "Minimum platforms" version (also in S). Intervals, Top 75 |
| Graph Valid Tree (261) | In B, but Premium | B | **no** | Our own version, or skip (number-of-provinces + redundant-connection cover the pattern) |
| 0/1 Knapsack (generic) | W and S | 2 lists | n/a | Our own version, DP, Top 100 |

Each addition follows the normal content process (blueprint → validator → review). This plan doesn't add any.

---

## 3. UX design (Phase 3)

### 3.1 How others do it (product knowledge, not re-checked this session)

| Product | Pattern | Lesson for us |
| :--- | :--- | :--- |
| LeetCode Study Plans | A separate catalogue of named plans, each with its own page, day-by-day list and progress ring | Named and finishable works, but it lives far from the roadmap |
| NeetCode | One practice page with a list switch (Blind 75 / 150 / 250) and per-topic progress bars | **A list switch on the same page** is fast to understand |
| AlgoMonster | A pattern-first path. Every problem hangs off a pattern lesson | Keep the problem → lesson link visible |
| Duolingo | One linear path, with "jump ahead" tests | One clear next step, never a wall |
| Coursera | Course goal → weekly targets → reminders | A deadline question turns into pace |

### 3.2 Options

| Option | What | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **A. Filter the roadmap** | A toggle above the roadmap. Picking a set dims or hides the other problems | Smallest build; one page | Still topic by topic (it hides the 3-pass order); the wall shows through; weak finish line |
| **B. Mode switch + focused sprint view** ✅ | Track page gets a segmented switch, **Full roadmap / Interview sprint**. Sprint mode shows one focused list in passes, with an `x / 30` counter, topic coverage chips and one next button | Clear finish line, no decisions, the roadmap stays untouched, and one click goes back | One new view (medium build) |
| **C. Separate "Sprints" page in the nav** | Like LeetCode Study Plans | Room for future company sets | Hard to discover; splits the track in two; adds a nav item |

**Recommendation: B.** *(Updated by § 10: B becomes option C, which adds a third "Patterns" tab and one question that picks the default.)* It keeps one track page (matching the "Back returns to where you were" journey rule), makes the set feel like a separate, finishable thing, and is easy to undo.

### 3.3 Answers to the five questions

1. **Discovery:** (a) a single card above the Roadmap on the DSA track page: "Interview coming up? Do a short set instead of all 191." (b) Home's "Continue" button follows the active sprint. (c) The first time someone opens the track, the card is shown expanded. Later it collapses to a one-line row. No modal on page load.
2. **Choosing:** an inline picker with 5 radio cards (the existing Choice component), each showing size, Easy/Medium/Hard counts and "about N hours". One optional question above it, "When is your interview?" (This week / 2 weeks / 3 weeks / A month / Later or not sure), pre-selects a set with the reason shown ("Suggested: Top 30 fits a week at ~2 h a day"). Hours per day defaults to 2 and can be edited.
3. **Relationship to the roadmap:** a separate focused view (the switch). The roadmap stays complete. In Full roadmap mode, sprint problems get a small "In your Top 30" tag. Back to the full roadmap = one click on the switch. The choice is remembered, and the URL `?view=sprint` makes it shareable and lets Back work.
4. **Progress and motivation:** `18 / 30 solved` plus a bar; per-topic coverage chips (`Graphs 1/3`); a pass header ("Pass A done ✓" as a Lucide check, not an emoji); optional pace ("~3 a day to finish by Fri 18 Dec"); a completion screen with the next set's delta ("Top 50 adds 20 problems, about 13 h. Your 30 carry over."). No streak penalty for falling behind the pace.
5. **5-second copy:** see § 3.5.

### 3.4 Wireframes

**Track page, sprint card (nothing started)**
```
Python & DSA                                          [track art]
14 lessons · 191 practice problems
[ Start: Why engineers need DSA → ]   ▭▭▭▭▭▭ 0 of 205 done

┌──────────────────────────────────────────────────────────────┐
│ Interview coming up?                                          │
│ Do a short set of the problems most often reported in         │
│ 2025–26 interviews, instead of all 191.                       │
│                                                                │
│ When is your interview?                                        │
│ ( ) This week  (•) 2 weeks  ( ) 3 weeks  ( ) A month  ( ) Later│
│                                                                │
│ ┌──────────┐┌──────────┐┌──────────┐┌──────────┐┌──────────┐ │
│ │ Top 30   ││ Top 50 ★ ││ Top 75   ││ Top 100  ││ Top 120  │ │
│ │ ~16 h    ││ ~29 h    ││ ~46 h    ││ ~64 h    ││ ~77 h    │ │
│ │ 13E 17M  ││ 14E 35M 1H││16E 55M 4H││ …        ││ …        │ │
│ └──────────┘└──────────┘└──────────┘└──────────┘└──────────┘ │
│ ★ Suggested for 2 weeks at ~2 h a day.                        │
│ [ Start Top 50 → ]        Last updated 11 Dec 2026            │
└──────────────────────────────────────────────────────────────┘

Roadmap   [ Full roadmap | Interview sprint ]
● Start here: Big-O and the Python you need …
```

**Active sprint view**
```
[ Full roadmap | Interview sprint ]          Top 50 ▾ (change set)

Top 50 · 18 / 50 solved   ▰▰▰▰▰▰▱▱▱▱▱▱▱▱   ~3 a day to finish by 24 Dec
Arrays 4/6 · Two ptr 2/4 · Window 1/3 · Stack 2/3 · Search 1/4 · Lists 3/5
Trees 3/6 · Heaps 0/2 · Backtrack 1/3 · Graphs 1/4 · DP 0/5 · Greedy 0/3

[ Next: Rotting Oranges → ]

Pass A · Warm-up across every topic                         14/14 ✓
Pass B · Core patterns                                       4/33
  ✓ Group Anagrams          Arrays & hashing   Medium
  ✓ Top K Frequent          Arrays & hashing   Medium
  ○ Rotting Oranges         Graphs             Medium   ← next
  ○ Course Schedule         Graphs             Medium
      ⓘ Uses queues. Lesson: "Collections" (not done) → Open lesson
  …
Pass C · Stretch                                             0/3
```

**Set complete**
```
         ✓  Top 50 done. 50 of 50 solved.
   You covered all 12 core topics. Weakest: DP (most hints used).

   [ Level up to Top 75 → ]   adds 25 problems · about 17 h · your 50 carry over
   [ Review the 6 you solved with hints ]   (spaced review queue)
   [ Back to the full roadmap ]
```

**Finished Top 120:** "You've done every set. Next: revisit due reviews, try the variants, or move on to System Design / LLD." No fake "you're interview-ready" score.

**Mobile (390 px)**
```
Python & DSA
[Full roadmap|Sprint]
Top 50 · 18/50
▰▰▰▰▱▱▱▱▱▱
[ Next: Rotting Oranges → ]
Topics ▸ (one row, horizontal scroll)
Pass B · Core 4/33  ▾
 ○ Rotting Oranges
   Graphs · Medium
 …
```
The set picker becomes a single-column list of radio cards. "Change set" is a native `<select>` (`premium-ui.json` rule).

### 3.5 Copy

- **Card title:** "Interview coming up?"
- **Card line:** "Do a short set of the problems most often reported in 2025–26 interviews, instead of all 191."
- **Sets:**
  - **Top 30**: "The essentials. Every core topic once. About a week."
  - **Top 50**: "Essentials plus the common follow-ups. About 2 weeks."
  - **Top 75**: "Solid coverage with a few hard ones. About 3 weeks."
  - **Top 100**: "Deeper practice, more hard problems. About a month."
  - **Top 120**: "The widest set we recommend. 6 weeks or more."
- **Buttons:** "Start Top 50", "Change set", "Level up to Top 75", "Back to the full roadmap"
- **Honesty line (small, under the picker):** "Chosen from interview reports and popular prep lists. No list can promise what you'll be asked."
- **Warning on a problem:** "This uses queues. Lesson: Collections (not done yet). Open lesson." It never blocks.

---

## 4. Implementation plan (Phase 4)

### 4.1 Data: `content/prep_sets/dsa.yaml` (content, not code)

```yaml
track_id: dsa
version: 1
last_reviewed: 2026-12-11
review_every_days: 90
sources: [ {code: B, name: ..., url: ..., date: ...}, ... ]
sets:                         # nested by construction: each set only lists what it ADDS
  - id: top-30
    title: Top 30
    blurb: The essentials. Every core topic once. About a week.
    adds: [ {slug: contains-duplicate, pass: A, topic: arrays-hashing, sources: [B,G,N,W], score: 4}, ... ]
  - id: top-50
    extends: top-30
    adds: [ ... ]
optional_addons:
  - id: warm-up-10
    adds: [ ... ]
pending_additions:            # never rendered as links; for the content team
  - {lc: 236, title: LCA of a Binary Tree, stand_in: lowest-common-ancestor-of-a-binary-search-tree}
```
- **Generic:** keyed by `track_id`, with an optional `kind: general | company` (company stays unused), so an SQL or other track can have `content/prep_sets/sql_dbms.yaml`.
- **Validator** (extends `scripts/validate_content.py`): every slug exists in `curriculum.json`; no duplicates across a chain; `extends` is acyclic; counts match the titles (Top 30 = 30); every topic has ≥1 problem per set; prerequisite lesson IDs exist. If a slug is missing, the build fails, so no broken link can ship.

### 4.2 Backend
- `services/prep_sets.py`: loads and validates the YAML at startup (like `learning_paths.py`) and resolves each set's full ordered list.
- `GET /api/prep-sets/{track_id}`: sets with counts, Easy/Medium/Hard, hours and `last_reviewed`, plus the user's solved state joined from **`student_progress.solved`** (no copy, so old progress counts instantly).
- New table `student_prep_choice (user_id, track_id, set_id, interview_window, hours_per_day, started_at, completed_at, updated_at)`. Switching sets only updates `set_id`. Progress is never touched.
- Challenge prerequisites: add `challenges:` entries for the 120 problems → shown as the "not done yet" hint. They warn and never lock.
- New table `learning_events (id, user_id, name, props JSON, at)`: first-party only, no third-party tracker.

### 4.3 Frontend
- `TrackPage.tsx`: the switch (`?view=sprint`), the sprint card, and a sprint-aware `nextStep()`.
- New `components/sprint/`: `SprintPicker` (Choice radio cards), `SprintView` (passes as Radix Accordion, reusing `Rows`), `TopicCoverage`, `SprintComplete`.
- `HomePage` Continue: follows the active sprint.
- Problem page "Next problem" (A8 in 06_DSA_UPGRADE): within a sprint, it goes to the next sprint problem.

### 4.4 Order of work and effort

| Step | What | Effort |
| :-: | :--- | :-: |
| 0 | Owner or a Premium holder spot-checks the Top 50 against 6-month company tags; re-check B/G/N/S membership | 0.5 day (owner) |
| 1 | `prep_sets/dsa.yaml` + validator | 0.5 day |
| 2 | Backend service, endpoint, 2 tables, tests | 1 day |
| 3 | **Mockups first:** reference screens → owner picks → mockup images → approve (reference-first UI rule) | 0.5–1 day |
| 4 | Frontend picker, sprint view, completion, mobile | 2 days |
| 5 | Prerequisite links for the 120 + Home/Next wiring | 0.5 day |
| 6 | Events + QA gate (`tsc`, `npm run build`, 1440/390, light/dark, reduced motion) | 0.5 day |
| | **Total** | **~5–6 days** |

The worker split follows "Antigravity implements, Claude reviews": I write worker prompts per step, then review.

### 4.5 Events

| Event | When | Props |
| :--- | :--- | :--- |
| `sprint_viewed` | sprint card or view seen | track, had_choice |
| `sprint_picked` | set started or changed | set, from_set, interview_window, suggested_set |
| `sprint_problem_solved` | a solve on a slug in the active set | set, slug, pass, n_done |
| `sprint_prereq_opened` | lesson link opened from a warning | slug, lesson |
| `sprint_completed` | last problem of the set solved | set, days_taken |
| `sprint_abandoned` | computed daily: no sprint solve in 14 days and not complete | set, n_done |
| `sprint_level_up` | next set started from the completion screen | from, to |

### 4.6 Edge cases

| Case | Handling |
| :--- | :--- |
| Already solved in the roadmap | Counts in every set (joined from `student_progress`) |
| Switch sets, or go back to a smaller set | Only `set_id` changes; the counter recomputes; nothing is lost |
| Smaller set already complete when chosen | Shows the completion state at once, with the level-up offer |
| No fundamentals | Inline warning plus a lesson link; never blocks |
| Problem missing on the platform | Never listed (the validator enforces it); kept in `pending_additions` |
| LeetCode Premium-only originals | Our own free versions (encode-decode, alien dictionary); no LeetCode link for `lc` ≥ 9000 (already bug A4) |
| Copying and branding | Statements are already ours; names are "Top N", never Blind/NeetCode/Grind |
| Promises | Honesty line; "most often reported" wording only |
| Stale lists | "Last updated" shown; review every 90 days (Mar, Jun, Sep, Dec); version bump; a changed set never removes a solved problem from the count, and a dropped problem shows as "bonus" |
| Empty, complete, finished Top 120 | Covered in § 3.4 |
| Interview passes / date changes | "Change" link; pace recomputes; no guilt copy |
| Signed-out or hosted user | The sprint can be explored without an account, but the choice is saved only when signed in |
| Company sets later | `kind: company` and per-file sets are allowed by the schema; no UI now (`PRODUCT.md` non-goal) |
| Time plans | **Yes, but soft:** an optional pace line from interview window × hours/day. No daily quotas or streak penalties. Feeds the § 3.8 Plan feature later |
| Mobile | Single column, native `<select>` for set change, horizontally scrolling topic chips, 44 px targets |

---

## 5. (moved) Decisions are now in § 11, combined with the patterns add-on.

---

# Part 2: Patterns (add-on brief, 11 Dec 2026)

## 6. What already exists (found before designing)

| Thing | Where | Use |
| :--- | :--- | :--- |
| A `patterns` list on every problem | `content/curriculum.json` | About **170 fine-grained techniques** (`kadane`, `dummy-head`, `size-k-min-heap` …). Too fine to be "the pattern". **Keep them, and show them as "technique"** inside a pattern page. |
| A "Pick the pattern" quiz on every problem | `pattern_quiz` in each YAML, shown in `StageConcept.tsx` chapter 5 | Recognition practice already exists per problem. Mixed Review reuses it. |
| `trigger_keywords` on every problem | `statement.trigger_keywords` | Ready-made recognition signals, such as "indices" and "add up to target". |
| A **Pattern Finder** decision tree with 22 results | `pages/PatternFinder.tsx` + `lib/patternFinder.ts` | **Not routed anywhere (dead code).** Revive it inside the Patterns guide as "Not sure? Ask 3 questions", with its 22 results mapped to the canonical ids below. |
| Spoiler today | The roadmap world names ("Sliding window") and the problem page breadcrumb | The world name already gives away the pattern. Mixed Review must hide it. |

## 7. Research and the canonical pattern list (Phase A)

### 7.1 Sources

| Code | Source | Reached? | What it gave |
| :--- | :--- | :--- | :--- |
| V15 | ["Master DSA using 15 DSA PATTERNS" (YouTube)](https://youtu.be/ribcIX7mwj8) | **Title only.** No transcript, description or chapters could be read | The pattern list is taken from the owner's brief |
| V8 | ["8 patterns to solve 80% Leetcode problems" (YouTube)](https://youtu.be/xo7XrRVxH8Y) | **Title only** | The pattern list is taken from the owner's brief. The "80%" claim couldn't be checked |
| Gr | [Grokking the Coding Interview (DesignGurus)](https://www.designgurus.io/course/grokking-the-coding-interview), 2026 page | Yes (chapter list) | 28+ chapters. Says "highest-yield array patterns first: two pointers, fast & slow, sliding window, merge intervals" |
| AM | [AlgoMonster pattern stats](https://algo.monster/problems/stats) | Yes | Ranks by return on effort: **DFS, BFS, two pointers highest**; basic structures very high; heap medium; greedy low; DP "not frequent"; trie and union-find secondary. No counts shown |
| SP | [Sean Prashad, LeetCode Patterns](https://seanprashad.com/leetcode-patterns/) | Yes | A clue → pattern table (25 entries) over 179 problems |
| TIH | [Tech Interview Handbook, techniques](https://www.techinterviewhandbook.org/coding-interview-techniques/) (updated 7 Aug 2026) | Yes | Hash map is "the most common data structure in interviews"; routines: sorting, binary search, sliding window, two pointers, union-find, BFS/DFS, topological sort |
| NC | [NeetCode roadmap](https://neetcode.io/roadmap) | **Failed** (page rendered by JavaScript) | — |
| — | [LeetCode Discuss "14 patterns" (2025)](https://leetcode.com/discuss/post/6853134/leetcode-14-patterns-mastery-130-questio-bx4e/), [Substack "12 patterns that cover 2026 FAANG"](https://dglearning.substack.com/p/the-12-coding-patterns-that-cover) | Search snippets only | The Substack says the top 5 cover 50–60%, **with no data**. Not used for scoring |
| L | Learning research: [Rohrer, Dedrick & Burgess 2014](https://link.springer.com/article/10.3758/s13423-014-0588-3) (interleaved 72% vs blocked 38% on a delayed test), [Rohrer et al. 2019 classroom trial](https://Www.Gwern.net/doc/psychology/spaced-repetition/2019-rohrer.pdf), [Rohrer & Hartwig review](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-spaced-and-interleaved-mathematics-practice-rohrer-hartwig.pdf) | Yes (abstracts and snippets) | **Practise one kind at a time when it's new, then mix kinds so learners must pick the method.** This is the basis for the Pattern Path (one kind at a time) plus Mixed Review (mixed). These are maths studies; applying them to coding is our reasoning, not their finding |

Not searched separately: Reddit and Blind threads on patterns. Earlier attempts returned no Reddit results.

### 7.2 Canonical list: 20 patterns (12 Core, 5 Important, 3 Advanced) + "Building blocks"

Merges: binary-tree DFS + DFS → **Tree DFS** (trees) and **Graph BFS/DFS** (graphs and grids, which includes "matrix traversal" and "islands"). Fast & slow + in-place reversal → **List pointers**. Subsets → **Backtracking**. Top K + K-way merge + two heaps → **Heap**. Union-find + Dijkstra + MST → **Weighted graphs** (advanced). Warm-up programs, sorting algorithms, parsing and matrix/maths simulation are **not a pattern** ("Building blocks").

| # (learning order) | Pattern | Tier | Sources (of 6) | 2025–26 signal | Needs first |
| --: | :--- | :--- | :--- | :--- | :--- |
| 1 | Hash map and set lookup | Core | Gr AM SP TIH (4) | High: TIH calls it the most common structure | — |
| 2 | Two pointers | Core | all 6 | High: AM top ROI | — |
| 3 | Sliding window | Core | V15 V8 Gr SP TIH (5) | High: 1point3acres 2025 recap | 1, 2 |
| 4 | Prefix sums | Important | V15 Gr SP (3) | Medium (no direct data) | 1 |
| 5 | Binary search (incl. search on the answer) | Core | V15 V8 Gr SP TIH (5) | Medium: Amazon SDE-2 2025 reports | — |
| 6 | Stack and monotonic stack | Core | V15 Gr SP AM (4) | Medium; monotonic stack "rising" is a single-source claim † | — |
| 7 | List pointers (fast & slow, reversal) | Core | V15 Gr AM (3) | Medium | — |
| 8 | Intervals | Important | V15 Gr SP (3) | Medium: Merge Intervals named in 2025 recap | — |
| 9 | Heap / top K | Core | V15 V8 Gr SP AM (5) | Medium | — |
| 10 | Tree DFS | Core | all 6 | High | recursion lesson |
| 11 | Tree BFS | Core | all 6 | High | 10 |
| 12 | Backtracking | Core | V15 V8 Gr SP (4) | Medium | 10 |
| 13 | Graph BFS/DFS (grids too) | Core | V15 Gr AM SP TIH (5) | **High**: AM top ROI, Amazon and Flipkart 2025 reports | 10, 11 |
| 14 | Topological sort | Important | V8 Gr SP TIH (4) | Medium | 13 |
| 15 | Greedy | Important | Gr AM SP (3) | Low–medium (AM: low ROI) | — |
| 16 | Dynamic programming | Core | V15 Gr AM SP (4) | **Disputed**: the 2025 recap says DP dominates, AM says it's not frequent. Kept Core because product companies in India ask it | 12 |
| 17 | Design a data structure | Important | none of the 6 list it as a pattern † | Medium: LRU Cache appears in Amazon reports | 1, 7 |
| 18 | Trie | Advanced | Gr AM SP (3) | Low | 10, 17 |
| 19 | Weighted graphs and union-find | Advanced | Gr AM SP TIH, for union-find (4) | Low–medium | 13, 9 |
| 20 | Bit manipulation | Advanced | Gr SP (2) | Low | — |

Why 20 and not 15: the Core 12 are the "about 12 ideas" message we show learners. The other 8 are shown under "More patterns", so the headline load stays small.

## 8. Tagging the 191 (Phase B)

Full table: [PATTERN_TAGS.md](./PATTERN_TAGS.md). One **primary** pattern per problem, plus optional **also** patterns.

| Pattern | Primary | Primary + also |
| :--- | --: | --: |
| Dynamic programming | 19 | 21 |
| Tree DFS | 18 | 19 |
| Two pointers | 13 | 15 |
| List pointers | 13 | 14 |
| Binary search | 10 | 13 |
| Sliding window / Backtracking | 9 / 9 | 11 / 11 |
| Heap / Graph BFS/DFS | 8 / 8 | 11 / 12 |
| Hash map / Stack | 7 / 7 | 15 / 12 |
| Bits / Weighted graphs | 6 / 5 | 6 / 6 |
| Greedy / Design / Intervals | 5 / 4 / 4 | 9 / 8 / 4 |
| Prefix sums / Topological sort / Trie | 3 / 3 / 3 | 5 / 3 / 3 |
| **Tree BFS** | **2 (gap)** | 3 |
| Building blocks (not a pattern) | 35 | — |

- **Gaps (fewer than 3 primary problems):** Tree BFS. Recommended additions: Binary Tree Zigzag Level Order (103), Average of Levels (637), Minimum Depth (111). All are free.
- **At the minimum (exactly 3):** prefix sums, topological sort, trie. Decode Ways and Palindromic Substrings (§ 2.8) would also strengthen DP and two pointers.
- **No pattern:** 35 problems (20 warm-ups, 5 sorting algorithms, string parsing, maths/matrix simulation). They stay on the roadmap and in the optional Warm-up add-on.
- **Coverage check (script):** every set covers **all 12 Core** patterns, Top 50 adds all Important ones, and Top 100 adds all Advanced ones.
- **Changes the patterns made to the sets:** 4 swaps, already applied in § 2. `search-a-2d-matrix` → `insert-interval` (75); `move-zeroes` → `longest-subarray-with-sum-k` (100); `rotate-array` → `minimum-number-of-arrows-to-burst-balloons` (120); `delete-node-in-a-bst` → `majority-element` (120). The coverage rule is now **"all Core patterns in every set"**. It replaces the topic rule, since topics follow from it.

## 9. Patterns guide content (Phase C)

The draft is in [`content/patterns/dsa.draft.yaml`](../../content/patterns/dsa.draft.yaml). It is content, so it lives in `content/` and not in this `.md` (AGENTS.md rule). The app doesn't load it until approval.

- 1 intro page (why patterns, topic vs pattern, how to use with the sets) + 20 pattern pages.
- Each page has: what it is, a picture in words, recognition signals, a Python template, complexity, 2–3 starter problems (easy → medium), and common mistakes. "Practice more" is generated from the tags, not typed.
- **Checked:** every page is 120–200 words (under the 300 limit); all 20 templates compile **and pass small tests**; every starter problem exists; the `requires` links have no unknown ids.
- All text is in our own words. No creator names or branding.

## 10. UX: three ways in, without overload (Phase D)

### 10.1 How others do it (product knowledge, not re-checked this session)

| Product | How patterns appear | Lesson |
| :--- | :--- | :--- |
| Grokking | Course chapters per pattern, practised one kind at a time | Great for learning, but it **teaches the label before the problem** |
| AlgoMonster | Pattern lessons plus a "which algorithm?" flowchart | A decision tree helps recognition (we already have one: Pattern Finder) |
| Sean Prashad | One list with pattern filters | Filters are cheap and loved |
| NeetCode | A topic roadmap graph with lists inside | Topics are the map; patterns live inside |
| LeetCode | Topic tags on each problem, which can be kept hidden | Hiding the tag is a known need |

### 10.2 Options

| Option | What | Pros | Cons |
| :--- | :--- | :--- | :--- |
| A. Patterns as a filter only | Chips and filters on the roadmap and sets, plus guide pages | Cheapest | No path; no recognition practice |
| B. Three equal tabs | Roadmap · Interview sets · Patterns, all on the same level | Simple model | **Choice overload** on the first visit; no default |
| **C. One question → one recommended way; three tabs stay; patterns are a layer everywhere** ✅ | First visit asks "Where are you starting?" and opens the matching tab. Pattern chips, filters, the mastery grid and Mixed Review appear in all three ways | One clear default, nothing hidden, one progress model | More pieces to build |

**Recommendation: C.**

### 10.3 Rules

- **The default comes from one question:** "New to DSA or Python" → Roadmap. "I know the basics, interview soon" → Interview sets (then the date question). "I know the basics, I want real skill" → Pattern Path. "Not sure" → Roadmap. The other two show as small text links ("or browse by pattern").
- **One line each:**
  - Roadmap: "Learn from scratch, topic by topic."
  - Interview sets: "A short, finishable set of the most often reported problems."
  - Pattern Path: "Learn the ~12 ideas behind most problems, one at a time."
- **Topic vs pattern in the UI:**
  - Topics are the roadmap nodes, written as nouns (Arrays, Trees).
  - Patterns are outlined chips that always start with a small icon and the word "Pattern:" (Pattern: Sliding window).
  - The intro page explains it in one line: "Topic = what the data is. Pattern = how you walk through it."
  - One accent colour only (decision #21): patterns are not colour-coded.
- **Spoilers ("Hide pattern hints"):**
  - **Roadmap and Pattern Path:** shown, because that is learning one kind at a time.
  - **Interview sets:** hidden on unsolved problems by default and shown after a solve, because sets are interview practice. Users can switch this.
  - **Mixed Review:** always hidden. The world name, breadcrumb, pattern chip and chapter 5 "Pick the pattern" are hidden until the learner guesses.
- **Mixed Review:**
  - 5 problems, mixed from patterns the learner has started (solved and unsolved).
  - Each one asks "Which pattern is this?" with 4 choices taken from the canonical list. The learner may say "Not sure" (beginner rule § 3.6).
  - Then they solve it.
  - Recognition accuracy is stored per pattern.
  - It's offered at the end of each set's Pass C, and from the mastery grid.
- **Multi-pattern progress:** a solve counts fully toward the **primary** pattern only. "Also" patterns show "also practised here" but don't fill that pattern's bar. *Why:* counting it everywhere inflates mastery (one LRU solve would move 3 bars). Mastery should mean "you can do problems that *need* this pattern."
- **Mastery levels per pattern** (not a fake score):
  - **Started**: 1 solved
  - **Practised**: all starters solved
  - **Spotted**: 2 of the last 3 Mixed Review guesses correct
  - **Strong**: Practised + Spotted + 60% of primary problems solved
- **Beginner landing in the Pattern Path:** if under half the "Start here" lessons are done, show one banner: "Patterns assume Python basics. Start here first (14 short lessons), or continue anyway." Each pattern page lists its lessons with done ticks. Nothing is locked.
- **Few problems in a pattern:** the page shows what we have plus "More coming". Mastery uses only what exists.

### 10.4 Wireframes

**Path picker (first visit to the track)**
```
Python & DSA
Where are you starting?
( ) New to DSA or Python
(•) I know the basics, my interview is soon
( ) I know the basics, I want real skill
( ) Not sure
[ Continue → ]   Recommended: Interview sets · or browse by pattern · or full roadmap

[ Roadmap | Interview sets | Patterns ]      ← tabs stay visible afterwards
```

**Patterns tab: intro + Pattern Path**
```
Patterns: the ideas behind most problems
Topic = what the data is. Pattern = how you walk through it.   [Read: Why patterns? 3 min]
Not sure which pattern fits a problem?  [Ask 3 questions →]  (Pattern Finder)

Core patterns · 4 of 12 practised                     [ Mastery grid ]  [ Mixed Review · 5 ]
 1 Hash map and set lookup      ●●●○  Practised · Spotted     7 problems
 2 Two pointers                 ●●○○  Started                 13 problems
 3 Sliding window               ○○○○  needs 1, 2              9 problems
 …
More patterns (8) ▸  Prefix sums · Intervals · Topological sort · Greedy · Design · Trie · …
```

**One pattern page**
```
Pattern: Sliding window · Core · 3 min read
Before this: Hash map ✓ · Two pointers ✓ · Lesson "Hashing at scale" ✓
What it is ……  Picture it: a window sliding along a train ……
You'll see it when: • "longest / shortest contiguous …" • "at most K" • fixed size K
Template (dark code stage) ……   Time O(N) · Space O(K)
Common mistakes ……
Start with: 1 Maximum Average Subarray (E) ✓  2 Longest Substring… (M)  3 Character Replacement (M)
Practise more (6) ▸     Techniques inside: variable window · fixed window · at-most-K
```

**Mastery grid**
```
            Started  Practised  Spotted  Strong
Hash map       ✓        ✓         ✓
Two pointers   ✓        ✓
Window         ✓
Prefix sums
Binary search  ✓
…  (12 Core rows; "More patterns" collapsed)
Spotting accuracy (last 20 guesses): 14 / 20
```

**Mixed Review**
```
Mixed Review · 2 of 5
[ problem statement only: no world, no breadcrumb, no pattern chip ]
Which pattern is this?
( ) Sliding window  ( ) Prefix sums  ( ) Two pointers  ( ) Hash map  ( ) Not sure
[ Check ]  →  "Prefix sums. Clue: negative numbers + exact sum K."  → [ Solve it ]
```

**Mobile (390 px):** the tabs become a 3-segment control (short labels: Roadmap · Sets · Patterns). Pattern Path rows stack (name, then dots + count). The mastery grid becomes a list with a level label per pattern. Mixed Review choices are full-width radio cards.

## 10.5 Implementation additions (Phase E)

**Data**
- `content/patterns/dsa.yaml` (from the draft): `id, name, priority, order, requires, lessons, what, visual, signals, template, complexity, starters, mistakes`. Keyed by `track_id`, so it's generic.
- `curriculum.json` gets per-question fields `pattern` and `also`. The old `patterns` field is shown as "technique".
- The validator adds checks:
  - ids are unique and `requires` has no cycles
  - every starter exists and is tagged with that pattern
  - every Core pattern has ≥3 problems, or is listed in additions
  - every set covers all Core patterns

**Backend**
- `services/patterns.py` loader.
- `GET /api/patterns/{track}`: patterns with per-user counts, from `student_progress`.
- `GET /api/mixed-review?track=&set=`: 5 slugs, 4 options each.
- New table `student_pattern_guess (user_id, question_slug, guessed, correct, at)`.

**Frontend**
- Routes `/tracks/:id/patterns`, `/tracks/:id/patterns/:patternId`, `/tracks/:id/patterns/mastery`.
- `QuestionPage` `?mode=mixed` (hides spoilers).
- New components: `PatternChip`, `PatternPath`, `PatternPage`, `MasteryGrid`, `MixedReview`, `PathPicker`.
- Revive `PatternFinder` with its results mapped to the canonical ids.
- A "Hide pattern hints" preference, stored with the sprint choice.

**Order and effort**

| Step | What | Effort |
| :-: | :--- | :-: |
| P1 | Owner reviews the tags (PATTERN_TAGS.md) and the guide draft | owner |
| P2 | Data + validator + loader + API | 1.5 days |
| P3 | Mockups (reference-first), together with step 3 of § 4.4 | together |
| P4 | Path picker, tabs, Pattern Path, pattern page, chips and filters | 2.5 days |
| P5 | Mixed Review + guesses + mastery grid | 1.5 days |
| P6 | QA gate | 0.5 day |
| | **Patterns subtotal ~6 days; whole proposal ~11–12 days** | |

**Events (added to § 4.5)**
- `path_picker_answered` (answer, recommended, chosen)
- `pattern_guide_viewed`, `pattern_page_viewed` (pattern)
- `pattern_level_reached` (pattern, level)
- `mixed_review_started`
- `mixed_review_guess` (pattern, guessed, correct, not_sure)
- `pattern_hints_toggled`

**Edge cases (added to § 4.6)**

| Case | Handling |
| :--- | :--- |
| Several patterns on one problem | Primary counts; "also" is shown but doesn't count (§ 10.3) |
| Topic vs pattern confusion | Different visual form + the "Pattern:" prefix + a one-line definition on the intro page |
| Spoilers | Hidden by default in sets and Mixed Review, with a toggle elsewhere |
| A pattern with few problems | "More coming"; mastery uses only what exists; listed in additions |
| Advanced patterns without fundamentals | "Before this" list with ticks and links; never locked |
| A beginner going straight to the Pattern Path | One banner pointing to Start here; no block |
| Three options overwhelm | One question → one default; the other two are text links |
| Copying creators | Our own wording and templates; no creator names or branding in the UI |

---

## 11. Decisions needed (both briefs)

1. Name **Interview Sprint** / "Top N set" (not "Tracks")?
2. UX **option C**: one question → recommended way, three tabs, patterns as a layer?
3. The **3-pass order** inside each set + Mixed Review at the end of Pass C?
4. The **20-pattern list** (12 Core shown first), and the merges in § 7.2?
5. **Primary-only** counting for pattern mastery?
6. **Pattern hidden by default** on unsolved problems inside Interview sets?
7. Optional **Warm-up 10** add-on for service-company candidates?
8. Who does the LeetCode Premium spot-check (step 0)?
9. New branch `feat/interview-sprint` off `main`?
