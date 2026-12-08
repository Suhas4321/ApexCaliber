import type { ReactNode } from 'react'
import { fmtMins } from './format'

/** Minutes studied per day, oldest first; the last entry is today. */
export default function LastSevenDays({ days, footer }: { days: [string, number][]; footer?: ReactNode }) {
  const max = Math.max(1, ...days.map(([, m]) => m))
  const total = days.reduce((n, [, m]) => n + m, 0)
  return (
    <section className="ds-panel p-5 sm:p-6 flex flex-col" aria-labelledby="week-h">
      <h2 id="week-h" className="ds-display text-[20px] font-[650]">Last 7 days</h2>
      <p className="mt-1 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}><span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{fmtMins(total)}</span> studied</p>
      <ul className="mt-6 flex-1 min-h-[150px] grid grid-cols-7 gap-2 items-end">
        {days.map(([day, m], i) => {
          const today = i === days.length - 1
          return (
            <li key={`${day}-${i}`} className="grid gap-2 justify-items-center h-full grid-rows-[1fr_auto]" aria-label={`${day}: ${m ? `${m} min` : 'no study'}`}>
              <span className="w-full max-w-[28px] self-end rounded-[5px]" aria-hidden style={{
                height: m ? `${Math.max(8, (m / max) * 100)}%` : 4,
                background: today ? 'var(--ds-accent)' : m ? 'color-mix(in srgb, var(--ds-accent) 35%, var(--ds-sunken))' : 'var(--ds-line)',
              }} />
              <span className="text-[12.5px]" style={{ color: today ? 'var(--ds-text)' : 'var(--ds-text-3)', fontWeight: today ? 650 : 450 }} aria-hidden>{day}</span>
            </li>
          )
        })}
      </ul>
      {footer && (
        <p className="mt-5 pt-4 border-t flex items-center gap-2 text-[14px]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
          {footer}
        </p>
      )}
    </section>
  )
}
