import * as Accordion from '@radix-ui/react-accordion'
import { BookOpen, Check, ChevronDown, ChevronUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Markdown } from '../ui'
import './stories.css'

const readKey = (slug: string) => `apex:story-read:${slug}`

function wasRead(slug: string) {
  try {
    return localStorage.getItem(readKey(slug)) === '1'
  } catch {
    return false
  }
}

/** About 200 words a minute, never less than one. */
function readingMinutes(text: string) {
  return Math.max(1, Math.round(text.trim().split(/\s+/).length / 200))
}

/**
 * Step 1 story (owner-approved 9 Dec 2026): a "STORY" ribbon hangs off the page and the story drops down
 * in place, so the problem stays on the page. The pill button is the accessible control; the ribbon is a
 * mouse shortcut for the same toggle. After one read the ribbon turns outlined and quiet.
 * The story is the problem's `statement.oa_story`, which has no source fields and must use invented
 * company names (docs/CONTENT_GUIDE.md), so it is always labelled illustrative; field stories with a
 * cited page are the Step 3 cards (`StoryHand`, `storyCitation`).
 */
export default function StoryRibbon({ slug, story, children }: { slug: string; story: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [read, setRead] = useState(() => wasRead(slug))
  const minutes = readingMinutes(story)

  const toggle = (next: boolean) => {
    setOpen(next)
    if (next && !read) {
      setRead(true)
      try {
        localStorage.setItem(readKey(slug), '1')
      } catch {
        /* storage may be unavailable */
      }
    }
  }

  return (
    <div className="relative">
      {/* Hangs from the stepper edge: offsets match the scroll area's top padding (py-7 / sm:py-10). */}
      <button type="button" className="ds-ribbon -top-7 sm:-top-10" data-read={read} tabIndex={-1} aria-hidden
        onClick={() => toggle(!open)}>
        <svg className="ds-ribbon__shape" viewBox="0 0 54 96" preserveAspectRatio="none" aria-hidden>
          <path d="M1 0 H53 V95 L27 81 L1 95 Z" vectorEffect="non-scaling-stroke" />
        </svg>
        {read ? <Check size={16} strokeWidth={2.25} /> : <BookOpen size={16} />}
        <span className="ds-ribbon__word">STORY</span>
        <span className="ds-ribbon__meta">{read ? 'Read' : `${minutes} min`}</span>
      </button>

      <div className="pr-14 sm:pr-16">{children}</div>

      <Accordion.Root type="single" collapsible value={open ? 'story' : ''} onValueChange={(v) => toggle(v === 'story')} className="mt-4">
        <Accordion.Item value="story">
          <Accordion.Header asChild>
            <div className="ds-story-pill">
              <span>
                <strong className="font-[600]" style={{ color: 'var(--ds-text)' }}>The story behind this question</strong>
                <span style={{ color: 'var(--ds-text-3)' }}> · Illustrative · {minutes} min</span>
              </span>
              <Accordion.Trigger className={`ds-btn ds-btn--s ${read ? 'ds-btn--secondary' : 'ds-btn--primary'} !rounded-full`}>
                {open ? <>Close <ChevronUp size={14} aria-hidden /></> : <>{read ? 'Read again' : 'Read the story'} <ChevronDown size={14} aria-hidden /></>}
              </Accordion.Trigger>
            </div>
          </Accordion.Header>
          <Accordion.Content className="ds-accordion-content">
            <div className="ds-story-panel px-4 pt-4 pb-3 sm:px-5">
              <span className="ds-badge">Illustrative scenario</span>
              <div className="ds-prose mt-3 text-[15.5px]" style={{ color: 'var(--ds-text-2)' }}>
                <Markdown>{story}</Markdown>
              </div>
              <div className="mt-2 flex justify-end">
                <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" style={{ color: 'var(--ds-text-2)' }} onClick={() => toggle(false)}>
                  Close story <ChevronUp size={14} aria-hidden />
                </button>
              </div>
            </div>
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>
    </div>
  )
}
