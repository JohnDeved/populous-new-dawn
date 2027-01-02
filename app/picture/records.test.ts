// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { screenOf } from '../screen.ts'
import { type Banks, BRIGHT, BURNING, SOFT } from './banks.ts'
import type { Lamps } from './hd/lamps.ts'
import { HANGING, Wind } from './hd/wind.ts'
import { MODEL, Things } from './objects.ts'
import { Records, STRIDE, Triangles } from './records.ts'
import { SHINES, Sorted } from './sorted.ts'
import { View } from './view.ts'

const skip = !isBuilt()
const AT = 0xd20000
/** Bit of `render_flags`: seen by `draw_land`, which counts the pictures after a blast. */
const COUNTED = 1
/** A column for all models. */
const all = <T>(value: T) => Array.from({ length: 80 }, () => value)

/** Look straight down on a model, with one screen unit per map unit. */
function topView(points: number[], triangles: Float32Array) {
  const game = { state: { cells: 0 } } as Game
  const view = new View(false)
  view.locateAt = ([x, y, height]) => {
    view.found.set(x, y, height, 1)
    return true
  }
  const banks = {
    models: { points, triangles },
    moves: new Uint8Array(256),
    shownTiles: { image: { data: new Float32Array(256) } },
  } as unknown as Banks
  const faces = new Triangles({ game, banks, view, exact: false })
  const data = new Float32Array(STRIDE)
  data[10] = 1
  data[13] = triangles.length / 16
  data[18] = -1
  return { faces, data, banks }
}

test('a point shared by bark and hanging leaves moves with each leaf and each tree', () => {
  const points = [160, 460, 100, 0, 360, 460, 100, 0, 160, 460, 300, 0]
  const triangles = new Float32Array(3 * 16)
  // The left half of this tile is bark. On the right, the bottom of a leaf moves more.
  for (const [i, u, v] of [
    [0, 0, 0],
    [1, 1, 0],
    [2, 1, 1],
  ]) {
    triangles.set([0, 1, 2, SOFT | HANGING, u, v, 1, 0, 1, 1], 16 * i)
  }
  const { faces, data } = topView(points, triangles)
  faces.wind = new Wind()
  data[27] = 1
  const across = (face: number) => {
    assert.ok(faces.take(face))
    return faces.screen[0]
  }
  faces.of(data, 0, 1)
  const bark = across(0)
  const top = across(1)
  assert.notEqual(top, bark)
  assert.notEqual(across(2), top)
  assert.equal(across(0), bark)
  data[0] = 512
  faces.of(data, 0, 1)
  assert.equal(across(0), bark + 512)
})

test('a face outside the picture can light a face across its edge', () => {
  const points = [-100, 0, 50, 0, -50, 0, 50, 0, -100, 0, 100, 0, 10, 0, 50, 0]
  const triangles = new Float32Array(3 * 16)
  triangles.set([0, 1, 2, SOFT])
  triangles.set([0, 1, 2, SOFT | BRIGHT | BURNING[0]], 16)
  triangles.set([0, 3, 2, SOFT], 32)
  const { faces, data, banks } = topView(points, triangles)
  const screen = screenOf({ width: 640, height: 480, ratio: 1 })
  const list = new Sorted(banks)
  list.lit = true
  const lights: number[] = []
  const lamps = { add: (x: number) => lights.push(x) } as unknown as Lamps
  faces.of(data, 0, 1)
  faces.addTo(list, false, lamps, 0, screen)
  list.finish()
  assert.equal(list.buffer.count, 2)
  assert.ok(list.buffer.data.includes(20))
  assert.deepEqual(lights, [-500 / 3])
})

test('lightning keeps the depths of the last face outside the picture, even on a switch to HD', () => {
  const points = [-100, 2, 50, 0, -50, 3, 50, 0, -100, 7, 100, 0]
  const triangles = new Float32Array(16)
  triangles.set([0, 1, 2, SOFT])
  const { faces, data, banks } = topView(points, triangles)
  const screen = screenOf({ width: 640, height: 480, ratio: 1 })
  for (const lit of [true, false]) {
    const list = new Sorted(banks)
    list.lit = lit
    faces.of(data, 0, 1)
    faces.addTo(list, false, undefined, 0, screen)
    if (!lit) {
      list.clear()
      list.lit = true
    }
    list.begin(1, 0, 0)
    list.kind = SHINES + 6
    list.strip(150, 100, 160, 200, 1, 1)
    list.finish()
    assert.equal(list.buffer.count, 1)
    assert.deepEqual([...list.buffer.spots!.subarray(0, 3)], [2, 3, 7])
  }
})

test(
  'a blast shakes models for three pictures, but not beside the window of the engine',
  { skip },
  () => {
    const game = new Game(readProgram())
    game.engine.reserve(AT + 0x1000)
    const things = new Things(game)
    things.count = 1
    things.kind[0] = MODEL
    things.address[0] = AT
    const models = { first: [0], count: [1], firstPoint: [0], scale: [1], flags: [0] }
    const records = new Records(game, { models } as unknown as Banks, things)
    const tree = game.view('object', AT)
    const pushed = (render_flags: number, recovery_counter: number) => {
      Object.assign(tree, { render_flags, recovery_counter })
      records.update()
      return records.data[22]
    }
    assert.deepEqual(
      [2, 3, 4, 0].map(count => pushed(COUNTED, count)),
      [0.5, 0.25, 0.125, 0]
    )
    assert.deepEqual(
      [1, 2, 3, 4].map(count => pushed(0, count)),
      [0, 0, 0, 0]
    )
  }
)

test(
  'a Stone Head breathes on between two turns, also where the next two shapes begin',
  { skip },
  () => {
    const game = new Game(readProgram())
    game.engine.reserve(AT + 0x1000)
    const { data } = game.engine
    const [HEAD, MORPHS, MOVES, SLOW] = [45, 8, game.engine.address('morphs') + 0x170, 9]
    data.setInt32(MOVES, HEAD, true)
    data.setInt32(MOVES + 4, 2, true)
    // From one shape to the other in nine steps, and back
    const parts = [
      [1, 2, SLOW, 0, 8],
      [2, 1, SLOW, 9, 17],
    ]
    parts.forEach((part, i) => {
      data.setInt32(MOVES + 0x58 + 4 * i, SLOW - 1, true)
      part.forEach((value, k) => data.setUint16(MOVES + 0xa8 + 10 * i + 2 * k, value, true))
    })
    const things = new Things(game)
    things.count = 1
    things.kind[0] = MODEL
    things.address[0] = AT
    const firstPoint = all(0).map((_, i) => 100 * i)
    const models = { first: all(0), count: all(1), firstPoint, scale: all(1), flags: all(0) }
    const records = new Records(game, { models } as unknown as Banks, things)
    const head = game.view('object', AT)
    Object.assign(head, { render_flags: MORPHS, sprite: HEAD, morph: 1 })
    /** The two shapes and the way between them, at the start and at the end of a turn. */
    const shown = (turn: number, step: number) => {
      things.shownTurn = turn
      head.frame_time = 4 * step
      records.update()
      const [mix, from, to, made] = [11, 14, 15, 23].map(i => records.data[i]!)
      return [from! / 100, to! / 100, Math.round(SLOW * (mix! - made!)), Math.round(SLOW * mix!)]
    }
    assert.deepEqual(shown(1, 7), [1, 2, 7, 7])
    assert.deepEqual(shown(2, 8), [1, 2, 7, 8])
    // The memory is a turn ahead: nothing changes yet
    assert.deepEqual(shown(2, 9), [1, 2, 7, 8])
    assert.deepEqual(shown(3, 9), [1, 2, 8, 9])
    assert.deepEqual(shown(4, 10), [2, 1, 0, 1])
    // Nobody has seen it for a while
    assert.deepEqual(shown(9, 15), [2, 1, 6, 6])
  }
)

test('the Angel changes her pose without a stop or a jump', { skip }, () => {
  const game = new Game(readProgram())
  game.engine.reserve(AT + 0x1000)
  const { data, bytes } = game.engine
  const [ANGEL, MORPHS, ONCE, HELD] = [69, 8, 0x1000, 0x400]
  const MOVES = game.engine.address('morphs') + 0x170
  data.setInt32(MOVES, ANGEL, true)
  const things = new Things(game)
  things.count = 1
  things.kind[0] = MODEL
  things.address[0] = AT
  const firstPoint = all(0).map((_, i) => 100 * i)
  const models = { first: all(0), count: all(1), firstPoint, scale: all(1), flags: all(0) }
  const records = new Records(game, { models } as unknown as Banks, things)
  const angel = game.view('object', AT)
  Object.assign(angel, { class: 1, model: 8, sprite: ANGEL, morph: 1 })
  angel.render_flags = MORPHS | ONCE | HELD
  /** Her pose at the start and at the end of a turn, as the shares of her models. */
  const shown = (turn: number, count: number) => {
    things.shownTurn = turn
    bytes[AT + 0x7c] = count
    records.update()
    const [mix, from, to, made] = [11, 14, 15, 23].map(i => records.data[i]!)
    const pose = (part: number) => {
      const shares: Record<number, number> = {}
      for (const [model, share] of [
        [from! / 100, 1 - part],
        [to! / 100, part],
      ] as const)
        if (share) shares[model] = (shares[model] ?? 0) + share
      return shares
    }
    return [pose(mix! - made!), pose(mix!)]
  }
  let turn = 1
  let [, before] = shown(turn, 1)
  // She begins to strike, and goes back to flying
  for (const count of [2, 3, 4, 5, 4, 3, 2, 1, 0]) {
    const [start, end] = shown(++turn, count)
    assert.deepEqual(start, before, `before ${count}`)
    assert.notDeepEqual(end, start, `during ${count}`)
    before = end
  }
})
