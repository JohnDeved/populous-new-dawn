// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { screenOf } from '../screen.ts'
import type { Banks } from './banks.ts'
import type { Ground } from './ground.ts'
import { STANDARD } from './looks.ts'
import { PERSON, Things } from './objects.ts'
import { Pointer } from './pick.ts'
import { Records } from './records.ts'
import { Size } from './size.ts'
import { bucketOf, View } from './view.ts'

/** The original's views at 640 x 480. The last one is the end of the globe. */
const [NORMAL, HIGH, NEAR, FLAT] = [
  { curvature: 46000, scale: 40786, pitch: 1932, centreY: 16 },
  { curvature: 0, scale: 39250, pitch: 1732, centreY: 16 },
  { curvature: 58800, scale: 79186, pitch: 1988, centreY: 126 },
  { curvature: 0, scale: 17746, pitch: 1536, centreY: -16 },
] as const
/** Cells to the right and ahead of the camera's point, and height. */
const PLACES = [
  [0, -6, 0],
  [0, 0, 0],
  [-9, 4, 0],
  [0, 12, 300],
  [5, 25, 0],
] as const
type Looking = { [K in keyof typeof NORMAL]: number }
/** A tenth of a cell in texels: 256 camera units are 50.2 texels, a cell. */
const BEAM = (25.6 * NORMAL.scale) / (32 * 6500)
const CAMERA = { x: 30000, y: 20000, angle: 300, centreX: 0, horizon: 195, preset: 0, globe: 0 }
const SCREENS = [
  [{ width: 640, height: 480, ratio: 1 }, 1],
  [{ width: 1920, height: 1080, ratio: 1 }, 2],
  [{ width: 3440, height: 1440, ratio: 1 }, 1],
] as const

function stand(byDistance: boolean) {
  const game = new Game(readProgram())
  const presets = game.engine.address('vconfig_dat_mem')
  game.view('view_settings', presets).scale = NORMAL.scale
  const now = game.view('view_settings', game.engine.address('current_view'))
  now.sprite_reference_scale = NORMAL.scale
  now.sprite_enlargement = 280
  const view = new View(false)
  const size = new Size({ game, view, exact: false, looks: { ...STANDARD, byDistance } })
  const look = (from: Looking, [window, seen]: (typeof SCREENS)[number] = SCREENS[0]) => {
    const camera = { ...CAMERA, ...from }
    const screen = screenOf(window, { seen })
    const moment = { dt: 0, tickPart: 1, turnPart: 1, camera, screen }
    view.look(moment)
    size.look(moment)
    return moment
  }
  /** Units for a texel of a person who stands so many cells to the right and ahead. */
  const at = (right: number, ahead: number, height = 0) => {
    const angle = (CAMERA.angle * Math.PI) / 1024
    const x = CAMERA.x + 512 * (right * Math.cos(angle) + ahead * Math.sin(angle))
    const y = CAMERA.y + 512 * (ahead * Math.cos(angle) - right * Math.sin(angle))
    assert.ok(view.locate(x, y, height))
    size.stand(bucketOf(view.found.depth, -300))
    return size.of(16) / 16
  }
  return { game, view, size, look, at }
}

test(
  'in the normal view all have one size, and stand on whole pixels',
  { skip: !isBuilt() },
  () => {
    const { size, look, at } = stand(false)
    look(NORMAL, SCREENS[1])
    assert.deepEqual([at(0, -8), at(0, 0), at(3, 20)], [1, 1, 1])
    assert.equal(size.place(100.3, 0) * 1.125, Math.round(100.3 * 1.125))
  }
)

test('by distance people grow and shrink like models beside them', { skip: !isBuilt() }, () => {
  const { view, look, at } = stand(true)
  for (const window of SCREENS) {
    look(NORMAL, window)
    assert.ok(Math.abs(at(0, 0) - 1) < 1e-9, 'their own size where the camera turns')
    for (const preset of [NORMAL, HIGH, NEAR, FLAT]) {
      look(preset, window)
      for (const [right, ahead, height] of PLACES) {
        const person = at(right, ahead, height)
        const from = view.found.x
        at(right + 0.1, ahead, height)
        // As many texels as a beam of a tenth of a cell is wide, wherever both are
        assert.ok(Math.abs((view.found.x - from) / person - BEAM) < 1e-6, `${right} ${ahead}`)
      }
    }
  }
})

test('nothing jumps while the view changes or a person walks', { skip: !isBuilt() }, () => {
  const { look, at } = stand(true)
  const STEPS = 400
  let before = 0
  const calm = (size: number) => {
    if (before) assert.ok(Math.abs(size / before - 1) < 0.01, `from ${before} to ${size}`)
    before = size
  }
  const views = [FLAT, NORMAL, NEAR, NORMAL, HIGH]
  for (let i = 0; i < views.length - 1; i++) {
    const [from, to] = [views[i]!, views[i + 1]!]
    for (let step = 0; step <= STEPS; step++) {
      const between = (name: keyof Looking) => from[name] + ((to[name] - from[name]) * step) / STEPS
      const now = { curvature: between('curvature'), scale: between('scale') }
      look({ ...now, pitch: between('pitch'), centreY: between('centreY') })
      calm(at(2, 5))
    }
  }
  before = 0
  look(NORMAL)
  for (let ahead = -7; ahead < 40; ahead += 0.05) calm(at(1, ahead))
})

test(
  'small people are as easy to hit as large ones, and the nearest counts',
  { skip: !isBuilt() },
  () => {
    const { game, view, look } = stand(true)
    const things = new Things(game)
    const records = new Records(game, {} as Banks, things)
    const ground = { cornerAt: () => 0, bitsAt: () => 0 } as unknown as Ground
    const pointer = new Pointer({
      game,
      banks: {} as Banks,
      things,
      records,
      ground,
      view,
      exact: false,
    })
    const { data } = game.engine
    const objects = game.engine.allocate(3 * game.sizeOf('object'))
    const table = game.globals.object_by_id
    for (let i = 0; i < 3; i++) {
      const address = objects + i * game.sizeOf('object')
      data.setUint32(table + 4 * (i + 1), address, true)
      data.setUint16(address + things.at.render_flags, 0x80, true)
      things.id[i] = i + 1
      things.address[i] = address
      things.cell[i] = 1
      things.kind[i] = PERSON
    }
    things.count = 3
    // Two stand far away, drawn at half their size, and a large one stands near
    things.painted(0, 300, 200, 8, 12, 1600, 0.5)
    things.painted(1, 316, 200, 8, 12, 1600, 0.5)
    things.painted(2, 400, 300, 32, 48, 1500, 2)
    pointer.look(look(NORMAL))
    const found = (x: number, y: number) => pointer.pick(x, y).person
    assert.deepEqual([found(304, 206), found(297, 190)], [1, 1])
    assert.deepEqual([found(311, 206), found(313, 206), found(327, 206)], [1, 2, 2])
    assert.deepEqual(
      [found(295, 206), found(304, 187), found(304, 213)],
      [undefined, undefined, undefined]
    )
    assert.deepEqual([found(401, 301), found(399, 301)], [3, undefined])
  }
)
