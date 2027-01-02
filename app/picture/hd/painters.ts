/** A whole new land, painted by other threads while this one builds the shaders. So a mission begins sooner. */
import { arrived } from '../../late.ts'
import type { Painter } from '../bake.ts'
import { MAP } from '../ground.ts'
import type { Tiles } from '../tiles.ts'
import type { Materials } from './ground.ts'
import type { Order, Row } from './rows.ts'

const WORKER = new URL('./rows-worker.ts', import.meta.url)
export const rowsFile = (): Promise<void> => arrived(WORKER.href)
/** At the most so many threads. So many of the computer are left for the page and the card. */
const [THREADS, OTHERS] = [4, 2]
/** After so many milliseconds without a row nobody waits any more, and the page paints it all. */
const STALLS = 5000

export class Painters {
  private readonly materials: Materials
  private readonly complain: (error: unknown) => void
  private workers: Worker[] = []
  private end: ((isThere: boolean) => void) | undefined

  constructor(materials: Materials, complain: (error: unknown) => void) {
    this.materials = materials
    this.complain = complain
  }

  /** It is not there yet. Cells that change meanwhile wait, or older ones would come over them. */
  get isBusy(): boolean {
    return Boolean(this.end)
  }

  /** Paints all cells. The table of `materials` is that of this land. */
  async paint(painter: Painter, tiles: Tiles): Promise<void> {
    this.stop()
    const { materials } = this
    const { table } = materials.making
    painter.leave()
    try {
      const order = { painter: painter.given, table, levels: tiles.map.levels }
      const isThere = await this.share(order, row => {
        tiles.map.put(row.row, row.land)
        materials.put(row)
      })
      if (!isThere) return
    } catch (error) {
      this.complain(error)
      painter.addAll()
    }
    materials.addOwn()
    tiles.update(Infinity)
    materials.update(painter, false)
  }

  /** Each thread paints some of the rows. False if another land has come before all were there. */
  private async share(
    order: Omit<Order, 'first' | 'each'>,
    act: (row: Row) => void
  ): Promise<boolean> {
    const { promise, resolve, reject } = Promise.withResolvers<boolean>()
    // Not every browser says how many there are
    const each = Math.min(Math.max((navigator.hardwareConcurrency || 1) - OTHERS, 1), THREADS)
    let left = MAP
    this.end = resolve
    let stalls: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(stalls)
      stalls = setTimeout(() => reject(new Error('No thread paints the land')), STALLS)
    }
    wait()
    this.workers = Array.from({ length: each }, (_, first) => {
      const worker = new Worker(WORKER, { type: 'module' })
      worker.addEventListener('message', ({ data }: MessageEvent<Row>) => {
        if (this.end !== resolve) return
        act(data)
        wait()
        if (!--left) resolve(true)
      })
      // There is no message if the file could not be loaded
      worker.addEventListener('error', ({ message }) =>
        reject(new Error(message || 'The land cannot be painted'))
      )
      worker.postMessage({ ...order, first, each } satisfies Order, [])
      return worker
    })
    try {
      return await promise
    } finally {
      clearTimeout(stalls)
      if (this.end === resolve) this.stop()
    }
  }

  stop(): void {
    for (const worker of this.workers) worker.terminate()
    this.workers = []
    this.end?.(false)
    this.end = undefined
  }
}
