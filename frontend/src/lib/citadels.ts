import curriculumData from './curriculum.json'

export interface Citadel {
  id: string
  name: string
  shortName: string
  numeral: string
  icon: string
  tagline: string
  description: string
  worldIds: number[]
  tiers: number[][]
  edges: [number, number][]
  themeColor: string
}

const CITADEL_ICONS: Record<string, string> = {
  dsa: 'code',
  python_data: 'terminal',
  sql_dbms: 'database',
  os_concurrency: 'cpu',
  backend_apis: 'server',
  ai_resume: 'sparkles',
  computer_networking: 'globe',
  infra_messaging: 'server',
  system_design: 'network',
  interview_prep: 'compass',
}

interface RawCitadel {
  id: string
  numeral: string
  name: string
  short_name: string
  accent: string
  tagline: string
  description: string
  tiers: number[][]
  edges: number[][]
}

export const PEAK_ACCENTS_DARK: Record<string, string> = {
  dsa: '#00FF88',
  python_data: '#00FF88',
  sql_dbms: '#00FF88',
  os_concurrency: '#00FF88',
  backend_apis: '#00FF88',
  ai_resume: '#00FF88',
  computer_networking: '#00FF88',
  infra_messaging: '#00FF88',
  system_design: '#00FF88',
  interview_prep: '#00FF88',
}

export const PEAK_ACCENTS_LIGHT: Record<string, string> = {
  dsa: '#047857',
  python_data: '#047857',
  sql_dbms: '#047857',
  os_concurrency: '#047857',
  backend_apis: '#047857',
  ai_resume: '#047857',
  computer_networking: '#047857',
  infra_messaging: '#047857',
  system_design: '#047857',
  interview_prep: '#047857',
}

export const PEAK_ACCENTS: Record<string, string> = PEAK_ACCENTS_DARK

export function getCitadelAccent(citadelId: string, isLight = false): string {
  return isLight ? (PEAK_ACCENTS_LIGHT[citadelId] ?? '#047857') : (PEAK_ACCENTS_DARK[citadelId] ?? '#00FF88')
}

// Archived worlds (the private Resume Defense module) stay out of public track lists (UI_UX_PLAN § 8.1).
const ARCHIVED = new Set(
  (((curriculumData as unknown) as { worlds?: { id: number; status?: string }[] }).worlds || [])
    .filter((w) => w.status === 'archived')
    .map((w) => w.id),
)

export const CITADELS: Citadel[] = (((curriculumData as unknown) as { citadels?: RawCitadel[] }).citadels || []).map((raw) => {
  const tiers = raw.tiers.map((tier) => tier.filter((id) => !ARCHIVED.has(id))).filter((tier) => tier.length > 0)
  const worldIds = tiers.flat()
  return {
    id: raw.id,
    name: raw.name,
    shortName: raw.short_name,
    numeral: raw.numeral,
    icon: CITADEL_ICONS[raw.id] ?? 'compass',
    tagline: raw.tagline,
    description: raw.description,
    worldIds,
    tiers,
    edges: (raw.edges || []).filter(([f, t]) => !ARCHIVED.has(f) && !ARCHIVED.has(t)).map(([f, t]) => [f, t] as [number, number]),
    themeColor: `var(--study-accent, ${PEAK_ACCENTS_DARK[raw.id] ?? '#00FF88'})`,
  }
})

export function getCitadel(id?: string): Citadel {
  return CITADELS.find((c) => c.id === id) ?? CITADELS[0]
}

export function citadelForWorld(worldId: number): Citadel {
  return CITADELS.find((c) => c.worldIds.includes(worldId)) ?? CITADELS[0]
}

/** A practice topic lives on its track page, picked by ?module= (UI-3). */
export const topicPath = (worldId: number) => `/tracks/${citadelForWorld(worldId).id}?module=${worldId}`

export interface StudioTrackMeta {
  id: string
  title: string
  to: string
  tag: string
  blurb: string
  citadel: Citadel | null
}

const STUDIO_TRACK_DEFINITIONS: Array<{ id: string; title?: string; to?: string; tag: string; blurb: string }> = [
  {
    id: 'dsa',
    title: 'Python & DSA',
    tag: 'Foundations → W01–W12',
    blurb: 'Python basics, arrays and hash sets first, then trace-backed DSA patterns.',
  },
  {
    id: 'system_design',
    title: 'System Design',
    to: '/tracks/system-design',
    tag: 'Building blocks · Classes · Big systems',
    blurb: 'One small shop app grows, one part at a time. Then you design big systems and classes the same way.',
  },
  {
    id: 'python_data',
    tag: 'Memory & Data',
    blurb: 'Functions, classes, design patterns, messy files and pandas, from the first step to interview level.',
  },
  {
    id: 'sql_dbms',
    tag: 'Indexing & ACID',
    blurb: 'Query plans, B-Tree vs. hash indexes, relational joins, and isolation levels.',
  },
  {
    id: 'os_concurrency',
    tag: 'Threads & Locks',
    blurb: 'Thread pools, mutex locks, GIL contention, deadlocks, and async event loops.',
  },
  {
    id: 'backend_apis',
    tag: 'HTTP & Auth',
    blurb: 'FastAPI request lifecycles, JWT refresh rotation, Redis caching, and queues.',
  },
  {
    id: 'computer_networking',
    tag: 'TCP · DNS · TLS',
    blurb: 'DNS resolution, TCP 3-way handshakes, TLS encryption, and packet routing.',
  },
  {
    id: 'infra_messaging',
    title: 'Infra & Messaging',
    tag: 'Docker · Kubernetes · Kafka',
    blurb: 'Containers, Kubernetes, Kafka and CI/CD, explained with one small chai shop app.',
  },
  {
    id: 'ai_resume',
    tag: 'RAG & Agents',
    blurb: 'Embedding retrieval, vector RAG pipelines, and agent state graphs.',
  },
  {
    id: 'interview_prep',
    title: 'Resume & Interview',
    tag: 'Answers · Papers · HR',
    blurb: 'How interviews dig, how to introduce yourself, and defend databases, queues, RAG and papers.',
  },
]

/** Unified list of all engineering tracks shared across Studio sidebar and /app grid. */
export const STUDIO_TRACKS: StudioTrackMeta[] = STUDIO_TRACK_DEFINITIONS.map((def) => {
  const citadel = CITADELS.find((c) => c.id === def.id) ?? null
  return {
    id: def.id,
    title: def.title ?? citadel?.shortName ?? def.id,
    to: def.to ?? `/tracks/${def.id}`,
    tag: def.tag,
    blurb: def.blurb,
    citadel,
  }
})
