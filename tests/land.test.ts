// Needs `python engine/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { FINE_LAND, NO_FOOTSTEPS } from '../bridge/situation.ts'
import { FINE, Painter } from '../app/picture/bake.ts'
import { Colours } from '../app/picture/colours.ts'
import { Footprints } from '../app/picture/footprints.ts'
import { Ground, MAP } from '../app/picture/ground.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
/** `object.class` of an effect, and models of effects that change the land. */
const EFFECT = 7
const [VOLCANO, ERODE, FLATTEN] = [15, 23, 31]
const [CELLS, SIZE] = [MAP * MAP, FINE * FINE]

/** Mission 10 with fine land. */
async function start() {
  const files = packedFiles()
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
  const place = game.engine.allocate(6)
  for (const [i, effect] of effects.entries()) {
    game.engine.data.setUint16(place, x + i * 5000, true)
    game.engine.data.setUint16(place + 2, y, true)
    game.engine.call('create_object', EFFECT, effect, 0, place)
  }
}

test('painting only what has changed gives the same land', { skip }, async () => {
  const { game, colours, footprints, ground, painter } = await start()
  const pixels = new Uint32Array(SIZE)

  /** Bring a picture of all cells up to date. Gives the number of painted ones. */
  const update = (from: Painter, picture: Uint32Array) => {
    from.look(game, ground)
    from.tread(CELLS)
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
    eager.tread(CELLS)
    while (eager.count) {
      const cell = eager.take()
      if (!since.has(cell)) since.set(cell, turn)
    }
    painter.look(game, ground)
    painter.tread(CELLS)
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

test(
  'footprints wait until somebody asks for them, those that are there longest come first',
  { skip },
  async () => {
    const { game, footprints, ground, painter } = await start()
    painter.look(game, ground)
    while (painter.count) painter.take()
    const told: [cell: number, isTrodden: boolean][] = []
    painter.painted = (cell, isTrodden) => void told.push([cell, isTrodden])
    const walk = (...cells: number[]) => {
      for (const cell of cells) footprints.last[cell]! += 1
      painter.look(game, ground)
    }
    walk(900, 300, 600)
    assert.equal(painter.count, 0)
    painter.tread(2)
    while (painter.count) painter.take()
    assert.deepEqual(told, [
      [300, true],
      [600, true],
    ])

    // The land itself changes there: one that waits for `tread` waits no longer, and one that has its turn is told so
    walk(300)
    painter.tread(1)
    assert.equal(painter.count, 1)
    painter.refresh(900)
    painter.refresh(300)
    told.length = 0
    while (painter.count) painter.take()
    painter.tread(CELLS)
    assert.equal(painter.count, 0)
    assert.equal(told.length, 8)
    assert.ok(told.every(([, isTrodden]) => !isTrodden))

    // Without footsteps all of them go at once
    walk(900, 300)
    painter.tread(CELLS)
    while (painter.count) painter.take()
    game.globals.level_flags_2 |= NO_FOOTSTEPS
    painter.look(game, ground)
    assert.equal(painter.count, 3)
  }
)

test(
  'a path in a cell is worn again when a quarter of its footprints is new',
  { skip },
  async () => {
    const { footprints } = await start()
    const cell = 64 * 128 + 64
    /** One person leaves four marks. */
    const walk = (times: number) => {
      for (let i = 0; i < times; i++)
        for (const x of [0, 16])
          for (const y of [0, 16]) footprints['add'](64 * 512 + 100 + x, 64 * 512 + 100 + y)
    }
    walk(3)
    assert.equal(footprints.wears(cell), false)
    walk(1)
    assert.equal(footprints.wears(cell), true)
    assert.equal(footprints.wears(cell), false)
    walk(200)
    assert.equal(footprints.wears(cell), true)
    walk(60)
    assert.equal(footprints.wears(cell), false)
    walk(10)
    assert.equal(footprints.wears(cell), true)
  }
)

test(
  'the footprints of a crowd last longer, because not every step leaves some',
  { skip },
  async () => {
    const { game, footprints } = await start()
    const person = game.player.shaman
    /** So many marks there are after so many steps in each of some turns. */
    const walk = (turns: number, steps: number) => {
      for (let turn = 0; turn < turns; turn++) {
        game.state.turn++
        for (let i = 0; i < steps; i++) game.events.tell('add_footprints', person)
      }
    }
    // 16,384 steps fill the ring. A few hundred people need more than 60 turns for that
    walk(100, 200)
    assert.equal(footprints['thinned'], 1)
    walk(30, 4000)
    assert.ok(footprints['thinned'] > 8, `each of ${footprints['thinned']}`)
    walk(1000, 200)
    assert.equal(footprints['thinned'], 1)
  }
)

test('without footsteps nothing of the old ones comes back', { skip }, async () => {
  const { game, colours, footprints, ground, painter } = await start()
  const cell = 64 * 128 + 64
  const walk = (row: number) => footprints['add'](64 * 512 + 200, 64 * 512 + row * 16)
  const look = (from: Painter) => {
    const out = new Uint32Array(SIZE)
    from.look(game, ground)
    from.paint(cell, out, 0, FINE)
    return out
  }
  for (const row of [5, 15, 25]) walk(row)
  look(painter)
  game.globals.level_flags_2 |= NO_FOOTSTEPS
  look(painter)
  game.globals.level_flags_2 &= ~NO_FOOTSTEPS
  walk(10)
  const shown = look(painter)
  const fresh = new Painter(footprints)
  fresh.load(colours)
  assert.deepEqual(shown, look(fresh))
})
