/**
 * App sidebar (UI-2 step 4; UI_UX_PLAN § 2.1, decisions #7, #11 and #21). Logo, main pages, Interview essentials, every track
 * with its own icon (one accent colour, identity from the icon), tools, and the owner-only area.
 *
 * - A track opens like a dropdown to show its modules (click; hover only highlights). One open at a time.
 * - Folding to the icon rail keeps every icon in place and fades the labels, so nothing jumps. On the
 *   rail, hover or keyboard focus shows each item's name in a tooltip.
 * - Below 1024px the sidebar lives in a Radix drawer (AGENTS.md invariant 4).
 */
import * as Dialog from '@radix-ui/react-dialog'
import * as Tooltip from '@radix-ui/react-tooltip'
import { AnimatePresence, motion } from 'motion/react'
import { BarChart3, BookOpen, ChevronRight, Code2, Database, Home, ListChecks, Lock, Menu, ScanSearch, Star, Terminal, X } from 'lucide-react'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api/client'
import { hostedAuthEnabled, useAuth } from '../lib/auth'
import { STUDIO_TRACKS, topicPath } from '../lib/citadels'
import curriculum from '../lib/curriculum.json'
import { useGrimoire } from '../lib/grimoire'
import { isLessonPath, trackFromPath } from '../lib/routes'
import ApexCaliberLogo from './ApexCaliberLogo'
import { CitadelIcon } from './CitadelIcon'

const WORLD_NAMES = new Map((curriculum as { worlds: { id: number; name: string }[] }).worlds.map((w) => [w.id, w.name]))
const EASE_OUT = [0.23, 1, 0.32, 1] as const

function useActive() {
  const { pathname, search, state } = useLocation()
  // A practice topic is open when the track page's ?module= is a topic number.
  const topic = /^\/tracks\/[^/]+$/.test(pathname) ? Number(new URLSearchParams(search).get('module')) : NaN
  const worldId = Number.isInteger(topic) && topic > 0 ? topic : undefined
  const track =
    trackFromPath(pathname) ??
    // Old /lesson/:id links carry the track in router state until they canonicalise.
    (isLessonPath(pathname) ? ((state as { citadelId?: string } | null)?.citadelId ?? null) : null)
  return { pathname, track, worldId }
}

// Keyed by signed-in user id so switching or signing out never reuses another user's owner flag.
let privateAccess: { userId: string; promise: Promise<boolean> } | null = null
function usePrivateAccess() {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [access, setAccess] = useState<{ userId: string; allowed: boolean } | null>(null)
  useEffect(() => {
    if (!userId) {
      privateAccess = null
      return
    }
    let live = true
    if (!privateAccess || privateAccess.userId !== userId) {
      const promise = api.privateStatus().then((s) => s.resume, () => {
        if (privateAccess?.userId === userId) privateAccess = null
        return false
      })
      privateAccess = { userId, promise }
    }
    void privateAccess.promise.then((allowed) => {
      if (live) setAccess({ userId, allowed })
    })
    return () => { live = false }
  }, [userId])
  return userId !== null && access?.userId === userId ? access.allowed : false
}

/** On the rail the label is hidden, so the name shows in a tooltip beside the icon. */
function RailTip({ rail, label, children }: { rail: boolean; label: string; children: ReactElement }) {
  return (
    <Tooltip.Root open={rail ? undefined : false}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      {/* No portal: it must stay inside [data-ds] for the theme tokens; Radix positions it as fixed. */}
      <Tooltip.Content side="right" sideOffset={10} className="ds-tip">{label}</Tooltip.Content>
    </Tooltip.Root>
  )
}

export function AppSidebar({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const openGuide = useGrimoire()
  const { pathname, track: activeTrack, worldId } = useActive()
  const owner = usePrivateAccess()
  // From the phone drawer: let it close and hand focus back first, or it takes focus out of the open sheet.
  const openSheet = () => {
    if (!onNavigate) return openGuide(worldId)
    onNavigate()
    window.setTimeout(() => openGuide(worldId), 50)
  }
  // Which track's dropdown is open: follows the page you are on until you open or close one yourself.
  const [picked, setPicked] = useState<{ on: string | null; open: string | null } | null>(null)
  const openTrack = picked && picked.on === activeTrack ? picked.open : activeTrack

  const label = (text: string, after?: ReactNode) => (
    <span className="ds-nav-label flex flex-1 min-w-0 items-center gap-2">
      <span className="truncate">{text}</span>
      {after}
    </span>
  )
  const icon = (node: ReactNode) => <span className="grid place-items-center size-5 shrink-0" aria-hidden>{node}</span>
  const item = (node: ReactNode, text: string, to: string, opts: { current?: boolean; after?: ReactNode } = {}) => (
    <RailTip rail={rail} label={text}>
      <Link to={to} onClick={onNavigate} className="ds-nav-item" aria-current={opts.current ? 'page' : undefined} aria-label={rail ? text : undefined}>
        {icon(node)}{label(text, opts.after)}
      </Link>
    </RailTip>
  )
  const group = (text: string) => <p className="ds-nav-group ds-nav-label" aria-hidden={rail}>{text}</p>

  return (
    <Tooltip.Provider delayDuration={300} skipDelayDuration={300}>
      <div className="flex flex-col min-h-full px-3 pb-6" data-rail={rail}>
        <Link to="/home" aria-label="ApexCaliber home" onClick={onNavigate} className="flex items-center h-14 shrink-0 pl-1 no-underline">
          <ApexCaliberLogo size="sm" />
        </Link>

        <nav aria-label="Main" className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
          {item(<Home size={18} />, 'Home', '/home', { current: pathname === '/home' })}
          {item(<Code2 size={18} />, 'Practice', '/practice', { current: pathname === '/practice' })}
          {item(<BarChart3 size={18} />, 'Progress', '/progress', { current: pathname === '/progress' })}

          {/* Phase 2: the fast track across all tracks. Each track page still opens on the full syllabus. */}
          {group('Interview prep')}
          {item(<Star size={18} />, 'Interview essentials', '/essentials', { current: pathname === '/essentials' })}

          {group('Tracks')}
          {STUDIO_TRACKS.map((t) => {
            const here = activeTrack === t.id
            // worldIds already leaves archived modules out (lib/citadels.ts).
            const modules = t.citadel?.worldIds ?? []
            const open = openTrack === t.id && !rail && modules.length > 0
            return (
              <div key={t.id}>
                <div className="relative">
                  <RailTip rail={rail} label={t.title}>
                    <Link to={t.to} onClick={() => { setPicked({ on: activeTrack, open: t.id }); onNavigate?.() }}
                      className={`ds-nav-item ${modules.length ? 'pr-9' : ''}`} aria-current={here ? 'page' : undefined} aria-label={rail ? t.title : undefined}>
                      {icon(<CitadelIcon id={t.id} size={18} style={{ color: here ? 'var(--ds-accent)' : undefined }} />)}
                      {label(t.title)}
                    </Link>
                  </RailTip>
                  {modules.length > 0 && !rail && (
                    <button type="button" className="ds-nav-chevron" aria-expanded={open} aria-controls={`modules-${t.id}`}
                      aria-label={`${open ? 'Hide' : 'Show'} ${t.title} modules`}
                      onClick={() => setPicked({ on: activeTrack, open: open ? null : t.id })}>
                      <ChevronRight size={15} aria-hidden style={{ transform: open ? 'rotate(90deg)' : undefined }} />
                    </button>
                  )}
                </div>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.ul id={`modules-${t.id}`} aria-label={`${t.title} modules`} className="overflow-hidden"
                      initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      transition={{ height: { duration: 0.22, ease: EASE_OUT }, opacity: { duration: 0.16, ease: EASE_OUT } }}>
                      {modules.map((id) => (
                        <li key={id}>
                          <Link to={topicPath(id)} onClick={onNavigate} aria-current={id === worldId ? 'page' : undefined} className="ds-nav-sub">
                            <span className="truncate min-w-0">{WORLD_NAMES.get(id) ?? `Module ${id}`}</span>
                          </Link>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            )
          })}

          {group('Tools')}
          {item(<Database size={18} />, 'Data Systems', '/data-systems', { current: pathname === '/data-systems' })}
          {item(<ScanSearch size={18} />, 'Pattern finder', '/finder', { current: pathname === '/finder' })}
          <RailTip rail={rail} label="Cheat sheets">
            <button type="button" onClick={openSheet} className="ds-nav-item w-full text-left" aria-label={rail ? 'Cheat sheets' : undefined}>
              {icon(<BookOpen size={18} />)}{label('Cheat sheets')}
            </button>
          </RailTip>
          {!hostedAuthEnabled && item(<Terminal size={18} />, 'Code playground', '/playground')}
          {item(<ListChecks size={18} />, 'Table of contents', '/curriculum', { current: pathname === '/curriculum' })}

          {owner && group('Private')}
          {owner && item(<Lock size={16} />, 'Resume Grill', '/private/resume', {
            current: pathname === '/private/resume',
            after: <span className="ml-auto text-[12px] shrink-0" style={{ color: 'var(--ds-text-3)' }}>Only you</span>,
          })}
        </nav>

        <Link to="/" onClick={onNavigate} tabIndex={rail ? -1 : undefined} aria-hidden={rail || undefined}
          className="ds-nav-label ds-row-link mt-auto pt-6 px-2 text-[13px] whitespace-nowrap no-underline" style={{ color: 'var(--ds-text-3)' }}>
          About ApexCaliber <span aria-hidden>↗</span>
        </Link>
      </div>
    </Tooltip.Provider>
  )
}

/** Below 1024px the sidebar lives in a Radix drawer (focus trap, Escape, focus return). */
export function NavigationDrawer({ container }: { container: React.RefObject<HTMLDivElement | null> }) {
  const [open, setOpen] = useState(false)
  const iconBtn = 'ds-btn ds-btn--ghost ds-btn--s !px-2'
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={`${iconBtn} lg:hidden`} aria-label="Open navigation" style={{ color: 'var(--ds-text)' }}>
        <Menu size={20} aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal container={container.current}>
        <Dialog.Overlay className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
        <Dialog.Content aria-describedby={undefined} className="ds-scroll-quiet fixed inset-y-0 left-0 z-50 w-[288px] max-w-[85vw] overflow-y-auto"
          style={{ background: 'var(--ds-bg)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <Dialog.Title className="sr-only">Navigation</Dialog.Title>
          <Dialog.Close className={`${iconBtn} absolute right-3 top-3`} aria-label="Close navigation" style={{ color: 'var(--ds-text-2)' }}>
            <X size={18} aria-hidden />
          </Dialog.Close>
          <AppSidebar rail={false} onNavigate={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
