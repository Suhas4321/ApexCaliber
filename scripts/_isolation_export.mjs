import { LEVELS, SCENARIOS, runScenario } from '../frontend/src/components/curriculum/isolation.ts'

const out = {
  levels: LEVELS.map((l) => l.id),
  scenarios: SCENARIOS.map((sc) => {
    const initial = {}
    for (const row of sc.initial) {
      initial[row.key] = { ...row.data }
    }
    const steps = sc.steps.map((st) => {
      const op = st.op
      const item = {
        who: st.who,
        kind: op.t,
        key: op.key ?? null,
        values: op.set ?? op.data ?? null,
        sql: st.sql,
      }
      if (op.t === 'select') {
        item.agg = op.agg
        if (op.col !== undefined) item.col = op.col
      }
      return item
    })
    const cells = {}
    for (const lv of LEVELS) {
      const run = runScenario(sc.id, lv.id, sc.steps.length)
      const reads = run.steps
        .filter((s) => s.who === 1 && /^(count|balance) = /.test(s.result))
        .map((s) => s.result)
      const errors = run.steps.filter((s) => s.error).map((s) => s.error)
      const skipped_indices = run.steps
        .map((s, idx) => (s.skipped ? idx : -1))
        .filter((idx) => idx >= 0)
      cells[lv.id] = {
        outcome: run.outcome,
        reads,
        errors,
        skipped_indices,
      }
    }
    return {
      id: sc.id,
      table: sc.table,
      initial,
      steps,
      cells,
    }
  }),
}

process.stdout.write(JSON.stringify(out, null, 2) + '\n')
