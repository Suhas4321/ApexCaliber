export type SystemDesignKind = 'solid' | 'lld' | 'hld'
export type SystemDesignStep = 1 | 2 | 3 | 4

export interface SdStepMeta {
  step: SystemDesignStep
  label: string
}

export const SYSTEM_DESIGN_STEPS: Record<SystemDesignKind, SdStepMeta[]> = {
  solid: [
    { step: 1, label: 'Story & Model' },
    { step: 2, label: 'Simulator' },
    { step: 3, label: 'Trade-offs & Code' },
    { step: 4, label: 'Hands-On Lab' },
  ],
  lld: [
    { step: 1, label: 'Scope & Classes' },
    { step: 2, label: 'Simulator' },
    { step: 3, label: 'Production Code' },
    { step: 4, label: 'Hands-On Lab' },
  ],
  hld: [
    { step: 1, label: 'Scale & Limit' },
    { step: 2, label: 'Flow Walkthrough' },
    { step: 3, label: 'Defenses & Pitch' },
    { step: 4, label: 'Hands-On Lab' },
  ],
}

export function sdStepStorageKey(moduleId: string): string {
  return `pf_sd_step_v1:${moduleId}`
}

export function clampSdStep(raw: unknown): SystemDesignStep {
  if (raw === 1 || raw === 2 || raw === 3 || raw === 4) return raw
  return 1
}

export function restoreSdStep(rawJson: string | null): SystemDesignStep {
  if (!rawJson) return 1
  try {
    const parsed = JSON.parse(rawJson)
    if (typeof parsed === 'number') return clampSdStep(parsed)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return clampSdStep((parsed as { step?: unknown }).step)
    }
    return 1
  } catch {
    return 1
  }
}
