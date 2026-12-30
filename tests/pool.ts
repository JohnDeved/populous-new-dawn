/**
 * Shares work among cores. A file starts workers that run the same file, with `createPool`, and there
 * `serve` says what they do. All of them use one copy of the compiled engine.
 */
import { parentPort, Worker, workerData } from 'node:worker_threads'
import type { Program } from '../bridge/game.ts'

interface Given {
  file: string
  program: Program
}
type Reply<Answer> = { answer: Answer } | { error: unknown }
interface Job<Task, Answer> {
  task: Task
  done: (answer: Answer) => void
  fail: (error: unknown) => void
}

const given = workerData as Given | null
/** The engine that a worker has got with its start. */
export const sharedProgram = given?.program

const reply = <Answer>(content: Reply<Answer>) =>
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has none
  parentPort!.postMessage(content)

/** In a worker of this file: do what comes. Tells whether it is one. */
export function serve<Task, Answer>(file: string, work: (task: Task) => Promise<Answer>): boolean {
  if (given?.file !== file) return false
  parentPort!.on('message', (task: Task) =>
    work(task).then(
      answer => reply({ answer }),
      error => reply({ error })
    )
  )
  return true
}

/** `file` is the `import.meta.url` of the caller. */
export function createPool<Task, Answer>(file: string, size: number, program: Program) {
  const waiting: Job<Task, Answer>[] = []
  const free: Worker[] = []
  const busy = new Map<Worker, Job<Task, Answer>>()
  const next = () => {
    while (waiting.length && free.length) {
      const [job, worker] = [waiting.shift()!, free.shift()!]
      busy.set(worker, job)
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has none
      worker.postMessage(job.task)
    }
  }
  const workers = Array.from({ length: size }, () => {
    const worker = new Worker(new URL(file), { workerData: { file, program } satisfies Given })
    worker.on('message', (answered: Reply<Answer>) => {
      const { done, fail } = busy.get(worker)!
      busy.delete(worker)
      if ('error' in answered) fail(answered.error)
      else done(answered.answer)
      free.push(worker)
      next()
    })
    // A worker that breaks takes everything down, so that nobody waits for ever
    const broken = (error: unknown) => {
      for (const { fail } of [...busy.values(), ...waiting.splice(0)]) fail(error)
    }
    worker.on('error', broken)
    worker.on('exit', () => broken(new Error('A worker has ended')))
    free.push(worker)
    return worker
  })
  return {
    /** `soon`: before all others that wait. */
    ask: (task: Task, soon = false) =>
      new Promise<Answer>((done, fail) => {
        waiting[soon ? 'unshift' : 'push']({ task, done, fail })
        next()
      }),
    end: () => Promise.all(workers.map(worker => worker.terminate())),
  }
}
