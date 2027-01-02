/** Works out what `finer.ts` can, in a thread of its own: it takes about a second. */
import { finerLand, finerTiles } from './finer.ts'
import { cornersOf } from './hd/corners.ts'
import { reliefsOf } from './hd/reliefs.ts'

/** What to do, and what comes back. */
export type Order =
  | { land: Parameters<typeof finerLand> }
  | { tiles: Parameters<typeof finerTiles> }
  /** For 2D-HD. */
  | { models: Parameters<typeof cornersOf>[0] }
  | { texels: Uint8Array; side: number }
export type Answer = Partial<
  ReturnType<typeof finerLand> & Record<'tiles' | 'corners' | 'reliefs', Uint8Array<ArrayBuffer>>
>

function answerTo(order: Order): Answer {
  if ('land' in order) return finerLand(...order.land)
  if ('tiles' in order) return { tiles: finerTiles(...order.tiles) }
  if ('models' in order) return { corners: cornersOf(order.models) }
  return { reliefs: reliefsOf(order.texels, order.side) }
}

self.addEventListener('message', ({ data }: MessageEvent<Order>) => {
  const answer = answerTo(data)
  const transfer = Object.values(answer).map(bytes => bytes.buffer)
  self.postMessage(answer, { transfer })
})
