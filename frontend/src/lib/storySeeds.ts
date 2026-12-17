import type { StoryCase } from '../api/types'

/**
 * Fallback production story seeds keyed by question slug.
 * Primary stories are authored directly in content/questions/*.yaml (`stories` field);
 * keep this map as an empty fallback for non-migrated worlds.
 */
export const QUESTION_STORY_SEEDS: Record<string, StoryCase[]> = {}

type StorySource = Pick<StoryCase, 'source_label' | 'source_url'>

/**
 * The page a story cites, or null when the story is illustrative. A story counts as cited only with
 * both an https link and the page's title, the same rule as backend/tests/test_dsa_story_cards.py.
 */
export function storyCitation(story: StorySource): { label: string; url: string } | null {
  const url = story.source_url?.trim()
  const label = story.source_label?.trim()
  if (!url || !label || !url.startsWith('https://')) return null
  return { label, url }
}

/** What a screen reader hears about where a story comes from. */
export function storyProvenance(story: StorySource): string {
  const cited = storyCitation(story)
  return cited ? `Source: ${cited.label}` : 'Illustrative scenario'
}

/** The badge over a deck of stories: "Illustrative", "Cited", or the count of each when they mix. */
export function deckProvenanceBadge(stories: StorySource[]): string {
  const cited = stories.filter((s) => storyCitation(s) !== null).length
  const illustrative = stories.length - cited
  if (cited === 0) return 'Illustrative'
  if (illustrative === 0) return 'Cited'
  return `${illustrative} illustrative · ${cited} cited`
}
