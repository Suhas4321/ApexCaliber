import Editor, { type OnMount } from '@monaco-editor/react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronDown, ChevronRight, Loader2, Lock, Play, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getMonacoTheme, monaco } from '../../lib/monaco'
import { parseSlots, stitch } from '../../lib/labSlots'

type IEditor = Parameters<OnMount>[0]

interface SlotEditorProps {
  value: string
  starterCode: string
  onChange: (nextCode: string) => void
  onRun?: () => void
  running?: boolean
  disabled?: boolean
  filename?: string
  scaffoldChanged?: boolean
  onDismissNotice?: () => void
  highlightLine?: number | null
  compact?: boolean
}

const LINE_HEIGHT = 22
const PAD_Y = 8
const SLOT_MIN_LINES = 15
const SLOT_MAX_LINES = 30

function lineCount(text: string): number {
  if (!text) return 1
  return text.split('\n').length
}

function editorHeight(lines: number, { isSlot }: { isSlot: boolean }): number {
  const clamped = isSlot ? Math.min(SLOT_MAX_LINES, Math.max(SLOT_MIN_LINES, lines)) : Math.max(1, lines)
  return clamped * LINE_HEIGHT + PAD_Y * 2
}

export default function SlotEditor({
  value,
  starterCode,
  onChange,
  onRun,
  running = false,
  disabled = false,
  filename = 'app/main.py',
  scaffoldChanged = false,
  onDismissNotice,
  highlightLine = null,
  compact = false,
}: SlotEditorProps) {
  const parsed = useMemo(() => {
    try {
      return parseSlots(value)
    } catch {
      return { chunks: [value], slots: [] }
    }
  }, [value])

  const starterParsed = useMemo(() => {
    try {
      return parseSlots(starterCode)
    } catch {
      return { chunks: [starterCode], slots: [] }
    }
  }, [starterCode])

  const chunkMeta = useMemo(() => {
    const starts: number[] = []
    let line = 1
    for (let i = 0; i < parsed.chunks.length; i++) {
      starts.push(line)
      line += lineCount(parsed.chunks[i])
      if (i < parsed.slots.length) {
        const b = parsed.slots[i].body
        line += b.length === 0 ? 1 : b.split('\n').length
      }
    }
    return starts
  }, [parsed])

  const [resetOpen, setResetOpen] = useState(false)
  const [openChunks, setOpenChunks] = useState<Record<number, boolean>>({})
  const runRef = useRef(onRun)
  useEffect(() => {
    runRef.current = onRun
  }, [onRun])

  const handleSlotChange = useCallback(
    (slotIndex: number, nextBody: string) => {
      if (parsed.slots.length === 0) {
        onChange(nextBody)
        return
      }
      const nextBodies = parsed.slots.map((s, i) => (i === slotIndex ? nextBody : s.body))
      onChange(stitch(parsed.chunks, nextBodies))
    },
    [parsed, onChange],
  )

  const handleConfirmReset = () => {
    if (parsed.slots.length === 0 || starterParsed.slots.length === 0) {
      onChange(starterCode)
      setResetOpen(false)
      return
    }
    const starterById = new Map(starterParsed.slots.map((s) => [s.id, s.body]))
    const restoredBodies = parsed.slots.map((s) => starterById.get(s.id) ?? s.body)
    onChange(stitch(parsed.chunks, restoredBodies))
    setResetOpen(false)
  }

  const toggleChunk = (idx: number) => {
    setOpenChunks((prev) => ({ ...prev, [idx]: !prev[idx] }))
  }

  const dsContainer = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null
  const theme = getMonacoTheme()

  return (
    <div className="lab-card lab-editor-card">
      <div className="lab-fbar">
        <span className="lab-fname">{filename}</span>
        <span className="lab-lock-note">
          <Lock size={14} aria-hidden />
          <span>{compact ? 'Scaffold locked' : 'Scaffold is locked'}</span>
        </span>
        <div className="lab-fbar-actions">
          <Dialog.Root open={resetOpen} onOpenChange={setResetOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="ds-btn ds-btn--secondary ds-btn--s lab-reset-btn"
                disabled={disabled || running}
              >
                <RotateCcw size={14} aria-hidden />
                <span>Reset slot</span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal container={dsContainer}>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
              <Dialog.Content
                aria-describedby="reset-slot-desc"
                className="fixed left-1/2 top-1/2 z-50 w-[min(420px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-[12px] border p-5 shadow-xl"
                style={{
                  background: 'var(--ds-surface)',
                  borderColor: 'var(--ds-line-strong)',
                  color: 'var(--ds-text)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <Dialog.Title className="text-[17px] font-[650]">Reset your code slot?</Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Cancel reset"
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[8px] border border-transparent hover:border-[var(--ds-line)]"
                      style={{ color: 'var(--ds-text-2)' }}
                    >
                      <X size={16} aria-hidden />
                    </button>
                  </Dialog.Close>
                </div>
                <p id="reset-slot-desc" className="mt-2 text-[14px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
                  This replaces the code inside your editable slot with the starter stub. Locked scaffold lines stay untouched.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <Dialog.Close asChild>
                    <button type="button" className="ds-btn ds-btn--secondary ds-btn--s">
                      Keep my code
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    className="ds-btn ds-btn--primary ds-btn--s"
                    onClick={handleConfirmReset}
                  >
                    Reset slot
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          {!compact && onRun && (
            <button
              type="button"
              className="ds-btn ds-btn--primary ds-btn--s lab-run-btn"
              disabled={disabled || running}
              onClick={onRun}
            >
              {running ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Play size={14} aria-hidden />}
              <span>{running ? 'Running' : 'Run'}</span>
              <span className="lab-kbd" aria-hidden>Ctrl+Enter</span>
            </button>
          )}
        </div>
      </div>

      {scaffoldChanged && (
        <div role="status" className="lab-notice">
          <span>The exercise changed; your code was kept.</span>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Dismiss notice"
              className="lab-notice-dismiss"
            >
              <X size={14} aria-hidden />
            </button>
          )}
        </div>
      )}

      <div data-zone="night" className="lab-code-scroll">
        {parsed.slots.length === 0 ? (
          <CodePane
            code={value}
            startLine={1}
            lines={Math.max(SLOT_MIN_LINES, lineCount(value))}
            isSlot
            readOnly={disabled}
            theme={theme}
            highlightLine={highlightLine}
            onChange={onChange}
            onRun={() => runRef.current?.()}
          />
        ) : (
          parsed.chunks.map((chunk, idx) => {
            const cStart = chunkMeta[idx]
            const cLines = lineCount(chunk)
            const hasChunkHighlight =
              highlightLine !== null && highlightLine >= cStart && highlightLine < cStart + cLines
            const showChunk = !compact || Boolean(openChunks[idx]) || hasChunkHighlight
            const slot = idx < parsed.slots.length ? parsed.slots[idx] : null
            const slotLines = slot ? (slot.body.length === 0 ? 1 : lineCount(slot.body)) : 0
            const hasSlotHighlight =
              slot !== null &&
              highlightLine !== null &&
              highlightLine >= slot.startLine &&
              highlightLine < slot.startLine + Math.max(1, slotLines)

            return (
              <div key={`part-${idx}`} className="lab-code-part">
                {compact ? (
                  <div className="lab-scaffold-fold">
                    <button
                      type="button"
                      className="lab-scaffold-fold-btn"
                      aria-expanded={showChunk}
                      onClick={() => toggleChunk(idx)}
                    >
                      {showChunk ? <ChevronDown size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
                      <span>Show scaffold</span>
                      <span className="lab-scaffold-count">{cLines} {cLines === 1 ? 'line' : 'lines'}</span>
                    </button>
                    {showChunk && (
                      <CodePane
                        code={chunk}
                        startLine={cStart}
                        lines={cLines}
                        isSlot={false}
                        readOnly
                        theme={theme}
                        highlightLine={hasChunkHighlight ? highlightLine : null}
                      />
                    )}
                  </div>
                ) : (
                  <div className="lab-scaffold-block">
                    <CodePane
                      code={chunk}
                      startLine={cStart}
                      lines={cLines}
                      isSlot={false}
                      readOnly
                      theme={theme}
                      highlightLine={hasChunkHighlight ? highlightLine : null}
                    />
                  </div>
                )}

                {slot && (
                  <div className="lab-slot-box">
                    <span className="lab-slot-chip">Your code</span>
                    <CodePane
                      code={slot.body}
                      startLine={slot.startLine}
                      lines={slotLines}
                      isSlot
                      readOnly={disabled}
                      theme={theme}
                      highlightLine={hasSlotHighlight ? highlightLine : null}
                      onChange={(next) => handleSlotChange(idx, next)}
                      onRun={() => runRef.current?.()}
                    />
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

function CodePane({
  code,
  startLine,
  lines,
  isSlot,
  readOnly,
  theme,
  highlightLine,
  onChange,
  onRun,
}: {
  code: string
  startLine: number
  lines: number
  isSlot: boolean
  readOnly: boolean
  theme: 'forge-dark' | 'forge-light'
  highlightLine: number | null
  onChange?: (next: string) => void
  onRun?: () => void
}) {
  const editorRef = useRef<IEditor | null>(null)
  const decorationsRef = useRef<ReturnType<IEditor['createDecorationsCollection']> | null>(null)
  const runRef = useRef(onRun)
  useEffect(() => {
    runRef.current = onRun
  }, [onRun])

  const height = editorHeight(lines, { isSlot })

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
    decorationsRef.current = editor.createDecorationsCollection()
    if (!readOnly) {
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current?.())
    }
  }

  useEffect(() => {
    const editor = editorRef.current
    const decs = decorationsRef.current
    if (!editor || !decs) return
    if (highlightLine === null) {
      decs.set([])
      return
    }
    const localLine = highlightLine - startLine + 1
    if (localLine < 1 || localLine > Math.max(1, lines)) {
      decs.set([])
      return
    }
    decs.set([
      {
        range: new monaco.Range(localLine, 1, localLine, 1),
        options: { isWholeLine: true, className: 'error-line-highlight' },
      },
    ])
    editor.revealLineInCenterIfOutsideViewport(localLine)
  }, [highlightLine, startLine, lines])

  return (
    <div style={{ height: `${height}px` }} className={isSlot ? 'lab-monaco-slot' : 'lab-monaco-scaffold'}>
      <Editor
        height={height}
        language="python"
        theme={theme}
        value={code}
        onChange={readOnly ? undefined : (v) => onChange?.(v ?? '')}
        onMount={handleMount}
        loading={<div className="px-4 py-2 font-mono text-[13px] text-[var(--ds-stage-muted)]">Loading editor…</div>}
        options={{
          readOnly,
          domReadOnly: readOnly,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 13.5,
          lineHeight: LINE_HEIGHT,
          lineNumbers: (n) => String(startLine + n - 1),
          lineNumbersMinChars: 4,
          glyphMargin: false,
          folding: false,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          tabSize: 4,
          insertSpaces: true,
          renderLineHighlight: readOnly ? 'none' : 'line',
          renderValidationDecorations: readOnly ? 'off' : 'editable',
          overviewRulerLanes: 0,
          padding: { top: PAD_Y, bottom: PAD_Y },
          automaticLayout: true,
          scrollbar: {
            vertical: isSlot && lines > SLOT_MAX_LINES ? 'auto' : 'hidden',
            horizontal: 'auto',
            alwaysConsumeMouseWheel: false,
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
          },
          fixedOverflowWidgets: true,
        }}
      />
    </div>
  )
}
