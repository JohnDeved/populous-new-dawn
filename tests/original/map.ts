/**
 * Compares the round map with the one that the original has painted into the same memory, pixel
 * by pixel before it is turned: land, people, buildings and marks.
 *
 *     node tests/original/map.ts            all scenes in .tools/reference
 *     node tests/original/map.ts m1 fog     scenes whose name starts so
 */
import { Dots, HEIGHT, WIDTH } from '../../app/picture/dots.ts'
import { Flat } from '../../app/picture/flat.ts'
import { MAP } from '../../app/picture/ground.ts'
import { landOf } from '../../app/picture/map.ts'
import { wholeMap } from '../../app/picture/whole-map.ts'
import { scenes } from './scene.ts'

/** Bytes in a row of the original's picture. */
const ROW = 256

let [good, bad, pixels] = [0, 0, 0]
for (const { name, moment, stage } of scenes(process.argv.slice(2))) {
  const { game, colours, banks } = stage
  const { engine } = game
  const start = engine.data.getUint32(engine.address('landscape_texture_minimap_rect'), true)
  if (!start) continue
  const ours = new Uint32Array(WIDTH * HEIGHT)

  const cells = new Uint8Array(MAP * MAP)
  landOf(game, colours, cells)
  const dots = new Flat(banks, true)
  new Dots(stage, dots).draw(moment.camera.x, moment.camera.y, 1)
  wholeMap(colours, banks, cells, dots, moment.camera, ours)

  let off = 0
  for (let i = 0; i < ours.length; i++) {
    const theirs = engine.bytes[start + Math.floor(i / WIDTH) * ROW + (i % WIDTH)]!
    if (ours[i] !== colours.pixels[theirs]) off++
  }
  pixels += ours.length
  if (off) {
    bad++
    console.log(`${name}: ${off} pixels differ`)
  } else good++
}
console.log(`${good} maps are equal, ${bad} differ, ${pixels} pixels`)
process.exitCode = bad || !good ? 1 : 0
