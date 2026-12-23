import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api/client'
import type { BoardSaveBody, DesignBoard, Scene } from '../api/boardTypes'
import { addPending, hasDrawing, readClock, readDevice, sameScene, startWith, stepClock, type DeviceCopy, type Mine, type StepClock } from './boardSave'

const SAVE_AFTER_MS = 1_000
const RETRY_MS = 10_000

export type SaveState = 'idle' | 'saving' | 'saved' | 'device' | 'too-big' | 'nowhere'

/** One design question with the learner's own drawing, saved on this device and on the server. */
export function useBoard(id: string, userId: string) {
  // "pf_" keys are removed on sign-out (lib/auth.tsx).
  const key = `pf_board:${userId}:${id}`
  const [board, setBoard] = useState<DesignBoard | null>(null)
  const [error, setError] = useState('')
  const [mine, setMine] = useState<Mine | null>(null)
  const [state, setState] = useState<SaveState>('idle')
  /** Counts up when another tab changed the drawing, so the board opens again with it. */
  const [epoch, setEpoch] = useState(0)

  const now = useRef<Mine | null>(null)
  const pending = useRef<BoardSaveBody | null>(null)
  const sending = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((next: Mine) => { now.current = next; setMine(next) }, [])

  const keep = useCallback(() => {
    if (!now.current) return true
    const copy: DeviceCopy = { ...now.current, at: Date.now(), pending: pending.current }
    try { localStorage.setItem(key, JSON.stringify(copy)); return true } catch { return false }
  }, [key])

  const send = useCallback(async function send() {
    window.clearTimeout(timer.current)
    if (sending.current || !pending.current) return
    const body = pending.current
    pending.current = null
    sending.current = true
    let wait = 0
    try {
      await api.saveBoard(id, body)
      keep()
      if (!pending.current) setState('saved')
    } catch (e) {
      pending.current = addPending(body, pending.current ?? {})
      const refused = e instanceof ApiError && e.status >= 400 && e.status < 500
      setState(!keep() ? 'nowhere' : e instanceof ApiError && e.status === 413 ? 'too-big' : 'device')
      if (refused) return // the same drawing would be refused again; the next change tries again
      wait = RETRY_MS
    } finally {
      sending.current = false
    }
    if (pending.current) timer.current = window.setTimeout(() => void send(), wait)
  }, [id, keep])

  const change = useCallback((next: Partial<Mine>, body: BoardSaveBody, soon = SAVE_AFTER_MS) => {
    if (!now.current) return
    show({ ...now.current, ...next })
    pending.current = addPending(pending.current, body)
    keep()
    setState('saving')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void send(), soon)
  }, [keep, send, show])

  useEffect(() => {
    let on = true
    api.board(id).then((b) => {
      if (!on) return
      const start = startWith(b.saved, readDevice(localStorage.getItem(key)))
      pending.current = start.pending
      show(start.mine)
      setBoard(b)
      setError('')
      if (start.pending) void send()
    }).catch((e: Error) => { if (on) setError(e.message) })
    return () => { on = false }
  }, [id, key, send, show])

  useEffect(() => {
    const flush = () => void send()
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    const onStorage = (e: StorageEvent) => {
      const other = e.key === key && !pending.current && !sending.current ? readDevice(e.newValue) : null
      if (!other || !now.current) return
      const redraw = !sameScene(other.scene, now.current.scene)
      show({ scene: other.scene, first: other.first, points: other.points, opened: other.opened })
      if (redraw) setEpoch((n) => n + 1)
    }
    window.addEventListener('online', flush)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('online', flush)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [key, send, show])

  const draw = useCallback((scene: Scene) => change({ scene }, { scene }), [change])
  const tick = useCallback((points: number[]) => change({ points }, { points }), [change])
  /** The answer opens. The first time there is a drawing, that drawing is kept for good. */
  const open = useCallback(() => {
    const m = now.current
    if (!m) return
    const first = !m.first && hasDrawing(m.scene) ? m.scene! : undefined
    if (m.opened && !first) return
    change({ opened: true, ...(first ? { first } : {}) }, { answered: true, ...(first ? { first_scene: first } : {}) }, 0)
  }, [change])

  return { board, error, mine, state, epoch, draw, tick, open }
}

/** Counts down the current step while the page is open. A refresh goes on where it was. It never stops you. */
export function useStepClock(id: string, userId: string, running: boolean): [StepClock, (step: number) => void] {
  const key = `pf_board_clock:${userId}:${id}`
  const [clock, setClock] = useState(() => readClock(localStorage.getItem(key)))
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(clock)) } catch { /* storage full: the clock still runs */ } }, [clock, key])
  useEffect(() => {
    if (!running) return
    let last = Date.now()
    const t = window.setInterval(() => {
      const at = Date.now()
      const gone = at - last
      last = at
      setClock((c) => (c.leftMs ? { ...c, leftMs: Math.max(0, c.leftMs - gone) } : c))
    }, 1000)
    return () => window.clearInterval(t)
  }, [running])
  return [clock, (step) => setClock(stepClock(step))]
}
