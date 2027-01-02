/** Decodes a drone piece by piece, in a thread of its own, so that no picture waits for it. band.ts plays them. */
import { FRAME, Layer2 } from './layer2.ts'

/** Size of a piece in frames, about a second. */
const FRAMES = 20
/** Samples of each channel in a piece. */
const PIECE = FRAMES * FRAME

/** First the drone, and the numbers of `Layer2`. After that each message asks for one more piece. */
export type Order = { file: Uint8Array; half: Int32Array } | 'next'
/** A piece: the left and the right side. */
export type Answer = [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>]

let drone: Layer2 | undefined

self.addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if (data !== 'next') drone = new Layer2(data.file, data.half)
  const piece: Answer = [new Float32Array(PIECE), new Float32Array(PIECE)]
  for (let at = 0; at < PIECE; at += FRAME) drone!.frame(...piece, at)
  self.postMessage(piece, { transfer: piece.map(side => side.buffer) })
})
