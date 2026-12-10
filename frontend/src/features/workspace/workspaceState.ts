export type WorkspaceStep = 1 | 2 | 3 | 4

export interface VisibleStepMeta {
  step: WorkspaceStep
  displayNum: string
  label: string
  /** Shown instead of `label` when the step row is too narrow for the full names. */
  short: string
}

export interface PersistedWorkspaceState {
  step: WorkspaceStep
  step1Cleared: boolean
  drillsSkipped: boolean
}

export interface RestoreWorkspaceContext {
  hasDrills: boolean
  freeAccess: boolean
  /** Step named in ?step=. Honoured only once step 1 is cleared, so a URL can never skip the gate. */
  requestedStep: WorkspaceStep | null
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
      { step: 1, displayNum: '1', label: 'Problem & Limit', short: 'Problem' },
      { step: 2, displayNum: '2', label: 'Building Blocks', short: 'Blocks' },
      { step: 3, displayNum: '3', label: 'Core Trick & Dry-Run', short: 'Trick' },
      { step: 4, displayNum: '4', label: 'Write Full Code', short: 'Code' },
    ]
  }
  return [
    { step: 1, displayNum: '1', label: 'Problem & Limit', short: 'Problem' },
    { step: 3, displayNum: '2', label: 'Core Trick & Dry-Run', short: 'Trick' },
    { step: 4, displayNum: '3', label: 'Write Full Code', short: 'Code' },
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

  const fallback: PersistedWorkspaceState = {
    step: 1,
    step1Cleared: ctx.freeAccess,
    drillsSkipped: false,
  }

  const restored = fromStorage(raw, ctx, fallback)
  if (ctx.requestedStep && (ctx.requestedStep === 1 || restored.step1Cleared)) {
    return { ...restored, step: clampStep(ctx.requestedStep, ctx.hasDrills) }
  }
  return restored
}

function fromStorage(raw: string | null, ctx: RestoreWorkspaceContext, fallback: PersistedWorkspaceState): PersistedWorkspaceState {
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

/** URL names for the steps (B-4): ?step=problem|blocks|trick|code. Interview is ?step=interview, handled by the page. */
export const STEP_SLUG: Record<WorkspaceStep, string> = { 1: 'problem', 2: 'blocks', 3: 'trick', 4: 'code' }

export function stepFromSlug(slug: string | null): WorkspaceStep | null {
  const hit = Object.entries(STEP_SLUG).find(([, name]) => name === slug)
  return hit ? (Number(hit[0]) as WorkspaceStep) : null
}

/** Old ?stage= links: 2 opened the building blocks, 3 the code, 4 the interview view. */
export function slugFromLegacyStage(stage: string | null): string | null {
  return ({ '1': 'problem', '2': 'blocks', '3': 'code', '4': 'interview' } as Record<string, string>)[stage ?? ''] ?? null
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
