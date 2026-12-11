/** Short pattern names for chips (approved in the UI-1 mockups). The Patterns tab uses the full names. */
const SHORT: Record<string, string> = {
  'hash-map': 'Hash map', 'two-pointers': 'Two pointers', 'sliding-window': 'Sliding window', 'binary-search': 'Binary search',
  stack: 'Stack', 'linked-list-pointers': 'List pointers', 'heap-top-k': 'Heap / top K', 'tree-dfs': 'Tree DFS', 'tree-bfs': 'Tree BFS',
  backtracking: 'Backtracking', 'graph-traversal': 'Graph BFS / DFS', 'dynamic-programming': 'DP', 'prefix-sum': 'Prefix sums',
  intervals: 'Intervals', 'topological-sort': 'Topological sort', greedy: 'Greedy', design: 'Design', trie: 'Trie',
  'advanced-graphs': 'Advanced graphs', 'bit-manipulation': 'Bits', 'building-blocks': 'Building blocks',
}
export const shortName = (id: string, full?: string) => SHORT[id] ?? full ?? id
