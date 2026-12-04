import type { FunctionSpec, RunResult, TestCase, TestResult } from '../../api/types'

export interface DiagnosisCard {
  tone: 'crimson' | 'amber'
  headline: string
  whatBroke: string
  whereAndData: string
  nextCheck: string
  targetLine: number | null
}

function summarizeInput(test: TestCase | undefined, spec: FunctionSpec): string {
  if (!test) return 'the selected test input'
  if (spec.kind === 'design' && test.args && typeof test.args === 'object' && 'ops' in test.args) {
    const { ops } = test.args as { ops: string[] }
    return `${ops.slice(0, 4).join(', ')}...`
  }
  if (!Array.isArray(test.args)) {
    const raw = JSON.stringify(test.args)
    return raw.length > 72 ? `${raw.slice(0, 69)}...` : raw
  }
  const formatted = test.args
    .map((val, idx) => `${spec.params[idx]?.name ?? `arg${idx}`} = ${JSON.stringify(val)}`)
    .join(', ')
  return formatted.length > 84 ? `${formatted.slice(0, 81)}...` : formatted
}

function compactValue(val: unknown): string {
  if (val === undefined) return 'undefined'
  const raw = val === null ? 'None' : JSON.stringify(val)
  return raw.length > 56 ? `${raw.slice(0, 53)}...` : raw
}

export function diagnoseRunOutcome(
  result: RunResult,
  selectedResult?: TestResult,
  selectedTest?: TestCase,
  spec?: FunctionSpec,
): DiagnosisCard | null {
  if (result.compile_error) {
    const err = result.compile_error
    const lineLabel = err.line ? `line ${err.line}` : 'your code'

    if (err.type === 'IndentationError') {
      return {
        tone: 'crimson',
        headline: 'Indentation mismatch before execution',
        whatBroke: 'Python found uneven spacing inside a block, so the file could not start.',
        whereAndData: `Detected at ${lineLabel}: ${err.message}.`,
        nextCheck: 'Align lines inside def, for, and if with consistent 4-space indentation.',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'SecurityError') {
      return {
        tone: 'crimson',
        headline: 'Restricted module or builtin blocked',
        whatBroke: 'This practice runner blocks system modules and dangerous builtins.',
        whereAndData: `Blocked at ${lineLabel}: ${err.message}.`,
        nextCheck: 'Solve using standard in-memory Python data structures instead of file/OS calls.',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'SyntaxError') {
      return {
        tone: 'crimson',
        headline: 'Syntax error prevented code from running',
        whatBroke: 'Python could not parse the code structure before executing any test.',
        whereAndData: `Syntax check stopped on ${lineLabel} (${err.message}).`,
        nextCheck: 'Check for a missing ":" after def/for/if, unclosed () or [], or "=" inside an if.',
        targetLine: err.line ?? null,
      }
    }

    return {
      tone: 'crimson',
      headline: `${err.type} while loading your function`,
      whatBroke: 'Python failed while defining or importing your code before tests ran.',
      whereAndData: `Raised on ${lineLabel}: ${err.message}.`,
      nextCheck: 'Check top-level names, class/method signature, or type hints near that line.',
      targetLine: err.line ?? null,
    }
  }

  if (result.fatal_error) {
    const fatal = result.fatal_error
    const isTimeout = fatal.type === 'TimeLimitExceeded'
    return {
      tone: isTimeout ? 'amber' : 'crimson',
      headline: isTimeout ? 'Execution timed out before finishing' : `Runner error: ${fatal.type}`,
      whatBroke: isTimeout
        ? 'Your code ran past the time budget, usually from an infinite loop or quadratic scan.'
        : 'The sandbox worker hit a fatal interruption before finishing all tests.',
      whereAndData: fatal.line ? `Interrupted near line ${fatal.line}: ${fatal.message}.` : fatal.message,
      nextCheck: isTimeout
        ? 'Verify your while/pointer updates advance every step and avoid nested loops over large inputs.'
        : 'Check for deep unbounded recursion or excessive memory allocation.',
      targetLine: fatal.line ?? null,
    }
  }

  const target = selectedResult ?? result.results.find((r) => !r.passed)
  if (!target || target.passed) return null

  const caseLabel = result.custom ? 'Custom input' : `Test ${target.index + 1}`
  const inputSummary = spec ? summarizeInput(selectedTest, spec) : 'the test arguments'

  if (target.error) {
    const err = target.error
    const lineLabel = err.line ? `line ${err.line}` : 'this run'

    if (err.type === 'IndexError') {
      return {
        tone: 'crimson',
        headline: 'Index out of bounds during execution',
        whatBroke: 'Your code tried to read an array slot past its first or last valid index.',
        whereAndData: `Crashed on ${lineLabel} during ${caseLabel} (${inputSummary}).`,
        nextCheck: 'Check i + 1 or loop range bounds, and guard empty [] inputs; inspect Runtime Trace on the left.',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'KeyError') {
      return {
        tone: 'crimson',
        headline: 'Missing dictionary key lookup',
        whatBroke: `Looked up key ${err.message} before storing it in the dictionary.`,
        whereAndData: `Raised on ${lineLabel} during ${caseLabel} (${inputSummary}).`,
        nextCheck: 'Check "if key in d:" or use d.get(key, default) before reading d[key].',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'AttributeError') {
      return {
        tone: 'crimson',
        headline: 'Invalid attribute or method call',
        whatBroke: `Called a missing method or accessed a field on None/wrong type (${err.message}).`,
        whereAndData: `Raised on ${lineLabel} during ${caseLabel} (${inputSummary}).`,
        nextCheck: 'For linked lists/trees guard "if node is None"; note set uses .add() while list uses .append().',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'TypeError') {
      return {
        tone: 'crimson',
        headline: 'Type mismatch at runtime',
        whatBroke: err.message.includes('unhashable')
          ? 'Tried using a mutable list/dict inside a set or as a dict key.'
          : 'Operated on incompatible types (for example indexing None or iterating an integer).',
        whereAndData: `Raised on ${lineLabel} during ${caseLabel} (${err.message}).`,
        nextCheck: err.message.includes('unhashable')
          ? 'Convert the key to a tuple(...) or string before putting it in a set/dict.'
          : 'Inspect Runtime Trace on the left to see which variable held an unexpected value or None.',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'TimeLimitExceeded') {
      return {
        tone: 'amber',
        headline: 'Test timed out before returning',
        whatBroke: 'Execution exceeded the 2-second test limit — likely a stuck while loop or slow nested scan.',
        whereAndData: `Timed out during ${caseLabel} (${inputSummary})${err.line ? ` near line ${err.line}` : ''}.`,
        nextCheck: 'Check loop termination conditions and trace the capped execution steps on the left.',
        targetLine: err.line ?? null,
      }
    }

    if (err.type === 'RecursionError') {
      return {
        tone: 'crimson',
        headline: 'Recursion depth exceeded (infinite recursion)',
        whatBroke: 'Recursive calls never reached a stopping base case.',
        whereAndData: `Overflowed on ${lineLabel} during ${caseLabel} (${inputSummary}).`,
        nextCheck: 'Confirm your base case triggers cleanly and each recursive step moves closer to it.',
        targetLine: err.line ?? null,
      }
    }

    return {
      tone: 'crimson',
      headline: `${err.type} while running ${caseLabel}`,
      whatBroke: err.message,
      whereAndData: `Stopped on ${lineLabel} with ${inputSummary}.`,
      nextCheck: 'Scrub Runtime Trace on the left up to the exception step to inspect exact variable values.',
      targetLine: err.line ?? null,
    }
  }

  // Wrong Answer diagnosis (no runtime crash)
  const expectedText = compactValue(target.expected)
  const actualText = compactValue(target.actual)

  if (target.actual === null && target.expected !== null) {
    return {
      tone: 'amber',
      headline: 'Function returned None instead of a value',
      whatBroke: 'Execution finished without returning a result (or fell off the end via pass).',
      whereAndData: `On ${caseLabel} (${inputSummary}), expected ${expectedText} but got None.`,
      nextCheck: 'Make sure every path ends with an explicit return statement.',
      targetLine: null,
    }
  }

  if (target.actual === false && target.expected === true) {
    return {
      tone: 'amber',
      headline: 'Returned False too early or missed a match',
      whatBroke: 'Your function exited with False when a valid match exists later in the input.',
      whereAndData: `On ${caseLabel} (${inputSummary}), expected true but got false.`,
      nextCheck: 'Check whether "return False" is indented inside your loop instead of after the loop finishes.',
      targetLine: null,
    }
  }

  return {
    tone: 'amber',
    headline: 'Output mismatch on test case',
    whatBroke: 'Code ran without crashing, but produced a different result from what this case requires.',
    whereAndData: `On ${caseLabel} (${inputSummary}), expected ${expectedText} but returned ${actualText}.`,
    nextCheck: 'Open Runtime Trace on the left to watch how your variables changed step by step on this input.',
    targetLine: null,
  }
}
