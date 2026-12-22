import type { LessonV3Content } from '../api/learningTypes'
import { splitInlineCode, type InlineCodeSegment } from './inlineCode'

/** One row of content/glossary.yaml, as GET /api/glossary sends it. */
export type GlossaryWord = {
  word: string
  also: string[]
  tracks: string[]
  /** Phrases where the word means something else. */
  not_in: string[]
  meaning: string
  lesson: { id: string; title: string } | null
}

/** Lesson text ready to draw. A `word` piece is underlined and opens the meaning. */
export type TextPiece =
  | InlineCodeSegment
  | { type: 'word'; value: string; entry: GlossaryWord }
  | { type: 'bold'; value: string; parts: TextPiece[] }

export type WordPlan = ReadonlyMap<string, TextPiece[]>

export type TextBlock = { list: boolean; items: string[] }

/** Paragraphs split on blank lines; a block where every line starts with "- " is a list. */
export function splitBlocks(text: string): TextBlock[] {
  return text.trim().split(/\n\s*\n/).map((block) => {
    const lines = block.split('\n')
    return lines.every((l) => /^\s*- /.test(l))
      ? { list: true, items: lines.map((l) => l.replace(/^\s*- /, '')) }
      : { list: false, items: [block.replace(/\n/g, ' ')] }
  })
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** "mutex" also finds "Mutex" and "mutexes"; "RAG" and "Docker" keep their capitals, so "rag" is left alone. */
function pattern(name: string) {
  const first = name[0]
  const start = name === name.toLowerCase() && /[a-z]/.test(first) ? `[${first}${first.toUpperCase()}]` : escape(first)
  return `${start}${escape(name.slice(1))}(?:es|s)?`
}

type Finder = { regex: RegExp; whole: Array<{ regex: RegExp; entry: GlossaryWord }> }

function buildFinder(entries: GlossaryWord[]): Finder {
  const names = entries.flatMap((entry) => [entry.word, ...entry.also].map((name) => ({ name, entry })))
    .sort((a, b) => b.name.length - a.name.length)
  return {
    regex: new RegExp(`(?<![\\w./-])(?:${names.map((n) => pattern(n.name)).join('|')})(?![\\w-])`, 'g'),
    whole: names.map((n) => ({ regex: new RegExp(`^${pattern(n.name)}$`), entry: n.entry })),
  }
}

/** True when the match sits inside a phrase such as "atomic clocks". */
function otherMeaning(entry: GlossaryWord, text: string, start: number, end: number) {
  const lower = text.toLowerCase()
  return entry.not_in.some((phrase) => {
    const at = lower.lastIndexOf(phrase.toLowerCase(), start)
    return at !== -1 && at + phrase.length >= end
  })
}

const entryFor = (finder: Finder, text: string) => finder.whole.find((w) => w.regex.test(text))?.entry

/** The word a bold span introduces: "**mutex**", "**A mutex:**" and "**Mutex** (lock)" all explain "mutex". */
const introduced = (finder: Finder, bold: string) =>
  entryFor(finder, bold.replace(/\s*\([^)]*\)/g, '').replace(/[:.,]+$/, '').replace(/^(?:an?|the)\s+/i, '').trim())

/** Everything a learner reads, in the order of the page. */
function readingOrder(c: LessonV3Content): string[] {
  return [
    c.reference?.intro, ...(c.reference?.bullets ?? []), ...(c.reference?.table?.rows.flat() ?? []),
    c.question, c.idea?.text, c.analogy?.text, c.analogy?.breaks, c.example?.text, c.visual?.intro,
    c.real_life?.use, c.real_life?.story.text,
    c.worked_scenario?.story.text, c.worked_scenario?.goal, c.practice_scenario?.story.text, c.practice_scenario?.task,
    c.engineer_note,
    ...c.deck.flatMap((card) => [card.s15, card.s45, card.followup.answer]),
    c.deeper?.text,
  ].filter((t): t is string => Boolean(t))
}

/**
 * Decide, before drawing, which words to underline: the first time a word appears in the lesson, unless
 * this lesson teaches it (its own lesson, or a bold introduction that came first). The result is keyed by the
 * exact text of a paragraph or list item.
 */
export function planWords(c: LessonV3Content, lessonId: string, glossary: GlossaryWord[]): WordPlan {
  const track = lessonId.split('-')[0]
  const entries = glossary.filter((e) => e.tracks.length === 0 || e.tracks.includes(track))
  const plan = new Map<string, TextPiece[]>()
  if (entries.length === 0) return plan
  const finder = buildFinder(entries)
  const taught = new Set<GlossaryWord>(entries.filter((e) => e.lesson?.id === lessonId))

  const seen = new Set<GlossaryWord>()

  const mark = (text: string): TextPiece[] => {
    const pieces: TextPiece[] = []
    let from = 0
    for (const match of text.matchAll(finder.regex)) {
      const entry = entryFor(finder, match[0])
      if (!entry || taught.has(entry) || seen.has(entry) || otherMeaning(entry, text, match.index, match.index + match[0].length)) continue
      seen.add(entry)
      if (match.index > from) pieces.push({ type: 'text', value: text.slice(from, match.index) })
      pieces.push({ type: 'word', value: match[0], entry })
      from = match.index + match[0].length
    }
    if (from < text.length) pieces.push({ type: 'text', value: text.slice(from) })
    return pieces
  }

  for (const text of readingOrder(c).flatMap((t) => splitBlocks(t)).flatMap((b) => b.items)) {
    if (plan.has(text)) continue
    let found = false
    const pieces = splitInlineCode(text).flatMap((segment): TextPiece[] => {
      if (segment.type === 'text') {
        const parts = mark(segment.value)
        found ||= parts.some((p) => p.type === 'word')
        return parts
      }
      if (segment.type === 'bold') {
        const entry = introduced(finder, segment.value)
        if (entry) {
          taught.add(entry)
        } else if (!segment.value.includes('`')) {
          const parts = mark(segment.value)
          if (parts.some((p) => p.type === 'word')) {
            found = true
            return [{ type: 'bold', value: segment.value, parts }]
          }
        }
      }
      return [segment]
    })
    if (found) plan.set(text, pieces)
  }
  return plan
}
