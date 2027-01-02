/** All pictures of 2D-HD that code paints and that are the same in all missions. */
import { paintDetails } from './details.ts'
import { half, paintBillows, paintHeaps } from './heaps.ts'
import { paintFace } from './moon.ts'
import { paintWaves } from './waves.ts'

export type Pictures = ReturnType<typeof paintPictures>

export const paintPictures = () => ({
  details: paintDetails(),
  heaps: Uint16Array.from(paintHeaps(), half),
  billows: paintBillows(),
  waves: paintWaves(),
  face: paintFace(),
})
