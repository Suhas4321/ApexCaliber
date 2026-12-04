import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Layers,
  ShieldAlert,
  X,
} from 'lucide-react'
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { StoryCase } from '../../api/types'
import { motionPresets } from '../../lib/motion'
import InlineCodeText from './InlineCodeText'

export interface StoryDeckProps {
  title?: string
  subtitle?: string
  stories?: StoryCase[]
  className?: string
}

const KIND_STYLES: Record<
  StoryCase['kind'],
  { pill: string; accentText: string; icon: typeof AlertTriangle }
> = {
  'production-bug': {
    pill: 'border-crimson/35 bg-crimson/10 text-crimson',
    accentText: 'text-crimson',
    icon: AlertTriangle,
  },
  'wrong-pattern': {
    pill: 'border-amber/35 bg-amber/10 text-amber',
    accentText: 'text-amber',
    icon: ShieldAlert,
  },
  'architecture-win': {
    pill: 'border-emerald/35 bg-emerald/10 text-emerald',
    accentText: 'text-emerald',
    icon: CheckCircle2,
  },
  'system-map': {
    pill: 'border-sky/35 bg-sky/10 text-sky',
    accentText: 'text-sky',
    icon: Layers,
  },
}

export default function StoryDeck({
  title = 'Engineering Field Notes',
  subtitle,
  stories,
  className = '',
}: StoryDeckProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const containerRef = useRef<HTMLElement | null>(null)
  const lastOpenedIdRef = useRef<string | null>(null)
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const prefersReduced = useReducedMotion()

  const items = useMemo(() => stories ?? [], [stories])
  const activeIndex = activeId ? items.findIndex((s) => s.id === activeId) : -1
  const activeStory = activeIndex >= 0 ? items[activeIndex] : null

  const closeDeck = () => {
    const returnId = lastOpenedIdRef.current ?? activeId
    setActiveId(null)
    if (returnId) {
      requestAnimationFrame(() => {
        cardRefs.current[returnId]?.focus()
      })
    }
  }

  useEffect(() => {
    if (!activeStory) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setActiveId(null)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping = Boolean(
        target?.closest('input, textarea, select, [contenteditable], .monaco-editor'),
      )
      if (isTyping) return

      if (event.key === 'Escape') {
        event.preventDefault()
        const returnId = lastOpenedIdRef.current ?? activeStory.id
        setActiveId(null)
        requestAnimationFrame(() => {
          cardRefs.current[returnId]?.focus()
        })
      } else if (event.key === 'ArrowLeft' && items.length > 1) {
        if (!containerRef.current?.contains(document.activeElement)) return
        event.preventDefault()
        const prevIdx = (activeIndex - 1 + items.length) % items.length
        const nextId = items[prevIdx].id
        lastOpenedIdRef.current = nextId
        setActiveId(nextId)
      } else if (event.key === 'ArrowRight' && items.length > 1) {
        if (!containerRef.current?.contains(document.activeElement)) return
        event.preventDefault()
        const nextIdx = (activeIndex + 1) % items.length
        const nextId = items[nextIdx].id
        lastOpenedIdRef.current = nextId
        setActiveId(nextId)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeStory, activeIndex, items])

  if (items.length === 0) return null

  const gridColsClass =
    items.length === 1
      ? 'grid-cols-1'
      : items.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : items.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'

  const transitionSpec = prefersReduced
    ? { duration: 0 }
    : { duration: motionPresets.duration.fast, ease: motionPresets.ease.out }

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={containerRef}
        aria-label={title}
        className={`space-y-3 ${className}`.trim()}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-faint">{subtitle}</p>}
          </div>
          {!activeStory && (
            <span className="font-mono text-xs text-faint tabular-nums">
              {items.length} {items.length === 1 ? 'case' : 'cases'} · click to inspect
            </span>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {!activeStory ? (
            <motion.div
              key="deck-grid"
              initial={prefersReduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
              transition={transitionSpec}
              className={`grid ${gridColsClass} gap-3`}
            >
              {items.map((story) => {
                const style = KIND_STYLES[story.kind]
                const Icon = style.icon
                return (
                  <button
                    key={story.id}
                    ref={(el) => {
                      cardRefs.current[story.id] = el
                    }}
                    type="button"
                    onClick={() => {
                      lastOpenedIdRef.current = story.id
                      setActiveId(story.id)
                    }}
                    className="group flex min-h-[124px] w-full flex-col justify-between gap-3 rounded-xl border border-line bg-panel p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] [html[data-theme='light']_&]:shadow-none transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel-2 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <div className="space-y-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-2xs font-semibold uppercase tracking-wider ${style.pill}`}
                      >
                        <Icon size={11} aria-hidden="true" />
                        <span>{story.tag}</span>
                      </span>
                      <h4 className="font-plate text-sm font-semibold leading-snug text-chalk">
                        <InlineCodeText text={story.title} />
                      </h4>
                    </div>

                    <span className="inline-flex items-center gap-1.5 font-mono text-2xs text-muted transition-colors duration-150 group-hover:text-[var(--study-accent)]">
                      <span>Inspect scenario</span>
                      <ArrowRight
                        size={12}
                        className="transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                )
              })}
            </motion.div>
          ) : (
            <motion.article
              key="reader-panel"
              initial={prefersReduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
              transition={transitionSpec}
              aria-label={activeStory.title}
              className="rounded-xl border border-line-strong bg-panel p-4 sm:p-5 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] [html[data-theme='light']_&]:shadow-sm"
            >
              {/* Reader Controls: Deck Switcher Pills + Prev/Next + Back to Deck */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Switch scenario">
                  {items.map((item, idx) => {
                    const isCurrent = item.id === activeStory.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => {
                          lastOpenedIdRef.current = item.id
                          setActiveId(item.id)
                        }}
                        className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-2xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                          isCurrent
                            ? 'border-[var(--study-accent)]/45 bg-[var(--study-accent)]/12 text-[var(--study-accent)] font-semibold'
                            : 'border-line bg-panel-2 text-muted hover:border-line-strong hover:text-chalk'
                        }`}
                      >
                        <span className="tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="hidden sm:inline">{item.tag}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {items.length > 1 && (
                    <>
                      <span className="hidden md:inline font-mono text-2xs text-faint tabular-nums mr-1">
                        {String(activeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')} · ← / →
                      </span>
                      <button
                        type="button"
                        aria-label="Previous scenario"
                        onClick={() => {
                          const prevIdx = (activeIndex - 1 + items.length) % items.length
                          const nextId = items[prevIdx].id
                          lastOpenedIdRef.current = nextId
                          setActiveId(nextId)
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-line bg-panel-2 text-muted hover:border-line-strong hover:text-chalk active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                      >
                        <ArrowLeft size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next scenario"
                        onClick={() => {
                          const nextIdx = (activeIndex + 1) % items.length
                          const nextId = items[nextIdx].id
                          lastOpenedIdRef.current = nextId
                          setActiveId(nextId)
                        }}
                        className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-line bg-panel-2 text-muted hover:border-line-strong hover:text-chalk active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                      >
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={closeDeck}
                    className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1 font-mono text-2xs font-medium text-muted hover:border-line-strong hover:text-chalk active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <X size={13} aria-hidden="true" />
                    <span>Back to deck</span>
                  </button>
                </div>
              </div>

              {/* Headline */}
              <header className="space-y-2">
                {(() => {
                  const style = KIND_STYLES[activeStory.kind]
                  const Icon = style.icon
                  return (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-2xs font-semibold uppercase tracking-wider ${style.pill}`}
                    >
                      <Icon size={11} aria-hidden="true" />
                      <span>{activeStory.tag}</span>
                    </span>
                  )
                })()}
                <h4 className="font-plate text-base sm:text-lg font-semibold leading-snug text-chalk">
                  <InlineCodeText text={activeStory.title} />
                </h4>
              </header>

              {/* 3-Beat Scannable Body */}
              <div className="grid grid-cols-1 gap-3">
                <div className="rounded-lg border border-line bg-panel-2 px-4 py-3 space-y-1">
                  <span className="block font-mono text-2xs font-semibold uppercase tracking-wider text-muted">
                    01 Context
                  </span>
                  <p className="text-sm leading-relaxed text-chalk">
                    <InlineCodeText
                      text={activeStory.context}
                      codeClassName="rounded bg-panel px-1.5 py-px font-mono text-[0.88em] text-code"
                    />
                  </p>
                </div>

                <div className="rounded-lg border border-amber/25 bg-amber/[0.04] px-4 py-3 space-y-1">
                  <span className="block font-mono text-2xs font-semibold uppercase tracking-wider text-amber">
                    02 The Trap / Failure
                  </span>
                  <p className="text-sm leading-relaxed text-chalk">
                    <InlineCodeText text={activeStory.trap} />
                  </p>
                </div>

                <div className="rounded-lg border border-emerald/25 bg-emerald/[0.04] px-4 py-3 space-y-1">
                  <span className="block font-mono text-2xs font-semibold uppercase tracking-wider text-emerald">
                    03 Engineering Resolution
                  </span>
                  <p className="text-sm leading-relaxed text-chalk">
                    <InlineCodeText text={activeStory.resolution} />
                  </p>
                </div>
              </div>

              {activeStory.takeaway && (
                <div className="rounded-lg border border-[var(--study-accent)]/30 bg-[var(--study-accent)]/[0.06] px-4 py-2.5 flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-2xs font-semibold uppercase tracking-wider text-[var(--study-accent)] shrink-0">
                    Interview Rule
                  </span>
                  <p className="text-xs sm:text-sm leading-relaxed text-chalk">
                    <InlineCodeText text={activeStory.takeaway} />
                  </p>
                </div>
              )}
            </motion.article>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  )
}
