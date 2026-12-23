import voice from './data/demo-voice.json'
type Line = { id: string; at: number; len: number; pauses: number[] }
const lines = voice as Line[]
/** Seconds of the film at which a voice line starts, or its words after the k-th pause (scripts/voice.mjs writes both). */
export const at = (id: string, k?: number) => { const l = lines.find((x) => x.id === id)!; return l.at + (k === undefined ? 0 : l.pauses[k]) }
export const linear = (n: number) => n
