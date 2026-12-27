// The free zoom of 2D-HD through the real rules: what the player sees, and what they know of it.
// Needs the built rules and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../game/built.ts'
import { Clock, SHOW_TURN } from '../game/clock.ts'
import type { Game } from '../game/game.ts'
import type { Interface, Moment, Picture, Screen } from '../app/parts.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import { View } from '../app/picture/view.ts'
import { begin } from './first.ts'

const SCREEN = {
  ratio: 1,
  scale: 1,
  seen: 1,
  width: 640,
  height: 480,
  panel: 100,
} as Screen
const WORLD = 65_536
const apart = (a: number, b: number) => Math.abs(a - b - WORLD * Math.round((a - b) / WORLD))

/** The page of a player with 2D-HD, at 50 pictures per second. The land lies flat at a height of 0. */
function play(game: Game) {
  const page = pretendPage()
  const camera = new CameraMan(game)
  const view = new View(false)
  const picture = {
    pick(x: number, y: number) {
      view.aim(x, y)
      view.reach(view.enter(0))
      const [toX, toY] = view.reached
      return Number.isNaN(toX) ? {} : { ground: { x: toX! & 0xffff, y: toY! & 0xffff } }
    },
    project: (x: number, y: number, height: number) =>
      view.locate(x, y, height) ? { x: view.found.x, y: view.found.y } : undefined,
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
      camera.free(0.02, 1)
      view.look({ camera: shown, screen: SCREEN } as Moment)
      seen.push({ angle: shown.angle, back: shown.scale })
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
    assert.deepEqual(known(), [2, 0, 1])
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
  const before = { ...camera.seen }
  wheel(-100, 4)
  run(2)
  const { x, y } = camera.seen
  const toward = [
    apart(ground!.x, before.x) - apart(ground!.x, x),
    apart(ground!.y, before.y) - apart(ground!.y, y),
  ]
  assert.ok(
    Math.hypot(...toward) > 0.4 * Math.hypot(apart(ground!.x, before.x), apart(ground!.y, before.y))
  )
  // The rules know the place too
  assert.ok(apart(game.player.camera_x, x) < 2 && apart(game.player.camera_y, y) < 2)
})

test('the key opens the old globe and comes back', { skip }, async () => {
  const game = await begin()
  const { globals } = game
  const { camera, run, key, wheel, at } = play(game)
  at(400, 260)
  wheel(-100, 1)
  run(1)
  key('Enter')
  run(3)
  console.log(globals.draw_mode, camera.zoom.z, camera.seen.globe, camera.seen.scale)
  key('Enter')
  run(4)
  console.log(globals.draw_mode, camera.zoom.z, camera.seen.globe, camera.seen.scale)
  assert.equal(globals.draw_mode, 0)
  assert.ok(Math.abs(camera.zoom.z) < 0.01, String(camera.zoom.z))
})
