/**
 * Header of the inset content panel (UI-2 step 4; decisions #11 and #12): sidebar toggle or drawer,
 * breadcrumb, search, streak, local backup, theme, and the account avatar with its hover card.
 */
import { BarChart3, ChevronRight, Flame, Moon, PanelLeft, Search, Sun, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api/client'
import type { StatsResponse } from '../api/types'
import { useAuth } from '../lib/auth'
import { citadelForWorld, getCitadel } from '../lib/citadels'
import { computeRankSummary } from '../lib/progression'
import { isLessonPath, isSystemDesignPath, trackFromPath } from '../lib/routes'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import { useTheme } from './effects'
import { openCommandPalette } from './CommandPalette'
import MoreMenu from './MoreMenu'
import SignOutButton from './SignOutButton'
import { NavigationDrawer } from './StudyNavigation'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const iconBtn = 'ds-btn ds-btn--ghost ds-btn--s !px-2'

type Crumb = { label: string; to?: string }

function crumbsFor(pathname: string, state: unknown): Crumb[] {
  const crumbs: Crumb[] = [{ label: 'Home', to: '/home' }]
  if (pathname === '/home') return [{ label: 'Home' }]
  const world = /^\/world\/(\d+)/.exec(pathname)
  const track = trackFromPath(pathname)
  const isLesson = isLessonPath(pathname)

  if (isSystemDesignPath(pathname)) crumbs.push({ label: 'System Design' })
  else if (track && pathname.endsWith('/lessons')) crumbs.push({ label: getCitadel(track).shortName, to: `/tracks/${track}` }, { label: 'Lessons' })
  else if (track && !isLesson) crumbs.push({ label: getCitadel(track).shortName })
  else if (world) {
    const cit = citadelForWorld(Number(world[1]))
    const name = (state as { world?: { name?: string } } | null)?.world?.name
    crumbs.push({ label: cit.shortName, to: `/tracks/${cit.id}` }, { label: name ? name.replace(/ — .*/, '') : 'Practice topic' })
  } else if (isLesson) {
    // B-7: the track comes from the URL; router state is only a fallback for old /lesson/:id links.
    const id = track ?? (state as { citadelId?: string } | null)?.citadelId
    if (id) crumbs.push({ label: getCitadel(id).shortName, to: `/tracks/${id}` })
    crumbs.push({ label: 'Lesson' })
  } else {
    const names: Record<string, string> = { '/private/resume': 'Resume Grill', '/finder': 'Pattern finder', '/playground': 'Playground', '/progress': 'Progress', '/curriculum': 'Table of contents' }
    const seg = pathname.replace(/^\//, '')
    crumbs.push({ label: names[pathname] ?? seg.charAt(0).toUpperCase() + seg.slice(1) })
  }
  return crumbs
}

function useServerStats() {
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

export default function AppHeader({ container, rail, onRail }: {
  container: React.RefObject<HTMLDivElement | null>; rail: boolean; onRail: () => void
}) {
  const { pathname, state } = useLocation()
  const stats = useServerStats()
  const crumbs = crumbsFor(pathname, state)
  return (
    <header className="no-print sticky top-0 z-30 h-14 px-3 sm:px-4 flex items-center gap-2 border-b lg:rounded-t-[var(--ds-radius-l)]"
      style={{ borderColor: 'var(--ds-line)', background: 'color-mix(in srgb, var(--ds-surface) 92%, transparent)', backdropFilter: 'saturate(1.4) blur(8px)' }}>
      <button className={`${iconBtn} hidden lg:inline-flex`} onClick={onRail} aria-expanded={!rail} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
        title={`Toggle sidebar (${isMac ? '⌘' : 'Ctrl+'}B)`} style={{ color: 'var(--ds-text-2)' }}>
        <PanelLeft size={18} aria-hidden />
      </button>
      <NavigationDrawer container={container} />
      <span className="hidden lg:block h-5 w-px mx-1" style={{ background: 'var(--ds-line)' }} aria-hidden />

      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-1 text-[14px] min-w-0">
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1
            return (
              <li key={i} className={`items-center gap-1 min-w-0 ${last ? 'flex' : 'hidden sm:flex'}`}>
                {c.to && !last
                  ? <Link to={c.to} className="ds-tap no-underline whitespace-nowrap" style={{ color: 'var(--ds-text-2)' }}>{c.label}</Link>
                  : <span className={last ? 'truncate font-[600]' : ''} aria-current={last ? 'page' : undefined}>{c.label}</span>}
                {!last && <ChevronRight size={14} style={{ color: 'var(--ds-text-3)' }} aria-hidden />}
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button type="button" onClick={openCommandPalette} className="ds-btn ds-btn--secondary ds-btn--s hidden md:inline-flex w-[240px] justify-start whitespace-nowrap"
          style={{ color: 'var(--ds-text-3)', borderColor: 'var(--ds-line)', background: 'var(--ds-bg)' }}>
          <Search size={15} aria-hidden /> Search…
          <kbd className="ml-auto text-[12px] font-[inherit] px-1.5 rounded border" style={{ borderColor: 'var(--ds-line)' }}>{isMac ? '⌘' : 'Ctrl '}K</kbd>
        </button>
        <button type="button" onClick={openCommandPalette} className={`${iconBtn} md:hidden`} aria-label="Search" style={{ color: 'var(--ds-text-2)' }}>
          <Search size={18} aria-hidden />
        </button>
        {stats && (
          <Link to="/progress" className="ds-badge hidden sm:inline-flex no-underline" title={`${stats.streak}-day streak`} aria-label={`${stats.streak}-day streak, open progress`}>
            <Flame size={14} style={{ color: 'var(--ds-warning)' }} aria-hidden /> <span className="ds-num">{stats.streak}</span>
          </Link>
        )}
        <MoreMenu />
        <ThemeButton />
        <AccountCard stats={stats} />
      </div>
    </header>
  )
}

/** Instant theme switch (frequent action, so no animation). The command palette asks through 'pf-toggle-theme'. */
function ThemeButton() {
  const [resolved, setTheme] = useTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'
  useEffect(() => {
    const onToggle = () => setTheme(next)
    window.addEventListener('pf-toggle-theme', onToggle)
    return () => window.removeEventListener('pf-toggle-theme', onToggle)
  }, [next, setTheme])
  return (
    <button type="button" className={iconBtn} onClick={() => setTheme(next)} style={{ color: 'var(--ds-text-2)' }}
      aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
      {resolved === 'dark' ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
    </button>
  )
}

/**
 * Account, top right (decision #12). Mouse hover (after a short intent delay) or keyboard focus shows
 * a short card; click opens Progress (there is no profile page yet). Touch goes straight to the page.
 */
function AccountCard({ stats }: { stats: StatsResponse | null }) {
  const { session } = useAuth()
  const sd = useSystemDesignProgress()
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const later = (next: boolean, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(next), ms) }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const name = session?.user.name || session?.user.email || 'You'
  const initial = session ? name.charAt(0).toUpperCase() : ''
  const rank = stats ? computeRankSummary(stats.xp, sd.solved) : null
  const link = 'ds-row-link flex w-full items-center gap-2.5 px-2.5 h-9 rounded-[var(--ds-radius-s)] no-underline text-[14px] text-left'
  const avatar = (size: number) => (
    <span className="grid place-items-center rounded-full font-[700] shrink-0" aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42, background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)' }}>
      {initial || <UserRound size={size * 0.5} />}
    </span>
  )

  return (
    <div className="relative"
      onPointerEnter={(e) => e.pointerType === 'mouse' && later(true, 180)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && later(false, 120)}
      // Keyboard focus opens the card; focus from a mouse click does not (the click navigates).
      onFocus={(e) => { if ((e.target as HTMLElement).matches(':focus-visible')) later(true, 0) }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) later(false, 0) }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
      <Link to="/progress" onClick={() => setOpen(false)} className="grid place-items-center size-9 rounded-full no-underline" aria-label={`Your progress, ${name}`}>
        {avatar(30)}
      </Link>

      {/* pt-2 is an invisible bridge so the pointer can travel from the avatar into the card. */}
      <div className="ds-pop absolute right-0 top-full pt-2 w-[280px] z-40" data-open={open}>
        <div className="rounded-[var(--ds-radius-m)] border p-2" style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <div className="flex items-center gap-3 px-2 pt-2 pb-3">
            {avatar(40)}
            <span className="grid leading-tight min-w-0">
              <span className="font-[650] text-[15px] truncate" title={name}>{name}</span>
              {stats && rank && <span className="text-[13px] truncate" style={{ color: 'var(--ds-text-2)' }}>{rank.current.name} · {stats.streak}-day streak</span>}
            </span>
          </div>
          {rank?.next && (
            <div className="px-2 pb-3">
              <div className="flex justify-between text-[12.5px] mb-1.5" style={{ color: 'var(--ds-text-2)' }}>
                <span>To {rank.next.name}</span><span className="ds-num">{rank.xpToNext} XP left</span>
              </div>
              <span className="ds-progress block" role="progressbar" aria-valuenow={rank.progressPct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress to ${rank.next.name}`}>
                <span style={{ transform: `scaleX(${rank.progressPct / 100})` }} />
              </span>
            </div>
          )}
          <div className="border-t pt-1.5 grid" style={{ borderColor: 'var(--ds-line)' }}>
            <Link to="/progress" onClick={() => setOpen(false)} className={link} style={{ color: 'var(--ds-text)' }}><BarChart3 size={16} aria-hidden /> Progress</Link>
            {session && <SignOutButton className={link} />}
          </div>
        </div>
      </div>
    </div>
  )
}
