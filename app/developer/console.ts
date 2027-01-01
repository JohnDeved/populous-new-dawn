/** The last lines of the console, for a report. */

/** So many of them, and letters of each. */
const [LINES, LETTERS] = [60, 1500]
/** An address says who plays where, and helps nobody. Only the name of the file and the line stay. */
const ADDRESS = /\b(?:https?|wss?|file|blob|[a-z]+-extension):[^\s()'"<>]+/g
function nameOf(address: string): string {
  const [line = ''] = /(?::\d+){1,2}$/.exec(address) ?? []
  const [path = ''] = address.slice(0, address.length - line.length).split(/[?#]/)
  const [, ...folders] = path.replace(/^(?:[a-z-]+:)+\/*/, '').split('/')
  return (folders.at(-1) ?? '') + line
}

export const wordsOf = (given: unknown): string => {
  let words: string
  if (given instanceof Error) {
    const stack = String(given.stack ?? '')
    // Not every browser begins with the message
    words = stack.includes(given.message) ? stack : `${given}\n${stack}`
  } else if (typeof given === 'object' && given) {
    try {
      words = String(JSON.stringify(given))
    } catch {
      words = String(given)
    }
  } else words = String(given)
  return words.replaceAll(ADDRESS, nameOf).slice(0, LETTERS)
}

/** Listens to errors and warnings from now on. `failed` hears of each error. */
export function listen(failed?: (words: string) => void): readonly string[] {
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
  /** Whoever writes a line must not get an error for it: some things have no words. */
  function hear(kind: string, given: readonly unknown[]) {
    try {
      add(kind, given)
      if (kind !== 'warn') failed?.(given.map(wordsOf).join(' '))
    } catch {}
  }
  for (const kind of ['error', 'warn'] as const) {
    const write = console[kind]
    console[kind] = (...given: unknown[]) => {
      hear(kind, given)
      write.apply(console, given)
    }
  }
  addEventListener('error', ({ error }) => {
    // Without an error a browser only tells that it lays something out once more
    if (error) hear('uncaught', [error])
  })
  addEventListener('unhandledrejection', ({ reason }) => hear('unhandled', [reason]))
  return lines
}
