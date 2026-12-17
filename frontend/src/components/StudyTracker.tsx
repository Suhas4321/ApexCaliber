/**
 * Background study tracker: counts active time per track (open DSA and DSA counts) and syncs it
 * for the /progress dashboard. Draws nothing; the corner clock is the visible, separate timer.
 */
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useStudyTimer } from '../lib/useStudyTimer'

export default function StudyTracker() {
  const { session } = useAuth()
  const { pathname } = useLocation()
  useStudyTimer(session?.user.id ?? null, pathname)
  return null
}
