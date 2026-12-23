/**
 * Curriculum v3 lesson body: the fixed 10-step arc (01_GENAI § 2) for tier A/B lessons, and the short
 * reference card for tier C. The page shell (lesson list, header, checks API, What's next, On this page)
 * stays in LessonPage; checks are passed in as a slot so grading works exactly as for older lessons.
 *
 * Learner-psychology rules this file carries out:
 *  - visible progress: every section says "Step n of N";
 *  - guess before you're told: the step-5 visual stays hidden until the learner guesses (or skips);
 *  - a picture beside the text: small figures sit to the right on wide screens and under the text on phones;
 *  - short asides: "AI engineer must know" sits in its own box;
 *  - curiosity: the interviewer's follow-up hides behind "What they ask next";
 *  - no word left unexplained: the first hard word is underlined and opens its meaning (content/glossary.yaml);
 *  - few choices: at most 2 go-deeper links, at the end; "Go deeper" is collapsed and optional.
 */
import * as Accordion from '@radix-ui/react-accordion'
import * as Tabs from '@radix-ui/react-tabs'
import { BookOpen, ChevronDown, ExternalLink, Lightbulb, PencilLine, PlayCircle, Star, Wrench } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { AnnotatedExampleView, InterviewCard, LessonFigure, LessonV3Content, Predict, Resource } from '../../api/learningTypes'
import DocsDrawer from '../lab/DocsDrawer'
import { LifecycleStrip } from '../lab/LifecycleStrip'
import ChoiceGroup from '../learn/ChoiceGroup'
import { needsFullWidth } from '../../lib/figureRoom'
import { planWords, splitBlocks, type GlossaryWord } from '../../lib/glossary'
import InlineCodeText from '../ui/InlineCodeText'
import { WordPlanContext } from '../ui/WordPlanContext'
import { Figure } from './Figures'
import AttentionSimulator, { type AttentionConfig } from './AttentionSimulator'
import RetrievalPipelineSimulator, { type RetrievalConfig } from './RetrievalPipelineSimulator'
import AgentLoopFlow, { type AgentConfig } from './AgentLoopFlow'
import TrustBoundarySimulator, { type TrustConfig } from './TrustBoundarySimulator'
import SamplingSimulator, { type SamplingConfig } from './SamplingSimulator'
import RoundRobinSimulator, { type RRConfig } from './RoundRobinSimulator'
import InterleavingSimulator, { type InterleavingConfig } from './InterleavingSimulator'
import DeadlockSimulator, { type DeadlockConfig } from './DeadlockSimulator'
import PageFaultSimulator, { type PageFaultConfig } from './PageFaultSimulator'
import HolBlockingSimulator, { type HolConfig } from './HolBlockingSimulator'
import TlsHandshakeStepper, { type TlsConfig } from './TlsHandshakeStepper'
import UrlJourneySimulator, { type UrlJourneyConfig } from './UrlJourneySimulator'
import TcpLifecycleSimulator, { type TcpLifecycleConfig } from './TcpLifecycleSimulator'
import QueryPipelineStepper, { type QueryPipelineConfig } from './QueryPipelineStepper'
import JoinMatchSimulator, { type JoinConfig } from './JoinMatchSimulator'
import WindowFunctionStepper, { type WindowConfig } from './WindowFunctionStepper'
import BPlusTreeSimulator, { type BPlusTreeConfig } from './BPlusTreeSimulator'
import RateLimiterSimulator, { type RateLimiterConfig } from './RateLimiterSimulator'
import IsolationTimeline, { type IsolationConfig } from './IsolationTimeline'
import SerializableStrategies, { type SerializableConfig } from './SerializableStrategies'
import TailLatencySimulator, { type TailConfig } from './TailLatencySimulator'
import RollingUpdateFlow, { type RolloutConfig } from './RollingUpdateFlow'
import KafkaPartitionSimulator, { type LagConfig } from './KafkaPartitionSimulator'
import CorsPreflightSimulator, { type CorsConfig } from './CorsPreflightSimulator'
import TokenRotationSimulator, { type RotationConfig } from './TokenRotationSimulator'
import LineCountBoard from './LineCountBoard'
import LiftSimulator from './LiftSimulator'
import KeyRing from './KeyRing'
import type { LineCountsConfig } from './lineCounts'
import type { LiftConfig } from './lift'
import type { RingConfig } from './ringPlaces'
import EventLoopStarvationSimulator, { type StarvationConfig } from './EventLoopStarvationSimulator'
import { v3Sections } from './sections'
import { PracticeScenario, WorkedScenario } from './ScenarioSteps'
import { LEVEL_LABEL } from '../../lib/levels'
import './curriculum.css'


export default function LessonV3Body({
  c,
  checks,
  lessonId = '',
  board,
  onLifecyclePredicted,
  onDocsOpened,
}: {
  c: LessonV3Content
  checks: ReactNode
  lessonId?: string
  board?: { id: string; title: string } | null
  onLifecyclePredicted?: (props: { lesson_id: string; guess: string; correct: boolean }) => void
  onDocsOpened?: () => void
}) {
  const steps = v3Sections(c)
  const glossary = useGlossary()
  const words = useMemo(() => planWords(c, lessonId, glossary), [c, lessonId, glossary])

  return (
    <WordPlanContext value={words}>
    <div className="cv-lesson">
      <p className="cv-meta">
        <span className="cv-chip">{LEVEL_LABEL[c.level]}</span>
        <span>{c.minutes} min</span>
        {c.fast_track && <span className="cv-chip cv-chip--key"><Star size={12} aria-hidden /> Interview essential</span>}
        {c.as_of && <span>Checked {formatAsOf(c.as_of)}</span>}
      </p>

      {c.tier === 'C' && c.reference ? (
        <Step steps={steps} id="essentials">
          {c.lifecycle && (
            <LifecycleStrip
              lessonId={lessonId}
              stage={c.lifecycle}
              note={c.lifecycle_note}
              question={c.question}
              onPredicted={onLifecyclePredicted}
            />
          )}
          <Split figure={c.reference.figure}>
            {c.reference.intro && <Rich text={c.reference.intro} />}
            {c.reference.bullets.length > 0 && <ul className="cv-bullets">{c.reference.bullets.map((b) => <li key={b}><InlineCodeText text={b} /></li>)}</ul>}
          </Split>
          {c.reference.table && <RefTable table={c.reference.table} />}
          {c.annotated_example && <AnnotatedExample example={c.annotated_example} docsCard={c.docs_card} onDocsOpened={onDocsOpened} />}
          {c.engineer_note && <MustKnow text={c.engineer_note} />}
        </Step>
      ) : null}
      {c.tier === 'C' && c.reference && c.worked_scenario && <Step steps={steps} id="worked"><WorkedScenario s={c.worked_scenario} /></Step>}
      {c.tier !== 'C' || !c.reference ? <>
        <Step steps={steps} id="question"><p className="cv-question"><InlineCodeText text={c.question!} /></p></Step>
        <Step steps={steps} id="idea"><Split figure={c.idea!.figure}><Rich text={c.idea!.text} /></Split></Step>
        <Step steps={steps} id="analogy">
          <Split figure={c.analogy!.figure}>
            <Rich text={c.analogy!.text} />
            <div className="cv-breaks">
              <p className="cv-breaks__h">Where this analogy breaks</p>
              <Rich text={c.analogy!.breaks} />
            </div>
          </Split>
        </Step>
        {c.lifecycle && (
          <div className="cv-lifecycle-wrap">
            <LifecycleStrip
              lessonId={lessonId}
              stage={c.lifecycle}
              note={c.lifecycle_note}
              question={c.question}
              onPredicted={onLifecyclePredicted}
            />
          </div>
        )}
        <Step steps={steps} id="example">
          <Split figure={c.example!.figure}><Rich text={c.example!.text} /></Split>
          {c.annotated_example ? (
            <AnnotatedExample example={c.annotated_example} docsCard={c.docs_card} onDocsOpened={onDocsOpened} />
          ) : c.docs_card ? (
            <div className="mt-4">
              <DocsDrawer card={c.docs_card} onOpened={onDocsOpened} />
            </div>
          ) : null}
          {board && <Link to={`/tracks/system_design/draw/${board.id}`} className="ds-btn ds-btn--primary mt-5 no-underline"><PencilLine size={17} aria-hidden /> Draw it on the board</Link>}
        </Step>
        <Step steps={steps} id="see-it"><SeeIt c={c} /></Step>
        <Step steps={steps} id="real-life">
          <Split figure={c.real_life!.figure}>
            <Rich text={c.real_life!.use} />
            <div className="cv-story">
              <span className="ds-badge">{c.real_life!.story.label === 'cited' ? 'From a public report' : 'Illustrative scenario'}</span>
              <Rich text={c.real_life!.story.text} />
              {c.real_life!.story.source && <a href={c.real_life!.story.source.url} target="_blank" rel="noreferrer" className="cv-link">{c.real_life!.story.source.title}</a>}
            </div>
          </Split>
        </Step>
        {c.worked_scenario && <Step steps={steps} id="worked"><WorkedScenario s={c.worked_scenario} /></Step>}
        {c.practice_scenario && <Step steps={steps} id="practise"><PracticeScenario s={c.practice_scenario} lessonId={lessonId} /></Step>}
        <Step steps={steps} id="must-know"><MustKnow text={c.engineer_note!} /></Step>
      </> : null}

      <Step steps={steps} id="check">{checks}</Step>
      <Step steps={steps} id="interview"><Ladder deck={c.deck} /></Step>
      <Step steps={steps} id="next-read">
        <Resources items={c.resources} />
        {c.deeper && <Deeper deeper={c.deeper} />}
      </Step>
    </div>
    </WordPlanContext>
  )
}

let glossaryRequest: Promise<GlossaryWord[]> | undefined

/** The word list, asked for once per visit. A lesson reads fine without it, so a failure only means no underlines. */
function useGlossary(): GlossaryWord[] {
  const [glossary, setGlossary] = useState<GlossaryWord[]>([])
  useEffect(() => {
    let live = true
    glossaryRequest ??= api.glossary()
    glossaryRequest.then((list) => { if (live) setGlossary(list) }, () => { glossaryRequest = undefined })
    return () => { live = false }
  }, [])
  return glossary
}

function formatAsOf(v: string) {
  const [y, m] = v.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

function Step({ id, steps, children }: { id: string; steps: [string, string][]; children: ReactNode }) {
  const n = steps.findIndex(([s]) => s === id) + 1
  const total = steps.length
  const title = steps[n - 1][1]
  return (
    <section id={id} className="cv-step" aria-labelledby={`${id}-h`}>
      <p className="cv-step__n" aria-hidden>Step {n} of {total}</p>
      <h2 id={`${id}-h`} className="cv-step__h"><span className="sr-only">Step {n} of {total}: </span>{title}</h2>
      {children}
    </section>
  )
}

/** Paragraphs split on blank lines; lines starting "- " become a list. Inline `code` and **bold** work. */
export function Rich({ text }: { text: string }) {
  return (
    <div className="ds-prose cv-prose">
      {splitBlocks(text).map((block, i) => block.list
        ? <ul key={i} className="cv-bullets">{block.items.map((item, j) => <li key={j}><InlineCodeText text={item} /></li>)}</ul>
        : <p key={i}><InlineCodeText text={block.items[0]} /></p>)}
    </div>
  )
}

/** Text with its picture: right on wide screens, below on phones. */
function Split({ figure, children }: { figure?: LessonFigure; children: ReactNode }) {
  if (!figure) return <div className="cv-text">{children}</div>
  if (needsFullWidth(figure)) return <div className="cv-text">{children}<Figure fig={figure} /></div>
  return (
    <div className="cv-split">
      <div className="cv-text">{children}</div>
      <div className="cv-split__fig"><Figure fig={figure} compact /></div>
    </div>
  )
}

function AnnotatedExample({
  example,
  docsCard,
  onDocsOpened,
}: {
  example: AnnotatedExampleView
  docsCard?: LessonV3Content['docs_card']
  onDocsOpened?: () => void
}) {
  return (
    <div className="la-card">
      <div className="la-head">
        <div>
          <h3 className="la-title">{example.title}</h3>
          <span className="lab-chip">{example.domain} · illustrative</span>
        </div>
        {docsCard ? <DocsDrawer card={docsCard} onOpened={onDocsOpened} /> : null}
      </div>
      <div className="la-code" data-zone="night">
        {example.lines.map((row, idx) => (
          <div key={idx} className={`la-row${row.note ? ' has-note' : ''}`}>
            <span className="la-ln">{idx + 1}</span>
            <code className="la-src">{row.code || ' '}</code>
            {row.note ? <span className="la-note">{row.note}</span> : null}
          </div>
        ))}
      </div>
    </div>
  )
}

function MustKnow({ text }: { text: string }) {
  return (
    <aside className="cv-mustknow" aria-label="AI engineer must know">
      <Wrench size={16} aria-hidden className="cv-mustknow__icon" />
      <p><InlineCodeText text={text} /></p>
    </aside>
  )
}

function RefTable({ table }: { table: { columns: string[]; rows: string[][] } }) {
  return (
    <div className="cv-table-wrap">
      <table className="cv-table">
        <thead><tr>{table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((cell, j) => j === 0 ? <th key={j} scope="row"><InlineCodeText text={cell} /></th> : <td key={j} data-label={table.columns[j]}><InlineCodeText text={cell} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

/** Step 5: the first predict question gates the picture; any further ones sit under it as "try it". */
function SeeIt({ c }: { c: LessonV3Content }) {
  const v = c.visual!
  const [open, setOpen] = useState(false)
  const [first, ...rest] = v.predict
  return (
    <>
      {v.intro && <Rich text={v.intro} />}
      <PredictCard p={first} index={0} gate onDone={() => setOpen(true)} />
      {open && (
        <div className="cv-visual ds-reveal">
          {v.figure && <Figure fig={v.figure} />}
          {v.simulator?.component === 'SamplingSimulator' && <SamplingSimulator config={v.simulator.config as SamplingConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'AttentionSimulator' && <AttentionSimulator config={v.simulator.config as unknown as AttentionConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'RetrievalPipelineSimulator' && <RetrievalPipelineSimulator config={v.simulator.config as unknown as RetrievalConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'AgentLoopFlow' && <AgentLoopFlow config={v.simulator.config as unknown as AgentConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'InterleavingSimulator' && <InterleavingSimulator config={v.simulator.config as unknown as InterleavingConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'DeadlockSimulator' && <DeadlockSimulator config={v.simulator.config as unknown as DeadlockConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'PageFaultSimulator' && <PageFaultSimulator config={v.simulator.config as unknown as PageFaultConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'RoundRobinSimulator' && <RoundRobinSimulator config={v.simulator.config as unknown as RRConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'HolBlockingSimulator' && <HolBlockingSimulator config={v.simulator.config as unknown as HolConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'TlsHandshakeStepper' && <TlsHandshakeStepper config={v.simulator.config as unknown as TlsConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'UrlJourneySimulator' && <UrlJourneySimulator config={v.simulator.config as unknown as UrlJourneyConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'TcpLifecycleSimulator' && <TcpLifecycleSimulator config={v.simulator.config as unknown as TcpLifecycleConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'QueryPipelineStepper' && <QueryPipelineStepper config={v.simulator.config as unknown as QueryPipelineConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'JoinMatchSimulator' && <JoinMatchSimulator config={v.simulator.config as unknown as JoinConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'WindowFunctionStepper' && <WindowFunctionStepper config={v.simulator.config as unknown as WindowConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'BPlusTreeSimulator' && <BPlusTreeSimulator config={v.simulator.config as unknown as BPlusTreeConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'RateLimiterSimulator' && <RateLimiterSimulator config={v.simulator.config as unknown as RateLimiterConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'IsolationTimeline' && <IsolationTimeline config={v.simulator.config as unknown as IsolationConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'SerializableStrategies' && <SerializableStrategies config={v.simulator.config as unknown as SerializableConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'TailLatencySimulator' && <TailLatencySimulator config={v.simulator.config as unknown as TailConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'RollingUpdateFlow' && <RollingUpdateFlow config={v.simulator.config as unknown as RolloutConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'KafkaPartitionSimulator' && <KafkaPartitionSimulator config={v.simulator.config as unknown as LagConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'CorsPreflightSimulator' && <CorsPreflightSimulator config={v.simulator.config as unknown as CorsConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'TokenRotationSimulator' && <TokenRotationSimulator config={v.simulator.config as unknown as RotationConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'EventLoopStarvationSimulator' && <EventLoopStarvationSimulator config={v.simulator.config as unknown as StarvationConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'LineCountBoard' && <LineCountBoard config={v.simulator.config as LineCountsConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'LiftSimulator' && <LiftSimulator config={v.simulator.config as LiftConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'KeyRing' && <KeyRing config={v.simulator.config as RingConfig} alt={v.simulator.alt} />}
          {v.simulator?.component === 'TrustBoundarySimulator' && <TrustBoundarySimulator config={v.simulator.config as unknown as TrustConfig} alt={v.simulator.alt} />}
          {rest.map((p, i) => <PredictCard key={i} p={p} index={i + 1} />)}
        </div>
      )}
    </>
  )
}

function PredictCard({ p, index, gate, onDone }: { p: Predict; index: number; gate?: boolean; onDone?: () => void }) {
  const [picked, setPicked] = useState<number>()
  const [locked, setLocked] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const id = `predict-${index}`
  const right = locked && picked === p.answer
  return (
    <div className="cv-predict">
      <p className="cv-predict__k"><Lightbulb size={14} aria-hidden /> {gate ? 'Guess first, then see' : 'Try it'}</p>
      <h3 id={id} className="cv-predict__q"><InlineCodeText text={p.prompt} /></h3>
      <ChoiceGroup labelledBy={id} choices={p.choices} picked={picked} disabled={locked || skipped}
        result={locked && picked !== undefined ? (right ? 'correct' : 'incorrect') : undefined} onPick={setPicked} />
      {!locked && !skipped ? (
        <div className="cv-predict__actions">
          <button type="button" className="ds-btn ds-btn--primary ds-btn--s" disabled={picked === undefined} onClick={() => { setLocked(true); onDone?.() }}>Lock in my guess</button>
          {gate && <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={() => { setSkipped(true); onDone?.() }}>Show me without guessing</button>}
        </div>
      ) : (
        <p role="status" className="cv-predict__reveal ds-reveal">
          {locked && <strong>{right ? 'You called it. ' : 'Good guess to test. '}</strong>}
          {skipped && <strong>The answer: </strong>}
          <InlineCodeText text={p.reveal} />
        </p>
      )}
    </div>
  )
}

const LADDER = [['weak', 'Weak answer'], ['s15', '15 seconds'], ['s45', '45 seconds']] as const

function Ladder({ deck }: { deck: InterviewCard[] }) {
  return (
    <>
      <p className="cv-hint">Say your own answer out loud first. Then compare: the weak answer is what nervous candidates say; the 15- and 45-second answers are what lands.</p>
      <ol className="cv-ladder">
        {deck.map((card, i) => (
          <li key={i} className="cv-card">
            <p className="cv-card__level">{card.level === 'tradeoff' ? 'Trade-off' : card.level[0].toUpperCase() + card.level.slice(1)}</p>
            <h3 className="cv-card__q"><InlineCodeText text={card.question} /></h3>
            <Tabs.Root defaultValue="s15" className="cv-card__tabs">
              <Tabs.List className="ds-seg" aria-label="Answer length">
                {LADDER.map(([k, label]) => <Tabs.Trigger key={k} value={k} className="cv-tab">{label}</Tabs.Trigger>)}
              </Tabs.List>
              {LADDER.map(([k]) => (
                <Tabs.Content key={k} value={k} className="cv-card__a" data-weak={k === 'weak' || undefined}>
                  {k === 'weak' && <p className="cv-card__warn">Avoid: true, but shallow.</p>}
                  <p><InlineCodeText text={card[k]} /></p>
                </Tabs.Content>
              ))}
            </Tabs.Root>
            <details className="cv-followup">
              <summary>What they ask next</summary>
              <p className="cv-followup__q"><InlineCodeText text={card.followup.question} /></p>
              <p><InlineCodeText text={card.followup.answer} /></p>
            </details>
          </li>
        ))}
      </ol>
    </>
  )
}

const KIND = { video: ['Watch next', PlayCircle], tool: ['Try next', Wrench], article: ['Read next', BookOpen], paper: ['Read next', BookOpen], docs: ['Read next', BookOpen], course: ['Study next', BookOpen] } as const

function Resources({ items }: { items: Resource[] }) {
  return (
    <ul className="cv-resources">
      {items.map((r) => {
        const [label, Icon] = KIND[r.kind]
        return (
          <li key={r.url}>
            <a href={r.url} target="_blank" rel="noreferrer" className="cv-resource">
              <span className="cv-resource__k"><Icon size={14} aria-hidden /> {label} · {r.minutes} min · {LEVEL_LABEL[r.level]}</span>
              <span className="cv-resource__t">{r.title} <ExternalLink size={13} aria-hidden /><span className="sr-only"> (opens in a new tab)</span></span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function Deeper({ deeper }: { deeper: NonNullable<LessonV3Content['deeper']> }) {
  return (
    <Accordion.Root type="single" collapsible className="cv-deeper">
      <Accordion.Item value="deeper">
        <Accordion.Header>
          <Accordion.Trigger className="cv-deeper__trigger group">
            <span className="cv-deeper__t">Go deeper <span className="cv-deeper__m">optional · {deeper.minutes} min</span></span>
            <span className="cv-deeper__s">{deeper.summary}</span>
            <ChevronDown size={16} aria-hidden className="ds-accordion-chevron cv-deeper__chev" />
          </Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content className="ds-accordion-content">
          <div className="cv-deeper__body"><Rich text={deeper.text} /></div>
        </Accordion.Content>
      </Accordion.Item>
    </Accordion.Root>
  )
}
