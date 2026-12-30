/** Our half of tests/original/tiles.py: paints all cells of a saved moment, as numbers of the palette. */
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Painter } from '../../app/picture/bake.ts'
import { Colours } from '../../app/picture/colours.ts'
import { Footprints } from '../../app/picture/footprints.ts'
import { Ground, MAP } from '../../app/picture/ground.ts'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'
import { FINE_LAND } from '../../bridge/situation.ts'
import { files } from './scene.ts'

const [scene, folder] = process.argv.slice(2)
const game = new Game(readProgram())
game.restore(readImage(gunzipSync(readFileSync(scene!))).image)
const colours = new Colours(game, files)
colours.mission()
colours.pixels.forEach((_, i) => (colours.pixels[i] = i))
const footprints = new Footprints(game)
footprints.mission()

for (const texels of [32, 16]) {
  if (texels === 32) game.globals.level_flags_2 |= FINE_LAND
  else game.globals.level_flags_2 &= ~FINE_LAND
  const painter = new Painter(footprints)
  painter.load(colours)
  painter.look(game, new Ground(game, files))
  const size = texels ** 2
  const cell = new Uint32Array(size)
  const all = new Uint8Array(size * MAP * MAP)
  for (let i = 0; i < MAP * MAP; i++) {
    painter.paint(i, cell, 0, texels)
    all.set(cell, i * size)
  }
  writeFileSync(`${folder}/${texels}`, all)
}
