import { ArrowRight, CheckCircle2, ChevronRight, Layers, Server, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../../lib/systemDesignData'
import type { SelectedItem } from './SystemDesignSidebar'

interface Props {
  completedIds: string[]
  onOpenItem: (item: SelectedItem) => void
}

export default function SystemDesignSyllabusView({ completedIds, onOpenItem }: Props) {
  const [lldTierFilter, setLldTierFilter] = useState<'all' | 'A' | 'B'>('all')

  const lldRows = LLD_PROBLEMS.map((l, idx) => ({
    id: l.id,
    index: idx,
    tier: l.tier ?? 'B',
    timeBudget: l.timeBudget ?? '90 min',
    num: String(idx + 1).padStart(2, '0'),
    title: l.title.replace(/^\d+\.\s*/, ''),
    subtitle: `${l.tier === 'A' ? 'Tier A Game' : 'Tier B System'} · ${l.timeBudget ?? '90 min'} · ${l.patterns.join(' · ')}`,
  })).filter((item) => lldTierFilter === 'all' || item.tier === lldTierFilter)

  return (
    <div className="space-y-8 pb-16">
      <div className="border-b border-line pb-6 space-y-2">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan font-semibold">
          System Design · Complete syllabus
        </span>
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-chalk">
          Learn to design systems, one layer at a time
        </h1>
        <p className="max-w-[70ch] text-base leading-relaxed text-muted">
          Start with objects and responsibilities. Then design a single-server machine-coding app. Finally, learn how that design scales when thousands of users hit it at once.
        </p>
        <div className="pt-2">
          <Link
            to="/tracks/python_data/lessons"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--study-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            <span>New to OOP Pillars or Design Patterns? Start with the 8 short OOP &amp; Pattern lessons</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <section aria-label="Start with one request" className="border-b border-line pb-8 space-y-5">
        <div className="space-y-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan">Start with a request</span>
          <h2 className="font-plate text-xl font-semibold text-chalk">What happens when you place one food order?</h2>
          <p className="max-w-[70ch] text-base leading-7 text-chalk/90">
            You tap “Place order” in an app. Your phone asks a server to create the order. The server checks it, saves it in a database, and replies with a confirmation. That small journey is the foundation for every larger system design.
          </p>
        </div>
        <ol className="grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <li className="py-4 sm:pr-5">
            <span className="font-mono text-xs font-semibold text-cyan">01 · Client</span>
            <strong className="mt-1 block text-sm text-chalk">The app asks</strong>
            <span className="mt-1 block text-sm leading-6 text-muted">The client is the phone or browser the person uses. It sends a request.</span>
          </li>
          <li className="py-4 sm:px-5">
            <span className="font-mono text-xs font-semibold text-cyan">02 · Server</span>
            <strong className="mt-1 block text-sm text-chalk">The app decides</strong>
            <span className="mt-1 block text-sm leading-6 text-muted">The server runs the rules: Is the restaurant open? Is the order valid?</span>
          </li>
          <li className="py-4 sm:pl-5">
            <span className="font-mono text-xs font-semibold text-cyan">03 · Database</span>
            <strong className="mt-1 block text-sm text-chalk">The app remembers</strong>
            <span className="mt-1 block text-sm leading-6 text-muted">The database stores the order so it is still there after the request ends.</span>
          </li>
        </ol>
      </section>

      {/* Module 1: SOLID */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-cyan" />
            <h2 className="font-plate text-lg font-bold text-chalk">Module 1: OOP &amp; SOLID Principles</h2>
          </div>
          <span className="font-mono text-xs text-muted">{SOLID_PLAYBOOK.length} Modules</span>
        </div>

        <div className="divide-y divide-line border-b border-line">
          {SOLID_PLAYBOOK.map((s, idx) => {
            const done = completedIds.includes(`solid-${s.letter}`)
            return (
              <button
                key={s.letter}
                type="button"
                onClick={() => onOpenItem({ kind: 'solid', index: idx })}
                className="group flex w-full min-h-[44px] items-center justify-between gap-4 px-2 py-3.5 text-left text-sm transition-colors hover:bg-panel-2/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-muted">0{idx + 1}</span>
                  <div className="min-w-0">
                    <span className="font-medium text-chalk block">{s.name}</span>
                    <span className="text-xs text-muted line-clamp-1">{s.tagline}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-emerald text-xs font-semibold">
                      <CheckCircle2 size={14} /> Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted group-hover:text-chalk">
                      Start <ChevronRight size={13} className="transition-transform group-hover:translate-x-[3px]" />
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Module 2: Low-Level Design (With Calm Tier Tabs to Prevent Overload) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <Layers size={16} className="text-cyan" />
            <h2 className="font-plate text-lg font-bold text-chalk">Module 2: Low-Level Machine Coding (LLD)</h2>
          </div>

          <div role="tablist" aria-label="Filter LLD tier" className="flex items-center gap-4 text-xs">
            {([
              { key: 'all', label: `All (${LLD_PROBLEMS.length})` },
              { key: 'A', label: 'Tier A · Games (3)' },
              { key: 'B', label: 'Tier B · Company Systems (9)' },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={lldTierFilter === tab.key}
                onClick={() => setLldTierFilter(tab.key)}
                className={`min-h-[36px] border-b-2 -mb-[9px] pb-1.5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                  lldTierFilter === tab.key
                    ? 'border-[var(--study-accent)] text-chalk'
                    : 'border-transparent text-muted hover:text-chalk'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-line border-b border-line">
          {lldRows.map((item) => {
            const done = completedIds.includes(item.id)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenItem({ kind: 'lld', index: item.index })}
                className="group flex w-full min-h-[44px] items-center justify-between gap-4 px-2 py-3.5 text-left text-sm transition-colors hover:bg-panel-2/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-muted">{item.num}</span>
                  <div className="min-w-0">
                    <span className="font-medium text-chalk block">{item.title}</span>
                    <span className="text-xs text-muted line-clamp-1">{item.subtitle}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-emerald text-xs font-semibold">
                      <CheckCircle2 size={14} /> Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted group-hover:text-chalk">
                      Start <ChevronRight size={13} className="transition-transform group-hover:translate-x-[3px]" />
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Module 3: Distributed Systems (HLD) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <div className="flex items-center gap-2">
            <Server size={16} className="text-amber" />
            <h2 className="font-plate text-lg font-bold text-chalk">Module 3: Distributed Systems (HLD)</h2>
          </div>
          <span className="font-mono text-xs text-muted">{HLD_PROBLEMS.length} Modules</span>
        </div>

        <div className="divide-y divide-line border-b border-line">
          {HLD_PROBLEMS.map((h, idx) => {
            const done = completedIds.includes(h.id)
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => onOpenItem({ kind: 'hld', index: idx })}
                className="group flex w-full min-h-[44px] items-center justify-between gap-4 px-2 py-3.5 text-left text-sm transition-colors hover:bg-panel-2/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-muted">{String(idx + 1).padStart(2, '0')}</span>
                  <div className="min-w-0">
                    <span className="font-medium text-chalk block">{h.title.replace(/^\d+\.\s*/, '')}</span>
                    <span className="text-xs text-muted line-clamp-1">{h.scale.peakRps} · {h.companies.join(', ')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-emerald text-xs font-semibold">
                      <CheckCircle2 size={14} /> Completed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted group-hover:text-chalk">
                      Start <ChevronRight size={13} className="transition-transform group-hover:translate-x-[3px]" />
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}
