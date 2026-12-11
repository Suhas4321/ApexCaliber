# Pattern tags for the 191 Python & DSA problems (DRAFT)

> Status: draft, 11 Dec 2026, part of [INTERVIEW_SPRINT_PLAN.md](./INTERVIEW_SPRINT_PLAN.md). Data, not lesson text. On approval these become `pattern` / `also` fields in `content/curriculum.json`.
> Existing `patterns` fields (about 170 fine-grained techniques such as `kadane`, `dummy-head`) stay, and are shown as "technique" inside a pattern page.

| World | Problem | Diff | Primary pattern | Also | First set |
| :-- | :-- | :-: | :-- | :-- | :-: |
| 1 arrays-hashing | contains-duplicate | E | hash-map | — | Top 30 |
| 1 arrays-hashing | valid-anagram | E | hash-map | — | Top 30 |
| 1 arrays-hashing | two-sum | E | hash-map | — | Top 30 |
| 1 arrays-hashing | majority-element | E | hash-map | — | Top 120 |
| 1 arrays-hashing | group-anagrams | M | hash-map | — | Top 30 |
| 1 arrays-hashing | top-k-frequent-elements | M | heap-top-k | hash-map | Top 30 |
| 1 arrays-hashing | product-of-array-except-self | M | prefix-sum | — | Top 50 |
| 1 arrays-hashing | longest-consecutive-sequence | M | hash-map | — | Top 50 |
| 1 arrays-hashing | subarray-sum-equals-k | M | prefix-sum | hash-map | Top 50 |
| 1 arrays-hashing | next-permutation | M | two-pointers | — | Top 100 |
| 1 arrays-hashing | bubble-sort | E | building-blocks | — | — |
| 1 arrays-hashing | insertion-sort | E | building-blocks | — | — |
| 1 arrays-hashing | selection-sort | E | building-blocks | — | — |
| 1 arrays-hashing | merge-sorted-array | E | two-pointers | — | Top 120 |
| 1 arrays-hashing | sort-an-array | M | building-blocks | two-pointers | — |
| 1 arrays-hashing | count-inversions | M | building-blocks | two-pointers | — |
| 1 arrays-hashing | longest-common-prefix | E | building-blocks | — | Top 120 |
| 1 arrays-hashing | string-to-integer-atoi | M | building-blocks | — | Top 120 |
| 1 arrays-hashing | encode-and-decode-strings | M | design | — | Top 75 |
| 1 arrays-hashing | set-mismatch | E | hash-map | — | — |
| 1 arrays-hashing | longest-subarray-with-sum-k | M | prefix-sum | hash-map, sliding-window | Top 100 |
| 1 arrays-hashing | leaders-in-an-array | E | building-blocks | prefix-sum | — |
| 2 two-pointers | valid-palindrome | E | two-pointers | — | Top 30 |
| 2 two-pointers | move-zeroes | E | two-pointers | — | — |
| 2 two-pointers | two-sum-ii-input-array-is-sorted | M | two-pointers | — | Top 50 |
| 2 two-pointers | rearrange-array-elements-by-sign | M | two-pointers | — | — |
| 2 two-pointers | sort-colors | M | two-pointers | — | Top 100 |
| 2 two-pointers | 3sum | M | two-pointers | — | Top 30 |
| 2 two-pointers | container-with-most-water | M | two-pointers | — | Top 50 |
| 2 two-pointers | trapping-rain-water | H | two-pointers | stack, prefix-sum | Top 75 |
| 2 two-pointers | longest-palindromic-substring | M | two-pointers | dynamic-programming | Top 75 |
| 2 two-pointers | reverse-words-in-a-string | M | two-pointers | — | Top 120 |
| 2 two-pointers | find-the-index-of-the-first-occurrence-in-a-string | E | building-blocks | sliding-window | — |
| 2 two-pointers | rotate-array | M | two-pointers | — | — |
| 3 sliding-window | maximum-average-subarray-i | E | sliding-window | — | — |
| 3 sliding-window | best-time-to-buy-and-sell-stock | E | sliding-window | greedy | Top 30 |
| 3 sliding-window | max-consecutive-ones-iii | M | sliding-window | — | Top 120 |
| 3 sliding-window | fruit-into-baskets | M | sliding-window | — | — |
| 3 sliding-window | longest-substring-without-repeating-characters | M | sliding-window | — | Top 30 |
| 3 sliding-window | longest-repeating-character-replacement | M | sliding-window | — | Top 50 |
| 3 sliding-window | permutation-in-string | M | sliding-window | — | Top 75 |
| 3 sliding-window | minimum-window-substring | H | sliding-window | — | Top 75 |
| 4 stack-monotonic-stack | valid-parentheses | E | stack | — | Top 30 |
| 4 stack-monotonic-stack | next-greater-element-i | E | stack | — | — |
| 4 stack-monotonic-stack | min-stack | M | design | stack | Top 50 |
| 4 stack-monotonic-stack | evaluate-reverse-polish-notation | M | stack | — | Top 100 |
| 4 stack-monotonic-stack | daily-temperatures | M | stack | — | Top 30 |
| 4 stack-monotonic-stack | asteroid-collision | M | stack | — | Top 100 |
| 4 stack-monotonic-stack | car-fleet | M | stack | — | — |
| 4 stack-monotonic-stack | largest-rectangle-in-histogram | H | stack | — | Top 100 |
| 4 stack-monotonic-stack | implement-queue-using-stacks | E | design | stack | — |
| 4 stack-monotonic-stack | generate-parentheses | M | backtracking | stack | Top 75 |
| 4 stack-monotonic-stack | sliding-window-maximum | H | sliding-window | stack | Top 100 |
| 5 binary-search | binary-search | E | binary-search | — | Top 30 |
| 5 binary-search | search-insert-position | E | binary-search | — | — |
| 5 binary-search | search-a-2d-matrix | M | binary-search | — | — |
| 5 binary-search | find-first-and-last-position-of-element-in-sorted-array | M | binary-search | — | Top 75 |
| 5 binary-search | find-minimum-in-rotated-sorted-array | M | binary-search | — | Top 50 |
| 5 binary-search | search-in-rotated-sorted-array | M | binary-search | — | Top 30 |
| 5 binary-search | koko-eating-bananas | M | binary-search | — | Top 50 |
| 5 binary-search | capacity-to-ship-packages-within-d-days | M | binary-search | — | Top 100 |
| 5 binary-search | split-array-largest-sum | H | binary-search | — | Top 120 |
| 5 binary-search | median-of-two-sorted-arrays | H | binary-search | — | Top 100 |
| 6 linked-lists | reverse-linked-list | E | linked-list-pointers | — | Top 30 |
| 6 linked-lists | merge-two-sorted-lists | E | linked-list-pointers | — | Top 30 |
| 6 linked-lists | middle-of-the-linked-list | E | linked-list-pointers | — | — |
| 6 linked-lists | linked-list-cycle | E | linked-list-pointers | — | Top 30 |
| 6 linked-lists | remove-nth-node-from-end-of-list | M | linked-list-pointers | — | Top 50 |
| 6 linked-lists | reorder-list | M | linked-list-pointers | — | Top 75 |
| 6 linked-lists | copy-list-with-random-pointer | M | linked-list-pointers | hash-map | Top 100 |
| 6 linked-lists | lru-cache | M | design | linked-list-pointers, hash-map | Top 50 |
| 6 linked-lists | reverse-nodes-in-k-group | H | linked-list-pointers | — | Top 120 |
| 6 linked-lists | find-the-duplicate-number | M | linked-list-pointers | binary-search | Top 100 |
| 6 linked-lists | add-two-numbers | M | linked-list-pointers | — | Top 75 |
| 6 linked-lists | palindrome-linked-list | E | linked-list-pointers | — | Top 120 |
| 6 linked-lists | intersection-of-two-linked-lists | E | linked-list-pointers | — | Top 120 |
| 7 trees | maximum-depth-of-binary-tree | E | tree-dfs | — | Top 30 |
| 7 trees | invert-binary-tree | E | tree-dfs | — | Top 30 |
| 7 trees | same-tree | E | tree-dfs | — | Top 75 |
| 7 trees | subtree-of-another-tree | E | tree-dfs | — | Top 100 |
| 7 trees | diameter-of-binary-tree | E | tree-dfs | — | Top 50 |
| 7 trees | balanced-binary-tree | E | tree-dfs | — | Top 120 |
| 7 trees | binary-tree-level-order-traversal | M | tree-bfs | — | Top 30 |
| 7 trees | binary-tree-right-side-view | M | tree-bfs | tree-dfs | Top 75 |
| 7 trees | lowest-common-ancestor-of-a-binary-search-tree | M | tree-dfs | — | Top 50 |
| 7 trees | count-good-nodes-in-binary-tree | M | tree-dfs | — | — |
| 7 trees | validate-binary-search-tree | M | tree-dfs | — | Top 30 |
| 7 trees | binary-tree-maximum-path-sum | H | tree-dfs | — | Top 100 |
| 7 trees | binary-tree-inorder-traversal | E | tree-dfs | — | — |
| 7 trees | binary-tree-preorder-traversal | E | tree-dfs | — | — |
| 7 trees | binary-tree-postorder-traversal | E | tree-dfs | — | — |
| 7 trees | kth-smallest-element-in-a-bst | M | tree-dfs | — | Top 75 |
| 7 trees | construct-binary-tree-from-preorder-and-inorder-traversal | M | tree-dfs | — | Top 75 |
| 7 trees | serialize-and-deserialize-binary-tree | H | tree-dfs | tree-bfs, design | Top 100 |
| 7 trees | insert-into-a-binary-search-tree | M | tree-dfs | — | — |
| 7 trees | delete-node-in-a-bst | M | tree-dfs | — | — |
| 8 heaps | kth-largest-element-in-a-stream | E | heap-top-k | design | — |
| 8 heaps | last-stone-weight | E | heap-top-k | — | — |
| 8 heaps | kth-largest-element-in-an-array | M | heap-top-k | — | Top 30 |
| 8 heaps | k-closest-points-to-origin | M | heap-top-k | — | Top 100 |
| 8 heaps | task-scheduler | M | heap-top-k | greedy | Top 75 |
| 8 heaps | merge-k-sorted-lists | H | heap-top-k | — | Top 50 |
| 8 heaps | find-median-from-data-stream | H | heap-top-k | design | Top 75 |
| 9 backtracking | subsets | M | backtracking | — | Top 30 |
| 9 backtracking | subsets-ii | M | backtracking | — | Top 120 |
| 9 backtracking | permutations | M | backtracking | — | Top 50 |
| 9 backtracking | combination-sum | M | backtracking | — | Top 50 |
| 9 backtracking | combination-sum-ii | M | backtracking | — | — |
| 9 backtracking | palindrome-partitioning | M | backtracking | — | Top 100 |
| 9 backtracking | word-search | M | backtracking | — | Top 75 |
| 9 backtracking | n-queens | H | backtracking | — | Top 120 |
| 10 graphs | flood-fill | E | graph-traversal | — | — |
| 10 graphs | number-of-islands | M | graph-traversal | — | Top 30 |
| 10 graphs | max-area-of-island | M | graph-traversal | — | — |
| 10 graphs | rotting-oranges | M | graph-traversal | — | Top 30 |
| 10 graphs | number-of-provinces | M | graph-traversal | advanced-graphs | Top 100 |
| 10 graphs | clone-graph | M | graph-traversal | hash-map | Top 50 |
| 10 graphs | pacific-atlantic-water-flow | M | graph-traversal | — | Top 75 |
| 10 graphs | course-schedule | M | topological-sort | graph-traversal | Top 30 |
| 10 graphs | course-schedule-ii | M | topological-sort | graph-traversal | Top 75 |
| 10 graphs | network-delay-time | M | advanced-graphs | heap-top-k | Top 100 |
| 10 graphs | cheapest-flights-within-k-stops | M | advanced-graphs | graph-traversal | Top 120 |
| 10 graphs | word-ladder | H | graph-traversal | — | Top 120 |
| 10 graphs | min-cost-to-connect-all-points | M | advanced-graphs | heap-top-k | — |
| 10 graphs | redundant-connection | M | advanced-graphs | — | Top 120 |
| 10 graphs | swim-in-rising-water | H | advanced-graphs | heap-top-k, binary-search | — |
| 10 graphs | alien-dictionary | H | topological-sort | graph-traversal | Top 120 |
| 11 greedy-intervals | assign-cookies | E | greedy | — | — |
| 11 greedy-intervals | maximum-subarray | M | greedy | dynamic-programming | Top 30 |
| 11 greedy-intervals | jump-game | M | greedy | — | Top 50 |
| 11 greedy-intervals | jump-game-ii | M | greedy | — | Top 120 |
| 11 greedy-intervals | gas-station | M | greedy | — | Top 100 |
| 11 greedy-intervals | merge-intervals | M | intervals | — | Top 30 |
| 11 greedy-intervals | insert-interval | M | intervals | — | Top 75 |
| 11 greedy-intervals | non-overlapping-intervals | M | intervals | greedy | Top 100 |
| 11 greedy-intervals | minimum-number-of-arrows-to-burst-balloons | M | intervals | greedy | Top 120 |
| 12 dynamic-programming | climbing-stairs | E | dynamic-programming | — | Top 30 |
| 12 dynamic-programming | min-cost-climbing-stairs | E | dynamic-programming | — | — |
| 12 dynamic-programming | house-robber | M | dynamic-programming | — | Top 30 |
| 12 dynamic-programming | house-robber-ii | M | dynamic-programming | — | Top 75 |
| 12 dynamic-programming | unique-paths | M | dynamic-programming | — | Top 75 |
| 12 dynamic-programming | coin-change | M | dynamic-programming | — | Top 30 |
| 12 dynamic-programming | coin-change-ii | M | dynamic-programming | — | Top 100 |
| 12 dynamic-programming | longest-increasing-subsequence | M | dynamic-programming | — | Top 50 |
| 12 dynamic-programming | word-break | M | dynamic-programming | — | Top 50 |
| 12 dynamic-programming | partition-equal-subset-sum | M | dynamic-programming | — | Top 100 |
| 12 dynamic-programming | target-sum | M | dynamic-programming | — | Top 120 |
| 12 dynamic-programming | longest-common-subsequence | M | dynamic-programming | — | Top 75 |
| 12 dynamic-programming | best-time-to-buy-and-sell-stock-with-cooldown | M | dynamic-programming | — | — |
| 12 dynamic-programming | edit-distance | M | dynamic-programming | — | Top 100 |
| 12 dynamic-programming | maximum-product-subarray | M | dynamic-programming | — | — |
| 12 dynamic-programming | longest-palindromic-subsequence | M | dynamic-programming | — | — |
| 12 dynamic-programming | distinct-subsequences | H | dynamic-programming | — | — |
| 12 dynamic-programming | interleaving-string | M | dynamic-programming | — | — |
| 12 dynamic-programming | burst-balloons | H | dynamic-programming | — | — |
| 43 warm-up | reverse-a-number | E | building-blocks | — | — |
| 43 warm-up | palindrome-string | E | building-blocks | — | — |
| 43 warm-up | nth-fibonacci | E | building-blocks | — | — |
| 43 warm-up | factorial | E | building-blocks | — | — |
| 43 warm-up | primes-up-to-n | E | building-blocks | — | — |
| 43 warm-up | gcd-and-lcm | E | building-blocks | — | — |
| 43 warm-up | armstrong-number | E | building-blocks | — | — |
| 43 warm-up | sum-of-digits | E | building-blocks | — | — |
| 43 warm-up | character-frequency | E | building-blocks | — | — |
| 43 warm-up | first-unique-character | E | building-blocks | — | — |
| 43 warm-up | second-largest | E | building-blocks | — | — |
| 43 warm-up | remove-duplicates-keep-order | E | building-blocks | — | — |
| 43 warm-up | decimal-to-binary | E | building-blocks | — | — |
| 43 warm-up | binary-to-decimal | E | building-blocks | — | — |
| 43 warm-up | compress-string | E | building-blocks | — | — |
| 43 warm-up | reverse-words | E | building-blocks | — | — |
| 43 warm-up | matrix-transpose | E | building-blocks | — | — |
| 43 warm-up | matrix-multiplication | E | building-blocks | — | — |
| 43 warm-up | right-triangle-pattern | E | building-blocks | — | — |
| 43 warm-up | leap-year | E | building-blocks | — | — |
| 44 tries | implement-trie-prefix-tree | M | trie | — | Top 75 |
| 44 tries | design-add-and-search-words-data-structure | M | trie | backtracking, design | — |
| 44 tries | word-search-ii | H | trie | backtracking | — |
| 45 bit-manipulation | single-number | E | bit-manipulation | — | Top 75 |
| 45 bit-manipulation | number-of-1-bits | E | bit-manipulation | — | — |
| 45 bit-manipulation | counting-bits | E | bit-manipulation | — | — |
| 45 bit-manipulation | missing-number | E | bit-manipulation | hash-map | — |
| 45 bit-manipulation | reverse-bits | E | bit-manipulation | — | — |
| 45 bit-manipulation | sum-of-two-integers | M | bit-manipulation | — | — |
| 46 math-matrix | rotate-image | M | building-blocks | — | Top 100 |
| 46 math-matrix | spiral-matrix | M | building-blocks | — | Top 75 |
| 46 math-matrix | set-matrix-zeroes | M | building-blocks | — | Top 100 |
| 46 math-matrix | pascals-triangle | E | building-blocks | — | — |
| 46 math-matrix | powx-n | M | building-blocks | binary-search | — |
| 46 math-matrix | plus-one | E | building-blocks | — | — |
| 46 math-matrix | happy-number | E | linked-list-pointers | hash-map | — |

## Problems per primary pattern

| Pattern | Primary | Primary + also |
| :-- | --: | --: |
| building-blocks | 35 | 35 |
| dynamic-programming | 19 | 21 |
| tree-dfs | 18 | 19 |
| two-pointers | 13 | 15 |
| linked-list-pointers | 13 | 14 |
| binary-search | 10 | 13 |
| sliding-window | 9 | 11 |
| backtracking | 9 | 11 |
| heap-top-k | 8 | 11 |
| graph-traversal | 8 | 12 |
| hash-map | 7 | 15 |
| stack | 7 | 12 |
| bit-manipulation | 6 | 6 |
| advanced-graphs | 5 | 6 |
| greedy | 5 | 9 |
| design | 4 | 8 |
| intervals | 4 | 4 |
| prefix-sum | 3 | 5 |
| topological-sort | 3 | 3 |
| trie | 3 | 3 |
| tree-bfs | 2 | 3 |
