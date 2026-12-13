export type PrBugClassId =
  | 'blocking'
  | 'cors'
  | 'data_leak'
  | 'race'
  | 'validation'
  | 'transaction'
  | 'other';

export interface PrBugClassOption {
  id: PrBugClassId;
  label: string;
}

export const PR_BUG_CLASSES: readonly PrBugClassOption[] = [
  { id: 'blocking', label: 'Blocks the event loop' },
  { id: 'cors', label: 'Security / CORS' },
  { id: 'data_leak', label: 'Data leak' },
  { id: 'race', label: 'Race condition' },
  { id: 'validation', label: 'Validation' },
  { id: 'transaction', label: 'Transaction' },
  { id: 'other', label: 'Other' },
] as const;

export const MAX_PR_MARKS = 5;

export interface PrMark {
  line: number;
  bugClass: PrBugClassId;
}

export interface PrBugSpec {
  line: number;
  label: string;
  fails: string;
}

export interface DiffLine {
  key: string;
  kind: 'context' | 'add' | 'remove';
  lineNumber: number | null;
  oldLineNumber: number | null;
  text: string;
}

export function getPrBugClassLabel(id: PrBugClassId): string {
  return PR_BUG_CLASSES.find((item) => item.id === id)?.label ?? 'Other';
}

export function splitNormalizedLines(code: string): string[] {
  return code.replace(/\r\n/g, '\n').split('\n');
}

export function computeLineDiff(
  baseCode: string | null | undefined,
  starterCode: string,
): DiffLine[] {
  const newLines = splitNormalizedLines(starterCode);
  if (baseCode == null) {
    return newLines.map((text, idx) => ({
      key: `add-${idx + 1}`,
      kind: 'add',
      lineNumber: idx + 1,
      oldLineNumber: null,
      text,
    }));
  }

  const oldLines = splitNormalizedLines(baseCode);
  const m = oldLines.length;
  const n = newLines.length;

  // Compute LCS table bottom-up for deterministic line diffing.
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      out.push({
        key: `ctx-${i + 1}-${j + 1}`,
        kind: 'context',
        lineNumber: j + 1,
        oldLineNumber: i + 1,
        text: newLines[j],
      });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({
        key: `del-${i + 1}`,
        kind: 'remove',
        lineNumber: null,
        oldLineNumber: i + 1,
        text: oldLines[i],
      });
      i += 1;
    } else {
      out.push({
        key: `add-${j + 1}`,
        kind: 'add',
        lineNumber: j + 1,
        oldLineNumber: null,
        text: newLines[j],
      });
      j += 1;
    }
  }

  while (i < m) {
    out.push({
      key: `del-${i + 1}`,
      kind: 'remove',
      lineNumber: null,
      oldLineNumber: i + 1,
      text: oldLines[i],
    });
    i += 1;
  }

  while (j < n) {
    out.push({
      key: `add-${j + 1}`,
      kind: 'add',
      lineNumber: j + 1,
      oldLineNumber: null,
      text: newLines[j],
    });
    j += 1;
  }

  return out;
}

export function togglePrMark(
  marks: readonly PrMark[],
  line: number,
  defaultClass: PrBugClassId = 'other',
): PrMark[] {
  const existing = marks.some((m) => m.line === line);
  if (existing) {
    return marks.filter((m) => m.line !== line);
  }
  if (marks.length >= MAX_PR_MARKS) {
    return [...marks];
  }
  return [...marks, { line, bugClass: defaultClass }].sort((a, b) => a.line - b.line);
}

export function updatePrMarkClass(
  marks: readonly PrMark[],
  line: number,
  bugClass: PrBugClassId,
): PrMark[] {
  return marks.map((m) => (m.line === line ? { ...m, bugClass } : m));
}

export function canPatchOrRun(marks: readonly PrMark[], alreadySolved = false): boolean {
  return alreadySolved || marks.length >= 1;
}

export interface PrMatchSummary {
  flaggedCount: number;
  totalBugs: number;
  matchedBugLines: number[];
}

export function matchMarksToBugs(
  marks: readonly PrMark[],
  bugs: readonly PrBugSpec[],
): PrMatchSummary {
  const matchedBugLines: number[] = [];
  for (const bug of bugs) {
    if (marks.some((m) => Math.abs(m.line - bug.line) <= 1)) {
      matchedBugLines.push(bug.line);
    }
  }
  return {
    flaggedCount: matchedBugLines.length,
    totalBugs: bugs.length,
    matchedBugLines,
  };
}

export function buildPrMarksEventProps(
  slug: string,
  marks: readonly PrMark[],
): { slug: string; lines: string; classes: string } {
  return {
    slug: slug.slice(0, 120),
    lines: marks
      .map((m) => String(m.line))
      .join(',')
      .slice(0, 120),
    classes: marks
      .map((m) => m.bugClass)
      .join(',')
      .slice(0, 120),
  };
}
