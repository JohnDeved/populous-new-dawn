/** The last lines of the console, for a report. */

/** So many of them, and letters of each. */
const [LINES, LETTERS] = [60, 1500]
/** Where a file lies says who plays where, and helps nobody. */
const FOLDERS = /\b(?:https?|file|blob|[a-z]+-extension):[^\s()'"]*\//g

export const wordsOf = (given: unknown): string => {
  let words: string
  if (given instanceof Error) {
    const { stack = '' } = given
    // Not every browser begins with the message
    words = stack.includes(given.message) ? stack : `${given}\n${stack}`
  } else if (typeof given === 'object' && given) {
    try {
      words = JSON.stringify(given)
    } catch {
      words = String(given)
    }
  } else words = String(given)
  return words.replaceAll(FOLDERS, '').slice(0, LETTERS)
}

/** Listens to errors and warnings from now on. */
export function listen(): readonly string[] {
  const lines: string[] = []
  let [last, times] = ['', 0]
  function add(kind: string, given: readonly unknown[]) {
    const line = `${kind}: ${given.map(wordsOf).join(' ')}`
    // The same one again and again
    if (line === last) return void (lines[lines.length - 1] = `${line} (${++times} times)`)
    ;[last, times] = [line, 1]
    lines.push(`${Math.round(performance.now() / 1000)} s ${line}`)
    if (lines.length > LINES) lines.shift()
  }
  for (const kind of ['error', 'warn'] as const) {
    const write = console[kind]
    console[kind] = (...given: unknown[]) => {
      add(kind, given)
      write.apply(console, given)
    }
  }
  addEventListener('error', ({ error }) => {
    // Without an error a browser only tells that it lays something out once more
    if (error) add('uncaught', [error])
  })
  addEventListener('unhandledrejection', ({ reason }) => add('unhandled', [reason]))
  return lines
}
