/**
 * The state machine behind AgentLoopFlow. A scenario is a script of what the model does on each
 * turn: call a tool, return broken JSON, or give a final answer. The loop's guards decide what
 * happens: a step limit, a repair budget for broken output, and a human approval gate for risky
 * tools. When the script runs out, the model repeats its last move, as a stuck agent does, so only
 * a guard can end the run. Same script and settings, same trace, every time.
 */
export type AgentEvent =
  | { kind: 'call'; tool: string; args: string; result: string; risky?: boolean; if_denied?: string }
  | { kind: 'invalid'; text: string }
  | { kind: 'final'; text: string }
export type AgentScenario = { label: string; task: string; events: AgentEvent[] }
export type AgentSettings = { max_steps: number; max_repairs: number; approval: boolean; approve: boolean }
export type AgentConfig = { defaults: { max_steps: number; max_repairs: number; approval: boolean }; scenarios: AgentScenario[] }

export type State = 'model' | 'repair' | 'approval' | 'tool' | 'done' | 'limit' | 'failed'
export type Entry = { step: number; state: State; text: string }
export type Outcome = 'done' | 'limit' | 'failed'
export type Run = { trace: Entry[]; outcome: Outcome; steps: number; repairs: number }

const DENIED = 'I could not do that without approval.'

export function runAgent(sc: AgentScenario, s: AgentSettings): Run {
  const trace: Entry[] = []
  let steps = 0
  let repairs = 0
  let i = 0
  const end = (state: Outcome, text: string): Run => {
    trace.push({ step: steps, state, text })
    return { trace, outcome: state, steps, repairs }
  }
  // One model turn costs one step; the guard is checked before every turn.
  const turn = () => {
    if (steps >= s.max_steps) return false
    steps += 1
    return true
  }

  for (;;) {
    const ev = sc.events[Math.min(i, sc.events.length - 1)]
    if (!turn()) return end('limit', `Stopped: the ${s.max_steps}-step limit was reached before an answer.`)

    if (ev.kind === 'final') {
      trace.push({ step: steps, state: 'model', text: `Answers: "${ev.text}"` })
      return end('done', 'Done: the model gave a final answer.')
    }

    if (ev.kind === 'invalid') {
      trace.push({ step: steps, state: 'model', text: `Returns broken JSON: ${ev.text}` })
      repairs += 1
      if (repairs > s.max_repairs) {
        return end('failed', `Failed: ${repairs} broken ${repairs === 1 ? 'reply' : 'replies'}, and ${s.max_repairs === 0 ? 'no repairs are' : s.max_repairs === 1 ? 'only 1 repair is' : `only ${s.max_repairs} repairs are`} allowed.`)
      }
      trace.push({ step: steps, state: 'repair', text: `Sends the parse error back and asks again (repair ${repairs} of ${s.max_repairs}).` })
      i += 1
      continue
    }

    trace.push({ step: steps, state: 'model', text: `Calls ${ev.tool}(${ev.args})` })
    if (ev.risky && s.approval) {
      trace.push({ step: steps, state: 'approval', text: `Pauses: a person must approve ${ev.tool}.` })
      if (!s.approve) {
        trace.push({ step: steps, state: 'approval', text: `Denied: ${ev.tool} did not run. The model is told so.` })
        if (!turn()) return end('limit', `Stopped: the ${s.max_steps}-step limit was reached before an answer.`)
        trace.push({ step: steps, state: 'model', text: `Answers: "${ev.if_denied ?? DENIED}"` })
        return end('done', 'Done: the model gave a final answer.')
      }
    }
    trace.push({ step: steps, state: 'tool', text: `${ev.tool} returns: ${ev.result}` })
    i += 1
  }
}
