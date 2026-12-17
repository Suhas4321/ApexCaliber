import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Bug, Check, CircleCheck, CircleX, Map as MapIcon, X, type LucideIcon } from 'lucide-react'
import { useRef, useState, type CSSProperties } from 'react'
import type { StoryCase } from '../../api/types'
import { isIllustrative, storyCitation, storyProvenance } from '../../lib/storySeeds'
import InlineCodeText from '../ui/InlineCodeText'
import './stories.css'

const KIND: Record<StoryCase['kind'], { label: string; Icon: LucideIcon }> = {
  'wrong-pattern': { label: 'Wrong pattern', Icon: CircleX },
  'production-bug': { label: 'Production bug', Icon: Bug },
  'system-map': { label: 'Production map', Icon: MapIcon },
  'architecture-win': { label: 'Clean win', Icon: CircleCheck },
}

const readKey = (slug: string) => `apex:stories-read:${slug}`

function loadRead(slug: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(readKey(slug)) ?? '[]')
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Fan geometry for n cards: spread across the container (cqi), tilted outward, outer cards a little lower. */
function fan(i: number, n: number): CSSProperties {
  const mid = (n - 1) / 2
  const off = i - mid
  const spread = n > 1 ? Math.min(1, 3 / (n - 1)) : 0
  return {
    '--i': i,
    '--x': `calc(${off * spread} * min(160px, 18cqi))`,
    '--r': `${off * 6 * spread}deg`,
    '--y': `${Math.abs(off) * Math.abs(off) * 6 * spread}px`,
    '--z': i,
  } as CSSProperties
}

/**
 * Step 3 "where you meet this at work" (owner-approved 9 Dec 2026): the stories as a hand of glass cards.
 * Hover or focus lifts a card; click opens the whole story in a dialog, one story at a time, with Next.
 */
export default function StoryHand({ slug, stories }: { slug: string; stories: StoryCase[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null)
  const [read, setRead] = useState<string[]>(() => loadRead(slug))
  // Esc / close returns focus to the card that opened the story (cards open via onClick, not Dialog.Trigger).
  const opener = useRef<HTMLButtonElement | null>(null)
  const n = stories.length

  const open = (i: number) => {
    setOpenIdx(i)
    const id = stories[i].id
    if (read.includes(id)) return
    const next = [...read, id]
    setRead(next)
    try {
      localStorage.setItem(readKey(slug), JSON.stringify(next))
    } catch {
      /* storage may be unavailable */
    }
  }

  const s = openIdx === null ? null : stories[openIdx]
  const kind = s ? KIND[s.kind] : null
  const cited = s ? storyCitation(s) : null
  const readCount = stories.filter((x) => read.includes(x.id)).length

  return (
    <>
      <ul className="ds-hand" aria-label="Stories">
        {stories.map((story, i) => {
          const k = KIND[story.kind]
          const done = read.includes(story.id)
          return (
            <li key={story.id} className="contents">
              <button type="button" className="ds-hand__card" style={fan(i, n)} onClick={(e) => { opener.current = e.currentTarget; open(i) }}
                aria-label={`${k.label}: ${story.title}. ${storyProvenance(story)}${done ? ' (read)' : ''}`}>
                <span className="ds-hand__icon"><k.Icon size={20} aria-hidden /></span>
                <span className="mt-1 text-[15.5px] font-[650] leading-tight" style={{ fontFamily: 'var(--ds-font-display)' }}>{k.label}</span>
                <span className="line-clamp-4 text-[13px] leading-snug" style={{ color: 'var(--ds-text-2)' }}>
                  <InlineCodeText text={story.title} />
                </span>
                <span className="mt-auto inline-flex items-center gap-1 text-[12.5px] font-[600]" style={{ color: done ? 'var(--ds-accent-text)' : 'var(--ds-text-3)' }}>
                  {done ? <>Read <Check size={13} aria-hidden /></> : <>Open story <ArrowRight size={13} aria-hidden /></>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-1 text-center text-[13px]" style={{ color: 'var(--ds-text-3)' }} aria-live="polite">
        {readCount} of {n} read
      </p>

      <Dialog.Root open={s !== null} onOpenChange={(v) => { if (!v) setOpenIdx(null) }}>
        <Dialog.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
          <Dialog.Overlay className="ds-overlay fixed inset-0 z-50" style={{ background: 'rgb(3 8 5 / 0.5)', backdropFilter: 'blur(3px)' }} />
          {s && kind && (
            <Dialog.Content aria-describedby={undefined}
              onCloseAutoFocus={(e) => { e.preventDefault(); opener.current?.focus() }}
              className="ds-dialog ds-story-sheet fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100vw-24px)] max-w-[860px] -translate-x-1/2 -translate-y-1/2 flex-col"
              onKeyDown={(e) => {
                if (n < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
                e.preventDefault()
                open((openIdx! + (e.key === 'ArrowLeft' ? n - 1 : 1)) % n)
              }}>
              <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-5" style={{ borderColor: 'var(--ds-glass-edge)' }}>
                <span className="ds-hand__icon !size-8 !rounded-[9px]"><kind.Icon size={16} aria-hidden /></span>
                <span className="text-[14.5px] font-[650]">{kind.label}</span>
                {/* A story is illustrative unless it cites a page it was read from; any linked page shows below. */}
                {isIllustrative(s) && <><span className="ds-badge hidden sm:inline-flex">Illustrative scenario</span><span className="sr-only sm:hidden">Illustrative scenario</span></>}
                <span className="ds-num ml-auto text-[13px]" style={{ color: 'var(--ds-text-3)' }}>{openIdx! + 1} / {n}</span>
                <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2" aria-label="Close story">
                  <X size={16} aria-hidden />
                </Dialog.Close>
              </div>
              <div className="ds-story-sheet__body overflow-y-auto px-4 py-5 sm:px-6">
                <Dialog.Title className="text-[20px] sm:text-[23px] font-[650] leading-snug" style={{ fontFamily: 'var(--ds-font-display)' }}>
                  <InlineCodeText text={s.title} />
                </Dialog.Title>
                <dl className="mt-4 grid gap-4 text-[15.5px] leading-relaxed md:grid-cols-3 md:gap-6">
                  <div><dt className="font-[650]">What happened</dt><dd className="mt-1" style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={s.context} /></dd></div>
                  <div><dt className="font-[650]">The trap</dt><dd className="mt-1" style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={s.trap} /></dd></div>
                  <div><dt className="font-[650]">The fix</dt><dd className="mt-1" style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={s.resolution} /></dd></div>
                </dl>
                {s.takeaway && (
                  <p className="mt-5 rounded-[var(--ds-radius-m)] px-4 py-3 text-[15.5px] leading-relaxed" style={{ background: 'var(--ds-accent-soft)' }}>
                    <strong className="mr-2" style={{ color: 'var(--ds-accent-text)' }}>Remember</strong>
                    <InlineCodeText text={s.takeaway} />
                  </p>
                )}
                {cited && (
                  <p className="mt-3 text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>
                    Source:{' '}
                    <a href={cited.url} target="_blank" rel="noopener noreferrer" aria-label={`${cited.label} (opens in a new tab)`}
                      className="inline-flex min-h-[44px] items-center underline underline-offset-2" style={{ color: 'var(--ds-accent-text)' }}>
                      {cited.label}
                    </a>
                  </p>
                )}
                {n > 1 && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>{readCount} of {n} read<span className="hidden sm:inline"> · ← → to move</span></span>
                    <button type="button" className="ds-btn ds-btn--secondary ds-btn--s" onClick={() => open((openIdx! + 1) % n)}>
                      Next: {KIND[stories[(openIdx! + 1) % n].kind].label} <ArrowRight size={14} aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            </Dialog.Content>
          )}
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
