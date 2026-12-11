/**
 * Pure B+ tree for BPlusTreeSimulator (dbms-m5-btree, replayed in dbms-m5-composite-covering).
 * At most MAX_KEYS (3) keys per node. All data keys live in the leaves; internal nodes hold separator keys.
 * Leaves are chained with `next` so a range scan walks leaf to leaf.
 *
 * Split rules (written out so the test oracle can be checked independently):
 *   leaf overflow (4 keys):     left keeps the first 2, right gets the last 2, the right's first key is COPIED up.
 *   internal overflow (4 keys): left keeps keys[0..1] and 3 children, keys[2] MOVES up, right keeps keys[3] and 2 children.
 * A key equal to a separator goes to the right child (descend while key >= separator).
 * No Math.random(), no DOM: the same inputs always give the same tree.
 */

export type Key = readonly (number | string)[]

export type BNode = {
  id: number
  leaf: boolean
  keys: Key[]
  kids: number[] // child node ids (internal nodes only)
  next: number | null // next leaf id (leaves only)
}

export type BTree = { root: number; nodes: Record<number, BNode>; nextId: number }

export const MAX_KEYS = 3

/** Lexicographic order. A shorter key that is a prefix of a longer one sorts first, so (Mumbai) < (Mumbai, 24). */
export function cmp(a: Key, b: Key): number {
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i++) {
    if (a[i] < b[i]) return -1
    if (a[i] > b[i]) return 1
  }
  return a.length - b.length
}

export const keyText = (k: Key): string => (k.length === 1 ? String(k[0]) : `(${k.join(', ')})`)

export function emptyTree(): BTree {
  return { root: 1, nodes: { 1: { id: 1, leaf: true, keys: [], kids: [], next: null } }, nextId: 2 }
}

const cloneTree = (t: BTree): BTree => JSON.parse(JSON.stringify(t)) as BTree

export type InsertResult = { tree: BTree; duplicate: boolean; splits: string[] }

export function insertKey(tree: BTree, key: Key): InsertResult {
  const t = cloneTree(tree)
  const splits: string[] = []
  let duplicate = false

  function rec(id: number): { sep: Key; right: number } | null {
    const n = t.nodes[id]
    if (n.leaf) {
      if (n.keys.some((k) => cmp(k, key) === 0)) {
        duplicate = true
        return null
      }
      n.keys.push(key)
      n.keys.sort(cmp)
      if (n.keys.length <= MAX_KEYS) return null
      const before = n.keys.map(keyText).join(', ')
      const rid = t.nextId++
      const right: BNode = { id: rid, leaf: true, keys: n.keys.slice(2), kids: [], next: n.next }
      n.keys = n.keys.slice(0, 2)
      n.next = rid
      t.nodes[rid] = right
      splits.push(
        `Leaf [${before}] was full, so it split into [${n.keys.map(keyText).join(', ')}] and [${right.keys.map(keyText).join(', ')}]. ${keyText(right.keys[0])} was copied up.`,
      )
      return { sep: right.keys[0], right: rid }
    }
    let i = 0
    while (i < n.keys.length && cmp(key, n.keys[i]) >= 0) i++
    const res = rec(n.kids[i])
    if (!res) return null
    n.keys.splice(i, 0, res.sep)
    n.kids.splice(i + 1, 0, res.right)
    if (n.keys.length <= MAX_KEYS) return null
    const before = n.keys.map(keyText).join(', ')
    const up = n.keys[2]
    const rid = t.nextId++
    const right: BNode = { id: rid, leaf: false, keys: n.keys.slice(3), kids: n.kids.slice(3), next: null }
    n.keys = n.keys.slice(0, 2)
    n.kids = n.kids.slice(0, 3)
    t.nodes[rid] = right
    splits.push(
      `Inner node [${before}] was full, so it split into [${n.keys.map(keyText).join(', ')}] and [${right.keys.map(keyText).join(', ')}]. ${keyText(up)} moved up.`,
    )
    return { sep: up, right: rid }
  }

  const res = rec(t.root)
  if (res) {
    const rid = t.nextId++
    t.nodes[rid] = { id: rid, leaf: false, keys: [res.sep], kids: [t.root, res.right], next: null }
    t.root = rid
    splits.push(`The root split, so a new root [${keyText(res.sep)}] was added and the tree grew one level.`)
  }
  return { tree: t, duplicate, splits }
}

export function buildTree(keys: readonly Key[]): BTree {
  let t = emptyTree()
  for (const k of keys) t = insertKey(t, k).tree
  return t
}

/** Keys of each node, level by level from the root. Used by the view and by the tests. */
export function levels(tree: BTree): BNode[][] {
  const out: BNode[][] = []
  let cur: BNode[] = [tree.nodes[tree.root]]
  while (cur.length) {
    out.push(cur)
    const next: BNode[] = []
    for (const n of cur) if (!n.leaf) for (const c of n.kids) next.push(tree.nodes[c])
    cur = next
  }
  return out
}

export const shape = (tree: BTree): number[][][] | string[][][] =>
  levels(tree).map((lvl) => lvl.map((n) => n.keys.map((k) => (k.length === 1 ? k[0] : keyText(k))))) as never

export const depth = (tree: BTree): number => levels(tree).length

export type Visit = {
  path: number[] // node ids from the root to the first leaf
  leaves: number[] // leaf ids read, in order (the first one is the last id of `path`)
  matches: Key[]
  pages: number // path length + extra leaves walked through the links
}

/** Index of the leaf where `target` belongs: walk down choosing the child by separator keys. */
function descend(tree: BTree, target: Key | null): number[] {
  const path: number[] = [tree.root]
  let n = tree.nodes[tree.root]
  while (!n.leaf) {
    let i = 0
    if (target) while (i < n.keys.length && cmp(target, n.keys[i]) >= 0) i++
    n = tree.nodes[n.kids[i]]
    path.push(n.id)
  }
  return path
}

/**
 * Walk the leaves from where `start` belongs (or the first leaf if start is null).
 * Keys below `start` are skipped. `stopWhen` ends the scan on the first key it returns true for.
 * `matchWhen` decides which of the scanned keys count as results.
 */
export function scan(
  tree: BTree,
  start: Key | null,
  stopWhen: (k: Key) => boolean,
  matchWhen: (k: Key) => boolean,
): Visit {
  const path = descend(tree, start)
  const leaves: number[] = []
  const matches: Key[] = []
  let id: number | null = path[path.length - 1]
  outer: while (id !== null) {
    const leaf: BNode = tree.nodes[id]
    leaves.push(id)
    for (const k of leaf.keys) {
      if (start && cmp(k, start) < 0) continue
      if (stopWhen(k)) break outer
      if (matchWhen(k)) matches.push(k)
    }
    id = leaf.next
  }
  return { path, leaves, matches, pages: path.length + leaves.length - 1 }
}

/** Single-key lookup: the root-to-leaf path. pages = tree depth. */
export function lookup(tree: BTree, key: Key): { path: number[]; found: boolean; pages: number } {
  const path = descend(tree, key)
  const leaf = tree.nodes[path[path.length - 1]]
  return { path, found: leaf.keys.some((k) => cmp(k, key) === 0), pages: path.length }
}

/** Range scan lo <= key <= hi: seek lo, then follow the leaf links until a key is above hi. */
export function rangeScan(tree: BTree, lo: Key, hi: Key): Visit {
  return scan(tree, lo, (k) => cmp(k, hi) > 0, () => true)
}

/* ---------- Composite index mode: index on (city, age) ---------- */

export const COMPOSITE_ROWS: readonly { city: string; age: number }[] = [
  { city: 'Chennai', age: 27 },
  { city: 'Chennai', age: 33 },
  { city: 'Chennai', age: 45 },
  { city: 'Delhi', age: 25 },
  { city: 'Delhi', age: 31 },
  { city: 'Kochi', age: 26 },
  { city: 'Kochi', age: 38 },
  { city: 'Mumbai', age: 24 },
  { city: 'Mumbai', age: 28 },
  { city: 'Mumbai', age: 30 },
  { city: 'Mumbai', age: 35 },
  { city: 'Pune', age: 22 },
  { city: 'Pune', age: 29 },
  { city: 'Pune', age: 40 },
]

export type CompositeQuery = 'city' | 'city-age' | 'age'

export const COMPOSITE_QUERIES: readonly { id: CompositeQuery; label: string; sql: string }[] = [
  { id: 'city', label: "city = 'Mumbai'", sql: "WHERE city = 'Mumbai'" },
  { id: 'city-age', label: "city = 'Mumbai' AND age > 28", sql: "WHERE city = 'Mumbai' AND age > 28" },
  { id: 'age', label: 'age = 30', sql: 'WHERE age = 30' },
]

export type CompositePlan = {
  query: CompositeQuery
  covering: boolean
  tree: BTree
  visit: Visit
  strategy: string
  indexPages: number
  heapFetches: number
  note: string
}

export function compositeTree(): BTree {
  return buildTree(COMPOSITE_ROWS.map((r) => [r.city, r.age] as Key))
}

export function planComposite(query: CompositeQuery, covering: boolean): CompositePlan {
  const tree = compositeTree()
  let visit: Visit
  let strategy: string
  if (query === 'city') {
    visit = scan(tree, ['Mumbai'], (k) => k[0] !== 'Mumbai', () => true)
    strategy = 'Seek to the first Mumbai entry, then walk the leaves while city = Mumbai.'
  } else if (query === 'city-age') {
    visit = scan(tree, ['Mumbai', 28], (k) => k[0] !== 'Mumbai', (k) => cmp(k, ['Mumbai', 28]) > 0)
    strategy = 'Seek to (Mumbai, 28), then walk the leaves while city = Mumbai. Keep ages above 28.'
  } else {
    visit = scan(tree, null, () => false, (k) => k[1] === 30)
    visit = { ...visit, pages: visit.leaves.length } // no seek: the index is read leaf by leaf from the first leaf
    strategy = 'No seek is possible: the index is sorted by city first, so every leaf is read.'
  }
  const heapFetches = covering ? 0 : visit.matches.length
  const note = covering
    ? 'Covering: the query needs only city and age, so no table row is fetched. PostgreSQL still checks the visibility map, and can only skip the table for pages marked all-visible.'
    : 'Not covering: each match needs a row fetched from the table.'
  return { query, covering, tree, visit, strategy, indexPages: visit.pages, heapFetches, note }
}
