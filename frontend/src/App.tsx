import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { AppSidebar } from './components/StudyNavigation'
import AsyncScrollRestoration from './components/AsyncScrollRestoration'
import AppHeader from './components/AppHeader'
import CommandPalette from './components/CommandPalette'
import CornerClock from './components/CornerClock'
import StudyTracker from './components/StudyTracker'
import ErrorBoundary from './components/ErrorBoundary'
import { useTheme } from './components/effects'
import { getCitadel } from './lib/citadels'
import { GrimoireProvider } from './lib/grimoire'
import { useAuth } from './lib/auth'
import { signInPath } from './lib/authNavigation'
import { isBoardPath, isLessonPath, isSystemDesignPath, trackFromPath } from './lib/routes'
import './design/tokens.css'
import './pages/StudyPages.css'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const RAIL_KEY = 'apex-sidebar-rail'

/**
 * App shell (UI-2 step 4; decision #11, inset layout). The sidebar sits on the page ground; pages render
 * in a raised panel whose header holds the toggle, breadcrumb and account. Lessons (and the older System
 * Design topics) get the room: they hide the sidebar until you reach the left edge.
 */
function AppShell() {
  const { pathname, search, hash } = useLocation()
  const auth = useAuth()
  const [mode] = useTheme()
  const rootRef = useRef<HTMLDivElement>(null)
  const lesson = isLessonPath(pathname)
  const roomy = lesson
  // Lessons hide the sidebar completely; it slides over the page when you touch the left edge,
  // press the header toggle or Ctrl+B, and goes away when you leave it or press Escape.
  const [peek, setPeek] = useState(false)
  const [peekPath, setPeekPath] = useState(pathname)
  if (peekPath !== pathname) { setPeekPath(pathname); setPeek(false) }
  const saved = () => { try { return localStorage.getItem(RAIL_KEY) === 'true' } catch { return false } }
  const [rail, setRail] = useState(() => roomy || saved())
  // Clicks fold the sidebar smoothly; the keyboard shortcut and page changes are instant.
  const [animate, setAnimate] = useState(false)
  // Adjusted during render when the route kind changes (React's alternative to an effect).
  const [wasRoomy, setWasRoomy] = useState(roomy)
  if (wasRoomy !== roomy) {
    setWasRoomy(roomy)
    setRail(roomy || saved())
    setAnimate(false)
  }
  const toggleRail = useCallback((smooth: boolean) => {
    setAnimate(smooth)
    setRail((r) => {
      // Only the ordinary pages remember the choice; lessons always start on the rail.
      if (!roomy) { try { localStorage.setItem(RAIL_KEY, String(!r)) } catch { /* storage blocked */ } }
      return !r
    })
  }, [roomy])

  // ⌘B / Ctrl+B toggles the sidebar. Instant: keyboard actions never animate.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'b' && (e.metaKey || e.ctrlKey) && !e.altKey) { e.preventDefault(); if (lesson) setPeek((p) => !p); else toggleRail(false) }
      if (e.key === 'Escape' && lesson) setPeek(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleRail, lesson])

  useEffect(() => {
    const names: Record<string, string> = { '/home': 'Home', '/curriculum': 'Table of contents', '/data-systems': 'Data Systems', '/progress': 'Progress', '/essentials': 'Interview essentials', '/practice': 'Practice', '/finder': 'Pattern finder', '/tracks/system-design': 'System Design', '/private/resume': 'Resume Grill', '/playground': 'Playground', '/sign-in': 'Sign in', '/sign-up': 'Create account', '/auth': 'Sign in' }
    const track = trackFromPath(pathname)
    const title = names[pathname] ?? (isBoardPath(pathname) ? 'Draw it yourself' : isSystemDesignPath(pathname) ? 'System Design' : isLessonPath(pathname) ? 'Lesson' : track ? getCitadel(track).shortName : pathname.startsWith('/practice/') ? 'Coding practice' : 'Learning workspace')
    document.title = `${title} · ApexCaliber`
  }, [pathname])

  if (auth.enabled && auth.loading) {
    return <div className="grid min-h-screen place-items-center bg-void text-muted" role="status">Loading your learning path…</div>
  }

  const isAuthRoute = pathname === '/sign-in' || pathname === '/sign-up' || pathname === '/auth' || pathname === '/auth/callback'
  if (auth.enabled && !auth.session && !isAuthRoute) {
    return <Navigate to={signInPath(`${pathname}${search}${hash}`)} replace />
  }

  const page = (
    <ErrorBoundary key={pathname} fallbackTitle="Workspace encountered an unexpected error">
      <Outlet />
      {/* B-2: new pages open at the top (or at #hash); Back/Forward return to where you were. */}
      <ScrollRestoration />
      <AsyncScrollRestoration />
    </ErrorBoundary>
  )
  const skip = <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-panel focus:px-4 focus:py-2 focus:text-chalk focus:shadow-xl">Skip to main content</a>

  // Full-screen IDE routes and auth pages keep their own layout.
  if (pathname.startsWith('/practice/') || isBoardPath(pathname)) {
    // The practice workspace is full screen but on the design system (UI-4b), so overlays portal into [data-ds].
    return (
      <MotionConfig reducedMotion="user">
        <div ref={rootRef} data-ds data-mode={mode} className="h-dvh w-screen overflow-hidden" style={{ background: 'var(--ds-surface)', color: 'var(--ds-text)' }}>
          {skip}<CommandPalette /><main id="main-content" tabIndex={-1} className="h-full w-full overflow-hidden">{page}</main>
          {isBoardPath(pathname) && <StudyTracker />}
        </div>
      </MotionConfig>
    )
  }
  if (pathname === '/playground') {
    return <div className="h-screen w-screen overflow-hidden bg-void text-chalk">{skip}<CommandPalette /><main id="main-content" tabIndex={-1} className="h-full w-full overflow-hidden">{page}</main></div>
  }
  if (isAuthRoute) {
    return <div className="min-h-screen bg-void text-chalk">{skip}<main id="main-content" tabIndex={-1}>{page}</main></div>
  }

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} data-ds data-mode={mode} className="app-shell min-h-screen lg:flex">
        {skip}
        {lesson ? (peek ? (
          <aside className="ds-aside-peek no-print hidden lg:block fixed inset-y-0 left-0 z-50 w-[268px]" aria-label="Sidebar"
            onMouseLeave={() => setPeek(false)}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPeek(false) }}>
            <div className="ds-scroll-quiet h-full overflow-y-auto overflow-x-hidden">
              <AppSidebar rail={false} />
            </div>
          </aside>
        ) : (
          <div className="no-print hidden lg:block fixed inset-y-0 left-0 z-40 w-3" aria-hidden onMouseEnter={() => setPeek(true)} />
        )) : (
        <aside className="ds-aside no-print hidden lg:block sticky top-0 h-screen shrink-0" data-animate={animate} style={{ width: rail ? 64 : 268 }}>
          <div className="ds-scroll-quiet h-full overflow-y-auto overflow-x-hidden">
            <AppSidebar rail={rail} />
          </div>
          {/* Edge rail: click the sidebar's edge to collapse or expand (shadcn SidebarRail pattern). */}
          <button onClick={() => toggleRail(true)} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'} title={`${rail ? 'Expand' : 'Collapse'} sidebar (${isMac ? '⌘' : 'Ctrl+'}B)`}
            tabIndex={-1} className="ds-edge-rail absolute inset-y-0 -right-2 w-4 cursor-ew-resize" />
        </aside>
        )}

        <div className={`flex-1 min-w-0 lg:py-2 lg:pr-2 ${lesson ? 'lg:pl-2' : ''}`}>
          {/* Inset panel: owns the header, so every page has its context and actions at the top. */}
          <div className="min-h-screen lg:min-h-[calc(100vh-16px)] lg:rounded-[var(--ds-radius-l)] lg:border" style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)' }}>
            <AppHeader container={rootRef} rail={lesson ? !peek : rail} onRail={() => (lesson ? setPeek((p) => !p) : toggleRail(true))} />
            <CommandPalette />
            <main id="main-content" tabIndex={-1} className="min-w-0">{page}</main>
            <StudyTracker />
            <CornerClock />
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}

export default function App() {
  return (
    <GrimoireProvider>
      <AppShell />
    </GrimoireProvider>
  )
}
