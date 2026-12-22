// node scripts/scan.mjs file.mp4  ->  frames that jump away from both neighbours and back (broken frames)
import { spawnSync } from 'node:child_process'
const W = 160, H = 90, size = W * H
const { stdout } = spawnSync(process.env.FFMPEG ?? 'ffmpeg', ['-v', 'error', '-i', process.argv[2], '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 })
const n = stdout.length / size, f = (i) => stdout.subarray(i * size, (i + 1) * size)
const diff = (a, b) => { let s = 0; for (let i = 0; i < size; i++) s += Math.abs(a[i] - b[i]); return s / size }
const bad = []
// One or two broken frames in a row; around the loop too, so the first and last frames are checked as well.
const at = (i) => f((i + n) % n)
for (let i = 0; i < n; i++) for (const len of [1, 2]) {
  const p = diff(at(i - 1), at(i)), q = diff(at(i + len - 1), at(i + len)), r = diff(at(i - 1), at(i + len))
  if (Math.min(p, q) > 0.25 + r * 1.3) bad.push(`${i} (${(i / 60).toFixed(2)}s, ${len} frames, ${Math.min(p, q).toFixed(1)} vs ${r.toFixed(1)})`)
}
console.log(`${n} frames, ${bad.length} suspicious`, bad.slice(0, 40)); console.log('last to first frame difference:', diff(f(n - 1), f(0)).toFixed(3), ' normal step at start:', diff(f(0), f(1)).toFixed(3))
