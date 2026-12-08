import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { StatsResponse } from '../api/types'

/** /api/stats, refreshed when the window regains focus. Null until the server answers (no fallback numbers). */
export function useServerStats() {
  const [stats, setStats] = useState<StatsResponse | null>(null)
  useEffect(() => {
    let active = true
    const load = () => { api.stats().then((s) => { if (active) setStats(s) }).catch(() => {}) }
    load()
    window.addEventListener('focus', load)
    return () => { active = false; window.removeEventListener('focus', load) }
  }, [])
  return stats
}
