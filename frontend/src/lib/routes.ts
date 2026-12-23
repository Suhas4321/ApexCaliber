/** Reads "where am I" from the URL (UI_UX_PLAN § 2.2). Old /lesson/:id has no track in it. */
export const isSystemDesignPath = (pathname: string) => /^\/tracks\/system-design(?:\/|$)/.test(pathname)
export const isLessonPath = (pathname: string) => /^\/(?:tracks\/[^/]+\/(?!lessons$)[^/]+|lesson\/[^/]+)$/.test(pathname)

/** The full-screen drawing page of a design question. */
export const isBoardPath = (pathname: string) => /^\/tracks\/[^/]+\/draw\/[^/]+$/.test(pathname)

/** Track id for /tracks/:track and /tracks/:track/:lesson; System Design maps to its citadel id. */
export function trackFromPath(pathname: string): string | null {
  if (isSystemDesignPath(pathname)) return 'system_design'
  return /^\/tracks\/([^/]+)/.exec(pathname)?.[1] ?? null
}
