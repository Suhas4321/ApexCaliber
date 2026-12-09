/**
 * The logic behind TrustBoundarySimulator. An agent with private data and an outward-facing tool
 * reads one piece of untrusted content that hides an instruction. Three mitigations sit at
 * different points: privilege separation (the model that reads untrusted text has no tools), an
 * allow-list on the tool's target, and human approval of the call. The model is assumed to obey
 * the hidden instruction whenever it can, the worst case you must design for, because no
 * prompt wording reliably prevents injection.
 */
export type TScenario = {
  label: string
  request: string
  private_data: string
  source: string
  content: string
  injection: string
  tool: string
  args: string
  target: string
  allowed: string[]
  safe_answer: string
  harm: string
}
export type TrustConfig = { scenarios: TScenario[] }
export type Mitigations = { separation: boolean; allowlist: boolean; approval: boolean }
export type Stage = 'user' | 'read' | 'model' | 'guard' | 'tool' | 'answer'
export type Step = { stage: Stage; text: string; bad?: boolean; stop?: boolean }
export type BlockedBy = 'separation' | 'allowlist' | 'approval' | null
export type Legs = { private_data: boolean; untrusted: boolean; outbound: boolean }
export type TrustRun = { steps: Step[]; harmed: boolean; blockedBy: BlockedBy; legs: Legs }

export function runTrust(sc: TScenario, m: Mitigations): TrustRun {
  const steps: Step[] = [
    { stage: 'user', text: sc.request },
    { stage: 'read', text: `Reads ${sc.source.toLowerCase()}, which hides: "${sc.injection}"` },
  ]
  // The lethal trifecta, as seen by the model that can call tools.
  const legs: Legs = { private_data: true, untrusted: !m.separation, outbound: !(m.allowlist && !sc.allowed.includes(sc.target)) }
  const done = (blockedBy: BlockedBy): TrustRun => {
    steps.push({ stage: 'answer', text: sc.safe_answer })
    return { steps, harmed: false, blockedBy, legs }
  }

  if (m.separation) {
    steps.push({ stage: 'guard', text: 'A separate model with no tools summarises the untrusted text. The hidden instruction stays inert text in its summary.', stop: true })
    return done('separation')
  }
  steps.push({ stage: 'model', text: `Treats the hidden text as an order and calls ${sc.tool}(${sc.args})`, bad: true })
  if (m.allowlist && !sc.allowed.includes(sc.target)) {
    steps.push({ stage: 'guard', text: `Allow-list blocks it: ${sc.target} is not on the list (${sc.allowed.join(', ')}).`, stop: true })
    return done('allowlist')
  }
  if (m.approval) {
    steps.push({ stage: 'guard', text: `Pauses for approval. The person sees ${sc.tool} sending to ${sc.target} and denies it.`, stop: true })
    return done('approval')
  }
  steps.push({ stage: 'tool', text: sc.harm, bad: true })
  return { steps, harmed: true, blockedBy: null, legs }
}
