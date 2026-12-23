import { use } from 'react'
import type { TextPiece } from '../../lib/glossary'
import { splitInlineCode } from '../../lib/inlineCode'
import { WordPlanContext } from './WordPlanContext'
import WordPopover from './WordPopover'

interface InlineCodeTextProps {
  text: string
  codeClassName?: string
}

/** Render plain strings with inline `code` chips, **bold** emphasis, *italic* spans, and explained words in a lesson. */
export default function InlineCodeText({ text, codeClassName }: InlineCodeTextProps) {
  const planned = use(WordPlanContext).get(text)
  return <Pieces pieces={planned ?? splitInlineCode(text)} codeClassName={codeClassName} />
}

function Pieces({ pieces, codeClassName }: { pieces: TextPiece[]; codeClassName?: string }) {
  return (
    <>
      {pieces.map((piece, idx) =>
        piece.type === 'word' ? (
          <WordPopover key={idx} text={piece.value} entry={piece.entry} />
        ) : piece.type === 'code' ? (
          <code
            key={idx}
            className={
              codeClassName ??
              'rounded bg-panel-2/75 px-1 py-px font-mono text-[0.9em] text-code'
            }
          >
            {piece.value}
          </code>
        ) : piece.type === 'bold' ? (
          <strong key={idx} className="font-semibold text-chalk">
            {'parts' in piece
              ? <Pieces pieces={piece.parts} codeClassName={codeClassName} />
              : <InlineCodeText text={piece.value} codeClassName={codeClassName} />}
          </strong>
        ) : piece.type === 'italic' ? (
          <em key={idx} className="italic text-chalk">
            {piece.value}
          </em>
        ) : (
          <span key={idx}>{piece.value}</span>
        ),
      )}
    </>
  )
}
