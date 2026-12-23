/** The 29 older System Design topics (removed 23 Dec 2026) and the lesson that teaches each one now. Old links use it. */
const LESSON: Record<string, string> = {
  'solid-s': 'm2-one-reason', 'solid-o': 'm2-add-dont-edit', 'solid-l': 'm2-keep-the-promise', 'solid-i': 'm2-small-interfaces', 'solid-d': 'm2-pass-it-in',
  'lld-01': 'm3-parking-lot', 'lld-02': 'm3-splitwise', 'lld-03': 'm3-movie-seats', 'lld-04': 'm3-elevator', 'lld-05': 'm3-notification-router',
  'lld-06': 'm3-tic-tac-toe', 'lld-07': 'm3-snake-ladder', 'lld-08': 'm3-chess', 'lld-09': 'm3-ride-booking', 'lld-10': 'm3-stock-orders',
  'lld-11': 'm3-food-order', 'lld-12': 'm3-limiter-and-queue',
  'sys-01': 'm4-code-runner-works', 'sys-02': 'm4-rate-limiter-works', 'sys-03': 'm4-url-shortener-works', 'sys-04': 'm6-shared-doc-works',
  'sys-05': 'm5-notifications-works', 'sys-06': 'm5-cache-cluster', 'sys-07': 'm5-chat-works', 'sys-08': 'm6-video-works', 'sys-09': 'm6-ride-matching-works',
  'sys-10': 'm6-payments-works', 'sys-11': 'm5-news-feed-works', 'sys-12': 'm4-unique-ids',
}

/** An old address like `lld-04-elevator` -> its lesson. Everything else goes to the course page. */
export function oldTopicPath(topic: string): string {
  const key = /^(?:solid-[a-z]|(?:lld|sys)-\d\d)/.exec(topic.toLowerCase())?.[0]
  const lesson = key && LESSON[key]
  return lesson ? `/tracks/system_design/sysdesign-${lesson}` : '/tracks/system-design'
}
