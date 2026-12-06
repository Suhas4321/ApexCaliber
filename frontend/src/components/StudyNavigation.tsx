import * as Dialog from '@radix-ui/react-dialog'
import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  Home,
  Info,
  ListChecks,
  Menu,
  NotebookPen,
  Pin,
  PinOff,
  ScanSearch,
  Terminal,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { hostedAuthEnabled } from '../lib/auth'
import { citadelForWorld, STUDIO_TRACKS } from '../lib/citadels'
import { useGrimoire } from '../lib/grimoire'
import ApexCaliberLogo from './ApexCaliberLogo'
import { CitadelIcon } from './CitadelIcon'

interface HoveredInfo {
  title: string
  description: string
  shortcut?: string
}

const NAV_INFO: Record<string, HoveredInfo> = {
  studio: {
    title: 'Studio Home',
    description: 'Daily Balanced Mix, active lab, and all 8 engineering tracks.',
  },
  curriculum: {
    title: 'Table of Contents',
    description: 'Master index across 42 worlds, 57 lessons, and 27 System Design topics.',
  },
  stats: {
    title: 'Telemetry & Ranks',
    description: 'Apex Caliber rank ladder, 35-day streak calendar, and Hotfix Tickets.',
  },
  resume: {
    title: 'Resume Grill',
    description: 'Defend stack choices ("Why X over Y?") and 2 AM incident war stories.',
  },
  finder: {
    title: 'Pattern Finder',
    description: 'Map problem clues and N <= 10^5 constraints to the right DSA pattern.',
  },
  cheatsheets: {
    title: 'Cheat Sheets',
    description: 'Quick-reference templates, complexity bounds, and edge-case checklists.',
  },
  sandbox: {
    title: 'Code Sandbox',
    description: 'Freeform Python scratchpad with live step-by-step execution trace.',
  },
}

function resolveActiveTrack(pathname: string, state: unknown): string | null {
  const citadelMatch = /^\/citadel\/([^/]+)/.exec(pathname)
  if (citadelMatch) return citadelMatch[1]

  const learningMatch = /^\/learn\/([^/]+)/.exec(pathname)
  if (learningMatch) return learningMatch[1]

  const worldMatch = /^\/world\/(\d+)/.exec(pathname)
  if (worldMatch) return citadelForWorld(Number(worldMatch[1])).id

  if (pathname === '/system-design') return 'system_design'

  const stateCitadel = (state as { citadelId?: string } | null)?.citadelId
  if (/^\/lesson\/([^/]+)/.test(pathname) && stateCitadel) return stateCitadel

  return null
}

function NavigationContent({
  onNavigate,
  isExpanded = true,
  isPinned = true,
  onTogglePin,
}: {
  onNavigate?: () => void
  isExpanded?: boolean
  isPinned?: boolean
  onTogglePin?: () => void
}) {
  const openGuide = useGrimoire()
  const { pathname, state } = useLocation()

  const worldMatch = /^\/world\/(\d+)/.exec(pathname)
  const activeWorldId = worldMatch ? Number(worldMatch[1]) : undefined
  const activeTrackId = resolveActiveTrack(pathname, state)
  const isLessonRoute = /^\/lesson\/([^/]+)/.test(pathname)
  const isStudioTreeRoute = pathname === '/app' || Boolean(activeTrackId) || isLessonRoute

  const [manualToggle, setManualToggle] = useState<{ routeKey: string | null; open: boolean } | null>(null)
  const [hoveredInfo, setHoveredInfo] = useState<HoveredInfo | null>(null)

  const tracksOpen =
    isExpanded &&
    (manualToggle && manualToggle.routeKey === activeTrackId ? manualToggle.open : Boolean(activeTrackId))

  const studioActive = tracksOpen
    ? pathname === '/app' || (isLessonRoute && !activeTrackId)
    : isStudioTreeRoute

  const bindInfo = (key: string) => ({
    onMouseEnter: () => setHoveredInfo(NAV_INFO[key]),
    onFocus: () => setHoveredInfo(NAV_INFO[key]),
    onMouseLeave: () => setHoveredInfo(null),
  })

  return (
    <>
      <div className={`studio-brand-row${!isExpanded ? ' is-rail' : ''}`}>
        <Link to="/app" className="studio-brand" onClick={onNavigate} aria-label="ApexCaliber Studio home">
          <ApexCaliberLogo size="sm" showText={isExpanded} />
        </Link>
        {onTogglePin && isExpanded && (
          <button
            type="button"
            onClick={onTogglePin}
            aria-pressed={isPinned}
            aria-label={isPinned ? 'Unpin sidebar (auto-collapse to icon rail, Cmd/Ctrl+B)' : 'Pin sidebar open (Cmd/Ctrl+B)'}
            title={isPinned ? 'Unpin to hover rail (Cmd/Ctrl+B)' : 'Pin sidebar open (Cmd/Ctrl+B)'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-muted transition-colors hover:border-line hover:bg-panel-2 hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            {isPinned ? <PinOff size={15} /> : <Pin size={15} />}
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="studio-nav">
        {/* STUDY */}
        <div className="studio-nav-section">
          {isExpanded ? <p>Study</p> : <span className="studio-rail-divider" aria-hidden="true" />}

          <div className={`studio-nav-row${studioActive ? ' is-active' : ''}`}>
            <Link
              to="/app"
              aria-label="Studio"
              aria-current={pathname === '/app' ? 'page' : undefined}
              onClick={onNavigate}
              {...bindInfo('studio')}
              className="studio-nav-item studio-nav-row-link flex-1 min-w-0 group"
            >
              <Home size={18} strokeWidth={1.7} className="shrink-0" />
              <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
                Studio
              </span>
            </Link>
            {isExpanded && (
              <button
                type="button"
                aria-expanded={tracksOpen}
                aria-controls="studio-tracks-subnav"
                aria-label={tracksOpen ? 'Collapse engineering tracks' : 'Expand engineering tracks'}
                title={tracksOpen ? 'Hide engineering tracks' : 'Show all 8 engineering tracks'}
                onClick={() => setManualToggle({ routeKey: activeTrackId, open: !tracksOpen })}
                className="studio-nav-toggle"
              >
                <ChevronDown
                  size={15}
                  strokeWidth={1.75}
                  className={`transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none${tracksOpen ? ' rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>

          {tracksOpen && (
            <div id="studio-tracks-subnav" className="studio-nav-sublist" role="group" aria-label="Engineering tracks">
              {STUDIO_TRACKS.map((track) => {
                const isTrackActive = activeTrackId === track.id
                return (
                  <Link
                    key={track.id}
                    to={track.to}
                    aria-current={isTrackActive ? 'page' : undefined}
                    onClick={onNavigate}
                    onMouseEnter={() =>
                      setHoveredInfo({
                        title: track.title,
                        description: track.blurb,
                      })
                    }
                    onFocus={() =>
                      setHoveredInfo({
                        title: track.title,
                        description: track.blurb,
                      })
                    }
                    onMouseLeave={() => setHoveredInfo(null)}
                    className={`studio-subnav-item${isTrackActive ? ' is-active' : ''}`}
                  >
                    <CitadelIcon id={track.id} size={15} strokeWidth={1.7} />
                    <span className="truncate">{track.title}</span>
                  </Link>
                )
              })}
            </div>
          )}

          <NavLink
            to="/curriculum"
            aria-label="Table of Contents"
            onClick={onNavigate}
            {...bindInfo('curriculum')}
            className={({ isActive }) => `studio-nav-item group${isActive ? ' is-active' : ''}`}
          >
            <ListChecks size={18} strokeWidth={1.7} className="shrink-0" />
            <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
              Table of Contents
            </span>
          </NavLink>

          <NavLink
            to="/stats"
            aria-label="Telemetry"
            onClick={onNavigate}
            {...bindInfo('stats')}
            className={({ isActive }) => `studio-nav-item group${isActive ? ' is-active' : ''}`}
          >
            <ChartNoAxesCombined size={18} strokeWidth={1.7} className="shrink-0" />
            <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
              Telemetry
            </span>
          </NavLink>
        </div>

        {/* INTERVIEW PREP */}
        <div className="studio-nav-section">
          {isExpanded ? <p>Interview Prep</p> : <span className="studio-rail-divider" aria-hidden="true" />}

          <NavLink
            to="/resume-grill"
            aria-label="Resume Grill"
            onClick={onNavigate}
            {...bindInfo('resume')}
            className={({ isActive }) => `studio-nav-item group${isActive ? ' is-active' : ''}`}
          >
            <NotebookPen size={18} strokeWidth={1.7} className="shrink-0" />
            <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
              Resume Grill
            </span>
          </NavLink>

          <NavLink
            to="/finder"
            aria-label="Pattern Finder"
            onClick={onNavigate}
            {...bindInfo('finder')}
            className={({ isActive }) => `studio-nav-item group${isActive ? ' is-active' : ''}`}
          >
            <ScanSearch size={18} strokeWidth={1.7} className="shrink-0" />
            <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
              Pattern Finder
            </span>
          </NavLink>
        </div>

        {/* TOOLS */}
        <div className="studio-nav-section">
          {isExpanded ? <p>Tools</p> : <span className="studio-rail-divider" aria-hidden="true" />}

          <button
            type="button"
            aria-label="Cheat Sheets"
            onClick={() => {
              onNavigate?.()
              openGuide(activeWorldId)
            }}
            {...bindInfo('cheatsheets')}
            className="studio-nav-item group"
          >
            <BookOpen size={18} strokeWidth={1.7} className="shrink-0" />
            <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
              Cheat Sheets
            </span>
          </button>

          {!hostedAuthEnabled && (
            <NavLink
              to="/playground"
              aria-label="Sandbox"
              onClick={onNavigate}
              {...bindInfo('sandbox')}
              className={({ isActive }) => `studio-nav-item group${isActive ? ' is-active' : ''}`}
            >
              <Terminal size={18} strokeWidth={1.7} className="shrink-0" />
              <span className="studio-nav-label group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transition-none">
                Sandbox
              </span>
            </NavLink>
          )}
        </div>
      </nav>

      {/* Contextual Hover Info Card (only when expanded, zero layout clutter) */}
      {isExpanded && (
        <div className="mt-auto pt-4 space-y-3">
          {hoveredInfo && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-line bg-panel-2 p-3 text-xs space-y-1 transition-opacity duration-150"
            >
              <div className="flex items-center gap-1.5 font-semibold text-chalk">
                <Info size={13} className="shrink-0 text-[var(--study-accent)]" aria-hidden="true" />
                <span className="truncate">{hoveredInfo.title}</span>
              </div>
              <p className="text-muted leading-relaxed">{hoveredInfo.description}</p>
            </div>
          )}

          <Link className="studio-public-link" to="/" onClick={onNavigate}>
            About ApexCaliber <span aria-hidden="true">↗</span>
          </Link>
        </div>
      )}
    </>
  )
}

export function StudySidebar({
  collapsed = false,
  pinned = true,
  onTogglePin,
}: {
  collapsed?: boolean
  pinned?: boolean
  onTogglePin?: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const [focusedWithin, setFocusedWithin] = useState(false)
  const enterTimer = useRef<number | null>(null)
  const leaveTimer = useRef<number | null>(null)

  const clearTimers = () => {
    if (enterTimer.current !== null) {
      window.clearTimeout(enterTimer.current)
      enterTimer.current = null
    }
    if (leaveTimer.current !== null) {
      window.clearTimeout(leaveTimer.current)
      leaveTimer.current = null
    }
  }

  useEffect(() => () => clearTimers(), [])

  const isExpanded = !collapsed || hovered || focusedWithin

  const handleMouseEnter = () => {
    if (!collapsed) return
    if (leaveTimer.current !== null) {
      window.clearTimeout(leaveTimer.current)
      leaveTimer.current = null
    }
    if (!hovered) {
      enterTimer.current = window.setTimeout(() => setHovered(true), 90)
    }
  }

  const handleMouseLeave = () => {
    if (!collapsed) return
    if (enterTimer.current !== null) {
      window.clearTimeout(enterTimer.current)
      enterTimer.current = null
    }
    leaveTimer.current = window.setTimeout(() => setHovered(false), 110)
  }

  return (
    <aside
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={() => setFocusedWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setFocusedWithin(false)
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && collapsed) {
          setHovered(false)
          setFocusedWithin(false)
        }
      }}
      aria-expanded={isExpanded}
      className={`studio-sidebar no-print${
        !isExpanded ? ' is-rail' : collapsed ? ' is-rail-expanded shadow-2xl' : ''
      }`}
    >
      <NavigationContent
        isExpanded={isExpanded}
        isPinned={pinned}
        onTogglePin={onTogglePin}
      />
    </aside>
  )
}

export function StudyNavigationDrawer() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="studio-menu-button" aria-label="Open navigation">
        <Menu size={20} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="studio-drawer-overlay" />
        <Dialog.Content className="studio-drawer" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <NavigationContent onNavigate={() => setOpen(false)} isExpanded />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
