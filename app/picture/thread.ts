/** Work that another thread does. */
import { arrived } from '../late.ts'

/** So many seconds the one answer of a thread may take. Without a compiler in the browser it takes 20 times as long. */
const LONGEST = 90

/**
 * A browser tells of errors in a thread, but not of one that never begins or is gone. So `give` is called after so many
 * `seconds` without a word. Those in which the page itself stands do not count, because then it hears nothing.
 */
export function patience(seconds: number, give: (error: Error) => void) {
  let silent = 0
  const clock = setInterval(() => {
    if (++silent > seconds) give(new Error('A thread does not answer'))
  }, 1000)
  return { heard: () => void (silent = 0), end: () => clearInterval(clock) }
}

/** One question to a thread, and its answer. */
export async function ask<Answer>(file: URL, question?: unknown): Promise<Answer> {
  await arrived(file.href)
  const { promise, resolve, reject } = Promise.withResolvers<Answer>()
  const worker = new Worker(file, { type: 'module' })
  const waits = patience(LONGEST, reject)
  worker.addEventListener('message', ({ data }) => resolve(data as Answer))
  // There is no message if the file could not be loaded
  worker.addEventListener('error', ({ message }) =>
    reject(new Error(message || 'A thread cannot begin'))
  )
  if (question) worker.postMessage(question, [])
  try {
    return await promise
  } finally {
    waits.end()
    worker.terminate()
  }
}
