import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Code2, Compass, Play } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { isReducedMotion } from '../../lib/motion'
import { Bar, Collapse, Roll, Spinner, Stage, States, Text, Window, type Act, type LookTokens } from '../stageshow'
import './WorkspaceStageshow.css'

type RouteId = 'arrays' | 'pointers'
type RunState = 'idle' | 'checking' | 'verified'

interface DemoState {
  route: RouteId
  runState: RunState
  resultOpen: boolean
}

const INITIAL_STATE: DemoState = {
  route: 'arrays',
  runState: 'idle',
  resultOpen: false,
}

const POSTER_STATE: DemoState = {
  route: 'pointers',
  runState: 'verified',
  resultOpen: true,
}

const REST = {
  wide: { x: 560, y: 318 },
  compact: { x: 296, y: 292 },
}

const APX_TOKENS: LookTokens = {
  '--ss-canvas': '#080808',
  '--ss-surface': '#0F1311',
  '--ss-chrome': '#141A17',
  '--ss-accent': '#00F59B',
  '--ss-accent-soft': 'rgba(0, 245, 155, 0.14)',
  '--ss-accent-text': '#00F59B',
  '--ss-success': '#00F59B',
  '--ss-success-soft': 'rgba(0, 245, 155, 0.14)',
  '--ss-success-text': '#00F59B',
  '--ss-line': 'rgba(255, 255, 255, 0.08)',
  '--ss-line-faint': 'rgba(255, 255, 255, 0.05)',
  '--ss-text': '#8E9893',
  '--ss-text-strong': '#F4F6F5',
  '--ss-text-faint': '#606B65',
  '--ss-icon': '#8E9893',
  '--ss-font': "'Inter', system-ui, sans-serif",
  '--ss-mono': "'JetBrains Mono', ui-monospace, monospace",
  '--ss-radius-window': '14px',
  '--ss-radius-md': '8px',
}

const PROBLEMS: Record<RouteId, { title: string; summary: string; code: string; verification: string }> = {
  arrays: {
    title: 'Two Sum',
    summary: 'Return two indices whose values sum to target.',
    code: `need = target - num\nif need in seen:\n    return [seen[need], i]`,
    verification: 'Case 1: [2, 7, 11, 15] -> [0, 1] · O(n)',
  },
  pointers: {
    title: 'Two Sum II',
    summary: 'Converge left and right bounds across sorted values.',
    code: `total = nums[left] + nums[right]\nif total == target:\n    return [left + 1, right + 1]`,
    verification: '2 / 2 cases passed · [1, 2] · O(1) space',
  },
}

const ROUTES: { id: RouteId | 'window' | 'trees'; index: string; label: string }[] = [
  { id: 'arrays', index: '01', label: 'Arrays & hashing' },
  { id: 'pointers', index: '02', label: 'Two pointers' },
  { id: 'window', index: '03', label: 'Sliding window' },
  { id: 'trees', index: '04', label: 'Trees & graphs' },
]

async function runScript(a: Act<DemoState>) {
  await a.wait(650)

  if (a.layout === 'wide') {
    await a.move('route-pointers')
    await a.wait(220)
    await a.click()
  }
  await a.set({ route: 'pointers' })
  await a.wait(360)

  await a.move('run-checks')
  await a.wait(220)
  await a.click()
  await a.set({ runState: 'checking' })
  await a.wait(560)

  await a.set({ runState: 'verified', resultOpen: true })
  await a.move('rest')
  await a.wait(2200)

  await a.set({ resultOpen: false, runState: 'idle' })
  await a.wait(480)
  await a.snap({ ...INITIAL_STATE })
  await a.wait(300)
}

export function WorkspaceStageshow({ destination }: { destination: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const reduced = isReducedMotion()

  const { scrollYProgress } = useScroll({
    target: wrapRef,
    offset: ['start end', 'center center'],
  })

  const rotateX = useTransform(scrollYProgress, [0, 1], [15, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [0.94, 1])
  const opacity = useTransform(scrollYProgress, [0, 0.7], [0.85, 1])

  return (
    <section id="practice" className="landing-section landing-workspace">
      <div className="landing-container landing-workspace-grid">
        <div ref={wrapRef} className="apx-stage-perspective" aria-hidden="true">
          <motion.div
            className="apx-stage-tilt"
            style={reduced ? undefined : { rotateX, scale, opacity }}
          >
            <Stage
              width={640}
              height={380}
              compact={{ below: 600, width: 358, height: 340 }}
              initial={INITIAL_STATE}
              poster={POSTER_STATE}
              script={runScript}
              cursor={{ at: REST, ripple: true }}
              theme="dark"
              accent="#00F59B"
              tokens={APX_TOKENS}
              unframed
              className="apx-stage"
            >
              {(s, _rect, layout) => {
                const problem = PROBLEMS[s.route]
                const isCompact = layout === 'compact'
                return (
                  <Window chrome="hairline" url="apexcaliber / practice" className="apx-ws-window">
                    <div className={`apx-ws-body${isCompact ? ' is-compact' : ''}`}>
                      {!isCompact && (
                        <aside className="apx-ws-sidebar">
                          <span className="apx-ws-eyebrow">YOUR ROUTE</span>
                          <div className="apx-ws-route-list">
                            {ROUTES.map((item) => {
                              const isCurrent = item.id === s.route
                              const isTarget = item.id === 'pointers'
                              return (
                                <div
                                  key={item.index}
                                  data-target={isTarget ? 'route-pointers' : undefined}
                                  className={`apx-ws-route${isCurrent ? ' is-current' : ''}`}
                                >
                                  <span>{item.index}</span>
                                  <Text>{item.label}</Text>
                                </div>
                              )
                            })}
                          </div>
                          <div className="apx-ws-sidebar-foot">
                            <Bar w={84} h={6} tone={3} />
                            <Bar w={52} h={6} tone={2} />
                          </div>
                        </aside>
                      )}

                      <div className="apx-ws-main">
                        <div className="apx-ws-topbar">
                          <div className="apx-ws-title-group">
                            <span className="apx-ws-eyebrow">ACTIVE CHALLENGE</span>
                            <div className="apx-ws-title">
                              <Roll>{problem.title}</Roll>
                            </div>
                            <Text className="apx-ws-summary">{problem.summary}</Text>
                          </div>

                          <button
                            type="button"
                            tabIndex={-1}
                            data-target="run-checks"
                            className={`apx-ws-run${s.runState === 'verified' ? ' is-verified' : ''}`}
                          >
                            <States
                              value={s.runState}
                              states={{
                                idle: (
                                  <span className="apx-ws-run-inner">
                                    <Play size={11} fill="currentColor" />
                                    <span>Run</span>
                                  </span>
                                ),
                                checking: (
                                  <span className="apx-ws-run-inner">
                                    <Spinner size={11} />
                                    <span>Checking</span>
                                  </span>
                                ),
                                verified: (
                                  <span className="apx-ws-run-inner">
                                    <Check size={12} strokeWidth={2.5} />
                                    <span>Verified</span>
                                  </span>
                                ),
                              }}
                            />
                          </button>
                        </div>

                        <pre className="apx-ws-code">
                          <code>{problem.code}</code>
                        </pre>

                        <Collapse open={s.resultOpen} reveal="drop">
                          <div className="apx-ws-result">
                            <Check size={13} strokeWidth={2.5} />
                            <span>{problem.verification}</span>
                          </div>
                        </Collapse>
                      </div>
                    </div>
                  </Window>
                )
              }}
            </Stage>
          </motion.div>
        </div>

        <div className="landing-workspace-copy">
          <p className="landing-eyebrow">INSIDE THE WORKSPACE</p>
          <h2>The lesson leads to the code.</h2>
          <p>
            Move from a concept route into a practice question. Use the pattern finder when you are stuck, and return to your journey with a clearer idea of what to study next.
          </p>
          <ul>
            <li>
              <Compass size={17} /> A guided route instead of a random problem list
            </li>
            <li>
              <Code2 size={17} /> A place to reason, write, and test code
            </li>
            <li>
              <Check size={17} /> Progress you can come back to
            </li>
          </ul>
          <Link className="landing-button" to={destination}>
            Go to the workspace <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  )
}
