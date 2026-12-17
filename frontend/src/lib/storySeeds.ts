import type { StoryCase } from '../api/types'

/**
 * Fallback production story seeds keyed by question slug.
 * Primary stories are authored directly in content/questions/*.yaml (`stories` field);
 * keep this map as an empty fallback for non-migrated worlds.
 */
export const QUESTION_STORY_SEEDS: Record<string, StoryCase[]> = {}

type StorySource = Pick<StoryCase, 'source_label' | 'source_url'>

// The read date a cited label ends with (docs/CONTENT_GUIDE.md, stories rule), e.g. "(read 17 Dec 2026)".
const READ_DATE = /\(read \d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\)$/

/** The page a story links, or null: both fields and a literal "https://" link, as backend rule 2 asks. */
export function storyCitation(story: StorySource): { label: string; url: string } | null {
  const url = story.source_url?.trim()
  const label = story.source_label?.trim()
  if (!url || !label || !url.startsWith('https://')) return null
  return { label, url }
}

/**
 * A story is illustrative unless it links a page whose label ends with the read date: the same rule as
 * backend/tests/test_dsa_story_cards.py. A linked story with no read date (an older label, or a page used
 * only as a comparison) keeps the Illustrative label and still shows its link.
 */
export function isIllustrative(story: StorySource): boolean {
  const cited = storyCitation(story)
  return !cited || !READ_DATE.test(cited.label)
}

/** What a screen reader hears about where a story comes from. */
export function storyProvenance(story: StorySource): string {
  const cited = storyCitation(story)
  if (!isIllustrative(story)) return `Source: ${cited!.label}`
  return cited ? `Illustrative scenario. Source: ${cited.label}` : 'Illustrative scenario'
}

/** The badge over a deck of stories: "Illustrative", "Cited", or the count of each when they mix. */
export function deckProvenanceBadge(stories: StorySource[]): string {
  const illustrative = stories.filter(isIllustrative).length
  const cited = stories.length - illustrative
  if (cited === 0) return 'Illustrative'
  if (illustrative === 0) return 'Cited'
  return `${illustrative} illustrative · ${cited} cited`
}
