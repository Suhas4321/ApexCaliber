import { ArrowLeft, CheckCircle2, ChevronDown, ChevronRight, Layers, LayoutGrid, PanelLeftClose, Server, ShieldCheck } from 'lucide-react'
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../../lib/systemDesignData'

export type SelectedItem =
  | { kind: 'solid'; index: number }
  | { kind: 'lld'; index: number }
  | { kind: 'hld'; index: number }
  | null

interface Props {
  selected: SelectedItem
  onSelect: (item: SelectedItem) => void
  completedIds: string[]
  solvedCount: number
  totalCount: number
  width?: number
  onClose?: () => void
}

export default function SystemDesignSidebar({
  selected,
  onSelect,
  completedIds,
  solvedCount,
  totalCount,
  width,
  onClose,
}: Props) {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({ solid: true, lld: true, hld: true })
  const toggle = (k: string) => setOpenSections((p) => ({ ...p, [k]: !p[k] }))
  const pct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0

  const solidItems = SOLID_PLAYBOOK.map((sp, i) => ({ id: `solid-${sp.letter}`, num: `0${i + 1}`, label: sp.name.split('(')[0].trim(), tag: undefined as string | undefined, group: undefined as string | undefined }))
  const lldItems = LLD_PROBLEMS.map((l, i) => ({
    id: l.id,
    num: String(i + 1).padStart(2, '0'),
    label: l.title.replace(/^\d+\.\s*/, ''),
    tag: undefined as string | undefined,
    group: (l.tier === 'A' ? 'Games' : 'Real-world systems') as string | undefined,
  }))
  const hldItems = HLD_PROBLEMS.map((h, i) => ({ id: h.id, num: String(i + 1).padStart(2, '0'), label: h.title.replace(/^\d+\.\s*/, ''), tag: h.difficulty as string | undefined, group: undefined as string | undefined }))

  const sections = [
    { key: 'solid' as const, name: '1. OOP & SOLID', icon: ShieldCheck, color: 'text-cyan dark:text-cyan', active: 'bg-panel-2 text-chalk font-semibold', items: solidItems },
    { key: 'lld' as const, name: '2. Low-Level Design', icon: Layers, color: 'text-cyan', active: 'bg-panel-2 text-chalk font-semibold', items: lldItems },
    { key: 'hld' as const, name: '3. Distributed HLD', icon: Server, color: 'text-amber', active: 'bg-panel-2 text-chalk font-semibold', items: hldItems },
  ]

  return (
    <aside
      style={width ? { width: `${width}px` } : undefined}
      className="w-72 max-w-[85vw] md:max-w-none shrink-0 border-r border-line bg-panel flex flex-col h-screen sticky top-0 select-none overflow-hidden transition-[width] duration-75"
    >
      <div className="p-4 border-b border-line bg-panel-2 space-y-2.5">
        <div className="flex items-center justify-between">
          <Link to="/home" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-chalk transition-colors">
            <ArrowLeft size={13} />
            <span>Learning home</span>
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center rounded p-1 text-muted hover:text-chalk hover:bg-panel-3 transition-colors"
              title="Close Sidebar"
              aria-label="Close Sidebar"
            >
              <PanelLeftClose size={15} />
            </button>
          )}
        </div>
        <div>
          <span className="font-plate text-2xs font-bold text-cyan uppercase tracking-wider">Learning path</span>
          <h2 className="font-plate text-sm font-bold text-chalk mt-0.5">System Design</h2>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-panel-3">
            <div className="h-full rounded-full bg-cyan dark:bg-cyan transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 font-mono text-2xs text-muted">{solvedCount} of {totalCount} lessons done</p>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
            selected === null ? 'bg-cyan/15 text-cyan dark:text-cyan border border-cyan/30' : 'text-muted hover:bg-panel hover:text-chalk'
          }`}
        >
          <LayoutGrid size={13} />
          <span>Course overview</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2.5 text-xs">
        {sections.map((sec) => {
          const Icon = sec.icon
          const isOpen = openSections[sec.key]
          const doneCount = sec.items.filter((it) => completedIds.includes(it.id)).length

          return (
            <div key={sec.key}>
              <button
                type="button"
                onClick={() => toggle(sec.key)}
                className="flex w-full items-center justify-between px-2 py-1 text-2xs font-bold uppercase tracking-wider text-muted hover:text-chalk"
              >
                <div className="flex items-center gap-1.5">
                  <Icon size={13} className={sec.color} />
                  <span>{sec.name} ({doneCount}/{sec.items.length})</span>
                </div>
                {isOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
              </button>

              {isOpen && (
                <div className="mt-0.5 space-y-0.5">
                  {sec.items.map((it, idx) => {
                    const isSelected = selected?.kind === sec.key && selected.index === idx
                    const done = completedIds.includes(it.id)
                    const groupStart = it.group && it.group !== sec.items[idx - 1]?.group
                    return (
                      <Fragment key={it.id}>
                      {groupStart && <p className="px-2 pt-1.5 pb-0.5 text-2xs font-semibold text-faint">{it.group}</p>}
                      <button
                        type="button"
                        onClick={() => onSelect({ kind: sec.key, index: idx })}
                        title={it.label}
                        className={`flex w-full items-start justify-between gap-1.5 rounded px-2 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)] ${
                          isSelected ? sec.active : 'text-muted hover:bg-panel-2 hover:text-chalk'
                        }`}
                      >
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span className="font-mono text-2xs text-faint">{it.num}</span>
                          <span className="line-clamp-2 leading-snug">{it.label}</span>
                        </div>
                        {done ? <CheckCircle2 size={12} className="mt-0.5 text-emerald shrink-0" aria-label="Done" /> : it.tag && <span className="font-mono text-2xs text-faint shrink-0">{it.tag}</span>}
                      </button>
                      </Fragment>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )
}
