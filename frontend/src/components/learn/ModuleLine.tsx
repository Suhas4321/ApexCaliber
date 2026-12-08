/** A whole track as one line diagram: every module a station, you-are-here marked. */
export default function ModuleLine({ title, meta, modules, current }: {
  title: string
  meta?: string
  modules: string[]
  /** Index of the module you are on; -1 for none. */
  current: number
}) {
  return (
    <figure className="mt-8 rounded-[var(--ds-radius-l)] border px-4 sm:px-6 pt-5 pb-4" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-bg)' }}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[14px]">
        <span className="font-[600] whitespace-nowrap">{title}</span>
        {meta && <span className="ds-num" style={{ color: 'var(--ds-text-3)' }}>{meta}</span>}
      </figcaption>
      <div className="ds-scroll-quiet overflow-x-auto -mx-4 sm:-mx-6 px-4 sm:px-6">
        <ol className="relative grid pt-6 pb-1" style={{ gridTemplateColumns: `repeat(${modules.length}, minmax(0, 1fr))`, minWidth: modules.length * 68 }} aria-label={`${title} modules`}>
          <span aria-hidden className="absolute top-[33px] h-[5px] rounded-full" style={{ left: `${50 / modules.length}%`, right: `${50 / modules.length}%`, background: 'var(--ds-line)' }} />
          {modules.map((m, i) => (
            <li key={`${m}-${i}`} className="relative grid justify-items-center gap-2 text-center" aria-current={i === current ? 'location' : undefined}>
              <span aria-hidden className="rounded-full" style={{
                width: i === current ? 21 : 15, height: i === current ? 21 : 15, marginTop: i === current ? 0 : 3,
                background: 'var(--ds-surface)', border: `${i === current ? 4 : 3}px solid ${i === current ? 'var(--ds-accent)' : 'var(--ds-line-strong)'}`,
              }} />
              <span className="text-[12.5px] leading-tight px-0.5" style={{ color: i === current ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: i === current ? 650 : 450 }}>{m}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}
