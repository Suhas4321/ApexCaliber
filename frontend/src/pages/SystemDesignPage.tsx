import * as Dialog from '@radix-ui/react-dialog'
import { ChevronDown, ListTree, PanelLeftOpen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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

function selectedItemKey(item: SelectedItem): string | null {
  if (!item) return null
  return `${item.kind}:${item.index}`
}

function readStoredStep(item: SelectedItem): SystemDesignStep {
  const key = selectedItemKey(item)
  if (!key) return 1
  try {
    return restoreSdStep(sessionStorage.getItem(sdStepStorageKey(key)))
  } catch {
    return 1
  }
}

export default function SystemDesignPage() {
  const [selected, setSelected] = useState<SelectedItem>(null)
  const [activeStep, setActiveStep] = useState<SystemDesignStep>(1)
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
  }, [selected])

  const handleSelect = (next: SelectedItem) => {
    hasSelected.current = true
    focusAfterDrawerSelection.current = drawerOpen
    setSelected(next)
    setActiveStep(readStoredStep(next))
    setDrawerOpen(false)
  }

  const handleStepChange = (step: SystemDesignStep) => {
    setActiveStep(step)
    const key = selectedItemKey(selected)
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

            <span className="system-reading-progress">
              {solved} of {total} lessons complete
            </span>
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
              progressLabel={`Step 0${activeStep}/04 · ${solved}/${total} topics done`}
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
