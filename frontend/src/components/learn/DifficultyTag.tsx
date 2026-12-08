const TONE: Record<string, string> = { Easy: 'success', Medium: 'warning', Hard: 'danger' }

/** Easy / Medium / Hard as a quiet badge in the matching status colour. */
export default function DifficultyTag({ difficulty }: { difficulty: string }) {
  const tone = TONE[difficulty]
  return <span className="ds-badge" style={tone ? { color: `var(--ds-${tone})`, background: `var(--ds-${tone}-soft)`, borderColor: 'transparent' } : undefined}>{difficulty}</span>
}
