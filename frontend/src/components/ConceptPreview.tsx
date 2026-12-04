import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { QuestionSummary, VisualizerKind, World } from '../api/types'
import type { Citadel } from '../lib/citadels'

interface TraceCell {
  label: string
  value: string
}

interface TraceFrame {
  active: number[]
  matched?: number[]
  pointerLabels?: Record<number, string>
  expr: string
  status: string
  caption: string
}

interface TraceScenario {
  key: string
  eyebrow: string
  badge: string
  cells: TraceCell[]
  frames: TraceFrame[]
}

export interface ConceptPreviewProps {
  question?: QuestionSummary | null
  world?: World | null
  lesson?: { id: string; title: string; summary: string } | null
  citadel?: Citadel | null
}

function formatPatternLabel(pattern?: string): string {
  if (!pattern) return 'Trace'
  return pattern
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function scenarioForSlug(question: QuestionSummary): TraceScenario | null {
  const title = question.title
  switch (question.slug) {
    case 'contains-duplicate':
      return {
        key: question.slug,
        eyebrow: 'TRACE SANDBOX',
        badge: `${title} · Hash Set`,
        cells: [
          { label: '[0]', value: '1' },
          { label: '[1]', value: '2' },
          { label: '[2]', value: '3' },
          { label: '[3]', value: '1' },
        ],
        frames: [
          {
            active: [0],
            pointerLabels: { 0: 'i' },
            expr: '1 ∉ seen',
            status: 'seen = {1}',
            caption: 'Check nums[0] = 1 against empty set; unseen, insert 1.',
          },
          {
            active: [1],
            pointerLabels: { 1: 'i' },
            expr: '2 ∉ {1}',
            status: 'seen = {1, 2}',
            caption: 'Check nums[1] = 2; unseen, insert 2 in O(1) lookup.',
          },
          {
            active: [2],
            pointerLabels: { 2: 'i' },
            expr: '3 ∉ {1, 2}',
            status: 'seen = {1, 2, 3}',
            caption: 'Check nums[2] = 3; unseen, insert 3 into seen set.',
          },
          {
            active: [0, 3],
            matched: [0, 3],
            pointerLabels: { 0: 'seen', 3: 'i' },
            expr: '1 ∈ {1, 2, 3}',
            status: 'return True',
            caption: 'Duplicate hit at index 3. Return True immediately in O(N).',
          },
        ],
      }

    case 'two-sum':
      return {
        key: question.slug,
        eyebrow: 'TRACE SANDBOX',
        badge: `${title} · Hash Map`,
        cells: [
          { label: '[0]', value: '2' },
          { label: '[1]', value: '7' },
          { label: '[2]', value: '11' },
          { label: '[3]', value: '15' },
        ],
        frames: [
          {
            active: [0],
            pointerLabels: { 0: 'i' },
            expr: 'need = 9 - 2 = 7',
            status: 'seen = {2: 0}',
            caption: '7 is not in seen yet. Store index 0 for value 2.',
          },
          {
            active: [0, 1],
            matched: [0, 1],
            pointerLabels: { 0: 'seen', 1: 'i' },
            expr: 'need = 9 - 7 = 2',
            status: 'match [0, 1]',
            caption: 'Complement 2 is already at seen[2] = 0. Return [0, 1].',
          },
        ],
      }

    case 'valid-anagram':
      return {
        key: question.slug,
        eyebrow: 'TRACE SANDBOX',
        badge: `${title} · Frequency Map`,
        cells: [
          { label: 'a', value: '+1/-1' },
          { label: 'n', value: '+1/-1' },
          { label: 'g', value: '+1/-1' },
          { label: 'r/m', value: '+1/-1' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: '+s', 1: '+s' },
            expr: 'count(s)++',
            status: 'anagram',
            caption: 'Increment frequency buckets for characters in source string s.',
          },
          {
            active: [2, 3],
            pointerLabels: { 2: '-t', 3: '-t' },
            expr: 'count(t)--',
            status: 'nagaram',
            caption: 'Decrement the same buckets while scanning target string t.',
          },
          {
            active: [0, 1, 2, 3],
            matched: [0, 1, 2, 3],
            pointerLabels: { 0: '0', 1: '0', 2: '0', 3: '0' },
            expr: 'all(v == 0)',
            status: 'return True',
            caption: 'Every character balance equals 0; both strings are anagrams.',
          },
        ],
      }

    case 'two-sum-ii-input-array-is-sorted':
    case '3sum':
    case 'container-with-most-water':
      return {
        key: question.slug,
        eyebrow: 'TRACE SANDBOX',
        badge: `${title} · Two Pointers`,
        cells: [
          { label: '[0]', value: '2' },
          { label: '[1]', value: '7' },
          { label: '[2]', value: '11' },
          { label: '[3]', value: '15' },
        ],
        frames: [
          {
            active: [0, 3],
            pointerLabels: { 0: 'left', 3: 'right' },
            expr: '2 + 15 = 17',
            status: 'target 9',
            caption: 'Sum exceeds target 9. Advance right pointer left.',
          },
          {
            active: [0, 2],
            pointerLabels: { 0: 'left', 2: 'right' },
            expr: '2 + 11 = 13',
            status: 'target 9',
            caption: 'Sum 13 is still high. Decrement right pointer.',
          },
          {
            active: [0, 1],
            matched: [0, 1],
            pointerLabels: { 0: 'left', 1: 'right' },
            expr: '2 + 7 = 9',
            status: 'target 9',
            caption: 'Exact match: pointers converge in one sorted pass.',
          },
        ],
      }

    default:
      return null
  }
}

function scenarioForKind(
  kind: VisualizerKind | undefined,
  badge: string,
  eyebrow: string,
  fallbackHint: string,
  key: string,
): TraceScenario {
  switch (kind) {
    case 'stack_queue':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: '[0]', value: '(' },
          { label: '[1]', value: '[' },
          { label: '[2]', value: ']' },
          { label: '[3]', value: ')' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'push', 1: 'top' },
            expr: "stack = ['(', '[']",
            status: 'depth 2',
            caption: 'Push opening tokens onto stack until a closing bracket arrives.',
          },
          {
            active: [1, 2],
            pointerLabels: { 1: 'pop', 2: 'cur' },
            expr: "']' matches '['",
            status: "stack = ['(']",
            caption: 'Match closing token against stack top and pop.',
          },
          {
            active: [0, 3],
            matched: [0, 3],
            pointerLabels: { 0: 'pop', 3: 'done' },
            expr: 'len(stack) == 0',
            status: 'balanced',
            caption: 'Stack empties cleanly at end of scan.',
          },
        ],
      }

    case 'linked_list':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'prev', value: 'null' },
          { label: 'n1', value: '1→' },
          { label: 'n2', value: '2→' },
          { label: 'n3', value: '3→∅' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'prev', 1: 'cur' },
            expr: 'nxt = cur.next',
            status: 'save n2',
            caption: 'Save cur.next before rewiring cur.next toward prev.',
          },
          {
            active: [1, 2],
            pointerLabels: { 1: 'prev', 2: 'cur' },
            expr: 'cur.next = prev',
            status: '1→null',
            caption: 'Advance prev and cur one node forward in O(1) space.',
          },
          {
            active: [2, 3],
            matched: [2, 3],
            pointerLabels: { 3: 'head' },
            expr: 'cur is None',
            status: '3→2→1→∅',
            caption: 'Return prev as the new reversed head.',
          },
        ],
      }

    case 'tree_recursion':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'root', value: '4' },
          { label: 'left', value: '2' },
          { label: 'right', value: '7' },
          { label: 'leaf', value: '1' },
        ],
        frames: [
          {
            active: [0],
            pointerLabels: { 0: 'dfs(4)' },
            expr: 'visit(4) -> left',
            status: 'depth 1',
            caption: 'Push root frame onto call stack and descend left subtree.',
          },
          {
            active: [1, 3],
            pointerLabels: { 1: 'dfs(2)', 3: 'base' },
            expr: 'return 1 + max(L, R)',
            status: 'unwind',
            caption: 'Base case returns from leaf; parent combines subtree values.',
          },
          {
            active: [0, 2],
            matched: [0, 2],
            pointerLabels: { 0: 'root', 2: 'right' },
            expr: 'merge(L, R)',
            status: 'resolved',
            caption: 'Root combines both branch results and returns final answer.',
          },
        ],
      }

    case 'graph_grid':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: '(0,0)', value: 'S' },
          { label: '(0,1)', value: '1' },
          { label: '(1,1)', value: '2' },
          { label: '(1,2)', value: 'G' },
        ],
        frames: [
          {
            active: [0],
            pointerLabels: { 0: 'queue' },
            expr: 'visited.add((0,0))',
            status: 'dist 0',
            caption: 'Enqueue start node and mark visited before expanding neighbors.',
          },
          {
            active: [1, 2],
            pointerLabels: { 1: 'hop 1', 2: 'hop 2' },
            expr: 'popleft() -> 4-dir',
            status: 'dist 2',
            caption: 'Expand frontier layer by layer using FIFO queue order.',
          },
          {
            active: [3],
            matched: [3],
            pointerLabels: { 3: 'goal' },
            expr: 'shortest = 3 hops',
            status: 'reached',
            caption: 'First arrival at target guarantees shortest unweighted path.',
          },
        ],
      }

    case 'dp_table':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'dp[0]', value: '1' },
          { label: 'dp[1]', value: '1' },
          { label: 'dp[2]', value: '2' },
          { label: 'dp[3]', value: '3' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'base', 1: 'base' },
            expr: 'dp[0]=1, dp[1]=1',
            status: 'init',
            caption: 'Seed base states before iterating subproblem transitions.',
          },
          {
            active: [1, 2],
            pointerLabels: { 2: 'cur' },
            expr: 'dp[2] = dp[1] + dp[0]',
            status: 'dp[2] = 2',
            caption: 'Compute state 2 from already-solved prior subproblems.',
          },
          {
            active: [2, 3],
            matched: [3],
            pointerLabels: { 3: 'ans' },
            expr: 'dp[3] = dp[2] + dp[1]',
            status: 'dp[3] = 3',
            caption: 'Final state dp[n] resolves without redundant recursion.',
          },
        ],
      }

    case 'sql_pipeline':
    case 'cache_relational':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'Root', value: 'B+' },
          { label: 'Branch', value: 'key≥42' },
          { label: 'Leaf', value: 'pg:14' },
          { label: 'Out', value: 'row' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'seek', 1: 'branch' },
            expr: 'INDEX SEEK(key)',
            status: '2 page I/Os',
            caption: 'Traverse balanced B+ Tree internal nodes instead of full table scan.',
          },
          {
            active: [2, 3],
            matched: [2, 3],
            pointerLabels: { 2: 'leaf', 3: 'tuple' },
            expr: 'FETCH tuple(pg:14)',
            status: 'O(log N)',
            caption: 'Leaf pointer resolves exact heap page and returns filtered tuple.',
          },
        ],
      }

    case 'concurrency_timeline':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'T1', value: 'acq' },
          { label: 'Mutex', value: 'held' },
          { label: 'Shared', value: 'c+1' },
          { label: 'T2', value: 'wait' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'owner', 1: 'lock' },
            expr: 'mutex.acquire()',
            status: 'T1 enters',
            caption: 'Thread 1 acquires lock; Thread 2 blocks outside critical section.',
          },
          {
            active: [2, 3],
            matched: [2],
            pointerLabels: { 2: 'write', 3: 'next' },
            expr: 'c = 1 -> 2; release()',
            status: 'no lost update',
            caption: 'Atomic update completes before mutex hands off to Thread 2.',
          },
        ],
      }

    case 'http_lifecycle':
    case 'auth_flow':
    case 'queue_flow':
    case 'system_blueprint':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'Client', value: 'REQ' },
          { label: 'Guard', value: 'AUTH' },
          { label: 'Store', value: 'STATE' },
          { label: 'Resp', value: '200' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'in', 1: 'check' },
            expr: 'verify(token, payload)',
            status: 'validated',
            caption: 'Boundary validates schema and auth signature before execution.',
          },
          {
            active: [2, 3],
            matched: [2, 3],
            pointerLabels: { 2: 'commit', 3: 'ok' },
            expr: 'idempotent commit -> 200',
            status: 'response sent',
            caption: 'Handler writes durable state and emits deterministic status.',
          },
        ],
      }

    case 'network_flow':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'Client', value: 'SYN' },
          { label: 'Server', value: 'SYN-ACK' },
          { label: 'Client', value: 'ACK' },
          { label: 'Stream', value: 'OPEN' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'seq=x', 1: 'ack=x+1' },
            expr: 'SYN -> SYN-ACK',
            status: 'RTT 1',
            caption: 'Client and server synchronize initial sequence numbers.',
          },
          {
            active: [2, 3],
            matched: [2, 3],
            pointerLabels: { 2: 'ack=y+1', 3: 'ready' },
            expr: 'ESTABLISHED',
            status: 'full-duplex',
            caption: 'Final ACK opens bidirectional byte stream for application data.',
          },
        ],
      }

    case 'dataframe_pipeline':
    case 'memory_view':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'name', value: 'ref' },
          { label: 'heap', value: '[1,2]' },
          { label: 'alias', value: 'same' },
          { label: 'copy', value: 'new' },
        ],
        frames: [
          {
            active: [0, 1, 2],
            pointerLabels: { 0: 'a', 1: 'id()', 2: 'b=a' },
            expr: 'a is b == True',
            status: 'shared ref',
            caption: 'Rebinding a variable copies the reference, not the heap list.',
          },
          {
            active: [1, 3],
            matched: [3],
            pointerLabels: { 1: 'orig', 3: 'copy()' },
            expr: 'id(copy) != id(a)',
            status: 'isolated',
            caption: 'Explicit copy allocates an independent object without side effects.',
          },
        ],
      }

    case 'token_flow':
    case 'vector_space':
    case 'rag_pipeline':
    case 'agent_state_graph':
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: 'Query', value: 'vec' },
          { label: 'Index', value: 'ANN' },
          { label: 'Top-K', value: 'k=4' },
          { label: 'Rank', value: '0.91' },
        ],
        frames: [
          {
            active: [0, 1],
            pointerLabels: { 0: 'embed', 1: 'search' },
            expr: 'cos(q, d_i)',
            status: 'recall k=4',
            caption: 'Project query into embedding space and retrieve nearest chunks.',
          },
          {
            active: [2, 3],
            matched: [2, 3],
            pointerLabels: { 2: 'filter', 3: 'best' },
            expr: 'rerank(candidates)',
            status: 'grounded',
            caption: 'Cross-encoder reranks candidates to ground final context.',
          },
        ],
      }

    default:
      return {
        key,
        eyebrow,
        badge,
        cells: [
          { label: '[0]', value: 'a' },
          { label: '[1]', value: 'b' },
          { label: '[2]', value: 'c' },
          { label: '[3]', value: 'd' },
        ],
        frames: [
          {
            active: [0],
            pointerLabels: { 0: 'scan' },
            expr: 'step i = 0',
            status: 'inspect',
            caption: fallbackHint,
          },
          {
            active: [1, 2],
            pointerLabels: { 1: 'state', 2: 'next' },
            expr: 'invariant holds',
            status: 'O(N) pass',
            caption: 'Maintain state across elements without nested re-scans.',
          },
          {
            active: [3],
            matched: [3],
            pointerLabels: { 3: 'done' },
            expr: 'verified output',
            status: 'complete',
            caption: 'Return verified result once scan invariant terminates.',
          },
        ],
      }
  }
}

function buildScenario({ question, world, lesson, citadel }: ConceptPreviewProps): TraceScenario {
  if (question) {
    const slugMatch = scenarioForSlug(question)
    if (slugMatch) return slugMatch
    const pattern = formatPatternLabel(question.patterns[0])
    return scenarioForKind(
      question.visualizer,
      `${question.title} · ${pattern}`,
      'TRACE SANDBOX',
      world?.core_idea ?? `Step through ${question.title} with ${pattern} state tracking.`,
      `q:${question.slug}`,
    )
  }

  if (lesson) {
    const citadelKindMap: Record<string, VisualizerKind> = {
      os_concurrency: 'concurrency_timeline',
      sql_dbms: 'sql_pipeline',
      python_data: 'memory_view',
      backend_apis: 'http_lifecycle',
      computer_networking: 'network_flow',
      ai_resume: 'rag_pipeline',
      dsa: 'array_pointer',
    }
    const kind = citadel ? citadelKindMap[citadel.id] : undefined
    return scenarioForKind(
      kind,
      `${citadel?.shortName ?? 'Track'} · ${lesson.title}`,
      'LAB PREVIEW',
      lesson.summary,
      `l:${lesson.id}`,
    )
  }

  return scenarioForKind(
    'array_pointer',
    `${citadel?.shortName ?? 'DSA'} · Execution Trace`,
    'TRACE SANDBOX',
    'Step through live bindings and assertions inside the trace runner.',
    `c:${citadel?.id ?? 'default'}`,
  )
}

/** User-paced night console example embedded in the Studio hero cockpit, synced to the active focus. */
export default function ConceptPreview({ question, world, lesson, citadel }: ConceptPreviewProps) {
  const scenario = useMemo(
    () => buildScenario({ question, world, lesson, citadel }),
    [question, world, lesson, citadel],
  )

  const [stepState, setStepState] = useState<{ key: string; step: number }>({
    key: scenario.key,
    step: 0,
  })

  const activeStep = stepState.key === scenario.key ? stepState.step : 0
  const safeStep = Math.min(activeStep, scenario.frames.length - 1)
  const frame = scenario.frames[safeStep]
  const done = safeStep === scenario.frames.length - 1

  return (
    <div
      className="concept-preview flex flex-col justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#0B0E0C] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 sm:p-5 text-[#F4F6F5]"
      data-zone="night"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5 font-mono text-2xs">
        <span className="shrink-0 font-semibold uppercase tracking-wider text-[#00F59B]">
          {scenario.eyebrow}
        </span>
        <span className="truncate text-right text-[#8E9893]" title={scenario.badge}>
          {scenario.badge}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-2 pt-1" aria-hidden="true">
        {scenario.cells.map((cell, index) => {
          const isSelected = frame.active.includes(index)
          const isMatch = Boolean(frame.matched?.includes(index))
          const pointer = frame.pointerLabels?.[index]
          return (
            <div key={`${scenario.key}-${index}`} className="flex flex-col items-center gap-1 min-w-0">
              <span className="truncate max-w-full font-mono text-2xs text-[#828D87]">{cell.label}</span>
              <div
                className={`flex h-12 w-full items-center justify-center rounded border px-1 font-mono text-sm sm:text-base font-semibold tabular-nums transition-[transform,border-color,background-color,color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
                  isMatch
                    ? 'border-[#00F59B] bg-[#00F59B]/15 text-[#00F59B] -translate-y-0.5'
                    : isSelected
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#F4F6F5] -translate-y-0.5'
                    : 'border-white/[0.08] bg-[#0F1311] text-[#8E9893]'
                }`}
              >
                <span className="truncate">{cell.value}</span>
              </div>
              <span
                className={`truncate max-w-full font-mono text-2xs ${
                  isMatch ? 'text-[#00F59B] font-semibold' : isSelected ? 'text-[#38BDF8]' : 'text-transparent'
                }`}
              >
                {pointer ?? '—'}
              </span>
            </div>
          )
        })}
      </div>

      <div className="rounded border border-white/[0.08] bg-[#0F1311] px-3 py-2.5 space-y-1" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <code className={done ? 'font-semibold text-[#00F59B]' : 'font-semibold text-[#38BDF8]'}>
            {frame.expr}
          </code>
          <span className="inline-flex items-center gap-1 text-[#8E9893]">
            <strong className="text-[#F4F6F5] font-medium">{frame.status}</strong>
            {done && <Check size={14} className="text-[#00F59B]" aria-hidden="true" />}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[#8E9893]">{frame.caption}</p>
      </div>

      <div className="flex items-center justify-between gap-3 pt-0.5">
        <span className="font-mono text-2xs text-[#828D87] tabular-nums">
          Step {safeStep + 1} / {scenario.frames.length}
        </span>
        <button
          type="button"
          onClick={() => setStepState({ key: scenario.key, step: done ? 0 : safeStep + 1 })}
          className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0F1311] px-3 py-1.5 font-mono text-2xs font-semibold text-[#00F59B] hover:border-[#00F59B]/50 hover:bg-[#141A17] active:scale-[0.985] transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00F59B]"
        >
          <span>{done ? 'Replay' : 'Next step'}</span>
          {done ? <RotateCcw size={13} aria-hidden="true" /> : <ArrowRight size={13} aria-hidden="true" />}
        </button>
      </div>
    </div>
  )
}
