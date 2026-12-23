import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@mods/@fontsource/inter/400.css'
import '@mods/@fontsource/inter/500.css'
import '@mods/@fontsource/inter/600.css'
import '@mods/@fontsource-variable/schibsted-grotesk/index.css'
import '@app/design/tokens.css'
import SystemDiagram from '@app/components/curriculum/SystemDiagram'
import { ANSWERS, FIG, POINTS, QUESTION, SAMPLE, SAY, STEPS, TEMPLATE } from './content'
import './mock.css'
// Text is measured once, when it is placed. So the two board fonts must be ready before the board opens.
const font = async (name, file) => document.fonts.add(await new FontFace(name, `url(${window.EXCALIDRAW_ASSET_PATH}fonts/${file})`).load())
const Board = lazy(async () => {
  await Promise.all([font('Excalifont', 'Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2'), font('Nunito', 'Nunito/Nunito-Regular-XRXI3I6Li01BKofiOc5wtlZ2di8HDIkhdTQ3j6zbXWjgeg.woff2')])
  return import('./Board')
})
const q = new URLSearchParams(location.search)
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function usePhone() {
  const m = matchMedia('(max-width: 767px)')
  const [p, set] = useState(m.matches)
  useEffect(() => { const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return p
}

function Steps({ step, setStep, left }) {
  return (
    <ol className="steps">
      {STEPS.map(([name, min, help], i) => (
        <li key={name} data-now={i === step || undefined} data-done={i < step || undefined}>
          <button type="button" onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
            <span className="steps__name">{name}</span><span className="steps__min">{i === step ? mmss(left) : i < step ? 'done' : `${min} min`}</span>
            {i === step && <span className="steps__help">{help}</span>}
          </button>
        </li>
      ))}
    </ol>
  )
}

function Brief({ step, setStep, left, paper }) {
  return (
    <aside className="brief">
      <p className="brief__who">The interviewer says</p>
      <h1>{QUESTION}</h1>
      <Steps step={step} setStep={setStep} left={left} />
      <details className="reply">
        <summary>What the interviewer answers</summary>
        <p>{paper ? 'Write your own questions on paper first.' : 'Write your own questions on the board first.'}</p>
        <ul>{ANSWERS.map((a) => <li key={a}>{a}</li>)}</ul>
      </details>
    </aside>
  )
}

function Compare({ mode, mine, phone, onFix }) {
  const [on, setOn] = useState(() => new Set(q.has('sample') ? [0, 2, 3] : []))
  const flip = (i) => setOn((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n })
  return (
    <main className="cmp">
      <div className="cmp__two">
        {!phone && <section><h2>Your drawing</h2><div className="pane pane--mine"><Suspense fallback={null}><Board mode={mode} elements={mine} view /></Suspense></div></section>}
        <section><h2>One good answer</h2><SystemDiagram fig={FIG} /></section>
      </div>
      <div className="cmp__two cmp__two--low">
        <section>
          <div className="cmp__row"><h2>Check yourself</h2><p className="score"><b>{on.size}</b> of 8. A good round has 6.</p></div>
          <ul className="points">{POINTS.map((p, i) => <li key={p}><label><input type="checkbox" checked={on.has(i)} onChange={() => flip(i)} /><span>{p}</span></label></li>)}</ul>
        </section>
        <section>
          <h2>Now say it in 45 seconds</h2>
          <p className="cmp__hint">Say your own design out loud first. Then read this one.</p>
          <details className="say"><summary>Read the spoken answer</summary><p>{SAY}</p></details>
          <div className="acts">{!phone && <button type="button" className="btn btn--main" onClick={onFix}>Fix my drawing</button>}<button type="button" className="btn">Next question</button></div>
          {!phone && <p className="cmp__hint">Your first drawing is kept, so you can see how far you came.</p>}
        </section>
      </div>
    </main>
  )
}

function App() {
  const [mode, setMode] = useState(q.get('mode') ?? 'dark')
  const [view, setView] = useState(q.get('view') ?? 'draw')
  const [step, setStepRaw] = useState(Number(q.get('step') ?? 0))
  const [left, setLeft] = useState(STEPS[step][1] * 60 - (q.has('sample') ? 252 : 0))
  const [mine, setMine] = useState(q.has('sample') ? SAMPLE : TEMPLATE)
  const [raw, setRaw] = useState(false)
  const phone = usePhone()
  const setStep = (i) => { setStepRaw(i); setLeft(STEPS[i][1] * 60) }
  useEffect(() => { if (q.has('still')) return; const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000); return () => clearInterval(id) }, [])
  const keep = (els) => { if (els.length) { setMine(els); setRaw(true) } }
  return (
    <div data-ds data-mode={mode} className="app" data-view={view}>
      <header className="top">
        <a href="#" onClick={(e) => e.preventDefault()} className="top__back">System Design</a>
        <span className="top__name">Search box ideas</span>
        <span className="top__gap" />
        <button type="button" className="btn btn--quiet" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>{mode === 'dark' ? 'Light' : 'Dark'}</button>
        {view === 'draw' && !phone && <button type="button" className="btn btn--main" onClick={() => { const e = window.__board?.getSceneElements(); if (e) keep(e); setView('compare') }}>Show the answer</button>}
      </header>
      {view === 'draw' && !phone && <div className="work"><Brief step={step} setStep={setStep} left={left} /><Suspense fallback={<div className="board board--wait">Opening the board</div>}><Board key={mode} mode={mode} elements={mine} ready={raw} /></Suspense></div>}
      {view === 'draw' && phone && <div className="paper"><Brief step={step} setStep={setStep} left={left} paper /><p className="paper__note">Drawing needs a bigger screen. On a phone, draw on paper and check it here.</p><button type="button" className="btn btn--main btn--wide" onClick={() => setView('compare')}>I drew it. Show the answer</button></div>}
      {view === 'compare' && <Compare mode={mode} mine={mine} phone={phone} onFix={() => setView('draw')} />}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
