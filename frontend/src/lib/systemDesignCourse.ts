/**
 * The System Design course as a map: 8 parts, and for each part the picture that grows with every lesson
 * (owner picked "The growing shop", 23 Dec 2026; docs/ui/mockups/system-design-page/).
 *
 * Titles, summaries and progress of written lessons come from the API. This file only holds what the API can't
 * know: lessons that are planned but not written, which older topic covers them until then, and where each
 * drawn piece stands. A lesson is matched by id: `${part.id}-${slug}`.
 */
import type { SystemPartType } from '../api/learningTypes'

export interface CourseLesson {
  slug: string
  /** Shown while the lesson is not written. */
  title: string
  /** On the short path for an interview soon. */
  star?: boolean
  /** "The next one is ...": what this lesson adds to the picture. */
  adds?: string
  /** The older topic about the same problem: its slug under /tracks/system-design/. */
  old?: string
}

/** Icons for pieces that are not machines (steps, classes, tasks); drawn on a porcelain card. */
export type CardIcon = 'ask' | 'actions' | 'data' | 'draw' | 'improve' | 'lists' | 'sum' | 'classes' | 'one' | 'plus' | 'promise' | 'small' | 'plug'
  | 'grid' | 'dice' | 'car' | 'rupee' | 'bell' | 'lift' | 'seat' | 'food' | 'ride' | 'tray' | 'chess' | 'chart' | 'network'

export interface Piece {
  key: string
  /** The lesson that puts this piece into the picture. */
  by: string
  label: string
  art: SystemPartType | { card: CardIcon }
  /** Centre x and top y of the 96 x 76 drawing: on a wide screen, and on a phone. */
  wide: [number, number]
  phone: [number, number]
  crowd?: boolean
}

export interface Wire {
  from: string
  to: string
  /** Only drawn while this piece is not there yet (the direct way, before a load balancer). */
  until?: string
}

export interface CoursePart {
  id: string
  name: string
  lessons: CourseLesson[]
  pieces: Piece[]
  wires: Wire[]
  /** What the picture is called in "Your shop has 6 of its 14 parts". */
  picture?: string
}

/** Rows and columns, so every picture sits on the same grid. */
const X = [80, 230, 385, 540, 695, 850]
const Y = [15, 150, 285]
const PX = [60, 180, 300]
const PY = [8, 122, 236, 350, 464]
const w = (col: number, row: number): [number, number] => [X[col], Y[row]]
const p = (col: number, row: number): [number, number] => [PX[col], PY[row]]
const wire = (from: string, to: string): Wire => ({ from, to })

const card = (key: string, by: string, label: string, icon: CardIcon, wide: [number, number], phone: [number, number]): Piece =>
  ({ key, by, label, art: { card: icon }, wide, phone })
const part = (key: string, by: string, label: string, art: SystemPartType, wide: [number, number], phone: [number, number], crowd?: boolean): Piece =>
  ({ key, by, label, art, wide, phone, ...(crowd ? { crowd } : {}) })

/** One card per lesson, six in a row (three on a phone). */
const cards = (list: [string, string, CardIcon][]): Piece[] => list.map(([slug, label, icon], i) => {
  const rows = Math.ceil(list.length / 6)
  return card(slug, slug, label, icon, [X[i % 6], rows === 1 ? 150 : 75 + Math.floor(i / 6) * 150], p(i % 3, Math.floor(i / 3)))
})

export const COURSE: CoursePart[] = [
  {
    id: 'sysdesign-m0',
    name: 'How the round works',
    lessons: [
      { slug: 'the-round', title: 'The round: where do you start?', star: true, adds: 'the five steps of a round' },
      { slug: 'ask-first', title: 'Ask first: what are we building?', star: true, adds: 'the three lists you make when you ask' },
      { slug: 'rough-numbers', title: 'Rough numbers: is that a lot?', star: true, adds: 'one easy sum' },
    ],
    pieces: [
      card('ask', 'the-round', '1. Ask', 'ask', [115, 90], p(0, 0)),
      card('actions', 'the-round', '2. Actions', 'actions', [290, 90], p(1, 0)),
      card('data', 'the-round', '3. Data', 'data', [465, 90], p(2, 0)),
      card('draw', 'the-round', '4. Draw', 'draw', [640, 90], p(2, 1)),
      card('improve', 'the-round', '5. Improve', 'improve', [815, 90], p(1, 1)),
      card('lists', 'ask-first', 'Three lists', 'lists', [115, 235], p(0, 1)),
      card('sum', 'rough-numbers', 'One easy sum', 'sum', [815, 235], p(1, 2)),
    ],
    wires: [wire('ask', 'actions'), wire('actions', 'data'), wire('data', 'draw'), wire('draw', 'improve'), wire('ask', 'lists'), wire('improve', 'sum')],
  },
  {
    id: 'sysdesign-m1',
    name: 'Building blocks',
    picture: 'Your shop',
    lessons: [
      { slug: 'one-server', title: 'One server: what happens when you open the app?', star: true, adds: 'your first server and its database' },
      { slug: 'more-servers', title: 'More servers: who gets the next request?', star: true, adds: 'a load balancer and a second server' },
      { slug: 'cache', title: 'Cache: stop asking the same question', star: true, adds: 'a cache' },
      { slug: 'database-copies', title: 'Database copies: share the reading', star: true, adds: 'a database copy' },
      { slug: 'split-data', title: 'Split the data: when one machine is too small', adds: 'a second part of the data' },
      { slug: 'queue', title: 'Queue: answer now, do the slow part later', star: true, adds: 'a queue and a worker' },
      { slug: 'files-and-cdn', title: 'Photos and big files: keep them near the people', adds: 'a photo storage and a CDN' },
      { slug: 'live-updates', title: 'Live updates: "Is my order ready?"', adds: 'a live screen in the kitchen' },
      { slug: 'when-parts-fail', title: 'When a part fails: keep the shop open', adds: 'other companies, which can be slow' },
    ],
    pieces: [
      part('phone', 'one-server', 'Customers', 'phone', w(0, 1), p(0, 0), true),
      part('server1', 'one-server', 'Server 1', 'server', w(2, 1), p(1, 1)),
      part('database', 'one-server', 'Database', 'database', w(4, 1), p(2, 2)),
      part('balancer', 'more-servers', 'Load balancer', 'balancer', w(1, 1), p(0, 1)),
      part('server2', 'more-servers', 'Server 2', 'server', w(2, 2), p(1, 2)),
      part('cache', 'cache', 'Cache', 'cache', w(3, 0), p(2, 1)),
      part('copy', 'database-copies', 'Copy', 'database', w(5, 1), p(2, 3)),
      part('split', 'split-data', 'Second part', 'database', w(4, 0), p(1, 3)),
      part('queue', 'queue', 'Queue', 'queue', w(3, 2), p(0, 3)),
      part('worker', 'queue', 'Worker', 'worker', w(4, 2), p(0, 4)),
      part('cdn', 'files-and-cdn', 'CDN', 'edge', w(1, 0), p(1, 0)),
      part('storage', 'files-and-cdn', 'Photos', 'storage', w(2, 0), p(2, 0)),
      part('kitchen', 'live-updates', 'Kitchen screen', 'laptop', w(0, 2), p(0, 2)),
      part('others', 'when-parts-fail', 'Other companies', 'service', w(5, 2), p(1, 4)),
    ],
    wires: [
      { from: 'phone', to: 'server1', until: 'balancer' },
      wire('phone', 'balancer'), wire('balancer', 'server1'), wire('balancer', 'server2'), wire('server1', 'database'), wire('server2', 'database'),
      wire('server1', 'cache'), wire('database', 'copy'), wire('database', 'split'), wire('server2', 'queue'), wire('queue', 'worker'),
      wire('phone', 'cdn'), wire('cdn', 'storage'), wire('kitchen', 'balancer'), wire('worker', 'others'),
    ],
  },
  {
    id: 'sysdesign-m2',
    name: 'Clean classes',
    lessons: [
      { slug: 'class-round', title: 'The class round: which class comes first?', star: true, adds: 'the order in which you find classes' },
      { slug: 'one-reason', title: 'One reason to change', star: true, adds: 'one job for each class', old: 'solid-s' },
      { slug: 'add-dont-edit', title: 'Add new code, leave the old code alone', star: true, adds: 'new code beside the old code', old: 'solid-o' },
      { slug: 'keep-the-promise', title: 'Keep the promise of the parent class', adds: 'child classes without surprises', old: 'solid-l' },
      { slug: 'small-interfaces', title: 'Small interfaces', adds: 'small lists of methods', old: 'solid-i' },
      { slug: 'pass-it-in', title: 'Pass it in, so a test can swap it', adds: 'parts that a test can swap', old: 'solid-d' },
    ],
    pieces: cards([
      ['class-round', 'First class', 'classes'], ['one-reason', 'One reason', 'one'], ['add-dont-edit', "Add, don't edit", 'plus'],
      ['keep-the-promise', 'Keep promises', 'promise'], ['small-interfaces', 'Stay small', 'small'], ['pass-it-in', 'Pass it in', 'plug'],
    ]),
    wires: [],
  },
  {
    id: 'sysdesign-m3',
    name: 'Class design problems',
    lessons: [
      { slug: 'tic-tac-toe', title: 'Tic-tac-toe', adds: 'a board that knows who won', old: 'lld-06-tic-tac-toe' },
      { slug: 'snake-ladder', title: 'Snake and ladder', adds: 'a board with jumps', old: 'lld-07-snake-and-ladder' },
      { slug: 'parking-lot', title: 'Parking lot', star: true, adds: 'a car park where two cars never share a spot', old: 'lld-01-parking-lot' },
      { slug: 'splitwise', title: 'Splitwise', star: true, adds: 'a fair way to share a bill', old: 'lld-02-splitwise' },
      { slug: 'notification-router', title: 'Notification router', adds: 'messages by email, SMS or app', old: 'lld-05-notification-router' },
      { slug: 'elevator', title: 'Elevator', adds: 'a lift that picks its next floor', old: 'lld-04-elevator' },
      { slug: 'movie-seats', title: 'Movie seats', star: true, adds: 'seats that are held while you pay', old: 'lld-03-bookmyshow' },
      { slug: 'food-order', title: 'Food order', adds: 'an order that keeps its prices', old: 'lld-11-swiggy' },
      { slug: 'ride-booking', title: 'Ride booking', adds: 'a ride that only one driver gets', old: 'lld-09-uber' },
      { slug: 'limiter-and-queue', title: 'Limiter and message queue', adds: "a queue that a bad message can't block", old: 'lld-12-rate-limiter-queue' },
      { slug: 'chess', title: 'Chess', adds: 'pieces with their own moves, and undo', old: 'lld-08-chess' },
      { slug: 'stock-orders', title: 'Stock orders', adds: 'buyers and sellers who meet at a price', old: 'lld-10-zerodha' },
    ],
    pieces: cards([
      ['tic-tac-toe', 'Tic-tac-toe', 'grid'], ['snake-ladder', 'Snake, ladder', 'dice'], ['parking-lot', 'Parking lot', 'car'],
      ['splitwise', 'Splitwise', 'rupee'], ['notification-router', 'Notifications', 'bell'], ['elevator', 'Elevator', 'lift'],
      ['movie-seats', 'Movie seats', 'seat'], ['food-order', 'Food order', 'food'], ['ride-booking', 'Ride booking', 'ride'],
      ['limiter-and-queue', 'Queue', 'tray'], ['chess', 'Chess', 'chess'], ['stock-orders', 'Stock orders', 'chart'],
    ]),
    wires: [],
  },
  {
    id: 'sysdesign-m4',
    name: 'First big systems',
    lessons: [
      { slug: 'url-shortener-works', title: 'URL shortener, part 1: a version that works', star: true, adds: 'a link shortener that works', old: 'sys-03-url-shortener' },
      { slug: 'url-shortener-grows', title: 'URL shortener, part 2: many people open it', star: true, adds: 'a cache for the popular links' },
      { slug: 'url-shortener-counts', title: 'URL shortener, part 3: count the clicks', star: true, adds: 'a queue and a worker that count clicks' },
      { slug: 'rate-limiter-works', title: 'Rate limiter, part 1: count on one server', star: true, adds: 'a rate limiter', old: 'sys-02-rate-limiter' },
      { slug: 'rate-limiter-grows', title: 'Rate limiter, part 2: many servers, one count', star: true, adds: 'one shared count' },
      { slug: 'unique-ids', title: 'Unique ids: a number for every row', adds: 'ids that never clash', old: 'sys-12-unique-id-generator' },
      { slug: 'code-runner-works', title: "Code runner, part 1: run one person's code safely", adds: 'a closed box that runs code', old: 'sys-01-code-execution' },
      { slug: 'code-runner-grows', title: 'Code runner, part 2: a thousand runs at 8 PM', adds: 'a line for the waiting runs' },
    ],
    pieces: [
      part('reader', 'url-shortener-works', 'Readers', 'phone', w(0, 1), p(0, 0), true),
      part('links', 'url-shortener-works', 'Link server', 'server', w(1, 1), p(1, 0)),
      part('table', 'url-shortener-works', 'All links', 'database', w(2, 1), p(2, 0)),
      part('popular', 'url-shortener-grows', 'Popular links', 'cache', w(2, 0), p(1, 1)),
      part('clicks', 'url-shortener-counts', 'Clicks', 'queue', w(2, 2), p(0, 1)),
      part('counter', 'url-shortener-counts', 'Counter', 'worker', w(3, 2), p(0, 2)),
      part('limiter', 'rate-limiter-works', 'Rate limiter', 'balancer', w(4, 0), p(1, 3)),
      part('count', 'rate-limiter-grows', 'Shared count', 'cache', w(5, 0), p(2, 3)),
      part('ids', 'unique-ids', 'Unique ids', 'server', [772, 150], p(2, 2)),
      part('runs', 'code-runner-grows', 'Waiting runs', 'queue', w(4, 2), p(1, 4)),
      part('runner', 'code-runner-works', 'Code runner', 'worker', w(5, 2), p(2, 4)),
    ],
    wires: [wire('reader', 'links'), wire('links', 'table'), wire('links', 'popular'), wire('links', 'clicks'), wire('clicks', 'counter'), wire('limiter', 'count'), wire('runs', 'runner')],
  },
  {
    id: 'sysdesign-m5',
    name: 'Busy systems',
    lessons: [
      { slug: 'news-feed-works', title: 'News feed, part 1: posts of people I follow', star: true, adds: "a table with everyone's posts", old: 'sys-11-news-feed' },
      { slug: 'news-feed-grows', title: 'News feed, part 2: feeds made early', star: true, adds: 'feeds that are ready before you open the app' },
      { slug: 'notifications-works', title: 'Notifications, part 1: one queue, one worker', adds: 'a queue of messages', old: 'sys-05-notification-engine' },
      { slug: 'notifications-grows', title: 'Notifications, part 2: the login code must not wait', adds: 'a fast lane for login codes' },
      { slug: 'chat-works', title: 'Chat, part 1: send, store, read', adds: 'a chat that keeps every message', old: 'sys-07-realtime-chat' },
      { slug: 'chat-grows', title: 'Chat, part 2: open lines on many servers', adds: 'open lines on many servers' },
      { slug: 'cache-cluster', title: 'Cache cluster: which machine has this key?', adds: 'many caches that share the keys', old: 'sys-06-distributed-cache' },
    ],
    pieces: [
      part('posts', 'news-feed-works', 'Posts', 'database', [155, 50], p(0, 0)),
      part('feeds', 'news-feed-grows', 'Ready feeds', 'cache', [330, 50], p(1, 0)),
      part('messages', 'notifications-works', 'Messages', 'queue', [600, 50], p(0, 1)),
      part('urgent', 'notifications-grows', 'Urgent first', 'worker', [775, 50], p(1, 1)),
      part('chat', 'chat-works', 'Chat', 'phone', [155, 235], p(0, 2)),
      part('lines', 'chat-grows', 'Open lines', 'server', [330, 235], p(1, 2)),
      part('ring', 'cache-cluster', 'Many caches', 'cache', [688, 235], p(0, 3)),
    ],
    wires: [wire('posts', 'feeds'), wire('messages', 'urgent'), wire('chat', 'lines')],
  },
  {
    id: 'sysdesign-m6',
    name: 'Hard systems',
    lessons: [
      { slug: 'payments-works', title: 'Payments, part 1: charge once', adds: 'payments that are charged once', old: 'sys-10-payment-ledger' },
      { slug: 'payments-grows', title: 'Payments, part 2: the bank answers late', adds: 'a bank that answers late' },
      { slug: 'ride-matching-works', title: 'Ride matching, part 1: find the nearest driver', adds: 'drivers on a map', old: 'sys-09-geospatial-matching' },
      { slug: 'ride-matching-grows', title: 'Ride matching, part 2: one ride, one driver', adds: 'one driver for each ride' },
      { slug: 'video-works', title: 'Video, part 1: upload and play one file', adds: 'a storage for videos', old: 'sys-08-video-streaming' },
      { slug: 'video-grows', title: 'Video, part 2: many sizes, near the viewer', adds: 'video pieces near the viewer' },
      { slug: 'shared-doc-works', title: 'Shared document, part 1: two people type', adds: 'a page that two people edit', old: 'sys-04-collab-doc' },
      { slug: 'shared-doc-grows', title: 'Shared document, part 2: merge the changes', adds: 'a way to merge their changes' },
    ],
    pieces: [
      part('payments', 'payments-works', 'Payments', 'database', [155, 50], p(0, 0)),
      part('bank', 'payments-grows', 'Bank', 'service', [330, 50], p(1, 0)),
      part('drivers', 'ride-matching-works', 'Drivers', 'phone', [600, 50], p(0, 1)),
      part('match', 'ride-matching-grows', 'One driver', 'server', [775, 50], p(1, 1)),
      part('video', 'video-works', 'Video file', 'storage', [155, 235], p(0, 2)),
      part('viewer', 'video-grows', 'Near the viewer', 'edge', [330, 235], p(1, 2)),
      part('page', 'shared-doc-works', 'Shared page', 'laptop', [600, 235], p(0, 3)),
      part('merge', 'shared-doc-grows', 'Merge', 'worker', [775, 235], p(1, 3)),
    ],
    wires: [wire('payments', 'bank'), wire('drivers', 'match'), wire('video', 'viewer'), wire('page', 'merge')],
  },
  {
    id: 'sysdesign-m7',
    name: 'Practice rounds',
    lessons: [
      { slug: 'practice-big-system', title: 'Practice round: a big system', adds: 'your own big system' },
      { slug: 'practice-class-design', title: 'Practice round: a class design', adds: 'your own class design' },
    ],
    pieces: [
      card('big', 'practice-big-system', 'Big system', 'network', [380, 150], p(0, 0)),
      card('class', 'practice-class-design', 'Class design', 'classes', [550, 150], p(1, 0)),
    ],
    wires: [],
  },
]

export const OLD_TOPIC_NAMES: Record<string, string> = {
  'solid-s': 'Single responsibility', 'solid-o': 'Open and closed', 'solid-l': 'Liskov substitution', 'solid-i': 'Interface segregation', 'solid-d': 'Dependency inversion',
  'lld-06-tic-tac-toe': 'Tic-tac-toe', 'lld-07-snake-and-ladder': 'Snake and ladder', 'lld-01-parking-lot': 'Parking lot', 'lld-02-splitwise': 'Splitwise',
  'lld-05-notification-router': 'Notification router', 'lld-04-elevator': 'Elevator', 'lld-03-bookmyshow': 'Movie seats', 'lld-11-swiggy': 'Food order',
  'lld-09-uber': 'Ride booking', 'lld-12-rate-limiter-queue': 'Rate limiter and message queue', 'lld-08-chess': 'Chess', 'lld-10-zerodha': 'Stock orders',
  'sys-03-url-shortener': 'URL shortener', 'sys-02-rate-limiter': 'Rate limiter', 'sys-12-unique-id-generator': 'Unique ids', 'sys-01-code-execution': 'Code runner',
  'sys-11-news-feed': 'News feed', 'sys-05-notification-engine': 'Notifications', 'sys-07-realtime-chat': 'Chat', 'sys-06-distributed-cache': 'Cache cluster',
  'sys-10-payment-ledger': 'Payments', 'sys-09-geospatial-matching': 'Ride matching', 'sys-08-video-streaming': 'Video', 'sys-04-collab-doc': 'Shared document',
}

/** The older pages save a class rule as `solid-S`; their address is `solid-s`. */
export const oldTopicDone = (slug: string, completed: string[]) => completed.some((id) => id.toLowerCase() === slug)

/** A line between two drawings: straight when they share a row or a column, else a soft bend. */
export function wirePath([ax, ay]: [number, number], [bx, by]: [number, number], over = false): string {
  const y1 = ay + 42
  const y2 = by + 42
  if (over && ay === by) return `M${ax + 44} ${y1 - 12}Q${(ax + bx) / 2} ${ay - 46} ${bx - 34} ${y1 - 18}`
  if (ax === bx) return ay < by ? `M${ax} ${ay + 102}V${by + 8}` : `M${ax} ${ay + 6}V${by + 102}`
  const side = bx > ax ? 1 : -1
  const x1 = ax + side * 47
  const x2 = bx - side * 47
  if (ay === by) return `M${x1} ${y1}H${x2}`
  const mid = (x1 + x2) / 2
  // Leave a little above or below the middle, so two lines from one side don't start as one.
  const lean = by > ay ? 9 : -9
  return `M${x1} ${y1 + lean}C${mid} ${y1 + lean} ${mid} ${y2} ${x2} ${y2}`
}
