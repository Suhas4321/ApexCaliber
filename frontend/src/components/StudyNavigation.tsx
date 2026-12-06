import * as Dialog from '@radix-ui/react-dialog'
import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  Home,
  ListChecks,
  Menu,
  NotebookPen,
  PanelLeftClose,
  ScanSearch,
  Terminal,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { hostedAuthEnabled } from '../lib/auth'
import { citadelForWorld, STUDIO_TRACKS } from '../lib/citadels'
import { useGrimoire } from '../lib/grimoire'
import ApexCaliberLogo from './ApexCaliberLogo'
import { CitadelIcon } from './CitadelIcon'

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

function NavigationContent({ onNavigate }: { onNavigate?: () => void }) {
  const openGuide = useGrimoire()
  const { pathname, state } = useLocation()

  const worldMatch = /^\/world\/(\d+)/.exec(pathname)
  const activeWorldId = worldMatch ? Number(worldMatch[1]) : undefined
  const activeTrackId = resolveActiveTrack(pathname, state)
  const isLessonRoute = /^\/lesson\/([^/]+)/.test(pathname)
  const isStudioTreeRoute = pathname === '/app' || Boolean(activeTrackId) || isLessonRoute

  const [manualToggle, setManualToggle] = useState<{ routeKey: string | null; open: boolean } | null>(null)
  const tracksOpen =
    manualToggle && manualToggle.routeKey === activeTrackId ? manualToggle.open : Boolean(activeTrackId)

  const studioActive = tracksOpen
    ? pathname === '/app' || (isLessonRoute && !activeTrackId)
    : isStudioTreeRoute

  return (
    <>
      <Link to="/app" className="studio-brand" onClick={onNavigate} aria-label="ApexCaliber Studio home">
        <ApexCaliberLogo size="sm" />
      </Link>
      <nav aria-label="Primary navigation" className="studio-nav">
        {/* STUDY */}
        <div className="studio-nav-section">
          <p>Study</p>

          <div className={`studio-nav-row${studioActive ? ' is-active' : ''}`}>
            <Link
              to="/app"
              aria-current={pathname === '/app' ? 'page' : undefined}
              onClick={onNavigate}
              className="studio-nav-item studio-nav-row-link flex-1 min-w-0"
            >
              <Home size={18} strokeWidth={1.7} />
              <span>Studio</span>
            </Link>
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
            onClick={onNavigate}
            className={({ isActive }) => `studio-nav-item${isActive ? ' is-active' : ''}`}
          >
            <ListChecks size={18} strokeWidth={1.7} />
            <span>Table of Contents</span>
          </NavLink>
          <NavLink
            to="/stats"
            onClick={onNavigate}
            className={({ isActive }) => `studio-nav-item${isActive ? ' is-active' : ''}`}
          >
            <ChartNoAxesCombined size={18} strokeWidth={1.7} />
            <span>Telemetry</span>
          </NavLink>
        </div>

        {/* INTERVIEW PREP */}
        <div className="studio-nav-section">
          <p>Interview Prep</p>
          <NavLink
            to="/resume-grill"
            onClick={onNavigate}
            className={({ isActive }) => `studio-nav-item${isActive ? ' is-active' : ''}`}
          >
            <NotebookPen size={18} strokeWidth={1.7} />
            <span>Resume Grill</span>
          </NavLink>
          <NavLink
            to="/finder"
            onClick={onNavigate}
            className={({ isActive }) => `studio-nav-item${isActive ? ' is-active' : ''}`}
          >
            <ScanSearch size={18} strokeWidth={1.7} />
            <span>Pattern Finder</span>
          </NavLink>
        </div>

        {/* TOOLS */}
        <div className="studio-nav-section">
          <p>Tools</p>
          <button
            type="button"
            className="studio-nav-item"
            onClick={() => {
              onNavigate?.()
              openGuide(activeWorldId)
            }}
          >
            <BookOpen size={18} strokeWidth={1.7} />
            <span>Cheat Sheets</span>
          </button>
          {!hostedAuthEnabled && (
            <NavLink
              to="/playground"
              onClick={onNavigate}
              className={({ isActive }) => `studio-nav-item${isActive ? ' is-active' : ''}`}
            >
              <Terminal size={18} strokeWidth={1.7} />
              <span>Sandbox</span>
            </NavLink>
          )}
        </div>
      </nav>
      <Link className="studio-public-link mt-auto" to="/" onClick={onNavigate}>
        About ApexCaliber <span aria-hidden="true">↗</span>
      </Link>
    </>
  )
}

export function StudySidebar() {
  return (
    <aside className="studio-sidebar no-print">
      <NavigationContent />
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
          <Dialog.Close className="studio-drawer-close" aria-label="Close navigation">
            <PanelLeftClose size={19} />
          </Dialog.Close>
          <NavigationContent onNavigate={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
