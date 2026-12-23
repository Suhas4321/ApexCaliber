/**
 * LineCountBoard (sysdesign-m3-tic-tac-toe): play X and O and watch one count for each line.
 * The counts stand at the end of their line, and the ones that the last move changed are lit.
 */
import { useId, useMemo, useState, type ReactNode } from 'react'
import SegRadios from './SegRadios'
import { linesOf, play, signName, type LineCountsConfig } from './lineCounts'
import './systemPlay.css'

const SIZES = [{ id: '3', label: '3 × 3' }, { id: '5', label: '5 × 5' }] as const

export default function LineCountBoard({ config, alt }: { config: LineCountsConfig; alt: string }) {
  const id = useId()
  const [size, setSize] = useState<number>(config.size ?? 3)
  const [moves, setMoves] = useState<[number, number][]>([])
  const [taken, setTaken] = useState(false)
  const g = useMemo(() => play(size, moves), [size, moves])
  const lines = linesOf(size)
  const each = Array.from({ length: size }, (_, i) => i)
  const over = Boolean(g.won) || g.draw

  const restart = (n = size) => { setSize(n); setMoves([]); setTaken(false) }
  const place = (r: number, c: number) => {
    if (over) return
    if (g.board.has(`${r},${c}`)) { setTaken(true); return }
    setTaken(false)
    setMoves([...moves, [r, c]])
  }

  const count = (line: string, side: string): ReactNode => {
    const l = lines.find((x) => x.id === line)!, n = g.counts.get(line)!
    return (
      <span key={line} className="play-count" data-side={side} data-lit={g.touched.some((t) => t.id === line) || undefined} data-won={g.won?.line.id === line || undefined}>
        <span className="sr-only">{l.name}: </span>{n < 0 ? `−${-n}` : n}
      </span>
    )
  }

  const last = moves[moves.length - 1]
  let say: string
  if (taken) say = 'This square is taken. The board says no, and nothing changes.'
  else if (g.won) say = `${g.won.line.name} is at ${g.won.sign * size < 0 ? '−' : ''}${size}, so ${signName(g.won.sign)} has won.`
  else if (g.draw) say = 'The board is full and no line is complete. It is a draw.'
  else if (last) say = `Row ${last[0]}, column ${last[1]}: only ${g.touched.length} counts changed. ${signName(g.turn)} is next.`
  else say = 'X starts. Tap a square.'

  return (
    <div className="cv-sim play play-game" data-zone="night" role="group" aria-label={alt}>
      <div className="play-board" style={{ '--n': size } as React.CSSProperties} aria-describedby={id}>
        <span />{each.map((c) => <span key={`t${c}`} className="play-no play-no--top" aria-hidden>{c}</span>)}<span />
        {each.map((r) => [
          <span key={`l${r}`} className="play-no" aria-hidden>{r}</span>,
          ...each.map((c) => {
            const sign = g.board.get(`${r},${c}`)
            const mine = last?.[0] === r && last[1] === c
            return (
              <button key={`${r}-${c}`} type="button" className="play-cell" onClick={() => place(r, c)} aria-disabled={Boolean(sign) || over || undefined}
                data-last={mine || undefined} data-won={g.won?.line.has(r, c) || undefined} data-lit={(!over && g.touched.some((l) => l.has(r, c))) || undefined}
                aria-label={`Row ${r}, column ${c}: ${sign ? signName(sign) : 'free'}`}>
                {sign === 1 && <svg viewBox="0 0 24 24" aria-hidden><path d="M5 5L19 19M19 5L5 19" /></svg>}
                {sign === -1 && <svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="7.5" /></svg>}
              </button>
            )
          }),
          count(`r${r}`, 'row'),
        ])}
        {count('up', 'up')}
        {each.map((c) => count(`c${c}`, 'col'))}
        {count('down', 'down')}
      </div>
      <div className="play-side">
        <SegRadios label="Board" options={SIZES.map((s) => ({ ...s }))} value={String(size) as '3' | '5'} onChange={(v) => restart(Number(v))} />
        <p id={id} className="play-say" aria-live="polite">{say}</p>
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" onClick={() => restart()} disabled={!moves.length}>Start again</button>
        </div>
        <p className="play-note">Each number at the edge is the count of one line. The two corner numbers belong to the diagonals.</p>
      </div>
    </div>
  )
}
