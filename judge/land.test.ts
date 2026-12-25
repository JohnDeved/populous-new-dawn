// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { createFiles } from '../app/files/files.ts'
import { FINE, Painter } from '../app/picture/bake.ts'
import { Colours } from '../app/picture/colours.ts'
import { Footprints } from '../app/picture/footprints.ts'
import { Ground, MAP } from '../app/picture/ground.ts'

const skip = !isBuilt() || !isPacked()
/** `object.class` of an effect, and models of effects that change the land. */
const EFFECT = 7
const [VOLCANO, ERODE, FLATTEN] = [15, 23, 31]
const [CELLS, SIZE] = [MAP * MAP, FINE * FINE]

test('painting only what has changed gives the same land', { skip }, async () => {
  const files = createFiles(async name => new Response(readPack(name)))
  const game = new Game(readProgram(), { readFile: files.read })
  await files.load('core', 'mission 10')
  game.boot()
  game.start(10, 'single')
  game.globals.level_flags_2 |= 0x80000000
  const colours = new Colours(game, files)
  colours.mission()
  const footprints = new Footprints(game)
  const ground = new Ground(game, files)
  const cell = new Uint32Array(SIZE)

  /** Bring a picture of all cells up to date. Gives the number of painted ones. */
  const update = (painter: Painter, picture: Uint32Array) => {
    painter.look(game, ground)
    const { count } = painter
    for (let i = 0; i < count; i++) {
      painter.paint(painter.changed[i]!, cell, 0, FINE)
      picture.set(cell, painter.changed[i]! * SIZE)
    }
    painter.done()
    return count
  }
  const painter = new Painter(footprints)
  painter.load(colours)
  const picture = new Uint32Array(CELLS * SIZE)
  assert.equal(update(painter, picture), CELLS)

  const { camera_x: x, camera_y: y } = game.player
  const place = game.rules.allocate(6)
  for (const [i, effect] of [VOLCANO, ERODE, FLATTEN].entries()) {
    game.rules.data.setUint16(place, x + i * 4096, true)
    game.rules.data.setUint16(place + 2, y, true)
    game.rules.call('create_object', EFFECT, effect, 0, place)
  }
  let painted = 0
  for (let turn = 1; turn <= 150; turn++) {
    game.turn()
    const count = update(painter, picture)
    painted += count
    assert.ok(count < CELLS / 10, `${count} cells in turn ${turn}`)
    if (turn % 25) continue
    const fresh = new Painter(footprints)
    fresh.load(colours)
    const whole = new Uint32Array(CELLS * SIZE)
    update(fresh, whole)
    assert.deepEqual(picture, whole, `turn ${turn}`)
  }
  assert.ok(painted > 1000, `only ${painted} cells have changed`)
})
