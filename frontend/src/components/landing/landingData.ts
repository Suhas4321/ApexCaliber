/** The nine tracks on the public page. Lesson counts are checked against content/ in tests/landing.test.mjs. */
export const LANDING_TRACKS = [
  { id: 'dsa', content: 'dsa', name: 'DSA', what: 'Arrays, trees, graphs, dynamic programming', lessons: 47, path: '/tracks/dsa' },
  { id: 'python', content: 'python', name: 'Python', what: 'The language, classes, files and pandas', lessons: 30, path: '/tracks/python_data' },
  { id: 'databases', content: 'dbms', name: 'Databases', what: 'SQL, indexes, transactions, scaling', lessons: 75, path: '/tracks/sql_dbms' },
  { id: 'os', content: 'os', name: 'Operating systems', what: 'Processes, threads, memory and Linux', lessons: 54, path: '/tracks/os_concurrency' },
  { id: 'networking', content: 'networking', name: 'Networking', what: 'TCP, DNS, HTTP, TLS and load balancers', lessons: 45, path: '/tracks/computer_networking' },
  { id: 'backend', content: 'backend', name: 'Backend', what: 'FastAPI, auth, caching and queues', lessons: 54, path: '/tracks/backend_apis' },
  { id: 'infra', content: 'infra', name: 'Infrastructure', what: 'Docker, Kubernetes, Kafka and CI', lessons: 13, path: '/tracks/infra_messaging' },
  { id: 'genai', content: 'genai', name: 'GenAI', what: 'Transformers, RAG, agents and evals', lessons: 63, path: '/tracks/ai_resume' },
  { id: 'system-design', content: 'sysdesign', name: 'System design', what: 'Building blocks to full interview rounds', lessons: 55, path: '/tracks/system-design' },
]
export const LESSON_TOTAL = LANDING_TRACKS.reduce((sum, track) => sum + track.lessons, 0)
/** Shown as "more than N". */
export const PROBLEMS_MORE_THAN = 380

export const NUMBERS = [40, 70, 20, 90, 50]
export const BIGGEST_CODE = ['biggest = 0', 'for number in numbers:', '    if number > biggest:', '        biggest = number', 'print(biggest)']

/** One moment of the loop: which code line runs, which bar it looks at, and what `biggest` holds after it. */
export interface LoopStep { line: number; bar: number; biggest: number; say: string; yes: boolean }

/** Every step BIGGEST_CODE really takes over these numbers. */
export function biggestSteps(numbers: number[]): LoopStep[] {
  const steps: LoopStep[] = []
  let biggest = 0
  numbers.forEach((number, bar) => {
    steps.push({ line: 2, bar, biggest, say: `Is ${number} bigger than ${biggest}?`, yes: false })
    if (number > biggest) {
      biggest = number
      steps.push({ line: 3, bar, biggest, say: `Yes. Keep ${number}.`, yes: true })
    } else steps.push({ line: 1, bar, biggest, say: 'No. Move on.', yes: false })
  })
  steps.push({ line: 4, bar: -1, biggest, say: `The biggest is ${biggest}.`, yes: true })
  return steps
}
