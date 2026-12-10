import type { ComplexityStory } from '../../api/types'

export interface ExplainedConstraint {
  explainerTitle: string
  explainerBody: string
  timingRule: string
}

/** Match an authored problem complexity_story to a constraint string, falling back to deterministic scale rules. */
export function resolveConstraintExplanation(
  raw: string,
  complexityStory?: ComplexityStory | null,
  index = 0,
): ExplainedConstraint | null {
  if (complexityStory) {
    const trigger = complexityStory.trigger?.trim()
    const matchesTrigger = trigger
      ? raw.toLowerCase().includes(trigger.toLowerCase())
      : index === 0
    if (matchesTrigger) {
      return {
        explainerTitle: complexityStory.title,
        explainerBody: complexityStory.summary,
        timingRule: complexityStory.rule,
      }
    }
  }
  return explainConstraintScale(raw)
}

/** Deterministic plain-English scale explainer for algorithmic constraints (no fake telemetry). */
export function explainConstraintScale(raw: string): ExplainedConstraint | null {
  const normalized = raw
    .replace(/⁵/g, '^5')
    .replace(/⁴/g, '^4')
    .replace(/⁶/g, '^6')
    .replace(/⁹/g, '^9')
    .replace(/³/g, '^3')
    .replace(/²/g, '^2')

  if (
    /nums\[|grid\[|coins\[|points\[|g\[|s\[|x_start|x_end|val|node\.val|prices\[|height\[|weights\[/i.test(
      normalized,
    ) &&
    /(?:2\^31|10\^?[6-9]|1000000)/.test(normalized)
  ) {
    return {
      explainerTitle: 'Value Magnitude Limit (Not List Length)',
      explainerBody:
        'Values can range up to millions or ±2 billion, so indexing into a huge static array by value would waste gigabytes of RAM.',
      timingRule:
        'Store seen values in a hash set/dict or sort instead of allocating a direct lookup array.',
    }
  }

  if (/10\^?7|10\^?8/.test(normalized)) {
    return {
      explainerTitle: 'Why 10^7+ Input Scale Matters',
      explainerBody:
        'Ten million+ items exceed the budget for O(N log N) sorting or heavy extra copies within a strict time limit.',
      timingRule:
        'Target strict O(N) linear time or O(log N) math/binary search (Python does ~10^7 simple steps per second).',
    }
  }

  if (/10\^?6|1000000/.test(normalized)) {
    return {
      explainerTitle: 'Why 10^6 Input Scale Matters',
      explainerBody:
        'At 1,000,000 items, quadratic O(N^2) loops execute 10^12 checks and hang completely. Even sorting must stay tight.',
      timingRule: 'Aim for O(N) linear scan or O(1) math formulas (~1–10ms in a single pass).',
    }
  }

  if (/10\^?5|100000|10\^?4|10000/.test(normalized)) {
    const isTen4 = /10\^?4|10000/.test(normalized) && !/10\^?5|100000/.test(normalized)
    return {
      explainerTitle: isTen4 ? 'Why 10^4 Input Scale Matters' : 'Why 10^5 Input Scale Matters',
      explainerBody: isTen4
        ? 'With N up to 10,000, two nested loops do up to 10^8 pair checks: about 10 seconds in Python, so they time out.'
        : 'With N up to 100,000 items, nested O(N^2) loops test ~5 x 10^9 pairs (~10+ seconds freeze and Time Limit Exceeded).',
      timingRule: isTen4
        ? 'Single-pass O(N) or O(N log N) finishes cleanly in a few milliseconds.'
        : 'A single-pass O(N) hash set/pointer loop runs ~10^5 checks in ~1ms.',
    }
  }

  if (/10\^?3|1000/.test(normalized)) {
    return {
      explainerTitle: 'Why <= 1,000 Scale Matters',
      explainerBody:
        'At most ~1,000 items means ~10^6 checks for O(N^2), which usually passes, though clean linear passes stay faster and use less RAM.',
      timingRule: 'O(N^2) DP grids (~10^6 cells) or O(N) scans both run well inside the 2s runner budget.',
    }
  }

  const smallMatch = normalized.match(/<=\s*(\d+)\b/)
  if (smallMatch) {
    const n = Number(smallMatch[1])
    if (n > 0 && n <= 25) {
      return {
        explainerTitle: `Why Small Bound (<= ${n}) Is a Clue`,
        explainerBody: `An upper limit around ${n} often signals branching recursion, subsets (2^${n}), or bitmask/backtracking exploration.`,
        timingRule: 'Small limits tolerate exponential branching when polynomial formulas do not exist.',
      }
    }
  }

  return null
}
