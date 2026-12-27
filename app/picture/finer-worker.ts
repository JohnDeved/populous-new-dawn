/** Works out what `finer.ts` can, in a thread of its own: it takes about a second. */
import { finerLand, finerTiles } from './finer.ts'

/** What to do, and what comes back. */
export type Order =
  | { land: Parameters<typeof finerLand>; tiles?: undefined }
  | { tiles: Parameters<typeof finerTiles>; land?: undefined }
export type Answer = Partial<ReturnType<typeof finerLand>> & { tiles?: Uint8Array<ArrayBuffer> }

self.addEventListener('message', ({ data }: MessageEvent<Order>) => {
  const answer: Answer = data.land ? finerLand(...data.land) : { tiles: finerTiles(...data.tiles) }
  const transfer = Object.values(answer).map(bytes => bytes.buffer)
  self.postMessage(answer, { transfer })
})
