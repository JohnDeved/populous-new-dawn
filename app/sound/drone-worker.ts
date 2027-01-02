/** Decodes a drone piece by piece, in a thread of its own, so that no picture waits for it. band.ts plays them. */
import { FRAME, Layer2 } from './layer2.ts'

/** Size of a piece in frames, about a second. */
const FRAMES = 20
/** Samples of each channel in a piece. */
const PIECE = FRAMES * FRAME

/**
 * First a drone, with a number of its own and the numbers of `Layer2`. After that each message asks for one more piece.
 * Another drone takes its place.
 */
export type Order = { drone: number; file: Uint8Array; half: Int32Array } | 'next'
/** A piece: the left and the right side. */
export interface Answer {
  drone: number
  sides: [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>]
}

let layer: Layer2 | undefined
let drone = 0

self.addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if (data !== 'next') {
    layer = new Layer2(data.file, data.half)
    ;({ drone } = data)
  }
  const sides: Answer['sides'] = [new Float32Array(PIECE), new Float32Array(PIECE)]
  for (let at = 0; at < PIECE; at += FRAME) layer!.frame(...sides, at)
  self.postMessage({ drone, sides } satisfies Answer, { transfer: sides.map(side => side.buffer) })
})
