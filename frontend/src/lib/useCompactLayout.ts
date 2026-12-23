import { useSyncExternalStore } from 'react'

const compactQuery = '(max-width: 760px)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia(compactQuery)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** True on a phone-width screen, where side-by-side panes don't fit. */
export function useCompactLayout(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(compactQuery).matches, () => false)
}
