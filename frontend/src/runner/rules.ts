import serverOnly from './serverOnly.json'
import type { ServerOnlyRule } from './runPlan'

/** The serverOnly.json rules: code the browser runner can't run (threads, a second event loop). */
export const SERVER_ONLY_RULES: ServerOnlyRule[] = serverOnly.rules
