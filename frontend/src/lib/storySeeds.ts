import type { StoryCase } from '../api/types'

/**
 * Fallback production story seeds keyed by question slug.
 * Primary stories are authored directly in content/questions/*.yaml (`stories` field);
 * keep this map as an empty fallback for non-migrated worlds.
 */
export const QUESTION_STORY_SEEDS: Record<string, StoryCase[]> = {}
