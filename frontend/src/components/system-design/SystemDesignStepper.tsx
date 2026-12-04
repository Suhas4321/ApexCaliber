import { ArrowLeft, ArrowRight, Check, CheckCircle2 } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import type { SdStepMeta, SystemDesignStep } from '../../features/system-design/stepperState'

interface SystemDesignStepperProps {
  eyebrow: string
  title: string
  summary?: string
  badges?: ReactNode
  isCompleted: boolean
  hasPrevTopic: boolean
  hasNextTopic: boolean
  onPrevTopic: () => void
  onNextTopic: () => void
  nextTopicLabel?: string
  steps: SdStepMeta[]
  activeStep: SystemDesignStep
  onSelectStep: (step: SystemDesignStep) => void
  children: ReactNode
}

export default function SystemDesignStepper({
  eyebrow,
  title,
  summary,
  badges,
  isCompleted,
  hasPrevTopic,
  hasNextTopic,
  onPrevTopic,
  onNextTopic,
  nextTopicLabel = 'Next Topic',
  steps,
  activeStep,
  onSelectStep,
  children,
}: SystemDesignStepperProps) {
  const stageTopRef = useRef<HTMLDivElement | null>(null)
  const didMountRef = useRef(false)

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true
      return
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [activeStep])

  const currentMeta = steps.find((s) => s.step === activeStep) ?? steps[0]
  const nextMeta = steps.find((s) => s.step === activeStep + 1)
  const prevMeta = steps.find((s) => s.step === activeStep - 1)

  return (
    <div ref={stageTopRef} className="space-y-6 pb-16">
      {/* Header */}
      <header className="border-b border-line pb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span>{eyebrow}</span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald/35 bg-emerald/10 px-2.5 py-0.5 text-xs font-semibold text-emerald">
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>Completed</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!hasPrevTopic}
              onClick={onPrevTopic}
              className="min-h-[34px] rounded-lg border border-line bg-panel px-2.5 py-1 text-muted hover:text-chalk hover:bg-panel-2 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={!hasNextTopic}
              onClick={onNextTopic}
              className="min-h-[34px] rounded-lg border border-line bg-panel px-2.5 py-1 text-muted hover:text-chalk hover:bg-panel-2 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              Next →
            </button>
          </div>
        </div>

        <h1 className="font-plate text-2xl sm:text-3xl font-bold tracking-tight text-chalk">
          {title}
        </h1>

        {summary && (
          <p className="max-w-[72ch] text-sm sm:text-base leading-relaxed text-muted">{summary}</p>
        )}

        {badges}
      </header>

      {/* Unified 4-Step Segmented Stepper */}
      <nav
        aria-label="Lesson step progression"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-line bg-panel-2 p-1.5"
      >
        {steps.map((item) => {
          const isCurrent = activeStep === item.step
          const isPassed = item.step < activeStep || (isCompleted && item.step === 4 && !isCurrent)

          return (
            <button
              key={item.step}
              type="button"
              aria-current={isCurrent ? 'step' : undefined}
              onClick={() => onSelectStep(item.step)}
              className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                isCurrent
                  ? 'border-[var(--study-accent)]/50 bg-panel text-chalk font-semibold shadow-xs'
                  : 'border-transparent text-muted hover:bg-panel/60 hover:text-chalk'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                  isCurrent
                    ? 'bg-[var(--study-accent)] text-[var(--study-on-accent)] font-semibold'
                    : isPassed
                      ? 'bg-[var(--study-accent)]/15 text-[var(--study-accent)]'
                      : 'border border-line-strong text-faint'
                }`}
              >
                {isPassed ? (
                  <Check size={11} strokeWidth={2.75} aria-hidden="true" />
                ) : (
                  item.step
                )}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Active Step Content Card (1 Focused Thought Per Step) */}
      <section aria-label={currentMeta.label} className="space-y-6">
        {children}
      </section>

      {/* Step Footer Navigation (Show on Steps 1–3; Step 4 Hands-On Lab owns Next Topic action) */}
      {activeStep < 4 && (
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
          {prevMeta ? (
            <button
              type="button"
              onClick={() => onSelectStep(prevMeta.step)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-panel px-4 py-2 text-xs font-medium text-muted hover:text-chalk hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Back: {prevMeta.label}</span>
            </button>
          ) : (
            <span className="text-xs text-muted">Step 1 of 4 · Build the mental model first</span>
          )}

          {nextMeta && (
            <button
              type="button"
              onClick={() => onSelectStep(nextMeta.step)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-action px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-transform duration-150 hover:bg-action-hi active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <span>Next: {nextMeta.label}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </footer>
      )}

      {activeStep === 4 && prevMeta && (
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
          <button
            type="button"
            onClick={() => onSelectStep(prevMeta.step)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-panel px-4 py-2 text-xs font-medium text-muted hover:text-chalk hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back: {prevMeta.label}</span>
          </button>

          {hasNextTopic && (
            <button
              type="button"
              onClick={onNextTopic}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-panel px-4 py-2 text-xs font-medium text-chalk hover:bg-panel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <span>{nextTopicLabel}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </footer>
      )}
    </div>
  )
}
