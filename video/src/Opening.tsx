import { E } from './Everyday'
import { C, F, mix } from './theme'
import { INOUT, go } from './time'
import { at, linear } from './when'

/**
 * The first three seconds: a coding screen, the question on the left and the code on the right.
 * Last week: the full answer, all tests pass. Today: the lights go out, the code goes away line by line,
 * and only the lines you are given stay. One word is tried and taken back, then the caret just waits.
 */
export const TODAY = at('hook', 0) - 0.14
const CODE = ['class Solution:', '    def reverseList(self, head):', '        prev = None', '        cur = head', '        while cur:', '            nxt = cur.next', '            cur.next = prev', '            prev = cur', '            cur = nxt', '        return prev']
const X = 90, Y = 186, W = 1740, H = 826, SPLIT = 712, SIZE = 38, CH = SIZE * 0.6, ROW = 58, TOP = Y + 108, LEFT = X + SPLIT + 104
/** The waiting caret at the start of line 3, in film pixels. The next scene grows out of it. */
export const CARET = { x: LEFT + 8 * CH, y: TOP + 2 * ROW + 6, w: 5, h: 46 }
const TRY = 'prev', TYPE = TODAY + 0.66, DROP = TODAY + 1.0
const DAYS = ['Last week', '5 days ago', '3 days ago', 'Yesterday', 'Today']

export function Opening({ t, to }: { t: number; to: number }) {
  if (t > to) return null
  const night = go(t, TODAY - 0.04, 0.28, INOUT), c = (day: string, dark: string) => mix(day, dark, night), days = 4 * go(t, TODAY - 0.04, 0.6, INOUT)
  const run = 0.5, press = Math.sin(go(t, run, 0.26, linear) * Math.PI), ok = go(t, 0.86, 0.36), off = go(t, TODAY - 0.02, 0.2, linear)
  const left = 10 - 8 * go(t, TODAY + 0.02, 0.5, linear) // lines still there
  const tried = t < DROP ? Math.max(0, Math.min(4, Math.floor((t - TYPE) / 0.06))) : Math.max(0, 4 - Math.floor((t - DROP) / 0.05))
  const ink = c(E.ink, '#EEF3F0'), soft = c('#557064', '#93A79C'), rule = c('#D3E3DA', '#26342D'), word = c('#0B6FB8', '#5CC4FA'), fn = c('#8A5A12', '#F2CF7E')
  const paint = (s: string) => s.split(/(\bclass\b|\bdef\b|\bwhile\b|\breturn\b|\bNone\b|\bself\b|reverseList|Solution)/).map((p, i) => <span key={i} style={{ color: /^(class|def|while|return|None|self)$/.test(p) ? word : /^(reverseList|Solution)$/.test(p) ? fn : undefined }}>{p}</span>)
  const list = (nums: number[], y: number, strong: boolean) => nums.map((n, i) => (
    <div key={n} style={{ position: 'absolute', left: 48 + i * 124, top: y }}>
      <div style={{ width: 84, height: 74, borderRadius: 16, background: strong ? c('#1C6B49', '#1B4B37') : c('#E6F5EB', '#1B2923'), boxShadow: `inset 0 0 0 3px ${strong ? c('#0FA968', '#1F7A55') : c('#9CCDB2', '#38504A')}`, font: `800 42px/70px ${F.display}`, textAlign: 'center', color: strong ? '#fff' : ink }}>{n}</div>
      {i < 4 && <svg width={30} height={24} viewBox="0 0 30 24" style={{ position: 'absolute', left: 89, top: 25 }}><path d="M2 12H27M18 3L27 12L18 21" fill="none" stroke={strong ? c('#0FA968', '#2FA876') : c('#7E978A', '#6E857A')} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </div>
  ))
  const label = (s: string, y: number) => <div style={{ position: 'absolute', left: 48, top: y, font: `600 30px/1.2 ${F.text}`, color: soft }}>{s}</div>
  return (
    <div style={{ position: 'absolute', inset: 0, background: c(E.pale, '#0B120F'), overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: X, top: Y, width: W, height: H, borderRadius: 32, overflow: 'hidden', background: c('#FFFFFF', '#121B17'), boxShadow: `0 0 0 2px ${c('#CFE6D8', '#2C3B34')}, 0 50px 90px -40px rgba(10,40,28,.45)` }}>
        {/* The question */}
        <div style={{ position: 'absolute', left: 48, top: 38, height: 54, width: 196, overflow: 'hidden', borderRadius: 27, background: c('#DDF1E5', '#22302A') }}>
          <div style={{ transform: `translateY(${-54 * days}px)` }}>{DAYS.map((d) => <div key={d} style={{ height: 54, font: `600 29px/52px ${F.text}`, textAlign: 'center', color: c('#0C6B43', '#F6B93B') }}>{d}</div>)}</div>
        </div>
        <div style={{ position: 'absolute', left: 46, top: 124, font: `800 66px/1.1 ${F.display}`, letterSpacing: '-.035em', color: ink, whiteSpace: 'nowrap' }}>Reverse Linked List</div>
        <div style={{ position: 'absolute', left: 48, top: 218, width: 620, font: `500 34px/1.36 ${F.text}`, color: soft }}>Turn the whole list around and give back the new first item.</div>
        {label('Input', 366)}{list([1, 2, 3, 4, 5], 414, false)}
        {label('Output', 550)}{list([5, 4, 3, 2, 1], 598, true)}
        {/* The code */}
        <div style={{ position: 'absolute', left: SPLIT, top: 0, bottom: 0, right: 0, background: c('#FBFDFC', '#0B110E'), borderLeft: `2px solid ${rule}` }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 76, borderBottom: `2px solid ${rule}`, background: c('#F1F8F4', '#141E19') }}>
            <span style={{ position: 'absolute', left: 36, top: 17, font: `600 30px/40px ${F.text}`, color: ink }}>Python</span>
            <span style={{ position: 'absolute', right: 28, top: 12, height: 52, padding: '0 30px', borderRadius: 14, background: c('#0FA968', '#1D6A4B'), color: '#fff', font: `700 28px/50px ${F.text}`, transform: `scale(${1 - 0.09 * press})` }}>Run</span>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 100, borderTop: `2px solid ${rule}`, background: c('#F1F8F4', '#101814') }}>
            <div style={{ position: 'absolute', left: 36, top: 22, display: 'flex', alignItems: 'center', gap: 16, opacity: Math.min(1, ok * 2) * (1 - off), transform: `scale(${1.25 - 0.25 * ok})`, transformOrigin: '0 50%' }}>
              <svg width={54} height={54} viewBox="0 0 70 70"><circle cx={35} cy={35} r={35} fill="#0FA968" /><path d="M20 36L31 47L51 25" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - go(t, 0.94, 0.22)} /></svg>
              <span style={{ font: `700 38px/1 ${F.display}`, letterSpacing: '-.02em', color: '#0C8552' }}>All 7 tests passed</span>
            </div>
          </div>
        </div>
      </div>
      {/* Lines of code, on top so the caret's place is exact */}
      {CODE.map((s, i) => {
        const gone = Math.max(0, Math.min(1, i + 1 - left)), body = s.trimStart(), pad = s.length - body.length, n = i < 2 ? body.length : Math.ceil(body.length * (1 - gone))
        const here = i === 2 && gone >= 1 ? TRY.slice(0, tried) : body.slice(0, n), num = i < 3 || gone < 1
        return <div key={s} style={{ position: 'absolute', left: LEFT, top: TOP + i * ROW, font: `500 ${SIZE}px/${ROW}px ${F.code}`, whiteSpace: 'pre', color: ink }}><span style={{ position: 'absolute', right: '100%', marginRight: 30, color: c('#9DB3A7', '#4F6359'), opacity: num ? 1 : 0 }}>{i + 1}</span><span style={{ position: 'absolute', left: pad * CH }}>{paint(here)}</span></div>
      })}
      {t > TODAY + 0.5 && (Math.floor((t - TODAY - 0.5) * 2.2) % 2 === 0 || (t > TYPE - 0.05 && t < DROP + 0.45) || t > at('why') - 0.6) && <div style={{ position: 'absolute', left: CARET.x + tried * CH, top: CARET.y, width: CARET.w, height: CARET.h, borderRadius: 2, background: C.accent }} />}
    </div>
  )
}
