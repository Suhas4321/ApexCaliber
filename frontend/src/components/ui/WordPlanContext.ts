import { createContext } from 'react'
import type { WordPlan } from '../../lib/glossary'

/** Which paragraphs have words to underline. Empty outside a lesson, so other pages stay as they are. */
export const WordPlanContext = createContext<WordPlan>(new Map())
