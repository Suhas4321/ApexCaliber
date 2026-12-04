export interface InlineCodeSegment {
  type: 'text' | 'code' | 'bold' | 'italic'
  value: string
}

/**
 * Split plain prose containing markdown-style `inline code`, **bold**, and tight *italic*
 * delimiters into render-safe segments. Empty spans (`` / **), newline spans, spaced
 * arithmetic like `2 * 10^5`, and unmatched delimiters stay plain text.
 */
export function splitInlineCode(text: string): InlineCodeSegment[] {
  if (!text || (!text.includes('`') && !text.includes('*'))) {
    return text ? [{ type: 'text', value: text }] : []
  }

  const segments: InlineCodeSegment[] = []
  let textStart = 0
  let i = 0

  const flushText = (end: number) => {
    if (end > textStart) {
      segments.push({ type: 'text', value: text.slice(textStart, end) })
    }
  }

  while (i < text.length) {
    const ch = text[i]

    if (ch === '`') {
      const close = text.indexOf('`', i + 1)
      if (close !== -1) {
        const inner = text.slice(i + 1, close)
        if (inner && !inner.includes('\n')) {
          flushText(i)
          segments.push({ type: 'code', value: inner })
          i = close + 1
          textStart = i
          continue
        }
      }
      i += 1
      continue
    }

    if (ch === '*' && text[i + 1] === '*') {
      const close = text.indexOf('**', i + 2)
      if (close !== -1) {
        const inner = text.slice(i + 2, close)
        if (inner && !inner.includes('\n') && !/^\s|\s$/.test(inner)) {
          flushText(i)
          segments.push({ type: 'bold', value: inner })
          i = close + 2
          textStart = i
          continue
        }
      }
      i += 2
      continue
    }

    if (ch === '*') {
      // Skip **bold** delimiters or spaced multiplication like "2 * 10^5"
      const nextCh = text[i + 1]
      const prevCh = i > 0 ? text[i - 1] : ' '
      const canOpen =
        nextCh !== undefined &&
        nextCh !== '*' &&
        !/\s/.test(nextCh) &&
        (i === 0 || /[\s([{"'—–-]/.test(prevCh))

      if (canOpen) {
        let matched = false
        let close = text.indexOf('*', i + 1)
        while (close !== -1) {
          const inner = text.slice(i + 1, close)
          if (inner.includes('\n') || inner.includes('`')) {
            close = -1
            break
          }
          const beforeClose = text[close - 1]
          const afterClose = text[close + 1]
          if (
            beforeClose &&
            !/\s/.test(beforeClose) &&
            afterClose !== '*' &&
            (afterClose === undefined || /[\s).,;:!?'"—–-]/.test(afterClose))
          ) {
            flushText(i)
            segments.push({ type: 'italic', value: inner })
            i = close + 1
            textStart = i
            matched = true
            break
          }
          close = text.indexOf('*', close + 1)
        }
        if (matched) continue
      }
    }

    i += 1
  }

  flushText(text.length)
  return segments
}
