import { useEffect, useState } from 'react'

/** One Storyset illustration per track (recoloured through --ds-ill-* tokens), loaded lazily as its own chunk. */
const ART = import.meta.glob<string>('../../assets/illustrations/tracks/*.svg', { query: '?raw', import: 'default' })

export function useTrackArt(id: string): string | null {
  const [svg, setSvg] = useState<string | null>(null)
  useEffect(() => {
    const load = ART[`../../assets/illustrations/tracks/${id}.svg`]
    if (!load) return
    let alive = true
    load().then((raw) => {
      if (alive) setSvg(raw)
    }, () => {})
    return () => {
      alive = false
    }
  }, [id])
  return svg
}
