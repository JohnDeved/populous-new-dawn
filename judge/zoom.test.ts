// The free zoom of 2D-HD through the real rules: what the player sees, and what they know of it.
// Needs the built rules and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../game/built.ts'
import { Clock, SHOW_TURN } from '../game/clock.ts'
import type { Game } from '../game/game.ts'
import { GLOBE, TUTORIAL } from '../game/situation.ts'
import type { Camera, Interface, Moment, Picture, Screen } from '../app/parts.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import { Zoom } from '../app/controls/zoom.ts'
import { Region } from '../app/picture/hd/region.ts'
import { landAt, View } from '../app/picture/view.ts'
import { begin } from './first.ts'

const SCREEN = {
  ratio: 1,
  scale: 1,
  seen: 1,
  width: 640,
  height: 480,
  panel: 100,
} as Screen
/** Action of the button for the world view. */
const WORLD_VIEW = 0x15
const WORLD = 65_536
const apart = (a: number, b: number) => Math.abs(a - b - WORLD * Math.round((a - b) / WORLD))

/** The page of a player with 2D-HD, at 50 pictures per second. */
function play(game: Game) {
  const page = pretendPage()
  const camera = new CameraMan(game)
  const view = new View(false)
  view.isRound = true
  const picture = {
    pick(x: number, y: number) {
      view.aim(x, y)
      let [toX, toY] = [NaN, NaN]
      for (let i = 0, height = 0; i < 20; i++) {
        view.reach(view.enter(height))
        ;[toX, toY] = view.reached as unknown as [number, number]
        if (Number.isNaN(toX)) return {}
        const land = game.rules.call('calc_point_height', toX & 0xffff, toY & 0xffff)
        height += (land - height) / 2
      }
      return { ground: { x: toX & 0xffff, y: toY & 0xffff } }
    },
    project: (x: number, y: number, height: number) =>
      view.locate(x, y, height) && !view.isHidden(400)
        ? { x: view.found.x, y: view.found.y }
        : undefined,
    through: (x: number, y: number) => ({ x, y }),
  }
  const interfaces = {
    at: (x: number) => (x < 100 ? 'panel.map' : undefined),
    inPanel: () => undefined,
    under: () => ({}),
    wheel: () => false,
  }
  const controls = createControls(
    game,
    picture as unknown as Picture,
    interfaces as unknown as Interface,
    camera
  )
  controls.mission!()
  controls.draw!({ screen: SCREEN } as Moment)
  camera.isFree = true
  camera.landAt = landAt
  const clock = new Clock()
  let time = 0
  /** Every angle and every size that was seen. */
  const seen: { angle: number; back: number }[] = []
  const run = (seconds: number) => {
    for (const end = time + 1000 * seconds; time < end; time += 20) {
      controls.move(0.02)
      for (const due of clock.advance(time, () => 25)) {
        if (due === SHOW_TURN) {
          camera.turn()
          continue
        }
        camera.before()
        controls.aim()
        game.tick({ turn: due.turn, controls: () => controls.deliver() })
        camera.after()
      }
      const shown = camera.at(clock.tickPart, clock.turnPart)
      camera.free(0.02, SCREEN)
      view.look({ camera: shown, screen: SCREEN } as Moment)
      seen.push({ angle: shown.angle, back: shown.back! })
    }
  }
  run(0.2)
  return {
    camera,
    seen,
    run,
    picture,
    wheel(deltaY: number, times = 1) {
      for (let i = 0; i < times; i++) page.fire('wheel', { deltaY, timeStamp: time + 10 * i })
    },
    at: (x: number, y: number) => page.fire('pointermove', { clientX: x, clientY: y }),
    button: (name: 'down' | 'up', button = 0) => page.fire(`mouse${name}`, { button }),
    key(code: string, key = code) {
      page.fire('keydown', { code, key })
      page.fire('keyup', { code, key })
    },
  }
}

const skip = !isBuilt() || !isPacked()

test(
  'the wheel goes from close up to the whole world, and the rules get the nearest view',
  { skip },
  async () => {
    const game = await begin()
    const { globals } = game
    const { camera, run, wheel, at } = play(game)
    const known = () => [globals.vconfig_index_start, globals.draw_mode, camera.zoom.z]
    at(400, 260)
    assert.deepEqual(known(), [0, 0, 0])
    wheel(-100, 6)
    run(2)
    assert.deepEqual(known(), [3, 0, -1])
    // One notch is less than a view, so the rules keep theirs for a while
    wheel(100)
    run(2)
    assert.deepEqual(known().slice(0, 2), [3, 0])
    assert.ok(camera.zoom.z > -0.8 && camera.zoom.z < -0.6)
    wheel(100, 6)
    run(2)
    assert.deepEqual(known().slice(0, 2), [2, 0])
    wheel(100, 20)
    run(3)
    assert.deepEqual(known(), [2, 0, camera.zoom.most])
    assert.ok(camera.isFar)
    // And back
    wheel(-100, 7)
    run(3)
    assert.equal(globals.vconfig_index_start, 2)
    wheel(-100, 3)
    run(3)
    assert.equal(globals.vconfig_index_start, 0)
  }
)

test('the land under the pointer stays there while the wheel turns', { skip }, async () => {
  const game = await begin()
  const { camera, run, wheel, at, picture } = play(game)
  at(470, 200)
  const { ground } = picture.pick(470, 200)
  wheel(-100, 4)
  run(2)
  const now = picture.pick(470, 200).ground!
  assert.ok(Math.hypot(apart(now.x, ground!.x), apart(now.y, ground!.y)) < 60)
  const { x, y } = camera.seen
  // The rules know the place too
  assert.ok(apart(game.player.camera_x, x) < 2 && apart(game.player.camera_y, y) < 2)
})

test(
  'the key and the button for the world view go out and back, and nothing jumps',
  { skip },
  async () => {
    const game = await begin()
    const { globals } = game
    const { camera, run, key, seen } = play(game)
    key('Enter')
    run(3)
    assert.ok(camera.isFar && globals.draw_mode !== GLOBE)
    key('Enter')
    run(3)
    assert.equal(camera.zoom.z, 0)
    // The button belongs to the rules. They look north out there, and come back to the old angle
    const { camera_angle: angle } = game.player
    game.action(WORLD_VIEW)
    run(3)
    assert.equal(globals.draw_mode, GLOBE)
    assert.equal(camera.zoom.z, camera.zoom.most)
    game.action(WORLD_VIEW)
    run(3)
    assert.deepEqual([globals.draw_mode, camera.zoom.z, game.player.camera_angle], [0, 0, angle])
    // Out by himself and then the button: he means the way back
    key('Enter')
    run(3)
    game.action(WORLD_VIEW)
    run(4)
    assert.deepEqual([globals.draw_mode, camera.zoom.z], [0, 0])
    for (let i = 1; i < seen.length; i++) {
      const step = Math.abs(Math.log2(seen[i]!.back / seen[i - 1]!.back))
      assert.ok(step < 0.1, `${i}: ${step}`)
    }
  }
)

test(
  'the world turns under the pointer, a click flies there, and nobody gets an order',
  { skip },
  async () => {
    const game = await begin()
    const { camera, run, wheel, at, button, picture } = play(game)
    const heard: number[] = []
    game.mod().hook('process_cmd', { before: ({ args }) => void (args[0] && heard.push(args[0])) })
    at(370, 240)
    wheel(100, 30)
    run(3)
    const { ground } = picture.pick(370, 240)
    button('down')
    at(420, 270)
    run(0.5)
    const now = picture.pick(420, 270).ground!
    assert.ok(Math.hypot(apart(now.x, ground!.x), apart(now.y, ground!.y)) < 200)
    button('up')
    run(1)
    const { selected_count: before } = game.player
    at(330, 200)
    const wanted = picture.pick(330, 200).ground!
    button('down')
    button('up')
    run(3)
    assert.equal(camera.zoom.z, camera.zoom.ground)
    const { camera_x: x, camera_y: y } = game.player
    assert.ok(apart(x, wanted.x) < 30 && apart(y, wanted.y) < 30)
    assert.equal(game.player.selected_count, before)
    assert.deepEqual(heard, [])
  }
)

test(
  'in the tutorial the rules go into their world view too, and he still looks where he looked',
  { skip },
  async () => {
    const game = await begin()
    const { globals } = game
    const { camera, run, wheel, at, seen } = play(game)
    globals.load_level_flags |= TUTORIAL
    game.player.camera_angle = 500
    run(0.5)
    at(370, 240)
    seen.length = 0
    wheel(100, 30)
    run(3)
    assert.equal(globals.draw_mode, GLOBE)
    assert.equal(game.player.camera_angle, 0)
    wheel(-100, 9)
    run(3)
    assert.equal(globals.draw_mode, 0)
    assert.ok(!camera.isFar)
    for (const { angle } of seen) assert.ok(Math.abs(angle - 500) < 1e-6, String(angle))
  }
)

test('the horizon stays in the picture from close up to the normal view and beyond', () => {
  for (const [z, least] of [
    [-1, 5],
    [0, 6],
    [0.4, 1],
  ] as const) {
    const view = new View(false)
    view.isRound = true
    const camera = { x: 0, y: 0, angle: 0 } as Camera
    const zoom = new Zoom()
    zoom.go(z, 0)
    zoom.show(camera, {
      curvature: 46000,
      scale: 40786,
      pitch: 1932,
      centreY: 16,
      horizon: 195,
      seen: 1,
    })
    view.look({ camera, screen: SCREEN })
    const region = new Region()
    region.look(view)
    const top = (1 - view.middle.value.y) / view.zoom.value.y
    const sky = (region.height(0, top) * 180) / Math.PI
    assert.ok(sky > least && sky < 14, `${sky} degrees at ${z}`)
  }
})
