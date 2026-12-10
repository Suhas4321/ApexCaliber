import type { ReactNode } from 'react'

/** One value per day, oldest first; the last entry is today. `label` names a value (e.g. "3 items"). */
export default function LastSevenDays({ days, summary, label, footer }: {
  days: [string, number][]
  summary: ReactNode
  label: (value: number) => string
  footer?: ReactNode
}) {
  const max = Math.max(1, ...days.map(([, m]) => m))
  return (
    <section className="ds-panel p-5 sm:p-6 flex flex-col" aria-labelledby="week-h">
      <h2 id="week-h" className="ds-display text-[20px] font-[650]">Last 7 days</h2>
      <p className="mt-1 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{summary}</p>
      <ul className="mt-6 flex-1 min-h-[150px] grid grid-cols-7 gap-2 items-end">
        {days.map(([day, m], i) => {
          const today = i === days.length - 1
          const title = `${day}: ${m ? label(m) : '0 items'}`
          return (
            <li
              key={`${day}-${i}`}
              title={title}
              className="grid gap-1.5 justify-items-center h-full grid-rows-[1fr_auto]"
              aria-label={`${day}: ${m ? label(m) : 'nothing yet'}`}
            >
              <div className="w-full flex flex-col items-center justify-end h-full gap-1">
                {m > 0 && (
                  <span className="ds-num font-mono text-[12px]" style={{ color: today ? 'var(--ds-accent-text)' : 'var(--ds-text-3)' }} aria-hidden>
                    {m}
                  </span>
                )}
                <span
                  className="w-full max-w-[28px] rounded-[5px]"
                  aria-hidden
                  style={{
                    height: m ? `${Math.max(10, (m / max) * 82)}%` : 4,
                    background:
                      m > 0 && today
                        ? 'var(--ds-accent)'
                        : m > 0
                          ? 'color-mix(in srgb, var(--ds-accent) 42%, var(--ds-sunken))'
                          : 'var(--ds-line-strong)',
                  }}
                />
              </div>
              <span className="text-[12px]" style={{ color: today ? 'var(--ds-text)' : 'var(--ds-text-3)', fontWeight: today ? 650 : 450 }} aria-hidden>{day}</span>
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
