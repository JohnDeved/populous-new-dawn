// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../game/built.ts'
import { Clock, SHOW_TURN } from '../game/clock.ts'
import { panelsOf, stepVehiclePanels } from '../game/drawn-land.ts'
import { Game } from '../game/game.ts'
import { MOUSE } from '../game/input.ts'
import { GLOBE } from '../game/situation.ts'
import { CameraMan } from '../app/controls/camera.ts'
import type { Camera, Moment } from '../app/parts.ts'
import { screenOf } from '../app/screen.ts'
import { Disc, RADIUS } from '../app/picture/disc.ts'
import { flatCell } from '../app/picture/globe.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
const ENTER = 28

const momentOf = (camera: Partial<Camera>, width = 640, height = 480) =>
  ({ camera, screen: screenOf({ width, height, ratio: 1 }) }) as Moment

test('the globe folds over at its edge, and nothing behind it shows', () => {
  const disc = new Disc(false)
  disc.look(momentOf({ x: 65000, y: 300, globe: 1 }), 21)
  const { x, y } = disc.centre
  const away = (cells: number) => {
    const { x: right, y: down } = disc.locate(65000 + cells * 300, 300 + cells * 400)
    return Math.hypot(right - x, down - y)
  }
  assert.equal(away(0), 0)
  assert.ok(away(20) < away(39) && away(39) < RADIUS && away(45) < RADIUS)
  assert.ok(disc.shows(65000, 300 + 39 * 512) && !disc.shows(65000, 300 + 41 * 512))
})

test('land that lies flat fills wide windows', () => {
  for (const [width, height] of [
    [640, 480],
    [1920, 1080],
    [3440, 1440],
  ] as const) {
    const disc = new Disc(false)
    const moment = momentOf({ x: 0, y: 0, globe: 0 }, width, height)
    disc.look(moment, 18)
    const { screen } = moment
    const corner = Math.hypot(screen.width - screen.panel, screen.height) / 2
    assert.ok(disc.edge * 18 >= corner, `${width} x ${height}`)
  }
})

test('the world view asks who can leave a boat up to 40 cells away', { skip }, async () => {
  const files = packedFiles()
  const game = new Game(readProgram(), { readFile: files.read })
  await files.load('core', 'mission 1')
  game.boot()
  game.start(1, 'single')
  const { globals, rules } = game
  let asked = 0
  game.mod().hook('vehicle_unload_ready', { replace: () => ++asked })
  // The Shaman stands for the boat and for the panel on it
  const boat = game.view('object', game.player.shaman)
  boat.class = 4
  game.view('vehicle', boat.address).passenger_count = 1
  const [panel] = panelsOf(game)
  Object.assign(panel!, { used: 1, phase: 1, object: boat.id, panel_object: boat.id })
  Object.assign(globals, { info_panel_count: 1, draw_mode: GLOBE, level_flags: 0 })
  const globe = game.view('tex_struct_1', rules.address('globe_tex_struct'))
  globe.sqrt_rel = 20480
  const cell = boat.x & ~511
  /** Of these cells to the east of the camera, which are asked? */
  const seen = (within: number, ...cells: number[]) =>
    cells.filter(east => {
      asked = 0
      Object.assign(globe, {
        x: (cell + within - east * 512) & 0xffff,
        y: (boat.y & ~511) + within,
      })
      stepVehiclePanels(game)
      return asked
    })
  assert.deepEqual(seen(0, -41, -40, -39, 0, 39, 40, 41), [-39, 0, 39])
  // Asked from the camera's half of the cell: a little farther ahead, a little less far behind
  assert.deepEqual(seen(255, -41, -40, -39, 0, 39, 40, 41), [-39, 0, 39, 40])
  assert.deepEqual(seen(256, -41, -40, -39, 0, 39, 40, 41), [-39, 0, 39])
})

/** The world view of mission 1 at so many pictures per second: a place of the map by time. */
async function play(rate: number, act: (game: Game, tick: number) => void) {
  const files = packedFiles()
  const game = new Game(readProgram(), { readFile: files.read })
  await files.load('core', 'mission 1')
  game.boot()
  game.start(1, 'single')
  const { globals } = game
  while (globals.draw_mode !== GLOBE) game.tick()
  // Without the mission's own opening
  globals.input_lock_owners = 0
  globals.level_flags_1 = 0
  const { camera_x, camera_y } = game.player
  const [clock, camera, disc] = [new Clock(), new CameraMan(game), new Disc(false)]
  const places: [time: number, x: number, y: number][] = []
  let ticks = 0
  for (let picture = 0; picture < 1.2 * rate; picture++) {
    const now = (picture * 1000) / rate
    for (const due of clock.advance(now, () => 25)) {
      if (due === SHOW_TURN) continue
      camera.before()
      game.tick({ controls: () => act(game, ticks) })
      camera.after()
      ticks++
    }
    disc.look(momentOf(camera.at(clock.tickPart, clock.turnPart)), flatCell(game))
    const { x, y } = disc.locate(camera_x + 3000, camera_y + 2000)
    places.push([now, x, y])
  }
  return places
}

for (const [name, act] of Object.entries({
  'a thrown globe turns on': (game: Game, tick: number) => {
    game.point({ screen: { x: 320 + 3 * Math.min(tick, 12), y: 200 } })
    if (tick === 4) game.mouse(MOUSE.left, true)
    if (tick === 12) game.mouse(MOUSE.left, false)
  },
  'the globe opens': (game: Game, tick: number) => {
    if (tick === 4) game.key(ENTER, true)
  },
})) {
  test(`${name} the same at every rate of pictures`, { skip }, async () => {
    const fine = await play(1000, act)
    const [first, last] = [fine[0]!, fine.at(-1)!]
    assert.ok(Math.hypot(last[1] - first[1], last[2] - first[2]) > 20)
    for (const rate of [60, 144]) {
      for (const [time, x, y] of await play(rate, act)) {
        const at = Math.min(Math.floor(time), fine.length - 2)
        const [before, after] = [fine[at]!, fine[at + 1]!]
        const part = time - at
        const wantedX = before[1] + (after[1] - before[1]) * part
        const wantedY = before[2] + (after[2] - before[2]) * part
        assert.ok(Math.hypot(x - wantedX, y - wantedY) < 0.6, `${rate}: ${time}`)
      }
    }
  })
}
