import { CheckCircle2, ChevronRight, Layers, Server, ShieldCheck } from 'lucide-react'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../../lib/systemDesignData'
import type { SelectedItem } from './SystemDesignSidebar'

interface Props {
  completedIds: string[]
  onOpenItem: (item: SelectedItem) => void
}

export default function SystemDesignSyllabusView({ completedIds, onOpenItem }: Props) {
  const groups = [
    {
      key: 'solid' as const,
      title: 'Module 1: OOP & SOLID Principles',
      icon: ShieldCheck,
      color: 'text-cyan',
      items: SOLID_PLAYBOOK.map((s, i) => ({ id: `solid-${s.letter}`, num: `0${i + 1}`, title: s.name, subtitle: s.tagline })),
    },
    {
      key: 'lld' as const,
      title: 'Module 2: Low-Level System Design (LLD)',
      icon: Layers,
      color: 'text-cyan',
      items: LLD_PROBLEMS.map((l, i) => ({ id: l.id, num: `0${i + 1}`, title: l.title, subtitle: l.patterns.join(' · ') })),
    },
    {
      key: 'hld' as const,
      title: 'Module 3: Distributed Systems (HLD)',
      icon: Server,
      color: 'text-amber',
      items: HLD_PROBLEMS.map((h, i) => ({ id: h.id, num: String(i + 1).padStart(2, '0'), title: h.title, subtitle: `${h.scale.peakRps} · ${h.companies.join(', ')}` })),
    },
  ]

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
          Start with objects and responsibilities. Then design a small application. Finally, learn how that design changes when many people use it at once. Each lesson has a practical lab to check your understanding.
        </p>
      </div>

      <section aria-label="Start with one request" className="border-b border-line pb-8 space-y-5">
        <div className="space-y-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan">Start with a request</span>
          <h2 className="font-plate text-xl font-semibold text-chalk">What happens when you place one food order?</h2>
          <p className="max-w-[70ch] text-base leading-7 text-chalk/90">You tap “Place order” in an app. Your phone asks a server to create the order. The server checks it, saves it in a database, and replies with a confirmation. That small journey is the foundation for every larger system design.</p>
        </div>
        <ol className="grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <li className="py-4 sm:pr-5"><span className="font-mono text-xs font-semibold text-cyan">01 · Client</span><strong className="mt-1 block text-sm text-chalk">The app asks</strong><span className="mt-1 block text-sm leading-6 text-muted">The client is the phone or browser the person uses. It sends a request.</span></li>
          <li className="py-4 sm:px-5"><span className="font-mono text-xs font-semibold text-cyan">02 · Server</span><strong className="mt-1 block text-sm text-chalk">The app decides</strong><span className="mt-1 block text-sm leading-6 text-muted">The server runs the rules: Is the restaurant open? Is the order valid?</span></li>
          <li className="py-4 sm:pl-5"><span className="font-mono text-xs font-semibold text-cyan">03 · Database</span><strong className="mt-1 block text-sm text-chalk">The app remembers</strong><span className="mt-1 block text-sm leading-6 text-muted">The database stores the order so it is still there after the request ends.</span></li>
        </ol>
        <p className="max-w-[70ch] text-sm leading-6 text-muted">First we give each piece of the server a clear job. Then we connect the pieces. Only after one order works do we ask what changes when thousands of people order together.</p>
      </section>

      {groups.map((g) => {
        const Icon = g.icon
        return (
          <section key={g.key} className="space-y-3">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <div className="flex items-center gap-2">
                <Icon size={16} className={g.color} />
                <h2 className="font-plate text-lg font-bold text-chalk">{g.title}</h2>
              </div>
              <span className="font-mono text-xs text-muted">{g.items.length} Modules</span>
            </div>

            <div className="divide-y divide-line border-b border-line">
              {g.items.map((item, idx) => {
                const done = completedIds.includes(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenItem({ kind: g.key, index: idx })}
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
        )
      })}
    </div>
  )
}
