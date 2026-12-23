// Colours come from the app: frontend/src/index.css and design/tokens.css (dark theme).
export const C = {
  bg: '#070908', s1: '#0F1311', s2: '#151A17', s3: '#1B231F', line: 'rgba(255,255,255,.08)', line2: 'rgba(255,255,255,.16)',
  t1: '#F4F6F5', t2: '#A8B2AC', t3: '#919B95', accent: '#00F59B', live: '#5fe0a6', compare: '#38BDF8',
  l: '#10B981', r: '#F43F5E',
}
export const F = { display: 'Display, sans-serif', text: 'Text, sans-serif', code: 'Code, monospace' }
export const STAGE = 'radial-gradient(120% 90% at 50% 0%, #1c2622 0%, #111815 55%, #0c110f 100%)'

export const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Smooth motion. The browser snaps letters, boxes and edges to whole pixels, and in a slow move that looks like shaking.
 * A turn far too small to see (half a pixel over the whole film) switches the snapping off. Everything that moves needs it.
 */
export const FREE = 'rotate(0.035deg)'
/** The place of something that moves: never left/top, those are whole pixels. */
export const put = (x: number, y: number) => ({ left: 0, top: 0, transform: `translate(${x}px, ${y}px) ${FREE}`, transformOrigin: '0 0' })
