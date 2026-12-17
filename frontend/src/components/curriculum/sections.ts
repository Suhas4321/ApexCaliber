import type { LessonV3Content } from '../../api/learningTypes'

/** [id, title] for every step, in order. LessonPage uses it for "On this page" and scroll-spy. */
export function v3Sections(c: LessonV3Content): [string, string][] {
  // Lesson format v3.1: the worked scenario, then the practice scenario, when the lesson has them.
  const scenarios: [string, string][] = []
  if (c.worked_scenario) scenarios.push(['worked', 'Worked scenario'])
  if (c.practice_scenario) scenarios.push(['practise', 'Your turn'])
  if (c.tier === 'C') {
    return [['essentials', 'The essentials'], ...scenarios, ['check', 'Check'], ['interview', 'Interview ladder'], ['next-read', 'Watch and read next']]
  }
  return [
    ['question', 'Your question'], ['idea', 'The idea'], ['analogy', 'Think of it like this'], ['example', 'Work it out by hand'],
    ['see-it', 'See it'], ['real-life', 'In real life'], ...scenarios, ['must-know', 'AI engineer must know'], ['check', 'Check'],
    ['interview', 'Interview ladder'], ['next-read', 'Watch and read next'],
  ]
}
