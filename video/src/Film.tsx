import { useEffect, useState } from 'react'
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig } from 'remotion'
import { Attention, FIRST_WORD } from './Attention'
import { Caption, Cursor, Laptop, Logo } from './Kit'
import { NEAR, type Place, SceneCode, grid } from './SceneCode'
import { Shop, wireEnd } from './Shop'
import { FULL, Name, Tracks, cardRect, mixRect } from './Tracks'
import { C, F, STAGE, lerp, mix } from './theme'
import { INOUT, OUT, go, hold } from './time'
import './parts.css'

export const LENGTH = 20.45

// The cuts of the film, in seconds.
const T = { push: 1.5, shrink: 5.9, click: 8.45, shop: 8.55, pan: 12.6, ai: 12.95, back: 16.85, logo: 17.3, fly: 19.6 }
const FAR: Place = { x: 249, y: 62, scale: 0.86 }
const linear = (n: number) => n

const Scrim = ({ v }: { v: number }) => <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 330, opacity: v, background: `linear-gradient(transparent, rgba(7,9,8,.94) 44%, ${C.bg})` }} />
const FIRST = 'See your code work.'

/** A fresh page needs a moment to draw its 3D parts and fonts; without this its first picture comes out half empty. */
function useWarmUp() {
  const [handle] = useState(() => delayRender('first drawing'))
  useEffect(() => {
    document.fonts.ready.then(() => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => continueRender(handle))), 900))
  }, [handle])
}

export function Film() {
  useWarmUp()
  const frame = useCurrentFrame()
  const t = frame / useVideoConfig().fps
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {t < T.click + 1 && <CodeAndTracks t={t} />}
      {t >= T.click && t < T.back && <ShopAndWords t={t} />}
      {t >= T.back && <End t={t} />}
    </AbsoluteFill>
  )
}

/** 0 to 9: code moves the bars, the picture shrinks into its track card, the other tracks arrive, one is clicked. */
function CodeAndTracks({ t }: { t: number }) {
  const push = go(t, T.push, 1.5, INOUT), shrink = go(t, T.shrink, 0.85, INOUT)
  const open = go(t, T.shop, 0.75, INOUT)
  const r = mixRect(FULL, cardRect(0), shrink)
  const move = go(t, T.click - 0.95, 0.85, INOUT)
  const show = Array.from({ length: 9 }, (_, i) => (i === 0 ? go(t, T.shrink + 0.55, 0.3) : go(t, T.shrink + 0.4 + ((i % 3) + Math.floor(i / 3)) * 0.085, 0.5)))
  const tracks = t >= T.shrink
  return (
    <>
      {tracks && <AbsoluteFill style={{ background: STAGE }}><Tracks show={show} open={open} hover={go(t, T.click - 0.35, 0.2)} /></AbsoluteFill>}
      <div style={{ opacity: 1 - go(open, 0, 0.5, linear) }}>
        <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 24 * go(shrink, 0, 0.4), overflow: 'hidden', background: mix(C.s1, '#131f19', shrink), opacity: go(push, 0.12, 0.6, linear), boxShadow: `inset 0 0 0 3px rgba(0,245,155,${go(shrink, 0.1, 0.4) * (1 - go(t, T.click - 0.65, 0.4))})`, border: `1.5px solid rgba(255,255,255,${0.16 * shrink})` }}>
          <div style={{ position: 'absolute', inset: 0, ...grid, opacity: 1 - shrink }} />
        </div>
        <SceneCode t={t} place={NEAR} push={push} shrink={shrink} />
        {tracks && <div style={{ position: 'absolute', left: cardRect(0).x, top: cardRect(0).y, height: cardRect(0).h }}><Name i={0} v={go(t, T.shrink + 0.74, 0.3)} /></div>}
      </div>
      <Scrim v={1 - go(t, T.shrink - 0.05, 0.3)} />
      <Caption v={1} out={go(t, T.shrink - 0.12, 0.22, linear)}>{FIRST}</Caption>
      <Caption v={go(t, T.shrink + 0.75, 0.55)} out={go(t, T.shop, 0.22, linear)} y={1018}>Every track in one place.</Caption>
      <Cursor v={hold(t, T.click - 1, T.shop + 0.12, 0.2)} x={lerp(1400, 1150, move)} y={lerp(1010, 238, move) - Math.sin(move * Math.PI) * -40} press={Math.sin(go(t, T.click - 0.1, 0.24, linear) * Math.PI)} ring={go(t, T.click, 0.45)} />
    </>
  )
}

/** 9 to 17: the System Design card opens, the shop grows, its wire runs on into the sentence. */
function ShopAndWords({ t }: { t: number }) {
  const open = go(t, T.shop, 0.75, INOUT), pan = go(t, T.pan, 0.95, INOUT)
  const r = mixRect(cardRect(1), FULL, open)
  const land = (at: number) => go(t, T.shop + at, 0.5)
  const on = { phone: land(0.7), server1: land(0.92), database: land(1.14), server2: land(1.6), cache: land(2.0), copy: land(2.4) }
  const zoom = 1 + 0.025 * go(t, T.shop + 0.75, 3.4, linear)
  const end = wireEnd('copy', 1)
  const wire = go(t, T.pan - 0.25, 0.9, INOUT), wireOut = go(t, T.ai + 0.4, 0.45, INOUT)
  const words = Array.from({ length: 6 }, (_, i) => go(t, T.ai + 0.12 + i * 0.1, 0.42))
  const lines = [0, 1, 2, 3, 4].map((i) => (i === 4 ? go(t, T.ai + 1.9, 0.55) : go(t, T.ai + 1.4 + (3 - i) * 0.1, 0.5)))
  const leave = go(t, T.back - 0.22, 0.2, linear)
  const x1 = end.x - 6, x2 = 1920 + FIRST_WORD.x
  if (t < T.shop) return null
  return (
    <>
      <div style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, overflow: 'hidden', borderRadius: 24 * (1 - open), border: `3px solid rgba(0,245,155,${1 - go(open, 0.3, 0.5, linear)})`, background: STAGE }} />
      <div style={{ position: 'absolute', inset: 0, width: 3840, clipPath: open < 1 ? `inset(${r.y}px ${3840 - r.x - r.w}px ${1080 - r.y - r.h}px ${r.x}px)` : undefined, transform: `translateX(${-1920 * pan}px)` }}>
        {pan < 1 && <div style={{ position: 'absolute', inset: 0, width: 1920, transform: `scale(${zoom})`, transformOrigin: '50% 45%' }}>
          <Shop on={on} ghosts={go(t, T.shop + 0.28, 0.5)} enter={open} pulse={go(t, T.shop + 2.9, 1.05, linear)} />
        </div>}
        {pan > 0 && <div style={{ position: 'absolute', left: 1920, top: 0, width: 1920, height: 1080 }}>
          <Attention words={words} ask={go(t, T.ai + 0.92, 0.35)} meanings={go(t, T.ai + 1.02, 0.45)} lines={lines} decide={go(t, T.ai + 2.35, 0.45)} />
        </div>}
        {wire > 0 && wireOut < 1 && <svg width={3840} height={1080} style={{ position: 'absolute', inset: 0 }}>
          <path d={`M${x1} ${end.y}H${x2 - 330}C${x2 - 90} ${end.y} ${x2} ${end.y + 50} ${x2} ${FIRST_WORD.y}`} fill="none" stroke={C.live} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray={`${wire - wireOut} 2`} strokeDashoffset={-wireOut} />
        </svg>}
      </div>
      <Caption v={go(t, T.shop + 0.85, 0.55)} out={go(t, T.pan - 0.1, 0.22, linear)}>Build a system, part by part.</Caption>
      <Caption v={go(t, T.ai + 0.6, 0.55)} out={leave}>See how AI reads a word.</Caption>
    </>
  )
}

/** 17 to 20: the sentence becomes a laptop screen, logo, line; then into the screen, where the film starts again. */
function End({ t }: { t: number }) {
  const back = go(t, T.back, 0.95, INOUT), fly = go(t, T.fly, LENGTH - T.fly, INOUT)
  const START: Place = { scale: 1.2, x: -31.2, y: -91.2 } // the laptop screen covers the frame exactly
  const mid: Place = { scale: START.scale * (FAR.scale / START.scale) ** back, x: 0, y: 0 }
  const f = (mid.scale - START.scale) / (FAR.scale - START.scale)
  mid.x = lerp(START.x, FAR.x, f); mid.y = lerp(START.y, FAR.y, f)
  const place: Place = { scale: lerp(mid.scale, NEAR.scale, fly), x: lerp(mid.x, NEAR.x, fly), y: lerp(mid.y, NEAR.y, fly) }
  const ai = 1 - go(t, T.back + 0.25, 0.4, linear)
  const leave = go(t, T.fly - 0.04, 0.2, linear), show = go(t, T.fly + 0.17, 0.26, linear)
  const screen = (
    <AbsoluteFill style={{ background: STAGE }}>
      {ai > 0 && <div style={{ position: 'absolute', left: 0, top: 50, width: 1920, height: 1080, transformOrigin: '0 0', transform: 'scale(.83333)', opacity: ai }}>
        <Attention words={[1, 1, 1, 1, 1, 1]} ask={1} meanings={1} lines={[1, 1, 1, 1, 1]} decide={1} />
      </div>}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - leave, transform: `scale(${1 + 0.12 * go(t, T.fly - 0.04, 0.4, INOUT)})` }}>
        <Logo size={118} pop={go(t, T.logo, 0.45)} draw={go(t, T.logo + 0.12, 0.6, INOUT)} name={go(t, T.logo + 0.3, 0.5)} />
        <div style={{ marginTop: 50, font: `700 80px/1.12 ${F.display}`, letterSpacing: '-.028em', color: C.t1, textAlign: 'center' }}>
          <Line v={go(t, T.logo + 0.42, 0.5)}>Don’t memorize the solution.</Line><Line v={go(t, T.logo + 0.72, 0.5)} color="#6fe3b4">Watch it work.</Line>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(75% 70% at 50% 42%, #16201b, ${C.bg})`, opacity: 1 - fly }} />
      {show > 0 ? <SceneCode t={-1} place={place} push={0} shrink={0} show={show} under={screen} /> : <Laptop {...place}>{screen}</Laptop>}
      <Scrim v={go(fly, 0.3, 0.6, linear)} />
      <Caption v={go(t, LENGTH - 0.52, 0.5, OUT)}>{FIRST}</Caption>
    </>
  )
}
const Line = ({ v, color, children }: { v: number; color?: string; children: string }) => (
  <div style={{ overflow: 'hidden', padding: '0 12px 14px', marginBottom: -14, opacity: v > 0 ? 1 : 0 }}><div style={{ color, transform: `translateY(${(1 - v) * 115}%)` }}>{children}</div></div>
)
