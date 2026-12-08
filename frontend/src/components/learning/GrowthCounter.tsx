import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { PY_STEPS_PER_SECOND, TIME_LIMIT_SECONDS, formatDuration } from '../../features/workspace/speed'

/**
 * "Double the input": one button, six growth shapes, exact step counts.
 * Steps are counted, not timed, so the numbers are exact; times assume Python's ~10^7 simple steps a second.
 * Everything is computed in log10 so 2^N at N = 10,240 doesn't overflow.
 */
const SHAPES: { name: string; picture: string; lg: (n: number) => number; change: (n: number) => string }[] = [
  { name: 'O(1)', picture: 'Open locker #417', lg: () => 0, change: () => 'same' },
  { name: 'O(log N)', picture: 'Guess a number, told higher or lower', lg: (n) => Math.log10(Math.ceil(Math.log2(n))), change: () => '+1 step' },
  { name: 'O(N)', picture: 'Take attendance', lg: (n) => Math.log10(n), change: () => '×2' },
  { name: 'O(N log N)', picture: 'Sort exam papers by merging piles', lg: (n) => Math.log10(n * Math.ceil(Math.log2(n))), change: (n) => `×${(2 * Math.ceil(Math.log2(n)) / Math.ceil(Math.log2(n / 2))).toFixed(1)}` },
  { name: 'O(N²)', picture: 'Everyone shakes hands with everyone', lg: (n) => 2 * Math.log10(n), change: () => '×4' },
  { name: 'O(2ᴺ)', picture: 'Try every on/off mix of N switches', lg: (n) => n * Math.log10(2), change: () => 'squared' },
]

const START = 10
const MAX_DOUBLINGS = 17

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹'
function stepsText(lg: number) {
  if (lg < 15) {
    const v = Math.round(10 ** lg)
    if (v < 1e6) return v.toLocaleString('en-US')
    if (v < 1e9) return `${(v / 1e6).toFixed(v < 1e7 ? 1 : 0).replace(/\.0$/, '')} million`
    if (v < 1e12) return `${(v / 1e9).toFixed(v < 1e10 ? 1 : 0).replace(/\.0$/, '')} billion`
    return `${(v / 1e12).toFixed(v < 1e13 ? 1 : 0).replace(/\.0$/, '')} trillion`
  }
  return `10${String(Math.floor(lg)).split('').map((d) => SUPERSCRIPT[Number(d)]).join('')}`
}

function timeText(lg: number) {
  const lgSeconds = lg - Math.log10(PY_STEPS_PER_SECOND)
  if (lgSeconds > 17.7) return 'longer than the universe'
  return formatDuration(10 ** lgSeconds)
}

export default function GrowthCounter({ title }: { title: string }) {
  const [doublings, setDoublings] = useState(0)
  const n = START * 2 ** doublings
  const done = doublings >= MAX_DOUBLINGS

  return (
    <section aria-labelledby="growth-h" className="max-w-[760px]">
      <h3 id="growth-h" className="text-[19px] font-[650]" style={{ fontFamily: 'var(--ds-font-display)' }}>{title}</h3>
      <p className="mt-1 text-[15px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
        Press the button and watch each row. The question is always the same: when the input doubles, how much more work?
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="text-[15px]" style={{ color: 'var(--ds-text-2)' }}>
          Input size <strong className="ds-num ml-1 text-[22px] font-[650]" style={{ color: 'var(--ds-text)' }}>N = {n.toLocaleString('en-US')}</strong>
        </p>
        <div className="ml-auto flex gap-2">
          <button type="button" className="ds-btn ds-btn--primary ds-btn--s" disabled={done} onClick={() => setDoublings((d) => d + 1)}>
            Double N
          </button>
          <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" disabled={doublings === 0} onClick={() => setDoublings(0)} aria-label="Reset N to 10">
            <RotateCcw size={14} aria-hidden /> Reset
          </button>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[14.5px]">
          <thead>
            <tr className="border-b text-left text-[12.5px]" style={{ borderColor: 'var(--ds-line-strong)', color: 'var(--ds-text-3)' }}>
              <th scope="col" className="py-2 pr-3 font-[600]">Shape</th>
              <th scope="col" className="py-2 pr-3 font-[600]">Everyday picture</th>
              <th scope="col" className="py-2 pr-3 text-right font-[600]">Steps</th>
              <th scope="col" className="whitespace-nowrap py-2 pr-3 text-right font-[600]">Doubled</th>
              <th scope="col" className="whitespace-nowrap py-2 text-right font-[600]">In Python</th>
            </tr>
          </thead>
          <tbody>
            {SHAPES.map((s) => {
              const lg = s.lg(n)
              const slow = lg - Math.log10(PY_STEPS_PER_SECOND) > Math.log10(TIME_LIMIT_SECONDS)
              return (
                <tr key={s.name} className="border-b" style={{ borderColor: 'var(--ds-line)' }}>
                  <th scope="row" className="whitespace-nowrap py-2.5 pr-3 text-left font-mono text-[13.5px] font-[600]">{s.name}</th>
                  <td className="py-2.5 pr-3 text-[14px] leading-snug" style={{ color: 'var(--ds-text-2)' }}>{s.picture}</td>
                  <td className="ds-num whitespace-nowrap py-2.5 pr-3 text-right">{stepsText(lg)}</td>
                  <td className="ds-num whitespace-nowrap py-2.5 pr-3 text-right" style={{ color: 'var(--ds-text-2)' }}>{doublings === 0 ? '—' : s.change(n)}</td>
                  <td className="ds-num whitespace-nowrap py-2.5 text-right" style={{ color: slow ? 'var(--ds-warning)' : 'var(--ds-text-2)', fontWeight: slow ? 600 : 400 }}>{timeText(lg)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[13px]" style={{ color: 'var(--ds-text-3)' }}>
        Steps are exact counts. Times assume Python's measured ~10 million simple steps a second; amber means over a 1-second judge limit.
      </p>
      <p className="sr-only" aria-live="polite">N is now {n.toLocaleString('en-US')}.</p>
    </section>
  )
}
