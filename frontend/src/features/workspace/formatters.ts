import type { FunctionSpec } from '../../api/types'

export function formatArgs(args: unknown, spec: FunctionSpec): string {
  if (spec.kind === 'design' && args && typeof args === 'object' && 'ops' in args) {
    const { ops, args: a } = args as { ops: string[]; args: unknown[] }
    return ops
      .map((op, i) => `${op}(${(a[i] as unknown[]).map((x) => JSON.stringify(x)).join(', ')})`)
      .join('\n')
  }
  if (!Array.isArray(args)) return JSON.stringify(args)
  return args.map((a, i) => `${spec.params[i]?.name ?? `arg${i}`} = ${JSON.stringify(a)}`).join(', ')
}
