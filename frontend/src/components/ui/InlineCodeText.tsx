import { splitInlineCode } from '../../lib/inlineCode'

interface InlineCodeTextProps {
  text: string
  codeClassName?: string
}

/** Render plain strings with inline `code` chips, **bold** emphasis, and *italic* spans. */
export default function InlineCodeText({ text, codeClassName }: InlineCodeTextProps) {
  const segments = splitInlineCode(text)

  return (
    <>
      {segments.map((segment, idx) =>
        segment.type === 'code' ? (
          <code
            key={idx}
            className={
              codeClassName ??
              'rounded bg-panel-3 px-1.5 py-px font-mono text-[0.88em] text-code'
            }
          >
            {segment.value}
          </code>
        ) : segment.type === 'bold' ? (
          <strong key={idx} className="font-semibold text-chalk">
            <InlineCodeText text={segment.value} codeClassName={codeClassName} />
          </strong>
        ) : segment.type === 'italic' ? (
          <em key={idx} className="italic text-chalk">
            {segment.value}
          </em>
        ) : (
          <span key={idx}>{segment.value}</span>
        ),
      )}
    </>
  )
}
