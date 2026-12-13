import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bug, Code2, Flag, GitPullRequest, Loader2, Play, X } from 'lucide-react';
import { CodeEditor } from '../CodeEditor';
import { monaco } from '../../lib/monaco';
import {
  PR_BUG_CLASSES,
  canPatchOrRun,
  computeLineDiff,
  getPrBugClassLabel,
  type DiffLine,
  type PrBugClassId,
  type PrBugSpec,
  type PrMark,
} from './prReview';

export interface PrReviewViewProps {
  filename?: string;
  baseCode?: string | null;
  starterCode: string;
  patchCode: string;
  onPatchChange: (code: string) => void;
  marks: readonly PrMark[];
  onToggleMark: (line: number) => void;
  onChangeMarkClass: (line: number, bugClass: PrBugClassId) => void;
  bugs?: readonly PrBugSpec[] | null;
  revealedWhereLines?: readonly number[];
  solved: boolean;
  running: boolean;
  canRun?: boolean;
  highlightLine?: number | null;
  mode: 'diff' | 'patch';
  onModeChange: (mode: 'diff' | 'patch') => void;
  onRun: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export const PrReviewMarksList: React.FC<{
  marks: readonly PrMark[];
  maxMarks?: number;
  onChangeClass: (line: number, bugClass: PrBugClassId) => void;
  onRemoveMark: (line: number) => void;
}> = ({ marks, maxMarks = 5, onChangeClass, onRemoveMark }) => {
  return (
    <div className="pr-marks-wrap">
      {marks.length === 0 ? (
        <p className="pr-marks-empty">
          No lines marked yet (0 of {maxMarks}). Click any line number in the diff to flag what looks wrong.
        </p>
      ) : (
        <div className="pr-marks-list">
          {marks.map((mark) => (
            <div key={mark.line} className="pr-mark-row">
              <span className="pr-mark-ln">Line {mark.line}</span>
              <select
                aria-label={`Problem kind for line ${mark.line}`}
                className="pr-mark-select"
                value={mark.bugClass}
                onChange={(e) => onChangeClass(mark.line, e.target.value as PrBugClassId)}
              >
                {PR_BUG_CLASSES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`Remove mark on line ${mark.line}`}
                className="pr-mark-rm"
                onClick={() => onRemoveMark(mark.line)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PrReviewView: React.FC<PrReviewViewProps> = ({
  filename = 'app/main.py',
  baseCode,
  starterCode,
  patchCode,
  onPatchChange,
  marks,
  onToggleMark,
  bugs,
  revealedWhereLines,
  solved,
  running,
  canRun = true,
  highlightLine,
  mode,
  onModeChange,
  onRun,
}) => {
  const diffLines = useMemo(() => computeLineDiff(baseCode, starterCode), [baseCode, starterCode]);
  const [colorizedByLine, setColorizedByLine] = useState<Record<string, string>>({});
  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const marksByLine = useMemo(() => {
    const map = new Map<number, PrMark>();
    for (const m of marks) map.set(m.line, m);
    return map;
  }, [marks]);

  const bugsByLine = useMemo(() => {
    const map = new Map<number, PrBugSpec>();
    if (bugs) {
      for (const b of bugs) map.set(b.line, b);
    }
    return map;
  }, [bugs]);

  const unlocked = canPatchOrRun(marks, solved);

  useEffect(() => {
    let cancelled = false;
    const text = diffLines.map((line) => line.text).join('\n');
    if (typeof monaco?.editor?.colorize !== 'function') return;
    monaco.editor
      .colorize(text, 'python', {})
      .then((html) => {
        if (cancelled) return;
        const parts = html.split(/<br\s*\/?>/i);
        const map: Record<string, string> = {};
        diffLines.forEach((line, idx) => {
          if (parts[idx] !== undefined) {
            map[line.key] = parts[idx];
          }
        });
        setColorizedByLine(map);
      })
      .catch(() => {
        // Fallback plain escaping if colorize unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [diffLines]);

  useEffect(() => {
    if (!highlightLine || mode !== 'diff') return;
    const target = rowRefs.current[highlightLine];
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'auto', block: 'center' });
    }
  }, [highlightLine, mode]);

  const handleLineKeyDown = (e: React.KeyboardEvent, line: DiffLine) => {
    if (line.lineNumber == null) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onToggleMark(line.lineNumber);
    }
  };

  return (
    <div className="lab-card pr-panel">
      <div className="lab-filebar">
        <span className="lab-fname">{filename}</span>
        <span className="lab-lockn">
          {mode === 'diff'
            ? baseCode != null
              ? 'Diff against the working version'
              : 'Added PR file'
            : 'Patch the full file'}
        </span>
        <span className="lab-spacer" />
        <button
          type="button"
          className="lab-btn"
          disabled={!unlocked}
          onClick={() => onModeChange(mode === 'diff' ? 'patch' : 'diff')}
          title={!unlocked ? 'Mark at least one line first to unlock the patch editor' : undefined}
        >
          {mode === 'diff' ? (
            <>
              <Code2 size={14} aria-hidden="true" />
              <span>Open patch editor</span>
            </>
          ) : (
            <>
              <GitPullRequest size={14} aria-hidden="true" />
              <span>Back to diff</span>
            </>
          )}
        </button>
        <button
          type="button"
          className="lab-btn lab-btn-run"
          disabled={!unlocked || running || !canRun}
          onClick={onRun}
          title={
            !unlocked
              ? 'Mark at least one line first'
              : !canRun
                ? 'Running labs requires the local app'
                : undefined
          }
        >
          {running ? (
            <>
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              <span>Running…</span>
            </>
          ) : (
            <>
              <Play size={14} aria-hidden="true" />
              <span>Run</span>
              <span className="lab-kbd">Ctrl+Enter</span>
            </>
          )}
        </button>
      </div>

      {mode === 'diff' ? (
        <div
          className="pr-diff"
          data-zone="night"
          role="region"
          aria-label="Pull request diff"
        >
          {diffLines.map((line) => {
            const mark = line.lineNumber != null ? marksByLine.get(line.lineNumber) : undefined;
            const revealedBug = line.lineNumber != null ? bugsByLine.get(line.lineNumber) : undefined;
            const isLadderRevealed =
              line.lineNumber != null && (revealedWhereLines?.includes(line.lineNumber) ?? false);
            const isHighlighted = line.lineNumber != null && highlightLine === line.lineNumber;
            const clickable = line.lineNumber != null;

            return (
              <div
                key={line.key}
                ref={(el) => {
                  if (line.lineNumber != null) {
                    rowRefs.current[line.lineNumber] = el;
                  }
                }}
                className={[
                  'pr-dl',
                  line.kind === 'add' ? 'is-add' : '',
                  line.kind === 'remove' ? 'is-del' : '',
                  mark ? 'is-flagged' : '',
                  isHighlighted ? 'is-focused' : '',
                  isLadderRevealed ? 'is-ladder-bug' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {clickable ? (
                  <button
                    type="button"
                    className="pr-dl-btn"
                    aria-pressed={Boolean(mark)}
                    aria-label={
                      mark
                        ? `Unflag line ${line.lineNumber} (${getPrBugClassLabel(mark.bugClass)})`
                        : `Flag line ${line.lineNumber}`
                    }
                    onClick={() => onToggleMark(line.lineNumber!)}
                    onKeyDown={(e) => handleLineKeyDown(e, line)}
                  >
                    <span className="pr-dl-num">{line.lineNumber}</span>
                    <span className="pr-dl-sign" aria-hidden="true">
                      {line.kind === 'add' ? '+' : ' '}
                    </span>
                    <code
                      className="pr-dl-code"
                      dangerouslySetInnerHTML={{
                        __html: colorizedByLine[line.key] ?? escapeHtml(line.text || ' '),
                      }}
                    />
                  </button>
                ) : (
                  <div className="pr-dl-removed">
                    <span className="pr-dl-num">{line.oldLineNumber ?? ''}</span>
                    <span className="pr-dl-sign" aria-hidden="true">
                      −
                    </span>
                    <code
                      className="pr-dl-code"
                      dangerouslySetInnerHTML={{
                        __html: colorizedByLine[line.key] ?? escapeHtml(line.text || ' '),
                      }}
                    />
                  </div>
                )}

                {mark ? (
                  <span className="pr-flag-pill">
                    <Flag size={13} aria-hidden="true" />
                    <span>{getPrBugClassLabel(mark.bugClass)}</span>
                  </span>
                ) : null}

                {revealedBug ? (
                  <span className="pr-bug-pill" title={revealedBug.fails}>
                    <Bug size={13} aria-hidden="true" />
                    <span>{revealedBug.label}</span>
                  </span>
                ) : isLadderRevealed ? (
                  <span className="pr-bug-pill">
                    <Bug size={13} aria-hidden="true" />
                    <span>Bug here</span>
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="pr-patch-stage" data-zone="night">
          <div className="pr-patch-note">
            <span>Step 2 · Patch the code. All checks run against this file.</span>
          </div>
          <div className="pr-patch-editor">
            <CodeEditor
              value={patchCode}
              onChange={onPatchChange}
              language="python"
              height="100%"
              onRun={unlocked && canRun && !running ? onRun : undefined}
              highlightLine={highlightLine ?? undefined}
            />
          </div>
        </div>
      )}
    </div>
  );
};
