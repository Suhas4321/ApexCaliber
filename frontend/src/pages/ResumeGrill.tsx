import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  GitCompareArrows,
  GraduationCap,
  Terminal,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { ChatComposer } from '../components/vendor/chat/chat-composer'
import { ChatMessage } from '../components/vendor/chat/chat-message'
import { api } from '../api/client'
import { defenseIcon, type DefenseScenario, type ResumeDefenseData, type StackPlaybook } from '../lib/resumeDefenseData'

type DefenseStatus = 'not_started' | 'attempted' | 'defended'
type DefenseRating = 'struggled' | 'okay' | 'defended'
type GrillTab = 'playbooks' | 'scenarios'

const STATUS_STORAGE_KEY = 'pf-resume-grill-status'
const RATING_STORAGE_KEY = 'pf-resume-grill-ratings'

function readStoredRecord<T extends string>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Record<string, T>) : {}
  } catch {
    return {}
  }
}

function writeStoredRecord<T extends string>(key: string, value: Record<string, T>) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage error safe */
  }
}

function PlaybookDetail({
  playbook,
  onBack,
  onNext,
}: {
  playbook: StackPlaybook
  onBack: () => void
  onNext: () => void
}) {
  const [showScript, setShowScript] = useState(true)
  const [practiceMode, setPracticeMode] = useState(false)
  const [copied, setCopied] = useState(false)
  const [userDraft, setUserDraft] = useState('')

  const copyDefense = () => {
    navigator.clipboard.writeText(playbook.spokenDefense)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="study-page study-interview flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-sm font-medium text-chalk transition-colors hover:border-line-strong hover:bg-panel-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            <ArrowLeft size={15} />
            <span>All Playbooks</span>
          </button>
          <span className="text-xs font-mono uppercase tracking-wider text-cyan">{playbook.domain}</span>
          <h1 className="font-plate text-base sm:text-lg font-bold text-chalk truncate">{playbook.title}</h1>
        </div>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-action px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
        >
          <span>Next Playbook</span>
          <ArrowRight size={15} />
        </button>
      </header>

      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-8">
        {/* Interviewer Prompt */}
        <section className="border-b border-line pb-6">
          <div className="mb-2 flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber">
            <GitCompareArrows size={14} />
            <span>Cross-Examination: {playbook.chosen} vs. {playbook.alternative}</span>
          </div>
          <h2 className="font-plate text-xl font-semibold text-chalk leading-snug">
            "{playbook.interviewerPrompt}"
          </h2>
          <p className="mt-4 text-sm text-amber leading-relaxed">
            <strong className="font-semibold">Follow-up trap:</strong> "{playbook.followUpTrap}"
          </p>
        </section>

        {/* Tradeoff Ledger (De-boxed hairline rows) */}
        <section className="border-b border-line pb-6">
          <h3 className="text-xs font-mono uppercase tracking-wider text-muted mb-3">
            Why {playbook.chosen} Wins Here
          </h3>
          <ul className="divide-y divide-line border-t border-b border-line">
            {playbook.whyChosenWins.map((point, idx) => (
              <li key={idx} className="flex items-start gap-3 py-3 text-base text-chalk leading-relaxed">
                <span className="font-mono text-xs text-cyan mt-1 shrink-0">0{idx + 1}</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5">
            <h3 className="text-xs font-mono uppercase tracking-wider text-muted mb-1.5">
              When {playbook.alternative} Actually Wins (Honest Boundary)
            </h3>
            <p className="text-base text-muted leading-relaxed">{playbook.whenAlternativeWins}</p>
          </div>
        </section>

        {/* Quick Practice Box */}
        <section className="border-b border-line pb-6">
          <label htmlFor="playbook-draft" className="block text-xs font-mono uppercase tracking-wider text-muted mb-2">
            Draft Your 60-Second Defense (Optional)
          </label>
          <textarea
            id="playbook-draft"
            rows={3}
            value={userDraft}
            onChange={(e) => setUserDraft(e.target.value)}
            placeholder={`Explain in 3–4 sentences why you chose ${playbook.chosen} over ${playbook.alternative}, and name the boundary where ${playbook.alternative} wins...`}
            className="w-full rounded-lg border border-line bg-panel p-3 text-base text-chalk placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          />
        </section>

        {/* Spoken Defense Script */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-cyan">
              60-Second Spoken Defense
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyDefense}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs font-medium text-chalk transition-colors hover:bg-panel-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowScript((prev) => !prev)}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                {showScript ? <EyeOff size={13} /> : <Eye size={13} />}
                <span>{showScript ? 'Hide Script' : 'Reveal Script'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPracticeMode((prev) => !prev)}
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                  practiceMode
                    ? 'border-[var(--study-accent)] bg-panel-2 text-chalk'
                    : 'border-line bg-panel-2 text-muted hover:text-chalk'
                }`}
              >
                <span>Practice Dim</span>
              </button>
            </div>
          </div>

          {showScript ? (
            <div
              className={`rounded-lg border border-line bg-panel p-5 text-base leading-[1.7] text-chalk transition-opacity ${
                practiceMode ? 'opacity-45 select-none' : 'opacity-100'
              }`}
            >
              {playbook.spokenDefense.split('\n\n').map((para, idx) => (
                <p key={idx} className="mb-3 last:mb-0">
                  "{para}"
                </p>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-line bg-panel p-6 text-center text-sm text-muted">
              Script hidden for active recall. Recite your answer out loud, then click "Reveal Script".
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

/** Owner only (UI_UX_PLAN § 8.1): the stories come from the server; anyone else sees "not found". */
export default function ResumeGrill() {
  const [data, setData] = useState<ResumeDefenseData | null>(null)
  const [failed, setFailed] = useState<'missing' | 'offline' | null>(null)
  useEffect(() => {
    api.resumeData().then(setData).catch((e: { status?: number }) => setFailed(e.status === 404 ? 'missing' : 'offline'))
  }, [])
  if (failed) {
    return (
      <div className="study-page" role="status">
        <h1 className="text-2xl font-semibold text-chalk">{failed === 'missing' ? 'Page not found' : 'Could not load this page'}</h1>
        <p className="mt-2 text-muted">{failed === 'missing' ? 'There is nothing at this address.' : 'The server did not answer. Try again in a moment.'}</p>
      </div>
    )
  }
  if (!data) return <div className="study-page text-muted" role="status">Loading…</div>
  return <ResumeGrillView playbooks={data.stack_playbooks} scenarios={data.defense_scenarios} />
}

function ResumeGrillView({ playbooks: STACK_PLAYBOOKS, scenarios: DEFENSE_SCENARIOS }: { playbooks: StackPlaybook[]; scenarios: DefenseScenario[] }) {
  const [activeTab, setActiveTab] = useState<GrillTab>('playbooks')
  const [screen, setScreen] = useState<'rounds' | 'interview' | 'playbook'>('rounds')
  const [activeId, setActiveId] = useState<string>(DEFENSE_SCENARIOS[0].id)
  const [activePlaybookId, setActivePlaybookId] = useState<string>(STACK_PLAYBOOKS[0].id)

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [candidateAnswer1, setCandidateAnswer1] = useState('')
  const [candidateAnswer2, setCandidateAnswer2] = useState('')
  const [isScriptHidden, setIsScriptHidden] = useState(false)
  const [isPracticeMode, setIsPracticeMode] = useState(false)
  const [copied, setCopied] = useState(false)
  const [detailTab, setDetailTab] = useState<'whys' | 'arch' | 'code'>('whys')
  const [rightPanelOpen, setRightPanelOpen] = useState(true)

  const [statusMap, setStatusMap] = useState<Record<string, DefenseStatus>>(() =>
    readStoredRecord<DefenseStatus>(STATUS_STORAGE_KEY),
  )
  const [ratingMap, setRatingMap] = useState<Record<string, DefenseRating>>(() =>
    readStoredRecord<DefenseRating>(RATING_STORAGE_KEY),
  )

  const saveStatus = (id: string, status: DefenseStatus) => {
    setStatusMap((prev) => {
      const next = { ...prev, [id]: status }
      writeStoredRecord(STATUS_STORAGE_KEY, next)
      return next
    })
  }

  const saveRating = (id: string, rating: DefenseRating) => {
    setRatingMap((prev) => {
      const next = { ...prev, [id]: rating }
      writeStoredRecord(RATING_STORAGE_KEY, next)
      return next
    })
    saveStatus(id, 'defended')
  }

  const activeScenario: DefenseScenario =
    DEFENSE_SCENARIOS.find((s) => s.id === activeId) ?? DEFENSE_SCENARIOS[0]
  const currentIndex = DEFENSE_SCENARIOS.findIndex((s) => s.id === activeId)

  const activePlaybook: StackPlaybook =
    STACK_PLAYBOOKS.find((p) => p.id === activePlaybookId) ?? STACK_PLAYBOOKS[0]
  const currentPlaybookIndex = STACK_PLAYBOOKS.findIndex((p) => p.id === activePlaybookId)

  const handleSelectScenario = (id: string) => {
    setActiveId(id)
    setStep(3)
    setCandidateAnswer1('')
    setCandidateAnswer2('')
    setIsScriptHidden(false)
    setIsPracticeMode(false)
    setDetailTab('whys')
    setScreen('interview')
  }

  const handleSelectPlaybook = (id: string) => {
    setActivePlaybookId(id)
    setScreen('playbook')
  }

  const handleNextScenario = () => {
    const nextIdx = (currentIndex + 1) % DEFENSE_SCENARIOS.length
    handleSelectScenario(DEFENSE_SCENARIOS[nextIdx].id)
  }

  const handleNextPlaybook = () => {
    const nextIdx = (currentPlaybookIndex + 1) % STACK_PLAYBOOKS.length
    handleSelectPlaybook(STACK_PLAYBOOKS[nextIdx].id)
  }

  const copyScript = () => {
    navigator.clipboard.writeText(activeScenario.spokenSeniorScript)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (screen === 'playbook') {
    return (
      <PlaybookDetail
        playbook={activePlaybook}
        onBack={() => setScreen('rounds')}
        onNext={handleNextPlaybook}
      />
    )
  }

  // ========================================================================================
  // SCREEN 1: Hub — Stack Playbooks ("Why X vs Y?") + Project Deep-Dives
  // ========================================================================================
  if (screen === 'rounds') {
    return (
      <div className="study-page study-interview flex flex-col gap-6">
        <header className="study-heading">
          <span className="study-eyebrow">
            Interview cross-examination · {STACK_PLAYBOOKS.length} stack playbooks · {DEFENSE_SCENARIOS.length} deep-dives
          </span>
          <h1>Defend every choice on your résumé.</h1>
          <p>
            Practice structured "Why did I use X instead of Y?" architecture tradeoffs and real incident follow-ups
            before an interviewer tests your depth.
          </p>
        </header>

        {/* Flat underline tabs anchored on a single 1px bottom rule */}
        <div role="tablist" aria-label="Resume defense modes" className="flex items-center gap-6 border-b border-line">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'playbooks'}
            onClick={() => setActiveTab('playbooks')}
            className={`min-h-[44px] border-b-2 -mb-px px-1 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              activeTab === 'playbooks'
                ? 'border-[var(--study-accent)] text-chalk'
                : 'border-transparent text-muted hover:text-chalk'
            }`}
          >
            Stack Playbooks ("Why X vs Y?")
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scenarios'}
            onClick={() => setActiveTab('scenarios')}
            className={`min-h-[44px] border-b-2 -mb-px px-1 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              activeTab === 'scenarios'
                ? 'border-[var(--study-accent)] text-chalk'
                : 'border-transparent text-muted hover:text-chalk'
            }`}
          >
            Project Deep-Dives ({Object.values(statusMap).filter((s) => s === 'defended').length}/{DEFENSE_SCENARIOS.length})
          </button>
        </div>

        {activeTab === 'playbooks' ? (
          <section aria-label="Stack tradeoff playbooks" className="w-full">
            <div className="divide-y divide-line border-t border-b border-line">
              {STACK_PLAYBOOKS.map((p) => {
                const PIcon = defenseIcon(p.icon)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPlaybook(p.id)}
                    className="group flex w-full flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 px-2 text-left transition-colors hover:bg-panel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <PIcon size={18} className="mt-1 shrink-0 text-cyan" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted">
                          <span>{p.domain}</span>
                          <span>·</span>
                          <span className="text-chalk font-semibold">{p.chosen}</span>
                          <span>vs</span>
                          <span>{p.alternative}</span>
                        </div>
                        <h2 className="mt-1 font-plate text-base font-semibold text-chalk group-hover:text-cyan transition-colors">
                          {p.title}
                        </h2>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-cyan">
                      Open playbook <ArrowRight size={14} />
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        ) : (
          <section aria-label="Available Interview Rounds" className="w-full">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
              {DEFENSE_SCENARIOS.map((s, idx) => {
                const status = statusMap[s.id] || 'not_started'
                const rating = ratingMap[s.id]
                const SIcon = defenseIcon(s.icon)

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectScenario(s.id)}
                    className="group flex w-full flex-col justify-between rounded-xl border border-line bg-panel p-5 text-left transition-colors hover:border-line-strong hover:bg-panel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="font-mono text-xs text-muted">{s.category}</span>
                        <span
                          className={`text-xs font-semibold ${
                            status === 'defended'
                              ? 'text-forge'
                              : status === 'attempted'
                              ? 'text-amber'
                              : 'text-muted'
                          }`}
                        >
                          {status === 'defended'
                            ? `Defended${rating ? ` (${rating})` : ''}`
                            : status === 'attempted'
                            ? 'Attempted'
                            : 'Not started'}
                        </span>
                      </div>

                      <div className="flex items-start gap-2.5 mb-2">
                        <SIcon size={17} className="mt-0.5 shrink-0 text-cyan" />
                        <div className="min-w-0">
                          <span className="text-xs font-mono text-muted uppercase">Round {idx + 1}</span>
                          <h3 className="font-plate text-base font-bold text-chalk leading-snug">
                            {s.title}
                          </h3>
                        </div>
                      </div>

                      <p className="text-sm text-muted leading-relaxed mb-4">{s.subtitle}</p>
                    </div>

                    <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                      <span className="font-mono text-cyan truncate max-w-[190px]">
                        {s.impactBadge.split('·')[0]}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-chalk">
                        Open <ArrowRight size={13} />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </div>
    )
  }

  // ========================================================================================
  // SCREEN 2: The Interview Conversation (Chat Layout)
  // ========================================================================================
  return (
    <div className="study-page study-interview flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setScreen('rounds')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs font-semibold text-chalk transition-colors hover:bg-panel-3 hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            <ArrowLeft size={14} /> <span>All Rounds</span>
          </button>
          <span className="font-mono text-xs text-cyan">{activeScenario.category}</span>
          <h1 className="font-plate text-sm sm:text-base font-bold text-chalk truncate max-w-md">
            {activeScenario.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="lg:hidden">
            <select
              aria-label="Select interview scenario"
              value={activeId}
              onChange={(e) => handleSelectScenario(e.target.value)}
              className="min-h-[44px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs font-semibold text-chalk"
            >
              {DEFENSE_SCENARIOS.map((s, i) => (
                <option key={s.id} value={s.id}>
                  Round {i + 1}: {s.title}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-line bg-panel-2 p-1 gap-1 text-xs">
            <button
              type="button"
              onClick={() => setStep(3)}
              className={`min-h-[36px] rounded px-2.5 py-1 font-semibold transition-colors ${
                step === 3 ? 'bg-action text-white' : 'text-muted hover:text-chalk'
              }`}
            >
              Study mode
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`min-h-[36px] rounded px-2.5 py-1 font-semibold transition-colors ${
                step < 3 ? 'bg-amber/20 text-amber' : 'text-muted hover:text-chalk'
              }`}
            >
              Delivery drill
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRightPanelOpen(!rightPanelOpen)}
            className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs text-muted hover:text-chalk transition-colors inline-flex items-center"
          >
            {rightPanelOpen ? 'Hide Context' : 'Show Context'}
          </button>
        </div>
      </header>

      <div
        className={`grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] ${
          rightPanelOpen
            ? '2xl:grid-cols-[240px_minmax(0,760px)_280px]'
            : '2xl:grid-cols-[240px_minmax(0,900px)]'
        } gap-6 justify-center w-full`}
      >
        <aside className="hidden lg:flex flex-col gap-1 border-r border-line pr-4 h-fit sticky top-20">
          <div className="px-2 py-1.5 text-xs font-bold uppercase tracking-wider text-muted border-b border-line mb-1">
            Rounds ({DEFENSE_SCENARIOS.length})
          </div>
          {DEFENSE_SCENARIOS.map((s, idx) => {
            const isSelected = s.id === activeId
            const status = statusMap[s.id] || 'not_started'
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectScenario(s.id)}
                className={`flex flex-col rounded-lg p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                  isSelected ? 'bg-panel-2 text-chalk' : 'text-muted hover:bg-panel-2/60 hover:text-chalk'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono mb-0.5">
                  <span>Round {idx + 1}</span>
                  <span
                    className={
                      status === 'defended'
                        ? 'text-forge'
                        : status === 'attempted'
                        ? 'text-amber'
                        : 'text-faint'
                    }
                  >
                    {status === 'defended' ? 'Defended' : status === 'attempted' ? 'Drafted' : 'Pending'}
                  </span>
                </div>
                <span className="font-plate text-xs font-semibold truncate">{s.title}</span>
              </button>
            )
          })}
        </aside>

        <section aria-label="Interview conversation" className="flex flex-col gap-6 max-w-[760px] mx-auto w-full">
          <ChatMessage
            role="interviewer"
            senderName="Lead Systems Interviewer"
            avatar={<UserRound size={15} />}
            badge="Primary Question"
          >
            <div className="text-xs font-mono uppercase tracking-wider text-amber mb-1.5">Opening Grill</div>
            <h2 className="font-plate text-xl font-semibold text-chalk leading-snug">
              "{activeScenario.interviewerQuestion}"
            </h2>
          </ChatMessage>

          {step === 1 ? (
            <div className="w-full flex flex-col gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1 flex items-center justify-between">
                <span>Your Spoken Answer</span>
                <span className="text-cyan">Aim for 60 seconds</span>
              </div>
              <ChatComposer
                placeholder="Explain your architectural reasoning, constraints, and why you avoided the naive trap..."
                onSubmit={(ans) => {
                  setCandidateAnswer1(ans)
                  saveStatus(activeScenario.id, 'attempted')
                  setStep(2)
                }}
              />
            </div>
          ) : candidateAnswer1.trim() ? (
            <ChatMessage
              role="candidate"
              senderName="You (Candidate)"
              avatar={<Terminal size={15} />}
              badge="Your Response"
            >
              <p className="text-sm text-chalk leading-relaxed whitespace-pre-wrap">{candidateAnswer1}</p>
            </ChatMessage>
          ) : null}

          {step >= 2 && (
            <ChatMessage
              role="interviewer"
              senderName="Lead Systems Interviewer"
              avatar={<AlertTriangle size={15} />}
              badge="Follow-Up Trap"
            >
              <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-amber mb-1.5">
                <AlertTriangle size={13} /> Stress Test
              </div>
              <p className="font-plate text-lg font-semibold text-amber leading-snug">
                "{activeScenario.interviewerFollowupTrap}"
              </p>
            </ChatMessage>
          )}

          {step === 2 && (
            <div className="w-full flex flex-col gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1 flex items-center justify-between">
                <span>Your Trap Defense</span>
                <span className="text-amber">Address the failure mode directly</span>
              </div>
              <ChatComposer
                placeholder="How does your architecture handle this edge case or failure mode?..."
                onSubmit={(ans) => {
                  setCandidateAnswer2(ans)
                  setStep(3)
                }}
              />
            </div>
          )}

          {step >= 3 && candidateAnswer2.trim() && (
            <ChatMessage
              role="candidate"
              senderName="You (Candidate)"
              avatar={<Terminal size={15} />}
              badge="Trap Response"
            >
              <p className="text-sm text-chalk leading-relaxed whitespace-pre-wrap">{candidateAnswer2}</p>
            </ChatMessage>
          )}

          {step >= 3 && (
            <ChatMessage
              role="senior"
              senderName="Staff / Senior Systems Engineer"
              avatar={<GraduationCap size={15} />}
              badge="Worked Script"
              actions={
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={copyScript}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 py-1 text-chalk hover:bg-panel-3 transition-colors"
                    >
                      <Copy size={13} />
                      <span>{copied ? 'Copied' : 'Copy Script'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsScriptHidden(!isScriptHidden)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 py-1 text-muted hover:text-chalk transition-colors"
                    >
                      {isScriptHidden ? <Eye size={13} /> : <EyeOff size={13} />}
                      <span>{isScriptHidden ? 'Reveal Script' : 'Hide Script'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPracticeMode(!isPracticeMode)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 transition-colors ${
                        isPracticeMode
                          ? 'border-[var(--study-accent)] bg-panel-2 text-chalk'
                          : 'border-line bg-panel-2 text-muted hover:text-chalk'
                      }`}
                    >
                      <span>Practice Dim</span>
                    </button>
                  </div>
                  <span className="text-xs text-muted font-mono">Target pace: 55–65s</span>
                </div>
              }
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono uppercase tracking-wider text-cyan">Verbatim Spoken Defense</span>
                <span className="text-xs text-muted">Problem ➔ Traps ➔ Choice ➔ Result</span>
              </div>

              {!isScriptHidden ? (
                <div
                  className={`text-base sm:text-lg leading-[1.68] text-chalk font-sans transition-opacity ${
                    isPracticeMode ? 'opacity-45 select-none' : 'opacity-100'
                  }`}
                >
                  {activeScenario.spokenSeniorScript.split('\n\n').map((para, i) => (
                    <p key={i} className="mb-3.5 last:mb-0">
                      "{para}"
                    </p>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-sm text-muted bg-panel-2 rounded-lg border border-line">
                  Script hidden for active recall practice. Recite aloud, then click "Reveal Script".
                </div>
              )}
            </ChatMessage>
          )}

          {step >= 3 && (
            <div className="border-t border-line pt-5 flex flex-col gap-4">
              <div role="tablist" className="flex items-center gap-6 border-b border-line">
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'whys'}
                  onClick={() => setDetailTab('whys')}
                  className={`min-h-[40px] border-b-2 -mb-px pb-2 text-xs font-semibold transition-colors ${
                    detailTab === 'whys'
                      ? 'border-[var(--study-accent)] text-chalk'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  5 Whys Rationale
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'arch'}
                  onClick={() => setDetailTab('arch')}
                  className={`min-h-[40px] border-b-2 -mb-px pb-2 text-xs font-semibold transition-colors ${
                    detailTab === 'arch'
                      ? 'border-[var(--study-accent)] text-chalk'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  Architecture Topology
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={detailTab === 'code'}
                  onClick={() => setDetailTab('code')}
                  className={`min-h-[40px] border-b-2 -mb-px pb-2 text-xs font-semibold transition-colors ${
                    detailTab === 'code'
                      ? 'border-[var(--study-accent)] text-chalk'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  Reference Snippet
                </button>
              </div>

              {detailTab === 'whys' && (
                <ol className="divide-y divide-line border-b border-line">
                  {activeScenario.fiveWhys.map((why, i) => (
                    <li key={i} className="py-3 text-sm text-chalk flex items-start gap-3">
                      <span className="font-mono text-xs text-cyan mt-0.5 shrink-0">0{i + 1}</span>
                      <span className="leading-relaxed">{why}</span>
                    </li>
                  ))}
                </ol>
              )}

              {detailTab === 'arch' && (
                <pre className="rounded-lg border border-line bg-panel p-4 font-mono text-xs text-cyan overflow-x-auto whitespace-pre leading-relaxed">
                  {activeScenario.architectureModel}
                </pre>
              )}

              {detailTab === 'code' && (
                <pre className="rounded-lg border border-line bg-panel p-4 font-mono text-xs text-chalk overflow-x-auto leading-relaxed">
                  <code>{activeScenario.verificationCode}</code>
                </pre>
              )}
            </div>
          )}

          {step >= 3 && (
            <div className="border-t border-line pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-chalk">Rate Your Defense</span>
                <span className="text-xs text-muted">Saves locally to track rehearsal progress</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => saveRating(activeScenario.id, 'struggled')}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    ratingMap[activeScenario.id] === 'struggled'
                      ? 'border-crimson bg-crimson/15 text-crimson'
                      : 'border-line bg-panel-2 text-muted hover:text-chalk'
                  }`}
                >
                  Struggled
                </button>
                <button
                  type="button"
                  onClick={() => saveRating(activeScenario.id, 'okay')}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    ratingMap[activeScenario.id] === 'okay'
                      ? 'border-amber bg-amber/15 text-amber'
                      : 'border-line bg-panel-2 text-muted hover:text-chalk'
                  }`}
                >
                  Okay
                </button>
                <button
                  type="button"
                  onClick={() => saveRating(activeScenario.id, 'defended')}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    ratingMap[activeScenario.id] === 'defended'
                      ? 'border-forge bg-forge/15 text-forge'
                      : 'border-line bg-panel-2 text-muted hover:text-chalk'
                  }`}
                >
                  Defended
                </button>

                <button
                  type="button"
                  onClick={handleNextScenario}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-action px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:brightness-110"
                >
                  <span>Next Round</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </section>

        {rightPanelOpen && (
          <aside className="flex flex-col gap-4 border-t lg:border-t-0 lg:border-l border-line pt-4 lg:pt-0 lg:pl-5 h-fit lg:col-start-2 2xl:col-start-3 2xl:sticky 2xl:top-32">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Resume Bullet Mapped</span>
              <p className="text-xs text-chalk leading-relaxed mt-2">"{activeScenario.bulletText}"</p>
            </div>
            <div className="pt-3 border-t border-line">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Key Metrics Defended</span>
              <div className="mt-1.5 font-mono text-xs text-cyan">{activeScenario.impactBadge}</div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
