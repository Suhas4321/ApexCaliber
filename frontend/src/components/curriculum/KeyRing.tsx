/**
 * KeyRing (sysdesign-m5-cache-cluster): stop a cache machine and see which of 20 keys get a new home,
 * with the remainder, with a ring, and with a ring where each machine has many places.
 */
import { useState } from 'react'
import SegRadios from './SegRadios'
import { homes, KEYS, load, MACHINES, marksOf, type Machine, type RingConfig, type RingRule } from './ringPlaces'
import './systemPlay.css'

const RULES: { id: RingRule; label: string }[] = [
  { id: 'remainder', label: 'Remainder' }, { id: 'ring', label: 'Ring' }, { id: 'many', label: 'Ring, many places' },
]
const at = (place: number, r: number) => {
  const a = (place / 100) * 2 * Math.PI - Math.PI / 2
  return { x: 180 + r * Math.cos(a), y: 180 + r * Math.sin(a) }
}

export default function KeyRing({ config, alt }: { config: RingConfig; alt: string }) {
  const [rule, setRule] = useState<RingRule>(config.rule ?? 'remainder')
  const [on, setOn] = useState<readonly Machine[]>(MACHINES)
  const [was, setWas] = useState<readonly Machine[]>(MACHINES)
  const now = homes(rule, on), before = homes(rule, was)
  const moved = now.filter((m, i) => m !== before[i]).length
  const changed = MACHINES.find((m) => on.includes(m) !== was.includes(m))

  const flip = (m: Machine) => {
    if (on.length === 1 && on[0] === m) return
    setWas(on)
    setOn(MACHINES.filter((x) => (x === m ? !on.includes(m) : on.includes(x))))
  }

  const say = changed
    ? `${changed} ${on.includes(changed) ? 'came back' : 'stopped'}. ${moved} of ${KEYS.length} keys have a new home. It doesn't have them yet, so the database is asked ${moved} times.`
    : 'All four machines work. Stop one of them.'

  return (
    <div className="cv-sim play play-ring" data-zone="night" role="group" aria-label={alt}>
      <SegRadios label="How a key finds its machine" options={RULES} value={rule} onChange={setRule} />
      <svg className="play-ring__svg" viewBox="0 0 360 360" role="img" aria-label={MACHINES.filter((m) => on.includes(m)).map((m) => `${m} has ${load(now, m)} keys`).join(', ')}>
        <circle className="play-ring__line" cx="180" cy="180" r="124" />
        {marksOf(rule).map((m) => {
          const a = at(m.at, 124), b = at(m.at, 152), t = at(m.at, 164)
          return (
            <g key={`${rule}${m.at}`} className="play-mark" data-m={m.machine} data-off={!on.includes(m.machine) || undefined}>
              <path d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />
              <rect x={t.x - 11} y={t.y - 11} width="22" height="22" rx="5" />
              <text x={t.x} y={t.y}>{m.machine}</text>
            </g>
          )
        })}
        {KEYS.map((k, i) => {
          const p = at(k, 124)
          return (
            <g key={k} className="play-key" data-m={now[i]} data-moved={now[i] !== before[i] || undefined}>
              <circle cx={p.x} cy={p.y} r="13" /><text x={p.x} y={p.y}>{now[i]}</text>
            </g>
          )
        })}
        <text className="play-ring__big" x="180" y="172">{changed ? moved : KEYS.length}</text>
        <text className="play-ring__small" x="180" y="204">{changed ? `of ${KEYS.length} keys moved` : 'keys'}</text>
      </svg>

      <div className="play-side">
        <ul className="play-machines">
          {MACHINES.map((m) => {
            const up = on.includes(m), n = load(now, m), old = load(before, m)
            return (
              <li key={m} data-m={m} data-off={!up || undefined}>
                <b>{m}</b>
                <span>{up ? `${n} keys` : 'stopped'}{changed && up && n !== old ? `, before ${old}` : ''}</span>
                <button type="button" className="cv-btn" onClick={() => flip(m)} disabled={up && on.length === 1} aria-label={`${up ? 'Stop' : 'Start'} machine ${m}`}>{up ? 'Stop' : 'Start'}</button>
              </li>
            )
          })}
        </ul>
        <p className="play-say" aria-live="polite">{say}</p>
        <p className="play-note">
          {rule === 'remainder' ? 'A round mark is a key. Its letter is the machine that has it, and a white edge means that it moved.'
            : 'A round mark is a key, a square one is a place of a machine. A key belongs to the next square clockwise, and a white edge means that it moved.'}
        </p>
      </div>
    </div>
  )
}
