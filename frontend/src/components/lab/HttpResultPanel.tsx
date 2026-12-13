import * as Tabs from '@radix-ui/react-tabs'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Crosshair,
  Terminal,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { formatProblem, heartbeatBarRatio, truncateBody, type RawProblem } from './labResult'

export interface HttpEntry {
  step: number
  method: string
  path: string
  status: number
  headers: Record<string, string>
  body: string
  ms: number
}

export interface ScenarioResultItem {
  index: number
  passed: boolean
  expected: unknown
  actual: unknown
  error: { type: string; message: string; line?: number | null } | null
  problems?: RawProblem[]
  heartbeat?: { ticks: number; needed: number } | null
  stdout: string
  runtime_ms: number
  http?: HttpEntry[]
}

export interface LabScenarioView {
  name: string
  hidden?: boolean
  concurrent?: number
  steps?: Array<{
    request?: { method?: string; path?: string }
    advance?: number
    replicate?: { follower: string; n: number }
    crash?: { workflow: string; after_step: number }
  }>
}

export interface LabRunResultLike {
  passed: boolean
  passed_count: number
  total_count: number
  compile_error?: { type: string; message: string; line?: number | null } | null
  fatal_error?: { type: string; message: string; line?: number | null } | null
  results: ScenarioResultItem[]
}

interface HttpResultPanelProps {
  scenarios: LabScenarioView[]
  result: LabRunResultLike | null
  running?: boolean
  error?: string | null
  lessonHref?: string | null
  onJumpToLine?: (line: number) => void
  onOpenDocs?: () => void
}

function summarizeScenario(sc: LabScenarioView): string {
  if (sc.hidden) return 'shown after Run'
  if (sc.concurrent && sc.concurrent > 1) return `${sc.concurrent} concurrent requests`
  const firstReq = sc.steps?.find((s) => s.request)
  if (firstReq?.request) return `${firstReq.request.method ?? 'GET'} ${firstReq.request.path ?? '/'}`
  if (sc.steps?.length) return `${sc.steps.length} ${sc.steps.length === 1 ? 'step' : 'steps'}`
  return 'scheduled concurrency'
}

export default function HttpResultPanel({
  scenarios,
  result,
  running = false,
  error = null,
  lessonHref = null,
  onJumpToLine,
  onOpenDocs,
}: HttpResultPanelProps) {
  const [tab, setTab] = useState<'checks' | 'requests' | 'redis' | 'output'>('checks')
  const [expandedScenario, setExpandedScenario] = useState<number | null>(null)
  const [expandedReqs, setExpandedReqs] = useState<Record<string, boolean>>({})
  const [lastResult, setLastResult] = useState<LabRunResultLike | null>(null)

  if (result !== lastResult) {
    setLastResult(result)
    const firstFail = result?.results.find((r) => !r.passed)?.index ?? null
    setExpandedScenario(firstFail)
  }

  const fatal = result?.compile_error || result?.fatal_error
  const totalCount = result?.total_count ?? scenarios.length
  const passedCount = result?.passed_count ?? 0

  const allHttp = (result?.results ?? []).flatMap((r) => {
    const sc = scenarios[r.index]
    if (sc?.hidden) return []
    return (r.http ?? []).map((h) => ({ scenarioName: sc?.name ?? `Check ${r.index + 1}`, entry: h }))
  })

  const redisProblems = (result?.results ?? []).flatMap((r) =>
    (r.problems ?? []).filter((p) => p.kind === 'redis' || p.kind === 'redis_ttl').map((p) => ({
      scenarioName: scenarios[r.index]?.name ?? `Check ${r.index + 1}`,
      formatted: formatProblem(p, r.actual),
    })),
  )

  const stdouts = (result?.results ?? [])
    .filter((r) => r.stdout && r.stdout.trim().length > 0)
    .map((r) => ({ name: scenarios[r.index]?.name ?? `Check ${r.index + 1}`, stdout: r.stdout }))

  return (
    <div className="lab-card lab-res-card" aria-live="polite">
      <Tabs.Root value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="flex flex-col min-h-0 flex-1">
        <Tabs.List className="lab-tabs" aria-label="Run result views">
          <Tabs.Trigger value="checks" className="lab-tab">
            <span>Checks</span>
            {running ? (
              <span className="lab-pill">Running…</span>
            ) : result ? (
              <span className={`lab-pill ${result.passed ? 'lab-pill--ok' : 'lab-pill--bad'}`}>
                {passedCount} of {totalCount}
              </span>
            ) : (
              <span className="lab-pill">not run yet</span>
            )}
          </Tabs.Trigger>
          <Tabs.Trigger value="requests" className="lab-tab">
            Requests{allHttp.length > 0 ? ` (${allHttp.length})` : ''}
          </Tabs.Trigger>
          <Tabs.Trigger value="redis" className="lab-tab">
            Redis{redisProblems.length > 0 ? ` (${redisProblems.length})` : ''}
          </Tabs.Trigger>
          <Tabs.Trigger value="output" className="lab-tab">
            Output{stdouts.length > 0 ? ` (${stdouts.length})` : ''}
          </Tabs.Trigger>
        </Tabs.List>

        <div className="lab-res-body">
          {error && (
            <div role="alert" className="lab-fail">
              <AlertTriangle size={16} className="lab-fail-ico" aria-hidden />
              <div>
                <b>Could not run checks</b>
                <p className="mt-1 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>{error}</p>
              </div>
            </div>
          )}

          {fatal && (
            <div role="alert" className="lab-fail">
              <AlertTriangle size={16} className="lab-fail-ico" aria-hidden />
              <div>
                <b>
                  {fatal.type}
                  {typeof fatal.line === 'number' && fatal.line > 0 ? ` on line ${fatal.line}` : ''}
                </b>
                <p className="mt-1 font-mono text-[13px]" style={{ color: 'var(--ds-text)' }}>{fatal.message}</p>
                {typeof fatal.line === 'number' && fatal.line > 0 && onJumpToLine && (
                  <button
                    type="button"
                    className="ds-btn ds-btn--secondary ds-btn--s mt-2"
                    onClick={() => onJumpToLine(fatal.line!)}
                  >
                    <Crosshair size={13} aria-hidden />
                    <span>Show line {fatal.line}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <Tabs.Content value="checks" className="lab-tab-pane">
            {!result && !fatal && (
              <div className="space-y-3">
                <p className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
                  Run your code to see which checks pass. Visible scenarios are listed below.
                </p>
                <div className="lab-check-list">
                  {scenarios.map((sc, i) => (
                    <div key={sc.name} className="lab-check-row" data-state="pending">
                      <span className="lab-ico lab-ico--pd" aria-hidden>
                        <CircleDashed size={15} />
                      </span>
                      <span className="lab-check-name">{sc.hidden ? `Hidden check ${i + 1}` : sc.name}</span>
                      <small className="lab-check-meta">{summarizeScenario(sc)}</small>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result && !fatal && (
              <div className="space-y-2.5">
                {result.results.map((r) => {
                  const sc = scenarios[r.index]
                  const isHidden = Boolean(sc?.hidden)
                  const name = sc?.name ?? (r.problems?.[0]?.rule ? `Rule: ${r.problems[0].rule}` : `Check ${r.index + 1}`)
                  const isExpanded = expandedScenario === r.index && !isHidden
                  const formattedProblems = (r.problems && r.problems.length > 0
                    ? r.problems.map((p) => formatProblem(p, r.actual))
                    : !r.passed
                      ? [formatProblem({ kind: 'unknown' }, r.actual)]
                      : [])
                  const nonHttpProblems = formattedProblems.filter((p) => p.category !== 'state' && p.category !== 'heartbeat' && p.category !== 'rule')
                  const stateProblems = formattedProblems.filter((p) => p.category === 'state')
                  const ruleProblems = formattedProblems.filter((p) => p.category === 'rule')
                  const hbProblem = formattedProblems.find((p) => p.category === 'heartbeat')

                  return (
                    <div key={r.index} className="lab-scenario-block">
                      <button
                        type="button"
                        className="lab-scenario-row"
                        disabled={isHidden}
                        aria-expanded={isHidden ? undefined : isExpanded}
                        onClick={() => setExpandedScenario(isExpanded ? null : r.index)}
                      >
                        <span className={`lab-ico ${r.passed ? 'lab-ico--ok' : 'lab-ico--no'}`} aria-hidden>
                          {r.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                        </span>
                        <span className="lab-check-name">{name}</span>
                        <small className="lab-check-meta">
                          {isHidden
                            ? (r.passed ? 'passed · hidden' : `failed · ${typeof r.actual === 'string' ? r.actual : 'hidden check'}`)
                            : `${r.runtime_ms} ms`}
                        </small>
                        {!isHidden && (
                          <span className="lab-chev" aria-hidden>
                            {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </span>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="lab-scenario-detail">
                          {/* 1. Request timeline */}
                          {(r.http ?? []).map((h) => {
                            const reqKey = `${r.index}:${h.step}`
                            const reqOpen = Boolean(expandedReqs[reqKey])
                            const bodyInfo = truncateBody(h.body, 1500)
                            return (
                              <div key={reqKey} className="lab-req-wrap">
                                <button
                                  type="button"
                                  className="lab-req"
                                  aria-expanded={reqOpen}
                                  onClick={() => setExpandedReqs((p) => ({ ...p, [reqKey]: !reqOpen }))}
                                >
                                  <span className="lab-req-step">step {h.step}</span>
                                  <span className="lab-req-method">{h.method}</span>
                                  <span className="lab-req-path">{h.path}</span>
                                  <small className="lab-req-meta">
                                    {h.status} · {h.ms.toFixed(1)} ms · timing is shown, never graded
                                  </small>
                                </button>
                                {reqOpen && (
                                  <div className="lab-req-drawer">
                                    <div className="lab-kv">
                                      <span>Headers</span>
                                      <pre className="lab-pre">{JSON.stringify(h.headers, null, 2)}</pre>
                                      <span>Body</span>
                                      <div>
                                        <pre className="lab-pre">{bodyInfo.text || '(empty)'}</pre>
                                        {bodyInfo.truncated && (
                                          <p className="mt-1 text-[13px]" style={{ color: 'var(--ds-warning)' }}>
                                            Truncated at 1,500 chars ({bodyInfo.originalLength} total).
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          })}

                          {/* 2. HTTP / general problems */}
                          {nonHttpProblems.map((p, i) => (
                            <div key={`p-${i}`} className="lab-fail">
                              <XCircle size={16} className="lab-fail-ico" aria-hidden />
                              <div>
                                <b>{p.title}</b>
                                {p.expectedText !== undefined && p.actualText !== undefined ? (
                                  <dl className="lab-kv">
                                    <dt>Expected</dt>
                                    <dd>{p.expectedText}</dd>
                                    <dt>Got</dt>
                                    <dd>{p.actualText}</dd>
                                  </dl>
                                ) : (
                                  <p className="mt-1 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>{p.summary}</p>
                                )}
                              </div>
                            </div>
                          ))}

                          {/* 3. State diff */}
                          {stateProblems.map((p, i) => (
                            <div key={`st-${i}`} className="lab-fail">
                              <XCircle size={16} className="lab-fail-ico" aria-hidden />
                              <div>
                                <b>{p.title}</b>
                                <dl className="lab-kv">
                                  <dt>Expected</dt>
                                  <dd>{p.expectedText}</dd>
                                  <dt>Found</dt>
                                  <dd>{p.actualText}</dd>
                                </dl>
                              </div>
                            </div>
                          ))}

                          {/* 4. Heartbeat readout */}
                          {r.heartbeat && hbProblem && (
                            <div className="lab-fail">
                              <AlertTriangle size={16} className="lab-fail-ico" aria-hidden />
                              <div>
                                <b>{hbProblem.title}</b>
                                <p className="mt-1 text-[13.5px]" style={{ color: 'var(--ds-text)' }}>
                                  Other tasks ran <strong>{r.heartbeat.ticks}</strong> times while your handlers ran
                                  (need ≥ {r.heartbeat.needed}).
                                </p>
                                <div className="lab-hb-track" aria-hidden>
                                  <div
                                    className="lab-hb-fill"
                                    style={{ width: `${Math.round(heartbeatBarRatio(r.heartbeat.ticks, r.heartbeat.needed) * 100)}%` }}
                                  />
                                </div>
                                <p className="mt-2 text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
                                  A blocking call inside <code>async def</code> stops the event loop.{' '}
                                  {lessonHref ? (
                                    <a href={lessonHref} style={{ color: 'var(--ds-accent-text)' }}>Review the lesson</a>
                                  ) : onOpenDocs ? (
                                    <button type="button" className="underline" style={{ color: 'var(--ds-accent-text)' }} onClick={onOpenDocs}>
                                      Check docs
                                    </button>
                                  ) : null}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* 5. Static rule failure */}
                          {ruleProblems.map((p, i) => (
                            <div key={`rl-${i}`} className="lab-fail">
                              <XCircle size={16} className="lab-fail-ico" aria-hidden />
                              <div>
                                <b>{p.title}</b>
                                <p className="mt-1 font-mono text-[13px]" style={{ color: 'var(--ds-text)' }}>{p.summary}</p>
                                {typeof p.line === 'number' && onJumpToLine && (
                                  <button
                                    type="button"
                                    className="ds-btn ds-btn--secondary ds-btn--s mt-2"
                                    onClick={() => onJumpToLine(p.line!)}
                                  >
                                    <Crosshair size={13} aria-hidden />
                                    <span>Show line {p.line}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Tabs.Content>

          <Tabs.Content value="requests" className="lab-tab-pane">
            {allHttp.length === 0 ? (
              <p className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
                {result ? 'No visible HTTP requests recorded for this run.' : 'Run your code to inspect every HTTP request and response.'}
              </p>
            ) : (
              <div className="space-y-2">
                {allHttp.map(({ scenarioName, entry }) => {
                  const key = `all:${scenarioName}:${entry.step}:${entry.path}`
                  const open = Boolean(expandedReqs[key])
                  const bodyInfo = truncateBody(entry.body, 1500)
                  return (
                    <div key={key} className="lab-req-wrap">
                      <button
                        type="button"
                        className="lab-req"
                        aria-expanded={open}
                        onClick={() => setExpandedReqs((p) => ({ ...p, [key]: !open }))}
                      >
                        <span className="lab-req-step">{scenarioName} · step {entry.step}</span>
                        <span className="lab-req-method">{entry.method}</span>
                        <span className="lab-req-path">{entry.path}</span>
                        <small className="lab-req-meta">
                          {entry.status} · {entry.ms.toFixed(1)} ms · not graded
                        </small>
                      </button>
                      {open && (
                        <div className="lab-req-drawer">
                          <div className="lab-kv">
                            <span>Headers</span>
                            <pre className="lab-pre">{JSON.stringify(entry.headers, null, 2)}</pre>
                            <span>Body</span>
                            <div>
                              <pre className="lab-pre">{bodyInfo.text || '(empty)'}</pre>
                              {bodyInfo.truncated && (
                                <p className="mt-1 text-[13px]" style={{ color: 'var(--ds-warning)' }}>
                                  Truncated at 1,500 chars ({bodyInfo.originalLength} total).
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Tabs.Content>

          <Tabs.Content value="redis" className="lab-tab-pane">
            {redisProblems.length === 0 ? (
              <p className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
                {result ? 'All checked Redis keys and TTLs match.' : 'Redis state differences will appear here after Run.'}
              </p>
            ) : (
              <div className="space-y-2">
                {redisProblems.map(({ scenarioName, formatted }, i) => (
                  <div key={i} className="lab-fail">
                    <XCircle size={16} className="lab-fail-ico" aria-hidden />
                    <div>
                      <b>{scenarioName}: {formatted.title}</b>
                      <dl className="lab-kv">
                        <dt>Expected</dt>
                        <dd>{formatted.expectedText}</dd>
                        <dt>Found</dt>
                        <dd>{formatted.actualText}</dd>
                      </dl>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Tabs.Content>

          <Tabs.Content value="output" className="lab-tab-pane">
            {stdouts.length === 0 ? (
              <p className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>No printed output.</p>
            ) : (
              <div className="space-y-2.5">
                {stdouts.map((s) => (
                  <details key={s.name} open className="rounded-[10px] border p-3" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-sunken)' }}>
                    <summary className="flex items-center gap-2 cursor-pointer text-[13.5px] font-[600]">
                      <Terminal size={14} aria-hidden />
                      <span>Printed output · {s.name}</span>
                    </summary>
                    <pre className="mt-2 font-mono text-[13px] whitespace-pre-wrap break-words">{s.stdout}</pre>
                  </details>
                ))}
              </div>
            )}
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </div>
  )
}
