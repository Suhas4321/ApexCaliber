import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Braces, Check, Code2, Play } from 'lucide-react'
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'motion/react'
import { isReducedMotion } from '../../lib/motion'
import './MethodScrollStack.css'

interface MethodStep {
  index: string
  tag: string
  title: string
  description: string
  icon: typeof Braces
  topOffset: number
  scaleRange: [number, number]
  targetScale: number
  bodyDimRange: [number, number]
  bodyDimTarget: number
}

const STEPS: MethodStep[] = [
  {
    index: '01',
    tag: 'UNDERSTAND',
    title: 'Understand from the ground up',
    description: 'Start with a familiar situation, plain language, and the one invariant you need next before reading any template.',
    icon: Braces,
    topOffset: 108,
    scaleRange: [0.14, 0.52],
    targetScale: 0.93,
    bodyDimRange: [0.16, 0.5],
    bodyDimTarget: 0.28,
  },
  {
    index: '02',
    tag: 'SEE IN MOTION',
    title: 'See it in motion',
    description: 'Step through worked pointer states, memory changes, and complexity trade-offs before reaching for a solution.',
    icon: Play,
    topOffset: 158,
    scaleRange: [0.52, 0.88],
    targetScale: 0.965,
    bodyDimRange: [0.54, 0.86],
    bodyDimTarget: 0.36,
  },
  {
    index: '03',
    tag: 'PRACTICE IN CODE',
    title: 'Practice in code',
    description: 'Apply the pattern directly to a fresh prompt, test edge cases in Python or SQL, and keep your mastery score synced.',
    icon: Code2,
    topOffset: 208,
    scaleRange: [0.88, 1],
    targetScale: 1,
    bodyDimRange: [0.88, 1],
    bodyDimTarget: 1,
  },
]

function StepArtifact({ index }: { index: string }) {
  if (index === '01') {
    return (
      <div className="method-card-well method-well-invariant" aria-hidden="true">
        <div className="method-invariant-row">
          <span className="method-invariant-key">INPUT</span>
          <span className="method-invariant-val">Sorted array · target = 9</span>
        </div>
        <div className="method-invariant-row">
          <span className="method-invariant-key">INVARIANT</span>
          <span className="method-invariant-val method-invariant-val--accent">Sum too small -&gt; advance L · too large -&gt; retreat R</span>
        </div>
      </div>
    )
  }

  if (index === '02') {
    return (
      <div className="method-card-well method-well-trace" aria-hidden="true">
        <div className="method-trace-cells">
          <span className="method-cell is-left"><em>L</em>2</span>
          <span className="method-cell">7</span>
          <span className="method-cell">11</span>
          <span className="method-cell is-right"><em>R</em>15</span>
        </div>
        <div className="method-trace-readout">
          <span>2 + 15 = 17 &gt; 9</span>
          <strong>R &larr; R - 1</strong>
        </div>
      </div>
    )
  }

  return (
    <div className="method-card-well method-well-code" aria-hidden="true">
      <pre>
        <code>
          {`while left < right:\n`}
          <em>{`    if total == target: return [left, right]`}</em>
        </code>
      </pre>
      <div className="method-code-status">
        <Check size={14} strokeWidth={2.5} />
        <span>Verified · 2 / 2 cases · O(n) time</span>
      </div>
    </div>
  )
}

function StackCard({
  step,
  idx,
  total,
  progress,
  reduced,
}: {
  step: MethodStep
  idx: number
  total: number
  progress: MotionValue<number>
  reduced: boolean
}) {
  const Icon = step.icon
  const isLast = idx === total - 1
  const scale = useTransform(progress, step.scaleRange, [1, step.targetScale])
  const bodyOpacity = useTransform(progress, step.bodyDimRange, [1, step.bodyDimTarget])

  return (
    <div
      className="method-stack-slot"
      style={reduced ? undefined : { top: `${step.topOffset}px`, zIndex: idx + 1 }}
    >
      <motion.article
        className={`method-stack-card${isLast ? ' is-final' : ''}`}
        style={reduced ? undefined : { scale, transformOrigin: 'top center' }}
      >
        <span className="method-stack-hairline" aria-hidden="true" />
        <header className="method-stack-header">
          <div className="method-stack-tag">
            <span className="method-stack-dot" aria-hidden="true" />
            <span>{step.index} // {step.tag}</span>
          </div>
          <span className="method-stack-icon" aria-hidden="true">
            <Icon size={16} strokeWidth={2} />
          </span>
        </header>

        <motion.div
          className="method-stack-body"
          style={reduced ? undefined : { opacity: bodyOpacity }}
        >
          <h3>{step.title}</h3>
          <p>{step.description}</p>
          <StepArtifact index={step.index} />
        </motion.div>
      </motion.article>
    </div>
  )
}

export function MethodScrollStack({ destination }: { destination: string }) {
  const stackRef = useRef<HTMLDivElement>(null)
  const reduced = isReducedMotion()
  const [activeIndex, setActiveIndex] = useState(0)

  const { scrollYProgress } = useScroll({
    target: stackRef,
    offset: ['start 140px', 'end end'],
  })

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const next = latest >= 0.56 ? 2 : latest >= 0.2 ? 1 : 0
    setActiveIndex((prev) => (prev === next ? prev : next))
  })

  return (
    <section id="how-it-works" className="landing-section landing-method">
      <div className="landing-container landing-method-grid">
        <div className="landing-section-intro method-sticky-intro">
          <p className="landing-eyebrow">THE METHOD</p>
          <h2>
            Learn the logic.
            <br />
            <span>Then earn the answer.</span>
          </h2>
          <p>
            Definitions alone do not prepare you for a coding round. ApexCaliber connects the concept to the decision you make while solving a problem.
          </p>

          <ol className="method-step-rail" aria-label="Learning stages">
            {STEPS.map((step, i) => (
              <li key={step.index} className={activeIndex === i ? 'is-active' : undefined}>
                <span>{step.index}</span>
                <strong>{step.tag}</strong>
              </li>
            ))}
          </ol>

          <Link to={destination} className="landing-inline-link">
            Begin with the foundations <ArrowRight size={17} />
          </Link>
        </div>

        <div ref={stackRef} className="method-stack-column">
          {STEPS.map((step, idx) => (
            <StackCard
              key={step.index}
              step={step}
              idx={idx}
              total={STEPS.length}
              progress={scrollYProgress}
              reduced={reduced}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
