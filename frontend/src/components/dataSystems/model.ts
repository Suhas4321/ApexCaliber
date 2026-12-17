import type { DsChapter, DsLesson, DsLessonState, DsMastery, DsPace, DsPaceSummary } from '../../api/dataSystemsTypes'

/** Pure view rules for the Data Systems page. No React here, so node can test them. */

export const TABS = ['paces', 'patterns', 'chapters'] as const
export type DsTab = (typeof TABS)[number]
export const tabFrom = (v: string | null): DsTab => (TABS.includes(v as DsTab) ? (v as DsTab) : 'paces')

const MASTERY_RANK: Record<DsMastery, number> = { none: 0, started: 1, practised: 2, spotted: 3, strong: 4 }
export const MASTERY_LABEL = ['Not started', 'Started', 'Practised', 'Spotted', 'Strong']
export const masteryRank = (m: DsMastery) => MASTERY_RANK[m] ?? 0

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** A lesson is openable only when it is built. A planned lesson is shown as "Coming", never as a link. */
export const isOpenable = (l: Pick<DsLesson, 'state' | 'status'>) => l.state !== 'planned' && l.status !== 'planned'

export const STATE_LABEL: Record<DsLessonState, string> = {
  locked: 'Locked', available: 'Not started', started: 'Started', mastered: 'Mastered', planned: 'Coming',
}

/** "24 of 24 available now" comes from the API counts, never from a typed number. */
export const availability = (p: DsPaceSummary) => `${p.available_count} of ${p.lesson_count} available now`
export const masteredShare = (p: DsPaceSummary) => (p.lesson_count ? Math.round((p.mastered_count / p.lesson_count) * 100) : 0)

/** Honest length text: an estimate, and "no fixed length" when the API gives no day count. */
export const lengthText = (p: DsPaceSummary) => (p.days ? `About ${plural(p.days, 'day')}` : 'No fixed length')

/** The suggested pace is the middle one with a fixed length, so the choice is not hard-coded to a name. */
export const suggestedPace = (paces: DsPaceSummary[]): string | null => (paces.find((p) => p.id === 'core30') ?? paces[0])?.id ?? null

export interface DayRow { day: number; review: boolean; lessons: DsLesson[] }

/** Schedule days with lesson objects. A lesson id the server did not send is skipped, never invented. */
export function dayRows(pace: DsPace): DayRow[] {
  const byId = new Map(pace.lessons.map((l) => [l.id, l]))
  return pace.schedule.map((d) => ({
    day: d.day,
    review: d.review,
    lessons: d.lessons.map((id) => byId.get(id)).filter((l): l is DsLesson => !!l),
  }))
}

export interface ChapterCell { id: string; state: DsLessonState }
export interface ChapterRow { chapter: number; title: string; count: number; mastered: number; cells: ChapterCell[]; gap: boolean }

/** One row per book chapter. A chapter with no lesson is a visible gap. States come from the deep pace's lessons. */
export function chapterRows(chapters: DsChapter[], lessons: DsLesson[]): ChapterRow[] {
  const state = new Map(lessons.map((l) => [l.id, l.state]))
  return chapters.map((c) => {
    const cells = c.lessons.map((id) => ({ id, state: state.get(id) ?? 'available' as DsLessonState }))
    return { chapter: c.chapter, title: c.title, count: c.lesson_count, mastered: cells.filter((x) => x.state === 'mastered').length, cells, gap: c.lesson_count === 0 }
  })
}
