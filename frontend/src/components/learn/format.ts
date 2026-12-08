/** "1 h 5 min" or "45 min". */
export const fmtMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`)

/**
 * Lesson titles in content/ still carry old numbering ("Drop 2: Arrays in RAM…").
 * The UI shows the title alone; the stored content stays untouched until the content pass renames it.
 */
export const displayTitle = (title: string) => title.replace(/^\s*(?:drop|concept|brick)\s+\d+\s*[:·.-]\s*/i, '')
