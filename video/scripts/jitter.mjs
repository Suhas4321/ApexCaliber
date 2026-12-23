// node scripts/jitter.mjs film.mp4 from to  -> how smoothly the picture moves between these seconds.
// Many small patches are followed from frame to frame. In a clean zoom they all follow one simple rule (move + scale).
// "off" = how far patches stray from that rule, "jerk" = how much the move itself changes from frame to frame. In film pixels (1920 wide).
import { spawnSync } from 'node:child_process'
const [f, a, b] = process.argv.slice(2), W = Number(process.env.WIDE ?? 1280), H = W * 9 / 16, P = 20, R = 7
const raw = spawnSync('ffmpeg', ['-v', 'error', '-ss', a, '-t', String(b - a), '-i', f, '-vf', `scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 }).stdout
const N = Math.floor(raw.length / (W * H)), px = (n, x, y) => raw[n * W * H + y * W + x]
const ssd = (n, x, y, dx, dy) => { let s = 0; for (let j = -P; j < P; j += 1) for (let i = -P; i < P; i += 1) { const d = px(n, x + i, y + j) - px(n + 1, x + i + dx, y + j + dy); s += d * d } return s }
const sub = (l, m, r) => { const d = l - 2 * m + r; return d > 0 ? (l - r) / (2 * d) : 0 }
const med = (v) => [...v].sort((x, y) => x - y)[v.length >> 1]
const rows = []
for (let n = 0; n < N - 1; n++) {
  const pts = []
  for (let y = 140; y < H - 90; y += 46) for (let x = 130; x < W - 130; x += 58) {
    let gx = 0, gy = 0; for (let j = -P; j < P; j += 2) for (let i = -P; i < P; i += 2) { gx += Math.abs(px(n, x + i + 1, y + j) - px(n, x + i - 1, y + j)); gy += Math.abs(px(n, x + i, y + j + 1) - px(n, x + i, y + j - 1)) }
    if (Math.min(gx, gy) < 2600) continue
    let best = Infinity, bx = 0, by = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const s = ssd(n, x, y, dx, dy); if (s < best) { best = s; bx = dx; by = dy } }
    if (Math.abs(bx) === R || Math.abs(by) === R) continue
    pts.push({ x: x - W / 2, y: y - H / 2, dx: bx + sub(ssd(n, x, y, bx - 1, by), best, ssd(n, x, y, bx + 1, by)), dy: by + sub(ssd(n, x, y, bx, by - 1), best, ssd(n, x, y, bx, by + 1)) })
  }
  if (pts.length < 6) { rows.push(null); continue }
  // One move and one scale for all, the strays thrown out once.
  const fit = (p) => { const m = (k) => p.reduce((s, q) => s + q[k], 0) / p.length, mx = m('x'), my = m('y'), mdx = m('dx'), mdy = m('dy'); let u = 0, v = 0; for (const q of p) { u += (q.x - mx) * (q.dx - mdx) + (q.y - my) * (q.dy - mdy); v += (q.x - mx) ** 2 + (q.y - my) ** 2 } const s = u / v; return { s, tx: mdx - s * mx, ty: mdy - s * my } }
  const err = (q, r) => Math.hypot(q.dx - r.tx - r.s * q.x, q.dy - r.ty - r.s * q.y)
  let r = fit(pts); const lim = Math.max(0.3, 3 * med(pts.map((q) => err(q, r)))), keep = pts.filter((q) => err(q, r) < lim); if (keep.length > 5) r = fit(keep)
  rows.push({ ...r, off: Math.sqrt(keep.reduce((s, q) => s + err(q, r) ** 2, 0) / keep.length), n: keep.length })
}
if (process.env.EACH) rows.forEach((r, n) => console.log(n, r ? `move ${(r.tx * 1920 / W).toFixed(2)} ${(r.ty * 1920 / W).toFixed(2)}  scale ${(r.s * 1000).toFixed(2)}  off ${(r.off * 1920 / W).toFixed(2)}  patches ${r.n}` : '-'))
const ok = rows.filter(Boolean), k = 1920 / W, jerk = []
for (let n = 1; n < rows.length - 1; n++) if (rows[n - 1] && rows[n] && rows[n + 1]) jerk.push(Math.hypot(rows[n].tx - (rows[n - 1].tx + rows[n + 1].tx) / 2, rows[n].ty - (rows[n - 1].ty + rows[n + 1].ty) / 2))
const rms = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / (v.length || 1)) * k
console.log(`${f} ${a}-${b}s  frames ${N}  off ${rms(ok.map((r) => r.off)).toFixed(3)}  jerk ${rms(jerk).toFixed(3)}  speed ${(med(ok.map((r) => Math.hypot(r.tx, r.ty))) * k).toFixed(2)}  patches ${med(ok.map((r) => r.n))}`)
