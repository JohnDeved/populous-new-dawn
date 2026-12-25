/**
 * Compares the round map with the one that the original has painted into the same memory, pixel
 * by pixel before it is turned: land, people, buildings and marks.
 *
 *     node judge/map.ts            all scenes in .tools/reference
 *     node judge/map.ts m1 fog     scenes whose name starts so
 */
import { EFFECTS } from '../app/picture/banks.ts'
import { Dots, even, HEIGHT, WIDTH } from '../app/picture/dots.ts'
import { Flat, PICTURE, PLAIN, rgb, STRIDE } from '../app/picture/flat.ts'
import { landOf } from '../app/picture/map.ts'
import { scenes } from './scene.ts'

/** Bytes in a row of the original's picture. */
const ROW = 256

let [good, bad, pixels] = [0, 0, 0]
for (const { name, moment, stage } of scenes(process.argv.slice(2))) {
  const { game, colours, banks } = stage
  const { rules } = game
  const start = rules.data.getUint32(rules.address('landscape_texture_minimap_rect'), true)
  if (!start) continue
  const ours = new Int32Array(WIDTH * HEIGHT)

  // One pixel is a bit more than a cell, so some cells are left out. The map moves in whole pixels
  const numbers = new Uint8Array(128 * 128)
  landOf(game, colours, numbers)
  const { x: cameraX, y: cameraY } = moment.camera
  const cells = (pixel: number, size: number) => (pixel * Math.trunc(2 ** 24 / size)) >> 17
  const moved = (camera: number, size: number) => (even(camera + 0x8000) * size) >> 8
  for (let y = 0; y < HEIGHT; y++) {
    const row = HEIGHT - 1 - ((y - moved(cameraY, HEIGHT) + 2 * HEIGHT) % HEIGHT)
    for (let x = 0; x < WIDTH; x++) {
      const column = (x + moved(cameraX, WIDTH)) % WIDTH
      const cell = cells(row, HEIGHT) * 128 + cells(column, WIDTH)
      ours[y * WIDTH + x] = rgb(colours, numbers[cell]!)
    }
  }

  const flat = new Flat(banks, true)
  new Dots(stage, flat).draw(cameraX, cameraY, 1)
  const texels = banks.store.image.data as Uint8Array
  const size = banks.store.image.width
  for (let at = 0; at < flat.count * STRIDE; at += STRIDE) {
    const [left, top, , , right, bottom, , , u, v] = flat.data.subarray(at) as unknown as number[]
    const [colour, , kind] = flat.data.subarray(at + 12) as unknown as number[]
    for (let y = Math.max(top!, 0); y < Math.min(bottom!, HEIGHT); y++) {
      for (let x = Math.max(left!, 0); x < Math.min(right!, WIDTH); x++) {
        const texel = 2 * ((EFFECTS * size + v! + y - top!) * size + u! + x - left!)
        if (kind !== PLAIN && !texels[texel + 1]) continue
        ours[y * WIDTH + x] = kind === PICTURE ? rgb(colours, texels[texel]!) : colour!
      }
    }
  }

  let off = 0
  for (let i = 0; i < ours.length; i++) {
    const theirs = rules.bytes[start + Math.floor(i / WIDTH) * ROW + (i % WIDTH)]!
    if (ours[i] !== rgb(colours, theirs)) off++
  }
  pixels += ours.length
  if (off) {
    bad++
    console.log(`${name}: ${off} pixels differ`)
  } else good++
}
console.log(`${good} maps are equal, ${bad} differ, ${pixels} pixels`)
process.exitCode = bad || !good ? 1 : 0
