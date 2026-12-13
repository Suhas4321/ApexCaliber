const SLOT_BEGIN = /^[ \t]*# TODO-BEGIN (?<id>[a-z0-9_]+)[ \t]*$/gm
const SLOT_END = /^[ \t]*# TODO-END (?<id>[a-z0-9_]+)[ \t]*$/gm

export interface ParsedSlot {
  id: string
  body: string
  /** 1-based line number of the first line inside the slot body in the stitched file. */
  startLine: number
}

export interface ParsedSlots {
  /** Read-only scaffold pieces surrounding the slots (`chunks.length === slots.length + 1`). */
  chunks: string[]
  slots: ParsedSlot[]
}

interface MarkerMatch {
  id: string
  start: number
  end: number
}

function findMarkers(code: string, pattern: RegExp): MarkerMatch[] {
  const re = new RegExp(pattern.source, pattern.flags)
  const matches: MarkerMatch[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(code)) !== null) {
    const end = m.index + m[0].length
    // Python `re.M` only breaks lines on `\n`, whereas JS `/m` also matches around `\r`.
    if ((m.index > 0 && code[m.index - 1] === '\r') || code[end] === '\r') {
      continue
    }
    matches.push({
      id: m.groups!.id,
      start: m.index,
      end,
    })
  }
  return matches
}

function pairMarkers(code: string): Array<{ id: string; begin: MarkerMatch; end: MarkerMatch }> {
  const beginList = findMarkers(code, SLOT_BEGIN)
  const endList = findMarkers(code, SLOT_END)
  const begins = new Map<string, MarkerMatch>()
  for (const m of beginList) begins.set(m.id, m)
  const ends = new Map<string, MarkerMatch>()
  for (const m of endList) ends.set(m.id, m)

  if (
    begins.size !== beginList.length ||
    ends.size !== endList.length ||
    begins.size !== ends.size
  ) {
    throw new Error('TODO-BEGIN / TODO-END markers do not pair up (ids must be unique)')
  }
  for (const id of begins.keys()) {
    if (!ends.has(id)) {
      throw new Error('TODO-BEGIN / TODO-END markers do not pair up (ids must be unique)')
    }
  }

  const ordered = [...begins.entries()].sort((a, b) => a[1].start - b[1].start)
  return ordered.map(([id, begin]) => {
    const end = ends.get(id)!
    if (end.start < begin.end) {
      throw new Error(`slot ${id}: END comes before BEGIN`)
    }
    return { id, begin, end }
  })
}

function stripOuterNewlines(value: string): string {
  return value.replace(/^\n+|\n+$/g, '')
}

/** Exact TypeScript mirror of `content_schema.py::lab_slots`. */
export function labSlots(code: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const { id, begin, end } of pairMarkers(code)) {
    out[id] = stripOuterNewlines(code.slice(begin.end, end.start))
  }
  return out
}

/** Exact TypeScript mirror of `content_schema.py::lab_scaffold`. */
export function labScaffold(code: string): string {
  let out = code
  for (const sid of Object.keys(labSlots(code))) {
    const re = new RegExp(
      `(# TODO-BEGIN ${sid}[ \\t]*\\n)[\\s\\S]*?(\\n[ \\t]*# TODO-END ${sid})`,
    )
    out = out.replace(re, '$1$2')
  }
  return out
}

/** Exact TypeScript mirror of `content_schema.py::lab_with_slot`. */
export function labWithSlot(code: string, slotId: string, body: string): string {
  const re = new RegExp(
    `(# TODO-BEGIN ${slotId}[ \\t]*\\n)[\\s\\S]*?(\\n[ \\t]*# TODO-END ${slotId})`,
  )
  return code.replace(re, (_m, g1: string, g2: string) => g1 + stripOuterNewlines(body) + g2)
}

/** Split `code` into read-only scaffold chunks (which own the marker lines) and editable slots. */
export function parseSlots(code: string): ParsedSlots {
  const pairs = pairMarkers(code)
  if (pairs.length === 0) {
    return { chunks: [code], slots: [] }
  }

  const chunks: string[] = []
  const slots: ParsedSlot[] = []
  let cursor = 0
  let lineOffset = 1

  for (const { id, begin, end } of pairs) {
    const chunk = code.slice(cursor, begin.end)
    chunks.push(chunk)
    const chunkLines = chunk.split('\n').length
    const startLine = lineOffset + chunkLines
    const body = stripOuterNewlines(code.slice(begin.end, end.start))
    slots.push({ id, body, startLine })

    const bodyLineCount = body.length === 0 ? 1 : body.split('\n').length
    lineOffset = startLine + bodyLineCount
    cursor = end.start
  }

  chunks.push(code.slice(cursor))
  return { chunks, slots }
}

/** Reassemble a stitched Python file from `chunks` and per-slot bodies without touching markers. */
export function stitch(chunks: readonly string[], bodies: readonly string[]): string {
  if (chunks.length === 0) return ''
  if (chunks.length - 1 !== bodies.length) {
    throw new Error(`stitch expects ${chunks.length - 1} slot bodies, got ${bodies.length}`)
  }
  let out = chunks[0]
  for (let i = 0; i < bodies.length; i++) {
    const clean = stripOuterNewlines(bodies[i])
    out += clean.length > 0 ? `\n${clean}\n` : '\n'
    out += chunks[i + 1]
  }
  return out
}

/**
 * Restore a saved draft against the current starter code:
 * if the scaffold outside `# TODO` slots changed, keep the learner's slot bodies and adopt the new scaffold.
 */
export function mergeDraftWithStarter(
  starterCode: string,
  draftCode: string | null | undefined,
): { code: string; scaffoldChanged: boolean } {
  if (!draftCode || draftCode === starterCode) {
    return { code: starterCode, scaffoldChanged: false }
  }
  const starterParsed = parseSlots(starterCode)
  if (starterParsed.slots.length === 0) {
    return { code: draftCode, scaffoldChanged: false }
  }
  try {
    const draftSlots = labSlots(draftCode)
    const sameScaffold = labScaffold(starterCode) === labScaffold(draftCode)
    if (sameScaffold) {
      return { code: draftCode, scaffoldChanged: false }
    }
    const mergedBodies = starterParsed.slots.map((s) =>
      Object.hasOwn(draftSlots, s.id) ? draftSlots[s.id] : s.body,
    )
    return {
      code: stitch(starterParsed.chunks, mergedBodies),
      scaffoldChanged: true,
    }
  } catch {
    return { code: starterCode, scaffoldChanged: false }
  }
}
