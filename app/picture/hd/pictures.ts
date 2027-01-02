/** Pictures that code paints once for all missions, in a thread of their own: they take a moment. */
import { arrived, late } from '../../late.ts'
import type { Pictures } from './pictures-worker.ts'

const WORKER = new URL('./pictures-worker.ts', import.meta.url)
export const picturesFile = (): Promise<void> => arrived(WORKER.href)
export const pictures = late(async (): Promise<Pictures> => {
  await picturesFile()
  const worker = new Worker(WORKER, { type: 'module' })
  try {
    return await new Promise((resolve, reject) => {
      worker.addEventListener('message', ({ data }: MessageEvent<Pictures>) => resolve(data))
      worker.addEventListener('error', ({ message }) => reject(new Error(message)))
    })
  } finally {
    worker.terminate()
  }
})
