import * as Dialog from '@radix-ui/react-dialog'
import { ChevronDown, ListTree, PanelLeftOpen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import SystemDesignHldView from '../components/system-design/SystemDesignHldView'
import SystemDesignLldView from '../components/system-design/SystemDesignLldView'
import SystemDesignSidebar, { type SelectedItem } from '../components/system-design/SystemDesignSidebar'
import SystemDesignSolidView from '../components/system-design/SystemDesignSolidView'
import SystemDesignSyllabusView from '../components/system-design/SystemDesignSyllabusView'
import RightTocRail from '../components/ui/RightTocRail'
import {
  restoreSdStep,
  sdStepStorageKey,
  SYSTEM_DESIGN_STEPS,
  type SystemDesignStep,
} from '../features/system-design/stepperState'
import { markSystemDesignCompleted, useSystemDesignProgress } from '../lib/systemDesignProgress'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../lib/systemDesignData'

/** B-1/B-5: a topic's stable slug, used in the URL and as the step-memory key (never its list position). */
function topicSlug(item: SelectedItem): string | null {
  if (!item) return null
  if (item.kind === 'solid') return `solid-${SOLID_PLAYBOOK[item.index].letter.toLowerCase()}`
  return (item.kind === 'lld' ? LLD_PROBLEMS : HLD_PROBLEMS)[item.index].id
}

function topicFromSlug(slug: string | undefined): SelectedItem {
  if (!slug) return null
  const solid = SOLID_PLAYBOOK.findIndex((p) => `solid-${p.letter.toLowerCase()}` === slug)
  if (solid >= 0) return { kind: 'solid', index: solid }
  const lld = LLD_PROBLEMS.findIndex((p) => p.id === slug)
  if (lld >= 0) return { kind: 'lld', index: lld }
  const hld = HLD_PROBLEMS.findIndex((p) => p.id === slug)
  return hld >= 0 ? { kind: 'hld', index: hld } : null
}

function readStoredStep(key: string | null): SystemDesignStep {
  if (!key) return 1
  try {
    return restoreSdStep(sessionStorage.getItem(sdStepStorageKey(key)))
  } catch {
    return 1
  }
}

export default function SystemDesignPage() {
  const { topic } = useParams()
  const [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  const selected = topicFromSlug(topic)
  const urlStep = Number(search.get('step'))
  const activeStep = (urlStep >= 1 && urlStep <= 4 ? urlStep : 1) as SystemDesignStep
  const { solved, total, completedIds } = useSystemDesignProgress()
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const [leftOpen, setLeftOpen] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const hasSelected = useRef(false)
  const focusAfterDrawerSelection = useRef(false)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const update = () => {
      setWide(media.matches)
      setDrawerOpen(false)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!hasSelected.current) return
    contentRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [topic])

  const handleSelect = (next: SelectedItem) => {
    hasSelected.current = true
    focusAfterDrawerSelection.current = drawerOpen
    const slug = topicSlug(next)
    const step = readStoredStep(slug)
    navigate(slug ? `/tracks/system-design/${slug}${step > 1 ? `?step=${step}` : ''}` : '/tracks/system-design/topics')
    setDrawerOpen(false)
  }

  const handleStepChange = (step: SystemDesignStep) => {
    setSearch(step > 1 ? { step: String(step) } : {}, { preventScrollReset: true })
    const key = topicSlug(selected)
    if (key) {
      try {
        sessionStorage.setItem(sdStepStorageKey(key), JSON.stringify({ step }))
      } catch {
        /* ignore storage errors */
      }
    }
  }

  const sidebar = (
    <SystemDesignSidebar
      selected={selected}
      onSelect={handleSelect}
      completedIds={completedIds}
      solvedCount={solved}
      totalCount={total}
      width={270}
      onClose={() => (wide ? setLeftOpen(false) : setDrawerOpen(false))}
    />
  )

  return (
    <div className="system-design-layout">
      {wide && leftOpen && <div className="system-curriculum-desktop">{sidebar}</div>}
      <div className="system-design-content" ref={contentRef} tabIndex={-1}>
        <div className="w-full mx-auto xl:flex xl:items-start xl:justify-center xl:gap-8">
          <div className="system-design-reading w-full max-w-[920px] space-y-6">
            <div className="system-reading-toolbar">
            {wide ? (
              <button
                type="button"
                className="study-outline-button"
                aria-expanded={leftOpen}
                onClick={() => setLeftOpen(!leftOpen)}
              >
                <PanelLeftOpen size={16} />
                {leftOpen ? 'Focus reading' : 'Show curriculum'}
              </button>
            ) : (
              <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
                <Dialog.Trigger className="study-outline-button">
                  <PanelLeftOpen size={16} />
                  Show curriculum
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="studio-drawer-overlay" />
                  <Dialog.Content
                    className="studio-drawer system-curriculum-drawer"
                    aria-describedby={undefined}
                    onCloseAutoFocus={(event) => {
                      if (focusAfterDrawerSelection.current) {
                        event.preventDefault()
                        contentRef.current?.focus()
                        focusAfterDrawerSelection.current = false
                      }
                    }}
                  >
                    <Dialog.Title className="sr-only">System design curriculum</Dialog.Title>
                    {sidebar}
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            )}

            {selected && (
              <details
                className="system-contents"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.currentTarget.removeAttribute('open')
                    e.currentTarget.querySelector('summary')?.focus()
                  }
                }}
              >
                <summary>
                  <ListTree size={16} />
                  Steps (0{activeStep}/04)
                  <ChevronDown size={14} />
                </summary>
                <nav aria-label="Lesson steps">
                  {SYSTEM_DESIGN_STEPS[selected.kind].map((meta) => (
                    <button
                      key={meta.step}
                      type="button"
                      onClick={(event) => {
                        handleStepChange(meta.step)
                        event.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                      className={`block w-full rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                        activeStep === meta.step
                          ? 'bg-panel-2 font-semibold text-[var(--study-accent)]'
                          : 'text-muted hover:bg-panel-2 hover:text-chalk'
                      }`}
                    >
                      {meta.step}. {meta.label}
                    </button>
                  ))}
                </nav>
              </details>
            )}

            {!(wide && leftOpen) && (
              <span className="system-reading-progress">
                {solved} of {total} lessons done
              </span>
            )}
          </div>

          {selected === null && (
            <SystemDesignSyllabusView completedIds={completedIds} onOpenItem={handleSelect} />
          )}
          {selected?.kind === 'solid' && (
            <SystemDesignSolidView
              index={selected.index}
              activeStep={activeStep}
              onSelectStep={handleStepChange}
              onNavigate={handleSelect}
              completedIds={completedIds}
              onCompleted={markSystemDesignCompleted}
            />
          )}
          {selected?.kind === 'lld' && (
            <SystemDesignLldView
              index={selected.index}
              activeStep={activeStep}
              onSelectStep={handleStepChange}
              onNavigate={handleSelect}
              completedIds={completedIds}
              onCompleted={markSystemDesignCompleted}
            />
          )}
          {selected?.kind === 'hld' && (
            <SystemDesignHldView
              index={selected.index}
              activeStep={activeStep}
              onSelectStep={handleStepChange}
              onNavigate={handleSelect}
              completedIds={completedIds}
              onCompleted={markSystemDesignCompleted}
            />
          )}
          </div>

          {selected && (
            <RightTocRail
              title="On this topic"
              progressLabel={`Step 0${activeStep}/04`}
              items={SYSTEM_DESIGN_STEPS[selected.kind].map((meta) => ({
                id: `sd-step-${meta.step}`,
                label: `${meta.step}. ${meta.label}`,
                active: activeStep === meta.step,
                done: meta.step < activeStep,
                onSelect: () => handleStepChange(meta.step),
              }))}
            />
          )}
        </div>
      </div>
    </div>
  )
}
