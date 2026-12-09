/**
 * Our solution's Big-O, worded to compare with the big-test estimate.
 *
 * Content writes the cost as "O(N) — one pass". For a design problem (a class you write) it is the
 * cost of one call, but the estimate measures all N calls of the big test together, so the two
 * would not compare: O(1) per call is O(N) for N calls.
 */
export function oursBigO(time: string, design: boolean): string {
  const head = time.split(/\s[—-]\s/)[0]
  if (!design) return head
  const inner = /^O\(([^)]*)\)/.exec(head)?.[1]?.trim()
  if (!inner) return head
  if (inner === '1') return 'O(N) for N calls'
  if (inner === 'N' || inner === 'n') return 'O(N²) for N calls'
  return `O(N${inner.startsWith('log') ? ' ' : ' · '}${inner}) for N calls`
}
