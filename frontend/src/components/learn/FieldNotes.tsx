import { ArrowLeft, ArrowRight } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useState } from 'react'
import type { StoryCase } from '../../api/types'
import InlineCodeText from '../ui/InlineCodeText'

const KIND: Record<StoryCase['kind'], string> = {
  'production-bug': 'Production bug',
  'wrong-pattern': 'Wrong pattern',
  'architecture-win': 'Design win',
  'system-map': 'System map',
}

/**
 * A lesson's stories, one at a time, always visible (UI_UX_PLAN § 3.4: a carousel inside the section,
 * never a button-gated modal). ← / → move between stories while focus is anywhere inside.
 */
export default function FieldNotes({ stories }: { stories: StoryCase[] }) {
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const n = stories.length
  const s = stories[i]
  const go = (d: 1 | -1) => { setDir(d); setI((i + d + n) % n) }

  return (
    // reducedMotion="user": the slide drops to a fade for people who ask for less motion.
    <MotionConfig reducedMotion="user">
      <div role="group" aria-roledescription="carousel" aria-label="Field notes" tabIndex={0} className="ds-notes max-w-[70ch] rounded-[var(--ds-radius-m)] border p-5" style={{ borderColor: 'var(--ds-line)' }}
        onKeyDown={(e) => {
          if (n < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
          e.preventDefault()
          go(e.key === 'ArrowLeft' ? -1 : 1)
        }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.article key={s.id} aria-roledescription="slide" aria-label={`${i + 1} of ${n}: ${s.title}`}
            initial={{ opacity: 0, x: 16 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 * dir }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
            <p className="text-[13px] font-[600]" style={{ color: 'var(--ds-text-3)' }}>{KIND[s.kind]}</p>
            <h3 className="mt-1.5 text-[19px] leading-snug"><InlineCodeText text={s.title} /></h3>
            <dl className="mt-4 grid gap-3 text-[15.5px] leading-relaxed">
              <div><dt className="font-[650]">What happened</dt><dd style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={s.context} /></dd></div>
              <div><dt className="font-[650]">The trap</dt><dd style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={s.trap} /></dd></div>
              <div><dt className="font-[650]">The fix</dt><dd style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={s.resolution} /></dd></div>
            </dl>
            {s.takeaway && <p className="mt-4 text-[15.5px] font-[600]"><InlineCodeText text={s.takeaway} /></p>}
          </motion.article>
        </AnimatePresence>
        {n > 1 && (
          <div className="mt-5 flex items-center gap-2">
            <button type="button" className="ds-btn ds-btn--secondary ds-btn--s !px-2" onClick={() => go(-1)} aria-label="Previous story"><ArrowLeft size={15} aria-hidden /></button>
            <button type="button" className="ds-btn ds-btn--secondary ds-btn--s !px-2" onClick={() => go(1)} aria-label="Next story"><ArrowRight size={15} aria-hidden /></button>
            <span className="ds-num ml-1 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }} aria-live="polite">{i + 1} / {n}</span>
            <span className="ml-auto hidden sm:inline text-[13px]" style={{ color: 'var(--ds-text-3)' }}>Use ← → to move</span>
          </div>
        )}
      </div>
    </MotionConfig>
  )
}
