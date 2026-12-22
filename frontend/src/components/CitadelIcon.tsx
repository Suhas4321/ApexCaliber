import {
  Code2,
  Compass,
  Container,
  Cpu,
  Database,
  Globe,
  Network,
  Server,
  BrainCircuit,
  Terminal,
  type LucideProps,
} from 'lucide-react'

const CITADEL_ICON_COMPONENTS = {
  dsa: Code2,
  python_data: Terminal,
  sql_dbms: Database,
  os_concurrency: Cpu,
  backend_apis: Server,
  ai_resume: BrainCircuit,
  computer_networking: Globe,
  infra_messaging: Container,
  system_design: Network,
  interview_prep: Network,
  // Ids used by the /design specimen.
  python: Terminal,
  databases: Database,
  os: Cpu,
  networking: Globe,
  backend: Server,
  infra: Container,
  genai: BrainCircuit,
  'system-design': Network,
} as const

interface CitadelIconProps extends Omit<LucideProps, 'ref'> {
  id: string
}

/** Crisp line-art icon for each engineering curriculum track (never emojis). */
export function CitadelIcon({ id, size = 18, strokeWidth = 1.75, ...props }: CitadelIconProps) {
  const Icon = CITADEL_ICON_COMPONENTS[id as keyof typeof CITADEL_ICON_COMPONENTS] ?? Compass
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />
}
