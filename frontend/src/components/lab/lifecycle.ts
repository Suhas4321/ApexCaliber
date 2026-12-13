export const LIFECYCLE_STAGE_IDS = [
  'server',
  'middleware',
  'routing',
  'dependencies',
  'validation',
  'handler',
  'transaction',
  'serialization',
] as const;

export type LifecycleStageId = (typeof LIFECYCLE_STAGE_IDS)[number];

export interface LifecycleStageMeta {
  id: LifecycleStageId;
  index: number;
  label: string;
  job: string;
  examples: readonly string[];
}

export const STAGES: readonly LifecycleStageMeta[] = [
  {
    id: 'server',
    index: 1,
    label: 'Server',
    job: 'Receives the raw request',
    examples: ['TLS', 'ports', 'uvicorn'],
  },
  {
    id: 'middleware',
    index: 2,
    label: 'Middleware',
    job: 'Wraps every request',
    examples: ['CORS', 'request id', 'rate limit'],
  },
  {
    id: 'routing',
    index: 3,
    label: 'Routing',
    job: 'Picks the handler',
    examples: ['path params', 'HTTP method'],
  },
  {
    id: 'dependencies',
    index: 4,
    label: 'Dependencies',
    job: 'Builds what the handler needs',
    examples: ['auth user', 'DB session'],
  },
  {
    id: 'validation',
    index: 5,
    label: 'Validation',
    job: 'Checks the input',
    examples: ['Pydantic models', 'query bounds'],
  },
  {
    id: 'handler',
    index: 6,
    label: 'Handler',
    job: 'Your function runs',
    examples: ['business logic', 'status codes'],
  },
  {
    id: 'transaction',
    index: 7,
    label: 'Transaction',
    job: 'Saves or rolls back',
    examples: ['isolation', 'FOR UPDATE'],
  },
  {
    id: 'serialization',
    index: 8,
    label: 'Serialization',
    job: 'Shapes the response',
    examples: ['response_model', 'JSON'],
  },
] as const;

export function isValidLifecycleStage(value: string | null | undefined): value is LifecycleStageId {
  if (!value) return false;
  return (LIFECYCLE_STAGE_IDS as readonly string[]).includes(value);
}

export function getStageMeta(id: LifecycleStageId): LifecycleStageMeta {
  return STAGES.find((stage) => stage.id === id) ?? STAGES[0];
}

export function lifecycleStorageKey(lessonId: string): string {
  return `lifecycle:${lessonId}`;
}

export interface StoredLifecyclePrediction {
  guess: LifecycleStageId;
  revealed: boolean;
}

export function loadLifecyclePrediction(
  lessonId: string,
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): StoredLifecyclePrediction | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(lifecycleStorageKey(lessonId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLifecyclePrediction> | null;
    if (!parsed || !isValidLifecycleStage(parsed.guess) || parsed.revealed !== true) {
      return null;
    }
    return { guess: parsed.guess, revealed: true };
  } catch {
    return null;
  }
}

export function saveLifecyclePrediction(
  lessonId: string,
  guess: LifecycleStageId,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(lifecycleStorageKey(lessonId), JSON.stringify({ guess, revealed: true }));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export function resolveStageKey(
  key: string,
  currentGuess: LifecycleStageId | null,
): LifecycleStageId | null {
  if (/^[1-8]$/.test(key)) {
    const index = Number(key) - 1;
    return STAGES[index]?.id ?? null;
  }

  const currentIdx = currentGuess ? LIFECYCLE_STAGE_IDS.indexOf(currentGuess) : -1;
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % STAGES.length;
    return STAGES[nextIdx].id;
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    const prevIdx = currentIdx < 0 ? STAGES.length - 1 : (currentIdx - 1 + STAGES.length) % STAGES.length;
    return STAGES[prevIdx].id;
  }
  return null;
}

export function getLifecycleLayoutClass(viewportWidth: number): 'lc-strip-horizontal' | 'lc-strip-vertical' {
  return viewportWidth < 768 ? 'lc-strip-vertical' : 'lc-strip-horizontal';
}

export function buildLifecycleEventProps(
  lessonId: string,
  guess: LifecycleStageId,
  answer: LifecycleStageId,
): { lesson_id: string; guess: LifecycleStageId; correct: boolean } {
  return {
    lesson_id: lessonId.slice(0, 120),
    guess,
    correct: guess === answer,
  };
}
