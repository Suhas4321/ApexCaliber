export type WorkspaceStep = 1 | 2 | 3 | 4

export interface VisibleStepMeta {
  step: WorkspaceStep
  displayNum: string
  label: string
}

export interface PersistedWorkspaceState {
  step: WorkspaceStep
  step1Cleared: boolean
  drillsSkipped: boolean
}

export interface RestoreWorkspaceContext {
  hasDrills: boolean
  freeAccess: boolean
  requestedStage: string | null
  blind: boolean
}

export interface ReferenceUnlockContext {
  solved: boolean
  blind: boolean
  hasAttemptedInSession: boolean
  serverAttempts: number
  localFailedRuns: number
}

export function getVisibleWorkspaceSteps(hasDrills: boolean): VisibleStepMeta[] {
  if (hasDrills) {
    return [
      { step: 1, displayNum: '1', label: 'Problem & Limit' },
      { step: 2, displayNum: '2', label: 'Building Blocks' },
      { step: 3, displayNum: '3', label: 'Core Trick & Dry-Run' },
      { step: 4, displayNum: '4', label: 'Write Full Code' },
    ]
  }
  return [
    { step: 1, displayNum: '1', label: 'Problem & Limit' },
    { step: 3, displayNum: '2', label: 'Core Trick & Dry-Run' },
    { step: 4, displayNum: '3', label: 'Write Full Code' },
  ]
}

export function nextWorkspaceStep(current: WorkspaceStep, hasDrills: boolean): WorkspaceStep {
  if (current === 1) return hasDrills ? 2 : 3
  if (current === 2) return 3
  return 4
}

export function prevWorkspaceStep(current: WorkspaceStep, hasDrills: boolean): WorkspaceStep {
  if (current === 4) return 3
  if (current === 3) return hasDrills ? 2 : 1
  return 1
}

function clampStep(candidate: unknown, hasDrills: boolean): WorkspaceStep {
  if (candidate !== 1 && candidate !== 2 && candidate !== 3 && candidate !== 4) return 1
  if (!hasDrills && candidate === 2) return 3
  return candidate
}

/**
 * Restores workspace step safely from serialized storage + URL / progress flags.
 * Unverified or tampered storage can never unlock Steps 2–4 before Step 1 completes.
 */
export function restoreWorkspaceState(
  raw: string | null,
  ctx: RestoreWorkspaceContext,
): PersistedWorkspaceState {
  if (ctx.blind) {
    return { step: 4, step1Cleared: true, drillsSkipped: false }
  }

  if (ctx.requestedStage === '2') {
    return {
      step: ctx.hasDrills ? 2 : 3,
      step1Cleared: true,
      drillsSkipped: false,
    }
  }
  if (ctx.requestedStage === '3') {
    return { step: 4, step1Cleared: true, drillsSkipped: ctx.hasDrills }
  }

  const fallback: PersistedWorkspaceState = {
    step: 1,
    step1Cleared: ctx.freeAccess,
    drillsSkipped: false,
  }

  if (!raw) return fallback

  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback

    const step1Cleared = ctx.freeAccess || parsed.step1Cleared === true
    const drillsSkipped = parsed.drillsSkipped === true
    let step = clampStep(parsed.step, ctx.hasDrills)

    if (!step1Cleared && step > 1) {
      step = 1
    }

    return { step, step1Cleared, drillsSkipped }
  } catch {
    return fallback
  }
}

export function workspaceStorageKey(slug: string): string {
  return `pf_ws_step_v1:${slug}`
}

/**
 * Curated Tier 2 Reference Walkthrough stays locked until:
 * - Normal mode: problem is solved OR learner has 2+ failed main runs and explicitly compares.
 * - Blind review (?mode=review): learner must attempt in this session before unlocking.
 */
export function canUnlockReferenceWalkthrough(ctx: ReferenceUnlockContext): boolean {
  const attempts = Math.max(ctx.serverAttempts || 0, ctx.localFailedRuns || 0)
  if (ctx.blind) {
    return ctx.hasAttemptedInSession && (ctx.solved || ctx.localFailedRuns >= 2)
  }
  return ctx.solved || attempts >= 2
}
