/**
 * Page replacement for the PageFaultSimulator (OS M5). Frames keep fixed slots, so a new page
 * lands in the slot of the page it evicts and the table reads left to right.
 */
export type PAlgo = 'fifo' | 'lru' | 'opt'
export type PageFaultConfig = { refs: number[]; frames: number }
export type PStep = { page: number; hit: boolean; frames: (number | null)[]; evicted: number | null }

export function simulate(refs: number[], nFrames: number, algo: PAlgo): { steps: PStep[]; faults: number } {
  const frames: (number | null)[] = Array(nFrames).fill(null)
  const loaded: number[] = [] // when each slot was filled (FIFO)
  const used: number[] = [] // when each slot was last used (LRU)
  const steps: PStep[] = []
  let faults = 0
  refs.forEach((page, t) => {
    let slot = frames.indexOf(page)
    const hit = slot >= 0
    let evicted: number | null = null
    if (!hit) {
      faults++
      slot = frames.indexOf(null)
      if (slot < 0) slot = victim(frames as number[], algo, loaded, used, refs, t)
      evicted = frames[slot]
      frames[slot] = page
      loaded[slot] = t
    }
    used[slot] = t
    steps.push({ page, hit, frames: [...frames], evicted })
  })
  return { steps, faults }
}

function victim(frames: number[], algo: PAlgo, loaded: number[], used: number[], refs: number[], t: number) {
  const score = frames.map((p, i) => {
    if (algo === 'fifo') return -loaded[i] // oldest arrival goes
    if (algo === 'lru') return -used[i] // longest unused goes
    const next = refs.indexOf(p, t + 1) // Optimal: used furthest in the future (or never) goes
    return next < 0 ? Infinity : next
  })
  return score.indexOf(Math.max(...score))
}
