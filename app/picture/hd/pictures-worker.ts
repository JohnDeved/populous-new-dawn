/** Paints the pictures of 2D-HD that are the same in all missions, in a thread of its own. */
import { paintDetails } from './details.ts'
import { half, paintBillows, paintHeaps } from './heaps.ts'
import { paintFace } from './moon.ts'
import { paintWaves } from './waves.ts'

const pictures = {
  details: paintDetails(),
  heaps: Uint16Array.from(paintHeaps(), half),
  billows: paintBillows(),
  waves: paintWaves(),
  face: paintFace(),
}
export type Pictures = typeof pictures
self.postMessage(pictures, { transfer: Object.values(pictures).map(one => one.buffer) })
