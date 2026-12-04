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

    document.addEventListener('keydown', handleKeyDown)
    return () => {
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
                    className="group flex min-h-[104px] w-full flex-col justify-between gap-2.5 rounded-lg border border-line bg-panel p-3.5 text-left transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel-2 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <div className="space-y-2 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-2xs font-semibold uppercase tracking-wider ${style.accentText}`}
                      >
                        <Icon size={12} aria-hidden="true" />
                        <span>{story.tag}</span>
                      </span>
                      <h4 className="font-plate text-sm font-semibold leading-snug text-chalk">
                        <InlineCodeText text={story.title} />
                      </h4>
                    </div>

                    <span className="inline-flex items-center gap-1.5 font-mono text-2xs text-muted transition-colors duration-150 group-hover:text-[var(--study-accent)]">
                      <span>Inspect</span>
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
              className="space-y-4"
            >
              {/* Flat Linear-style Underline Tab Bar (Zero Pill-Boxes in a Box) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line">
                <div className="flex flex-wrap items-center gap-4" role="group" aria-label="Switch scenario">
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
                        className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 border-b-2 -mb-px pb-2 pt-1 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                          isCurrent
                            ? 'border-[var(--study-accent)] text-chalk font-semibold'
                            : 'border-transparent text-muted hover:text-chalk'
                        }`}
                      >
                        <span className="tabular-nums text-[var(--study-accent)]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="hidden sm:inline">{item.tag}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-1 pb-1">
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
                        className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] items-center justify-center rounded-md text-muted hover:bg-panel-2 hover:text-chalk active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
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
                        className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] items-center justify-center rounded-md text-muted hover:bg-panel-2 hover:text-chalk active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                      >
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={closeDeck}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-md px-2.5 py-1 font-mono text-2xs font-medium text-muted hover:bg-panel-2 hover:text-chalk active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <X size={13} aria-hidden="true" />
                    <span>Back to deck</span>
                  </button>
                </div>
              </div>

              {/* Headline */}
              <header className="space-y-1.5 pt-1">
                {(() => {
                  const style = KIND_STYLES[activeStory.kind]
                  const Icon = style.icon
                  return (
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-2xs font-semibold uppercase tracking-wider ${style.accentText}`}
                    >
                      <Icon size={12} aria-hidden="true" />
                      <span>{activeStory.tag}</span>
                    </span>
                  )
                })()}
                <h4 className="font-plate text-base sm:text-lg font-semibold leading-snug text-chalk">
                  <InlineCodeText text={activeStory.title} />
                </h4>
              </header>

              {/* Editorial Definition Ledger (Zero Stacked Inner Boxes) */}
              <dl className="divide-y divide-line border-t border-b border-line text-sm">
                <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[124px_1fr] sm:gap-4">
                  <dt className="font-mono text-2xs font-semibold uppercase tracking-wider text-muted pt-0.5">
                    01 Context
                  </dt>
                  <dd className="leading-relaxed text-chalk">
                    <InlineCodeText text={activeStory.context} />
                  </dd>
                </div>

                <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[124px_1fr] sm:gap-4">
                  <dt className="font-mono text-2xs font-semibold uppercase tracking-wider text-amber pt-0.5">
                    02 Failure
                  </dt>
                  <dd className="leading-relaxed text-chalk">
                    <InlineCodeText text={activeStory.trap} />
                  </dd>
                </div>

                <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[124px_1fr] sm:gap-4">
                  <dt className="font-mono text-2xs font-semibold uppercase tracking-wider text-emerald pt-0.5">
                    03 Fix
                  </dt>
                  <dd className="leading-relaxed text-chalk">
                    <InlineCodeText text={activeStory.resolution} />
                  </dd>
                </div>

                {activeStory.takeaway && (
                  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[124px_1fr] sm:gap-4">
                    <dt className="font-mono text-2xs font-semibold uppercase tracking-wider text-[var(--study-accent)] pt-0.5">
                      Rule
                    </dt>
                    <dd className="font-medium leading-relaxed text-chalk">
                      <InlineCodeText text={activeStory.takeaway} />
                    </dd>
                  </div>
                )}
              </dl>
            </motion.article>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  )
}
