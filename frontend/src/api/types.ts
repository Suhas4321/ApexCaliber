import type { DocsCardView } from '../components/lab/DocsDrawer'
import type { HttpEntry, LabScenarioView } from '../components/lab/HttpResultPanel'
import type { RawProblem } from '../components/lab/labResult'
import type { PrBugSpec } from '../components/lab/prReview'

export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type Rust = 'fresh' | 'dusty' | 'rusting' | 'rusted' | null
export type Status = 'new' | 'in_progress' | 'solved' | 'review_due'
export type VisualizerKind =
  | 'array_pointer'
  | 'stack_queue'
  | 'linked_list'
  | 'tree_recursion'
  | 'graph_grid'
  | 'dp_table'
  | 'sql_pipeline'
  | 'dataframe_pipeline'
  | 'concurrency_timeline'
  | 'http_lifecycle'
  | 'system_blueprint'
  | 'cache_relational'
  | 'network_flow'
  | 'memory_view'
  | 'auth_flow'
  | 'queue_flow'
  | 'token_flow'
  | 'vector_space'
  | 'rag_pipeline'
  | 'agent_state_graph'

export interface Progress {
  concept_done: boolean
  quiz_passed: boolean
  drills_passed: number[]
  solved: boolean
  studied_solution: boolean
  solved_at: string | null
  attempts: number
  hints_used: number
  confidence: number | null
  review_count: number
  last_practiced_at: string | null
  next_review_at: string | null
  status: Status
  rust: Rust
}

export interface QuestionSummary {
  slug: string
  lc: number
  title: string
  difficulty: Difficulty
  world_id: number
  position: number
  citadel_id?: string
  brick_layer?: number
  runner_type?: string
  visualizer: VisualizerKind
  patterns: string[]
  has_content: boolean
  leetcode_url: string
  progress: Progress
}

export interface World {
  id: number
  slug: string
  citadel_id?: string
  status?: 'live' | 'coming_soon'
  name: string
  tagline: string
  core_idea: string
  triggers: string[]
  total: number
  with_content: number
  solved: number
  due: number
  rust: Rust
  last_practiced_at: string | null
  questions: QuestionSummary[]
}

export interface FunctionSpec {
  kind: 'function' | 'design'
  name: string
  params: { name: string; type: string }[]
  returns: string
  compare: string
  inplace_arg: number | null
}

export interface TestCase {
  args: unknown
  expected: unknown
  note: string
}

export interface Drill {
  title: string
  skill: 'setup' | 'core' | 'edge'
  goal: string
  instructions: string
  function: FunctionSpec
  starter_code: string
  tests: TestCase[]
  solution: string
  hint: string
}

export interface Quiz {
  prompt: string
  options: string[]
  answer: number
  explanation: string
}

export interface StoryCase {
  id: string
  kind: 'production-bug' | 'wrong-pattern' | 'architecture-win' | 'system-map'
  tag: string
  title: string
  context: string
  trap: string
  resolution: string
  takeaway?: string
  /** A public write-up the story refers to (postmortem, engineering blog). The API sends null when there is none. */
  source_label?: string | null
  source_url?: string | null
}

export interface ComplexityStory {
  title: string
  summary: string
  rule: string
  trigger?: string | null
}

export interface LadderRung {
  name: string
  idea: string
  time: string
  space: string
  same_as?: 'brute_force' | 'solution' | null
  code?: Record<string, string>
}

export interface QuestionContent {
  slug: string
  lc: number
  citadel_id?: string
  brick_layer?: number
  runner_type?: string
  concept_trace?: any
  visual_demo?: any
  schema_sql?: string
  seed_sql?: string
  concept: {
    problem_it_solves: string
    brute_force: string
    brute_force_complexity: string
    key_insight: string
    real_world: string
  }
  statement: {
    clean: string
    oa_story: string
    trigger_keywords: string[]
    examples: { input: string; output: string; explanation: string }[]
    constraints: string[]
  }
  constraint_quiz: Quiz
  /** Step 1: how many steps the simple way takes at the biggest input (Python does ~10^7 per second). */
  speed_check?: { steps: number; note?: string | null }
  /** The big test. make, limit and seed are read by the runner (harness.run_scale). */
  scale?: { n: number; count_n: number; n_name?: string | null; make?: string; limit?: number; seed?: number } | null
  ladder?: LadderRung[]
  pattern_quiz: Quiz
  function: FunctionSpec
  starter_code: string
  tests: TestCase[]
  visualize_test: number
  drills: Drill[]
  hints: string[]
  solution: { code: string; explanation: string; time: string; space: string; brute_force_code: string }
  pitch_script: string
  twist: { lc: number; title: string; why: string }
  viz: VizConfig
  journey?: JourneyStage[] | null
  stories?: StoryCase[]
  complexity_story?: ComplexityStory | null
}

export interface PredictionChoice {
  id: string
  label: string
  explanation: string
  is_correct?: boolean
}

export interface PoePrediction {
  prompt: string
  choices: PredictionChoice[]
  revealed_explanation: string
}

export interface ControlDefinition {
  id: string
  label: string
  type: 'slider' | 'select' | 'toggle' | 'button'
  default: unknown
  options?: string[] | number[]
  min?: number
  max?: number
  step?: number
  description?: string
}

export interface ApexTraceEnvelope {
  version: 'apex.trace.v1'
  session_id?: string
  topic_slug?: string
  stage_id?: string
  timestamp_ms: number
  source: 'mode_a_simulator' | 'mode_b_lab'
  event_family: 'http' | 'network' | 'storage' | 'memory' | 'concurrency' | 'auth' | 'queue' | 'ai'
  event_type: string
  payload: Record<string, unknown>
  annotations?: {
    highlight_nodes?: string[]
    log_level?: 'info' | 'warn' | 'error' | 'success'
    callout_message?: string
  }
}

export interface JourneyStage {
  id: string
  title: string
  subtitle?: string
  foundation?: {
    goal: string
    plain_language: string
    terms?: { name: string; meaning: string }[]
    worked_example?: string
  }
  scenario: string
  mechanism: string
  prediction?: PoePrediction | null
  controls?: ControlDefinition[]
  visualizer_type?: string
  visualizer_config?: Record<string, unknown>
  default_trace?: ApexTraceEnvelope[] | Record<string, unknown>[]
  lab_starter_code?: string | null
  lab_solution?: string | null
  lab_tests?: TestCase[]
}

export interface VizConfig {
  title?: string
  complexity?: { time?: string; space?: string }
  line_notes?: Record<number | string, string | { caption?: string; why?: string }>
  style?: 'bars' | 'cubes' | 'flat'
  arrays?: string[]
  pointers?: string[]
  window?: [string, string] | null
  maps?: string[]
  watch?: string[]
  [key: string]: unknown
}

export interface Pitch {
  brute_force: string
  trigger: string
  intuition: string
  complexity: string
  updated_at?: string | null
}

export interface LabView {
  kind: 'build' | 'review'
  domain: string
  fixtures: string[]
  scenarios: LabScenarioView[]
  rules: string[]
  slots: Array<{ id: string; index: number }>
  bugs: PrBugSpec[] | null
  base_code?: string | null
}

export interface LabContextView {
  lesson_id: string
  role: 'transfer' | 'review'
  docs_card: DocsCardView | null
}

export interface QuestionDetail extends QuestionSummary {
  world_name: string
  world_total: number
  content: QuestionContent | null
  pitch: Pitch
  drafts: Record<string, string>
  prev_slug: string | null
  next_slug: string | null
  required_lessons: Array<{ id: string; title: string; mastered: boolean }>
  /** Python lessons that list this question as practice. Optional reading, never a lock. */
  python_lessons?: Array<{ id: string; title: string }>
  /** DSA: lessons this problem needs, main lesson last (content/dsa/problem_lessons.yaml). Never a lock. */
  lesson_tags?: LessonTag[]
  python_basics_started?: boolean
  lab_view?: LabView | null
  lab_context?: LabContextView | null
}

export interface RunError {
  type: string
  message: string
  line: number | null
}

export interface TestResult {
  index: number
  passed: boolean
  expected: unknown
  actual: unknown
  error: RunError | null
  stdout: string
  runtime_ms: number
  problems?: RawProblem[]
  heartbeat?: { ticks: number; needed: number } | null
  http?: HttpEntry[]
}

// ---- Trace (see backend/app/runner/harness.py) ----

export type TraceValue =
  | null
  | boolean
  | number
  | string
  | TraceValue[]
  | { $ref: number }
  | { $dict: [TraceValue, TraceValue][]; $kind?: string; $more?: number }
  | { $set: TraceValue[] }
  | { $tuple: TraceValue[] }
  | { $deque: TraceValue[] }
  | { $inf: 1 | -1 }
  | { $nan: true }
  | { $more: number }
  | { $repr: string }

export interface HeapObject {
  type: string
  fields: Record<string, TraceValue>
}

export interface TraceFrame {
  id: number
  func: string
  line: number
  locals: Record<string, TraceValue>
}

export interface TraceStep {
  /** suspend and resume: an await or a yield pausing and picking up again (trace engine v2). */
  event: 'call' | 'line' | 'return' | 'exception' | 'pipeline_step' | 'suspend' | 'resume'
  line: number
  func: string
  depth: number
  frames: TraceFrame[]
  heap: Record<string, HeapObject>
  return_value?: TraceValue
  return_heap?: Record<string, HeapObject>
  exception?: string
  /** On call events: the function's parameter names (excludes closure variables). */
  params?: string[]
  /** Trace engine v2: `main`, `task:<name>` or `thread:<name>`. */
  lane?: string
  /** Trace engine v2: the exception that ended this frame, on a return event. */
  raised?: string
  sql_state?: any
  df_state?: any
  concurrency_state?: any
  http_state?: any
  blueprint_state?: any
  title?: string
  description?: string
  focus?: number[]
}

export interface Trace {
  test_index: number
  steps: TraceStep[]
  line_info?: Record<string, {
    text: string
    kinds: string[]
    subscripts: string[]
  }>
  truncated: boolean
  error: RunError | null
  /** Trace engine v2 (practical runs): lanes in order, their labels, and what was printed. */
  type?: string
  /** Why a truncated trace stopped: the step cap or the time limit. */
  stopped?: 'steps' | 'time' | null
  lanes?: string[]
  lane_labels?: Record<string, string>
  output?: TraceOutputLine[]
}

export interface TraceOutputLine {
  /** Number of steps recorded before this text was printed. */
  step: number
  lane: string
  text: string
}

export interface RunResult {
  target: string
  passed: boolean
  passed_count: number
  total_count: number
  compile_error: RunError | null
  fatal_error: RunError | null
  results: TestResult[]
  trace: Trace | null
  progress: Progress
  custom: boolean
  /** The big generated test and the estimated growth (only when every normal test passed). */
  scale?: ScaleResult | null
  unlocked_lessons?: string[]
}

export interface ScaleResult {
  n: number
  passed: boolean
  too_slow: boolean
  runtime_ms: number | null
  limit_ms: number | null
  reference_ms: number | null
  error: string | null
  estimate: {
    label: string
    exponent: number | null
    maybe: string | null
    /** A hidden scan, confirmed by a too-slow big test, raised the label above the line-count growth. */
    raised?: boolean
    sizes: number[]
    steps: Array<number | null>
    notes: Array<{ line: number; text: string }>
    sort: boolean
  } | null
}

export interface ReviewItem {
  slug: string
  lc: number
  title: string
  difficulty: Difficulty
  world_id: number
  world_name: string
  confidence: number | null
  next_review_at: string | null
  overdue_days: number
}

export interface ReviewQueue {
  due: ReviewItem[]
  upcoming: ReviewItem[]
  rusting_worlds: { world_id: number; world_name: string; rust: Rust; last_practiced_at: string | null }[]
}

// ---- AI coach & cheat-sheet ----

export interface CoachStatus {
  enabled: boolean
  provider: string | null
  model: string | null
}

export interface CoachReply {
  enabled: boolean
  reply: string | null
  error: string | null
  fallback_hints: string[]
  fallback_script: string
}

export interface CheatSheet {
  world_id: number
  name: string
  tagline: string
  core_idea: string
  triggers: string[]
  patterns: {
    slug: string
    lc: number
    title: string
    difficulty: Difficulty
    patterns: string[]
    trigger_keywords: string[]
    key_insight: string
    time: string
    space: string
  }[]
  solved: {
    slug: string
    lc: number
    title: string
    difficulty: Difficulty
    confidence: number | null
    pitch: Pitch
    code: string
    code_source: 'passing_submission' | 'draft' | 'reference'
    time: string
    space: string
  }[]
}

export interface ActivityEvent {
  t: string
  kind: 'solve' | 'drill'
  passed: boolean
  slug: string
}

export interface PeakStat {
  id: string
  name: string
  short_name: string
  numeral: string
  accent: string
  icon: string
  solved: number
  total: number
  mastery: number
}

export interface RustCamp {
  slug: string
  title: string
  world_slug: string
  world_title: string
  citadel_id: string
  rust: 'rusting' | 'rusted'
  box: number
  next_review_at: string | null
  last_practiced_at: string | null
}

export interface WeakestLesson {
  slug: string
  title: string
  world_slug: string
  world_title: string
  citadel_id: string
  confidence: number | null
  attempts: number
  solved: boolean
}

export interface ActivityDay {
  date: string
  count: number
  level: number
}

export interface ThisWeekDay {
  day: string
  date: string
  count: number
}

export interface WorldMastery {
  slug: string
  order: number
  title: string
  citadel_id: string
  solved: number
  total: number
  mastery: number
}

export interface TimelineEvent {
  id: number
  question_slug: string
  question_title: string
  target: string
  passed: boolean
  passed_count: number
  total_count: number
  created_at: string
}

export interface MonthlyCalendarDay {
  date: string
  count: number
  status: 'overclock' | 'active' | 'freeze' | 'idle'
}

export interface CitadelSeal {
  citadel_id: string
  numeral: string
  name: string
  accent: string
  unlocked: boolean
  solved: number
  total: number
  lessons_solved?: number
  lessons_total?: number
  pct?: number
  tier_index?: number
  current_title?: string | null
  next_title?: string
  next_threshold_pct?: number
}

export interface AchievementBadge {
  id: string
  title: string
  description: string
  icon: string
  unlocked: boolean
}

export interface StatsResponse {
  level: number
  xp: number
  level_xp: number
  streak: number
  longest_streak?: number
  hotfix_tickets_remaining?: number
  hotfix_tickets_used?: number
  hotfix_tickets_capacity?: number
  overclock_days?: number
  monthly_calendar?: MonthlyCalendarDay[]
  total_solved: number
  total_questions: number
  lessons_mastered?: number
  lessons_total?: number
  readiness_score: number
  peaks: PeakStat[]
  first_try_pass_rate: number | null
  average_hints: number | null
  average_confidence: number | null
  rust_camps: RustCamp[]
  reviews_due_today: number
  reviews_due_this_week: number
  weakest_lessons: WeakestLesson[]
  activity_20_weeks: ActivityDay[]
  activity_this_week: ThisWeekDay[]
  world_mastery: WorldMastery[]
  recent_timeline: TimelineEvent[]
  seals: CitadelSeal[]
  badges: AchievementBadge[]
}

/** A lesson tagged on a problem or topic, with the learner's state. `known` = "I know this" (not mastery). */
export interface LessonTag { id: string; title: string; mastered: boolean; known: boolean }
