import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, BookOpen, ExternalLink, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'

export interface DocsParamView {
  name: string
  meaning: string
}

export interface DocsEntryView {
  signature: string
  params?: DocsParamView[]
  gotcha?: string | null
  url: string
}

export interface DocsCardView {
  title: string
  as_of: string
  entries: DocsEntryView[]
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function DocsCardBody({ card }: { card: DocsCardView }) {
  return (
    <div className="lab-docs-body">
      <div className="lab-docs-head">
        <h2 className="lab-docs-title">{card.title}</h2>
        <span className="lab-chip">as of {card.as_of}</span>
      </div>

      {card.entries.map((entry, idx) => {
        const host = hostOf(entry.url)
        return (
          <section key={`${entry.url}-${idx}`} className="lab-docs-entry">
            <h3 className="lab-docs-sub">Signature</h3>
            {/* Selectable monospace block, intentionally no copy button (§ 3). */}
            <pre className="lab-docs-sig">{entry.signature}</pre>

            {entry.params && entry.params.length > 0 && (
              <>
                <h3 className="lab-docs-sub">Parameters</h3>
                <table className="lab-docs-params">
                  <tbody>
                    {entry.params.map((p) => (
                      <tr key={p.name}>
                        <th>{p.name}</th>
                        <td>{p.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {entry.gotcha && (
              <div className="lab-docs-gotcha" role="note">
                <AlertTriangle size={16} aria-hidden className="lab-docs-gotcha-ico" />
                <p>
                  <b>Gotcha.</b> {entry.gotcha}
                </p>
              </div>
            )}

            <a
              href={entry.url}
              target="_blank"
              rel="noreferrer"
              className="lab-docs-link"
            >
              <span>Official docs</span>
              <ExternalLink size={14} aria-hidden />
              <span className="lab-docs-host">{host}</span>
            </a>
          </section>
        )
      })}

      <p className="lab-docs-drift">
        Pages change over time. Check the live page if something looks different.
      </p>
    </div>
  )
}

interface DocsDrawerProps {
  card: DocsCardView | null | undefined
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onOpened?: () => void
  sheetOnPhone?: boolean
  trigger?: ReactNode
}

/**
 * Controlled or uncontrolled Radix Dialog drawer/sheet for `docs_card`.
 * Closed by default; calls `onOpened` only when opened so the caller logs `docs_opened`.
 */
export default function DocsDrawer({
  card,
  open: controlledOpen,
  onOpenChange,
  onOpened,
  sheetOnPhone = false,
  trigger,
}: DocsDrawerProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  if (!card) return null

  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen
  const handleChange = (next: boolean) => {
    if (next) onOpened?.()
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  const dsContainer = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null

  return (
    <Dialog.Root open={open} onOpenChange={handleChange}>
      {trigger !== undefined ? (
        <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      ) : (
        <Dialog.Trigger asChild>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--s">
            <BookOpen size={14} aria-hidden />
            <span>Docs</span>
          </button>
        </Dialog.Trigger>
      )}
      <Dialog.Portal container={dsContainer}>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className={sheetOnPhone ? 'lab-docs-dialog lab-docs-dialog--sheet' : 'lab-docs-dialog'}
        >
          <div className="lab-docs-dialog-bar">
            <Dialog.Title className="text-[15px] font-[650]">Reference docs</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="lab-icon-close" aria-label="Close docs">
                <X size={18} aria-hidden />
              </button>
            </Dialog.Close>
          </div>
          <div className="lab-docs-dialog-scroll">
            <DocsCardBody card={card} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
