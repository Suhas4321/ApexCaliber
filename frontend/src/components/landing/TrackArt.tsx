import type { ReactNode } from 'react'
/* Nine small 3D objects for the track cards, one drawing style: dark blocks, one part lit in green.
   Everything is placed on a 3D grid (x right-down, y left-down, z up) and flattened by at(). 1 unit = 20 px. */
const U = 20
type P3 = [number, number, number]
const at = ([x, y, z]: P3): [number, number] => [(x - y) * 0.866 * U, ((x + y) * 0.5 - z) * U]
const pts = (...p: P3[]) => p.map((q) => at(q).map((n) => n.toFixed(1)).join(',')).join(' ')
const TONE = { dark: ['#3A4943', '#25302B', '#19211D'], deep: ['#25302B', '#1B2420', '#141A17'], light: ['#F1F6F3', '#BCCAC3', '#93A59C'], green: ['#00F59B', '#00B977', '#04794F'] } as const
type Tone = keyof typeof TONE
const Face = ({ p, c }: { p: P3[]; c: string }) => <polygon points={pts(...p)} fill={c} stroke={c} strokeWidth="1.6" strokeLinejoin="round" />
function Box({ x, y, z = 0, w, d, h, t = 'dark', children }: { x: number; y: number; z?: number; w: number; d: number; h: number; t?: Tone; children?: ReactNode }) {
  const [a, b, c] = TONE[t], X = x + w, Y = y + d, Z = z + h
  return <g><Face c={b} p={[[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]]} /><Face c={c} p={[[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]]} /><Face c={a} p={[[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]]} />{children}</g>
}
function Disc({ x, y, z = 0, r, h, t = 'dark' }: { x: number; y: number; z?: number; r: number; h: number; t?: Tone }) {
  const [a, b, c] = TONE[t], [cx, top] = at([x, y, z + h]), low = top + h * U, rx = r * U * 1.225, ry = rx * 0.577, id = `lp-art-${t}`
  return <g><defs><linearGradient id={id}><stop stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient></defs><path d={`M${cx - rx} ${top}V${low}A${rx} ${ry} 0 0 0 ${cx + rx} ${low}V${top}Z`} fill={`url(#${id})`} /><ellipse cx={cx} cy={top} rx={rx} ry={ry} fill={a} /></g>
}
const Way = ({ p, on, w = 3 }: { p: P3[]; on?: boolean; w?: number }) => <polyline points={pts(...p)} fill="none" stroke={on ? '#00F59B' : '#5F736A'} strokeWidth={on ? w + 1 : w} strokeLinejoin="round" strokeLinecap="round" />
const Dot = ({ p, r = 3, c = '#00F59B' }: { p: P3; r?: number; c?: string }) => { const [x, y] = at(p); return <circle cx={x} cy={y} r={r} fill={c} /> }
const Svg = ({ box, children }: { box: string; children: ReactNode }) => <svg viewBox={box} className="lp-art" aria-hidden>{children}</svg>

/* DSA: a tree, and the short path a search takes through it. */
function Tree() {
  const N: [number, number, boolean][] = [[0, 0, true], [0, 3.6, false], [3.6, 0, true], [0, 7.2, false], [2.1, 5.1, false], [5.1, 2.1, true], [7.2, 0, false]]
  const E: [number, number, boolean][] = [[0, 1, false], [1, 3, false], [1, 4, false], [2, 6, false], [0, 2, true], [2, 5, true]]
  return <Svg box="-150 -34 300 150">{E.map(([a, b, on], i) => <Way key={i} on={on} p={[[N[a][0], N[a][1], 0.2], [N[b][0], N[b][1], 0.2]]} />)}{N.map(([x, y, on], i) => <Disc key={i} x={x} y={y} r={0.92} h={on ? 1 : 0.55} t={on ? 'green' : 'dark'} />)}</Svg>
}
/* Python: its real logo, standing up as a solid object. */
const PY = ['M9.86 2A2.86 2.86 0 0 0 7 4.86v1.68h4.29c.39 0 .71.57.71.96H4.86A2.86 2.86 0 0 0 2 10.36v3.781a2.86 2.86 0 0 0 2.86 2.86h1.18v-2.68a2.85 2.85 0 0 1 2.85-2.86h5.25c1.58 0 2.86-1.271 2.86-2.851V4.86A2.86 2.86 0 0 0 14.14 2zm-.72 1.61c.4 0 .72.12.72.71s-.32.891-.72.891c-.39 0-.71-.3-.71-.89s.32-.711.71-.711z', 'M17.959 7v2.68a2.85 2.85 0 0 1-2.85 2.859H9.86A2.85 2.85 0 0 0 7 15.389v3.75a2.86 2.86 0 0 0 2.86 2.86h4.28A2.86 2.86 0 0 0 17 19.14v-1.68h-4.291c-.39 0-.709-.57-.709-.96h7.14A2.86 2.86 0 0 0 22 13.64V9.86A2.86 2.86 0 0 0 19.14 7zM8.32 11.513l-.004.004c.012-.002.025-.001.038-.004zm6.54 7.276c.39 0 .71.3.71.89a.71.71 0 0 1-.71.71c-.4 0-.72-.12-.72-.71s.32-.89.72-.89z']
const Python = () => <Svg box="-86 -84 172 172">{Array.from({ length: 13 }, (_, i) => 12 - i).map((k) => <g key={k} transform={`translate(${k * 0.87 - 5} ${k * 0.5 - 3}) scale(6.7) translate(-12 -12)`}><path d={PY[0]} fill={k ? '#23506F' : '#4B8BBE'} /><path d={PY[1]} fill={k ? '#B8901B' : '#FFD84A'} /></g>)}</Svg>
/* Databases: rows kept in layers, one layer being read. */
const Data = () => <Svg box="-92 -152 184 236"><Disc x={0} y={0} z={0} r={3} h={1.35} /><g className="lp-art-lift"><Disc x={0} y={0} z={2} r={3} h={1.35} t="green" /></g><Disc x={0} y={0} z={4} r={3} h={1.35} />{[-1.4, 0, 1.4].map((k) => <Way key={k} w={2.4} p={[[k, -1.7 + Math.abs(k) * 0.35, 5.35], [k, 1.7 - Math.abs(k) * 0.35, 5.35]]} />)}</Svg>
/* Operating systems: a processor, with one core at work. */
const Chip = () => <Svg box="-134 -30 268 178">{[0.7, 2.1, 3.5, 4.9, 6.3].flatMap((k) => [<Box key={`a${k}`} x={k - 0.28} y={-0.8} w={0.56} d={0.9} h={0.3} t="light" />, <Box key={`b${k}`} x={-0.8} y={k - 0.28} w={0.9} d={0.56} h={0.3} t="light" />])}
  {[0.7, 2.1, 3.5, 4.9, 6.3].flatMap((k) => [<Box key={`c${k}`} x={k - 0.28} y={6.9} w={0.56} d={0.9} h={0.3} t="light" />, <Box key={`d${k}`} x={6.9} y={k - 0.28} w={0.9} d={0.56} h={0.3} t="light" />])}<Box x={0} y={0} w={7} d={7} h={0.9} t="deep" />
  <Box x={1} y={1} z={0.9} w={2.3} d={2.3} h={0.5} /><Box x={3.7} y={1} z={0.9} w={2.3} d={2.3} h={0.5} /><Box x={1} y={3.7} z={0.9} w={2.3} d={2.3} h={0.5} /><g className="lp-art-lift"><Box x={3.7} y={3.7} z={0.9} w={2.3} d={2.3} h={0.8} t="green" /></g></Svg>
const Laptop = ({ x, y }: { x: number; y: number }) => <g><Box x={x} y={y} w={0.22} d={2.5} h={1.8} t="light" /><Box x={x + 0.22} y={y} w={1.7} d={2.5} h={0.2} t="light" /><Face c="#25302B" p={[[x + 0.23, y + 0.2, 0.4], [x + 0.23, y + 2.3, 0.4], [x + 0.23, y + 2.3, 1.62], [x + 0.23, y + 0.2, 1.62]]} /></g>
/* Networking: two computers and a server, packets on the wire. */
const Wires = () => <Svg box="-142 -40 284 176"><Way p={[[4, 4, 0], [4, 0.6, 0]]} /><Way on p={[[0.8, 4, 0], [4, 4, 0], [7.6, 4, 0]]} /><Way p={[[4, 4, 0], [4, 7.4, 0]]} />
  <Box x={-1.6} y={3.1} w={1.9} d={1.9} h={3.2} /><Dot p={[0.35, 3.6, 2.5]} r={2.4} /><Dot p={[0.35, 3.6, 1.9]} r={2.4} /><Laptop x={3.2} y={-2.2} /><Box x={1.7} y={3.72} z={0.1} w={0.56} d={0.56} h={0.56} t="green" /><Disc x={4} y={4} r={1.15} h={0.8} t="green" /><Box x={5.9} y={3.72} z={0.1} w={0.56} d={0.56} h={0.56} t="green" /><Laptop x={7.4} y={2.8} /><Laptop x={3.2} y={7.2} /></Svg>
/* Backend: the machine behind the screen. A request goes in, an answer comes out. */
const Server = () => { const F = (z: number, on?: boolean) => <g key={z} className={on ? 'lp-art-lift' : undefined}><Box x={0} y={0} z={z} w={5} d={5} h={1.35} t={on ? 'green' : 'dark'} />{[0.6, 1.25, 1.9].map((k) => <Dot key={k} p={[k, 5, z + 0.68]} r={2.7} c={on ? '#06130D' : '#00F59B'} />)}<Way w={2.6} p={[[3, 5, z + 0.68], [4.5, 5, z + 0.68]]} /></g>
  const [x, y] = at([2.5, 2.5, 6.05]); return <Svg box="-100 -128 200 236">{F(0)}{F(1.55, true)}{F(3.1)}<Box x={0} y={0} z={4.65} w={5} d={5} h={1.35} t="light" /><text transform={`matrix(.866 .5 -.866 .5 ${x} ${y})`} textAnchor="middle" y="17" fontFamily="JetBrains Mono, monospace" fontWeight="600" fontSize="58" fill="#10261C">{'{ }'}</text></Svg> }
/* Infrastructure: apps packed in containers, stacked and ready to ship. */
const Crate = ({ x, y, z = 0, t }: { x: number; y: number; z?: number; t?: Tone }) => <g><Box x={x} y={y} z={z} w={6} d={2.5} h={2.3} t={t} />{Array.from({ length: 9 }, (_, i) => x + 0.6 + i * 0.6).map((k) => <polyline key={k} points={pts([k, y + 2.5, z + 0.3], [k, y + 2.5, z + 2])} stroke={t === 'green' ? '#04794F' : '#141A17'} strokeWidth="2.6" strokeLinecap="round" />)}<polyline points={pts([x + 6, y + 1.25, z + 0.3], [x + 6, y + 1.25, z + 2])} stroke={t === 'green' ? '#00B977' : '#3A4943'} strokeWidth="2.4" /></g>
const Crates = () => <Svg box="-112 -94 226 216"><Crate x={0} y={0} /><Crate x={0} y={2.9} /><g className="lp-art-lift"><Crate x={0.2} y={1.5} z={2.7} t="green" /></g></Svg>
/* GenAI: layers of a neural network, one path lit. */
const Layers = () => { const Z = [0, 2.6, 5.2], hot: [number, number][] = [[3.6, 2.2], [2.2, 3.6], [3.6, 3.6]], G = [0.8, 2.2, 3.6]
  return <Svg box="-92 -124 184 218">{Z.map((z, i) => <g key={z}>{i > 0 && G.flatMap((x) => G.map((y) => <Way key={`${x}${y}`} w={1.2} p={[[hot[i - 1][0], hot[i - 1][1], Z[i - 1] + 0.3], [x, y, z]]} />))}{i > 0 && <Way on w={2.6} p={[[...hot[i - 1], Z[i - 1] + 0.3] as P3, [...hot[i], z] as P3]} />}<g opacity=".93"><Box x={0} y={0} z={z} w={4.4} d={4.4} h={0.3} /></g>{G.flatMap((x) => G.map((y) => { const on = hot[i][0] === x && hot[i][1] === y, [cx, cy] = at([x, y, z + 0.3]); return <ellipse key={`${x}${y}`} cx={cx} cy={cy} rx={on ? 9 : 6} ry={on ? 5.2 : 3.5} fill={on ? '#00F59B' : '#93A59C'} /> }))}</g>)}</Svg> }
/* System design: small parts on one board, joined into a working whole. */
const City = () => <Svg box="-152 -48 304 214"><Box x={0} y={0} z={-0.5} w={8.5} d={8.5} h={0.5} t="deep" /><Way p={[[1.6, 4.2, 0], [4, 4.2, 0], [4, 1.4, 0], [6.5, 1.4, 0]]} /><Way p={[[4, 4.2, 0], [4, 7, 0], [6.5, 7, 0]]} /><Way on p={[[1.6, 4.2, 0], [6.5, 4.2, 0]]} />
  <Box x={5.5} y={0.5} w={1.9} d={1.7} h={1.5} /><Box x={0.7} y={3.3} w={1.8} d={1.8} h={1.1} t="light" /><g className="lp-art-lift"><Box x={3.2} y={3.4} w={1.6} d={1.6} h={3} t="green" /></g><Box x={5.5} y={3.35} w={1.9} d={1.7} h={1.5} /><Dot p={[6, 5.05, 0.95]} /><Dot p={[6.5, 5.05, 0.95]} /><Disc x={1.7} y={7} r={0.95} h={0.5} t="light" /><Disc x={1.7} y={7} z={0.7} r={0.95} h={0.5} t="light" /><Way p={[[2.8, 7, 0], [4, 7, 0]]} /><Box x={5.5} y={6.2} w={1.9} d={1.7} h={1.5} /></Svg>

const ART: Record<string, ReactNode> = { dsa: <Tree />, python: <Python />, databases: <Data />, os: <Chip />, networking: <Wires />, backend: <Server />, infra: <Crates />, genai: <Layers />, 'system-design': <City /> }
export default function TrackArt({ id }: { id: string }) {
  return ART[id]
}
