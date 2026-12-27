// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { FINE_LAND } from '../game/situation.ts'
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

/** Mission 10 with fine land. */
async function start() {
  const files = createFiles(async name => new Response(readPack(name)))
  const game = new Game(readProgram(), { readFile: files.read })
  await files.load('core', 'mission 10')
  game.boot()
  game.start(10, 'single')
  game.globals.level_flags_2 |= FINE_LAND
  const colours = new Colours(game, files)
  colours.mission()
  const footprints = new Footprints(game)
  const ground = new Ground(game, files)
  const painter = new Painter(footprints)
  painter.load(colours)
  return { game, colours, footprints, ground, painter }
}

/** Effects side by side, from the camera on. */
function create(game: Game, effects: number[]) {
  const { camera_x: x, camera_y: y } = game.player
  const place = game.rules.allocate(6)
  for (const [i, effect] of effects.entries()) {
    game.rules.data.setUint16(place, x + i * 5000, true)
    game.rules.data.setUint16(place + 2, y, true)
    game.rules.call('create_object', EFFECT, effect, 0, place)
  }
}

test('painting only what has changed gives the same land', { skip }, async () => {
  const { game, colours, footprints, ground, painter } = await start()
  const pixels = new Uint32Array(SIZE)

  /** Bring a picture of all cells up to date. Gives the number of painted ones. */
  const update = (from: Painter, picture: Uint32Array) => {
    from.look(game, ground)
    const { count } = from
    for (let i = 0; i < count; i++) {
      const cell = from.take()
      from.paint(cell, pixels, 0, FINE)
      picture.set(pixels, cell * SIZE)
    }
    return count
  }
  const picture = new Uint32Array(CELLS * SIZE)
  assert.equal(update(painter, picture), CELLS)

  create(game, [VOLCANO, ERODE, FLATTEN])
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

/** Cells that are painted in a turn here. */
const PAINTED = 200

test('the cells that wait longest are painted first', { skip }, async () => {
  const { game, colours, footprints, ground, painter } = await start()
  // This one has no limit, so it tells when each cell changes
  const eager = new Painter(footprints)
  eager.load(colours)
  for (const one of [painter, eager]) {
    one.look(game, ground)
    while (one.count) one.take()
  }
  create(game, [VOLCANO, VOLCANO, VOLCANO])
  const since = new Map<number, number>()
  let [most, longest] = [0, 0]
  for (let turn = 1; turn <= 200; turn++) {
    game.turn()
    eager.look(game, ground)
    while (eager.count) {
      const cell = eager.take()
      if (!since.has(cell)) since.set(cell, turn)
    }
    painter.look(game, ground)
    most = Math.max(most, painter.count)
    for (let i = Math.min(painter.count, PAINTED); i > 0; i--) {
      const cell = painter.take()
      longest = Math.max(longest, turn - since.get(cell)!)
      since.delete(cell)
    }
    assert.equal(painter.count, since.size)
  }
  assert.ok(most > 2 * PAINTED, `only ${most} cells waited`)
  // The cells before it in the longest queue take so many pictures
  assert.ok(longest < most / PAINTED, `a cell waited ${longest} turns, ${most} cells at once`)
})
