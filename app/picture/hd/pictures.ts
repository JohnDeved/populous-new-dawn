/** The pictures of painted.ts, once for all missions. Another thread paints them, because they take a moment. */
import { arrived, late } from '../../late.ts'
import { ask } from '../thread.ts'
import type { Pictures } from './painted.ts'

const WORKER = new URL('./pictures-worker.ts', import.meta.url)
export const picturesFile = (): Promise<void> => arrived(WORKER.href)
export const pictures = late(() => ask<Pictures>(WORKER))
