import { CheckCircle2, Circle, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'

export interface TocRailItem {
  id: string
  label: string
  meta?: string
  active: boolean
  done?: boolean
  disabled?: boolean
  onSelect: () => void
}

interface RightTocRailProps {
  title?: string
  progressLabel?: string
  items: TocRailItem[]
  footerLink?: { to: string; label: string }
}

/**
 * Sticky right-rail "On this page / step outline" rendered strictly at >= 1280px (xl:block)
 * so narrow viewports and split-pane code editors stay completely uncrowded.
 */
export default function RightTocRail({
  title = 'On this topic',
  progressLabel,
  items,
  footerLink = { to: '/curriculum', label: 'Master Table of Contents' },
}: RightTocRailProps) {
  return (
    <aside
      aria-label={title}
      className="hidden xl:block w-56 shrink-0 sticky top-20 self-start max-h-[calc(100vh-112px)] overflow-y-auto overscroll-contain pl-4 border-l border-line"
    >
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
            {title}
          </div>
          {progressLabel && (
            <div className="font-mono text-xs text-faint whitespace-nowrap">{progressLabel}</div>
          )}
        </div>

        <nav aria-label={title} className="space-y-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              aria-current={item.active ? 'step' : undefined}
              onClick={item.onSelect}
              className={`group flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                item.active
                  ? 'bg-panel-2 font-semibold text-[var(--study-accent)]'
                  : 'text-muted hover:bg-panel-2/60 hover:text-chalk disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              <span className="mt-0.5 shrink-0" aria-hidden="true">
                {item.done ? (
                  <CheckCircle2 size={13} className="text-emerald" />
                ) : item.active ? (
                  <Clock size={13} className="text-[var(--study-accent)]" />
                ) : (
                  <Circle size={13} className="text-faint" />
                )}
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate">{item.label}</span>
                {item.meta && (
                  <span className="block font-mono text-xs font-normal text-faint">
                    {item.meta}
                  </span>
                )}
              </span>
            </button>
          ))}
        </nav>

        {footerLink && (
          <div className="border-t border-line pt-2.5">
            <Link
              to={footerLink.to}
              className="block rounded-md px-2 py-1 text-xs font-medium text-muted hover:bg-panel-2 hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              {footerLink.label} →
            </Link>
          </div>
        )}
      </div>
    </aside>
  )
}
