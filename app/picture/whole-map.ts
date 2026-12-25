import type { Camera } from '../parts.ts'
import { type Banks, EFFECTS } from './banks.ts'
import type { Colours } from './colours.ts'
import { even, HEIGHT, WIDTH } from './dots.ts'
import { type Flat, PICTURE, PLAIN, STRIDE } from './flat.ts'
import { MAP } from './ground.ts'

/**
 * The round map in the original's pixels, before it is turned: the colours of the cells and the
 * dots. For exact pictures.
 */
export function wholeMap(
  colours: Colours,
  { store }: Banks,
  cells: Uint8Array,
  { data, count }: Flat,
  { x: cameraX, y: cameraY }: Pick<Camera, 'x' | 'y'>,
  out: Uint32Array
): void {
  const [across, down] = [moved(cameraX, WIDTH), moved(cameraY, HEIGHT)]
  for (let y = 0; y < HEIGHT; y++) {
    const row = cellAt(HEIGHT - 1 - ((y - down + HEIGHT) % HEIGHT), HEIGHT) * MAP
    for (let x = 0; x < WIDTH; x++)
      out[y * WIDTH + x] = colours.pixels[cells[row + cellAt((x + across) % WIDTH, WIDTH)]!]!
  }
  const { data: texels, width: size } = store.image as { data: Uint8Array; width: number }
  for (let at = 0; at < count * STRIDE; at += STRIDE) {
    const [left, top, , , right, bottom, , , u, v] = data.subarray(at) as unknown as number[]
    const [colour, , kind] = data.subarray(at + 12) as unknown as number[]
    for (let y = Math.max(top!, 0); y < Math.min(bottom!, HEIGHT); y++) {
      for (let x = Math.max(left!, 0); x < Math.min(right!, WIDTH); x++) {
        const texel = 2 * ((EFFECTS * size + v! + y - top!) * size + u! + x - left!)
        if (kind !== PLAIN && !texels[texel + 1]) continue
        out[y * WIDTH + x] = kind === PICTURE ? colours.pixels[texels[texel]!]! : pixelOf(colour!)
      }
    }
  }
}

/** By how many pixels the original moves a side of the map for a camera there. */
const moved = (camera: number, size: number) => (even(camera + 0x8000) * size) >> 8
/** The cell that it shows at a pixel of a side. A pixel is a bit more, so some are left out. */
const cellAt = (pixel: number, size: number) => (pixel * Math.trunc(2 ** 24 / size)) >> 17
/** 0xrrggbb as in `Colours.pixels`. */
const pixelOf = (colour: number) =>
  0xff000000 | ((colour & 255) << 16) | (colour & 0xff00) | (colour >> 16)
