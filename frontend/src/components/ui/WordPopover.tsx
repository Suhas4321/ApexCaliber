import * as Popover from '@radix-ui/react-popover'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import type { GlossaryWord } from '../../lib/glossary'
import './wordPopover.css'

const OPEN_DELAY = 150
const CLOSE_DELAY = 200

/**
 * A word that explains itself: hover with a mouse, tap on a phone, or press Enter. A click keeps it open.
 * Radix Popover owns Escape, outside clicks and collision handling (UX-CONTRACT: no hand-built popups).
 */
export default function WordPopover({ text, entry }: { text: string; entry: GlossaryWord }) {
  const [open, setOpen] = useState(false)
  const pinned = useRef(false)
  const timer = useRef<number>(undefined)

  const later = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(next), delay)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') later(true, OPEN_DELAY) }
  const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !pinned.current) later(false, CLOSE_DELAY) }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        window.clearTimeout(timer.current)
        pinned.current = next
        setOpen(next)
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className="word-link"
          onPointerEnter={enter}
          onPointerLeave={leave}
          onClick={(e) => {
            // Hover already opened it: the click keeps it open, and Radix must not toggle it shut.
            if (open && !pinned.current) {
              e.preventDefault()
              window.clearTimeout(timer.current)
              pinned.current = true
            }
          }}
        >
          {text}
        </button>
      </Popover.Trigger>
      <Popover.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={16}
          aria-label={`What ${entry.word} means`}
          className="ds-floating word-pop"
          onPointerEnter={enter}
          onPointerLeave={leave}
          // Hovering must not move the keyboard focus, and opening must not scroll the page.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            if (pinned.current) (e.currentTarget as HTMLElement).focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(e) => { if (!pinned.current) e.preventDefault() }}
        >
          <p className="word-pop__w">{entry.word}</p>
          <p className="word-pop__m">{entry.meaning}</p>
          {entry.lesson && (
            <Link to={`/lesson/${entry.lesson.id}`} className="word-pop__l">
              <span>Lesson: {entry.lesson.title}</span> <ArrowRight size={14} aria-hidden />
            </Link>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
