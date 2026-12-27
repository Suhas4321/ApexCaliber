import type { RunError, StoryCase, TestResult, Trace } from './types'
import type { DocsCardView } from '../components/lab/DocsDrawer'

export type LearningSummary = {
  concepts_mastered: number
  total_concepts: number
  challenges_solved: number
  total_challenges: number
}

export type LessonStep = {
  id: string
  title: string
  summary: string
  position: number
  mastered: boolean
  /** v3 lessons only; null for older lessons. Shown as Beginner / Core / Advanced (lib/levels.ts). */
  level: Level | null
  /** On the "Interview essentials" path. Its suggested order counts only fast-track prerequisites. */
  fast_track: boolean
  minutes: number | null
  /** What comes before it is done. Only picks the suggested next lesson: no lesson is ever locked. */
  ready: boolean
  prerequisites: string[]
  /** `gating: false` marks a prerequisite that adds context but isn't in the suggested order (fast-track rule).
   *  Older servers leave it out; treat that as gating. */
  prerequisite_details: Array<{ id: string; title: string; mastered: boolean; gating?: boolean }>
}

export type CueCard = {
  elevator_pitch: string
  pillars: string[]
  tradeoffs: string[]
  candidate_trap: string
}

export type LearningPath = {
  citadel_id: string
  modules: Array<{
    id: string
    title: string
    summary: string
    position: number
    completed: boolean
    cue_card: CueCard | null
    practice_challenges: Array<{ slug: string; title: string }>
    lessons: LessonStep[]
  }>
}

export type LabRefView = {
  slug: string
  title: string
  solved: boolean
  attempted?: boolean
  domain?: string
}

export type LessonDetail = LessonStep & {
  module_id: string
  citadel_id: string
  passed_checks: number[]
  content: LegacyLessonContent | LessonV3Content
  /** Practice questions that use this lesson (soft link, never locked). */
  practice_questions?: Array<{ slug: string; title: string; difficulty: string }>
  /** The design question this lesson asks the learner to draw. */
  board?: { id: string; title: string } | null
  labs?: {
    transfer: LabRefView
    review: LabRefView
  } | null
  mastery?: {
    checks_done: boolean
    lab_done: boolean
  } | null
}

/** The original lesson body (content/learning_paths.yaml). */
export type LegacyLessonContent = {
    format?: undefined
    situation: string
    explanation: string
    terms: Array<{ name: string; meaning: string }>
    worked_example: string
    second_example_prompt: string
    second_example: string
    misconception: string
    visual: LessonVisual | null
    checks: Array<{ prompt: string; choices: string[]; passed?: PassedCheck }>
    sources: string[]
    stories?: StoryCase[]
}

// ── Curriculum v3 (content/<track>/…/*.lesson.yaml, backend/app/curriculum_schema.py) ──
export type Level = 'beginner' | 'builder' | 'advanced'
export type FlowFigure = {
  kind: 'flow'; alt: string; caption?: string; motion: 'dashes' | 'dot' | 'draw'
  nodes: Array<{ id: string; label: string; sub?: string; accent?: boolean }>
  edges: Array<{ from: string; to: string; label?: string }>
}
export type SystemState = 'ok' | 'busy' | 'down'
export type SystemPartType = 'phone' | 'laptop' | 'server' | 'balancer' | 'database' | 'cache' | 'queue' | 'worker' | 'storage' | 'edge' | 'service'
export type SystemPart = {
  id: string; type: SystemPartType; label: string; tag?: string | null; at: [number, number]
  crowd?: boolean; fill?: number | null; state?: SystemState; appears?: number
}
export type SystemMove = { from: string; to: string; carry?: string | null }
export type SystemStep = {
  say: string; moves?: SystemMove[]; look?: string[]
  set?: Record<string, { state?: SystemState | null; tag?: string | null; fill?: number | null }>
}
export type SystemFigure = {
  kind: 'system'; alt: string; caption?: string
  parts: SystemPart[]; links: Array<{ from: string; to: string; later?: boolean }>; steps?: SystemStep[]
}
export type VectorFigure = { kind: 'vectors'; alt: string; caption?: string; points: Array<{ label: string; x: number; y: number; group?: string }>; query?: string }
export type TokenFigure = { kind: 'tokens'; alt: string; caption?: string; rows: Array<Array<{ text: string; id?: number }>>; row_labels?: string[] }
export type BarsFigure = { kind: 'bars'; alt: string; caption?: string; unit: 'percent' | 'plain'; bars: Array<{ label: string; value: number }> }
export type CodeFigure = { kind: 'code'; alt: string; caption?: string; lang: 'python' | 'json' | 'http' | 'sql' | 'text'; code: string }
export type CommandFigure = { kind: 'command'; alt: string; caption?: string; cmd: string; output: string; look: string }
export type GridCell = string | number | null
export type GridRow = { cells: GridCell[]; state?: 'kept' | 'removed' | 'added'; group?: number; note?: string }
export type Grid = { title: string; columns: string[]; rows: GridRow[]; highlight?: string[] }
export type TableFigure = { kind: 'table'; alt: string; caption?: string; tables: Grid[]; step?: string }
export type SchemaColumn = { name: string; type?: string; key?: 'PK' | 'FK' | 'PK FK' | 'UNIQUE'; ref?: string }
export type SchemaTable = { name: string; columns: SchemaColumn[] }
export type SchemaFigure = { kind: 'schema'; alt: string; caption?: string; tables: SchemaTable[]; after?: SchemaTable[] }
export type LessonFigure = FlowFigure | SystemFigure | VectorFigure | TokenFigure | BarsFigure | CodeFigure | CommandFigure | TableFigure | SchemaFigure
export type Predict = { prompt: string; choices: string[]; answer: number; reveal: string }
export type InterviewCard = {
  level: 'core' | 'why' | 'tradeoff' | 'scale'; question: string; weak: string; s15: string; s45: string
  followup: { question: string; answer: string }
}
export type Resource = { title: string; url: string; kind: 'video' | 'article' | 'tool' | 'paper' | 'docs' | 'course'; level: Level; minutes: number }
export type TextBlock = { text: string; figure?: LessonFigure }
export type AnnotatedExampleView = {
  title: string
  domain: string
  lines: Array<{ code: string; note?: string | null }>
}

/** Sent only for a check this learner has passed. `answer` is null for a typed check. */
export interface PassedCheck { answer: number | null; explanation: string }

export type LessonCheckItem =
  | { prompt: string; choices: string[]; typed?: false; passed?: PassedCheck }
  | { prompt: string; typed: true; choices?: undefined; passed?: PassedCheck }

export type ScenarioStory = { label: 'illustrative' | 'cited'; text: string; source?: { title: string; url: string } }

/** Lesson format v3.1: a scenario solved in code, with its trace made at build time. */
export type WorkedScenarioView = {
  domain: string
  story: ScenarioStory
  goal: string
  code: string
  entry: string
  walkthrough: Array<{ line: number; note: string }>
  trace: Trace
}

/** Lesson format v3.1: a different scenario for the learner (the solution is never sent). */
export type PracticeScenarioView = {
  domain: string
  story: ScenarioStory
  task: string
  function: { name: string; params: string[] }
  starter: string
  tests: Array<{ name: string; args: unknown[]; expected: unknown }>
  hints: string[]
}

/** POST /api/lessons/<id>/practice-run, and the same shape from the browser runner. Not recorded. */
export type PracticeRunResult = {
  passed: boolean
  passed_count: number
  total_count: number
  compile_error: RunError | null
  fatal_error: RunError | null
  results: TestResult[]
  trace: Trace | null
}

export type LessonV3Content = {
  format: 'v3'
  /** '3.1' when the lesson has the worked and practice scenarios. */
  format_version?: '3.1'
  worked_scenario?: WorkedScenarioView
  practice_scenario?: PracticeScenarioView
  tier: 'A' | 'B' | 'C'
  level: Level
  fast_track: boolean
  minutes: number
  as_of?: string
  sources: Array<{ title: string; url: string }>
  question?: string
  lifecycle?: string | null
  lifecycle_note?: string | null
  annotated_example?: AnnotatedExampleView | null
  docs_card?: DocsCardView | null
  idea?: TextBlock
  analogy?: TextBlock & { breaks: string }
  example?: TextBlock
  visual?: { intro?: string; figure?: LessonFigure; simulator?: { component: 'SamplingSimulator' | 'AttentionSimulator' | 'RetrievalPipelineSimulator' | 'AgentLoopFlow' | 'TrustBoundarySimulator' | 'RoundRobinSimulator' | 'InterleavingSimulator' | 'DeadlockSimulator' | 'PageFaultSimulator' | 'HolBlockingSimulator' | 'TlsHandshakeStepper' | 'UrlJourneySimulator' | 'TcpLifecycleSimulator' | 'QueryPipelineStepper' | 'JoinMatchSimulator' | 'WindowFunctionStepper' | 'BPlusTreeSimulator' | 'RateLimiterSimulator' | 'IsolationTimeline' | 'CorsPreflightSimulator' | 'TokenRotationSimulator' | 'EventLoopStarvationSimulator' | 'SerializableStrategies' | 'TailLatencySimulator' | 'RollingUpdateFlow' | 'KafkaPartitionSimulator' | 'LineCountBoard' | 'LiftSimulator' | 'KeyRing'; alt: string; config: Record<string, unknown> }; predict: Predict[] }
  real_life?: { use: string; story: { label: 'illustrative' | 'cited'; text: string; source?: { title: string; url: string } }; figure?: LessonFigure }
  engineer_note?: string
  reference?: { intro?: string; bullets: string[]; table?: { columns: string[]; rows: string[][] }; figure?: LessonFigure }
  checks: LessonCheckItem[]
  deck: InterviewCard[]
  resources: Resource[]
  deeper?: { summary: string; minutes: number; text: string }
}

export const isV3 = (c: LessonDetail['content']): c is LessonV3Content => c.format === 'v3'

export type CheckResult = {
  correct: boolean
  explanation: string
  passed_checks: number[]
  mastered: boolean
  checks_done?: boolean
  lab_pending?: { slug: string; title: string } | null
}

export type LessonVisual = {
  kind: 'race' | 'join' | 'model' | 'growth'
  title: string
  tracks: Array<{
    id: string
    title: string
    steps: Array<{ label: string; explanation: string; state: Record<string, string> }>
  }>
}
