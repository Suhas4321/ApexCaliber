/** The logic behind LiftSimulator: which floor is next, with two rules (sysdesign-m3-elevator). */
export type LiftRule = 'direction' | 'nearest'
export type LiftConfig = { floors?: number; start?: number; wanted?: number[] }
export interface Lift {
  floor: number
  up: boolean
  /** Wanted floor -> how many stops the lift had made when the button was pressed. */
  wanted: ReadonlyMap<number, number>
  stops: readonly number[]
  turns: number
}

export const newLift = (floor: number, wanted: number[]): Lift =>
  ({ floor, up: true, wanted: new Map(wanted.map((f) => [f, 0])), stops: [], turns: 0 })

export function call(lift: Lift, floor: number): Lift {
  if (floor === lift.floor || lift.wanted.has(floor)) return lift
  return { ...lift, wanted: new Map(lift.wanted).set(floor, lift.stops.length) }
}

export function nextFloor(lift: Lift, rule: LiftRule): number | null {
  const all = [...lift.wanted.keys()].sort((a, b) => a - b)
  if (!all.length) return null
  if (rule === 'nearest') return all.reduce((best, f) => (Math.abs(f - lift.floor) < Math.abs(best - lift.floor) ? f : best))
  const above = all.filter((f) => f > lift.floor), below = all.filter((f) => f < lift.floor)
  if (lift.up) return above.length ? above[0] : below[below.length - 1]
  return below.length ? below[below.length - 1] : above[0]
}

/** `busy` lower floors: after each stop, someone there presses a button again. */
export function goNext(lift: Lift, rule: LiftRule, busy = 0): Lift {
  const to = nextFloor(lift, rule)
  if (to === null) return lift
  const wanted = new Map(lift.wanted)
  wanted.delete(to)
  const up = to > lift.floor
  const next: Lift = { floor: to, up, wanted, stops: [...lift.stops, to], turns: lift.turns + (up === lift.up ? 0 : 1) }
  for (let i = 0; i < busy; i++) {
    const floor = ((next.stops.length + i) % busy) + 1
    if (floor !== to && !wanted.has(floor)) return call(next, floor)
  }
  return next
}

export const waited = (lift: Lift, floor: number) => lift.stops.length - (lift.wanted.get(floor) ?? lift.stops.length)
