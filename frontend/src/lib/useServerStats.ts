import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { StatsResponse } from '../api/types'

/** /api/stats with explicit error and retry state so views never stall on silent failures. */
export function useServerStatsState() {
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => {
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    let active = true
    const load = () => {
      api.stats().then(
        (s) => {
          if (active) {
            setStats(s)
            setError(null)
          }
        },
        (cause) => {
          if (active) {
            setError(cause instanceof Error ? cause.message : 'Could not load study stats')
          }
        },
      )
    }
    load()
    window.addEventListener('focus', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
    }
  }, [attempt])

  return { stats, error, loading: !stats && !error, retry }
}

/** /api/stats, refreshed when the window regains focus. Null until the server answers (no fallback numbers). */
export function useServerStats() {
  return useServerStatsState().stats
}
