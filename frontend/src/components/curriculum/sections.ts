import type { LessonV3Content } from '../../api/learningTypes'

/** [id, title] for every step, in order. LessonPage uses it for "On this page" and scroll-spy. */
export function v3Sections(c: LessonV3Content): [string, string][] {
  if (c.tier === 'C') {
    return [['essentials', 'The essentials'], ['check', 'Check'], ['interview', 'Interview ladder'], ['next-read', 'Watch and read next']]
  }
  return [
    ['question', 'Your question'], ['idea', 'The idea'], ['analogy', 'Think of it like this'], ['example', 'Work it out by hand'],
    ['see-it', 'See it'], ['real-life', 'In real life'], ['must-know', 'AI engineer must know'], ['check', 'Check'],
    ['interview', 'Interview ladder'], ['next-read', 'Watch and read next'],
  ]
}
