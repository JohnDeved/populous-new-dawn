// The free zoom of 2D-HD through the real engine: what the player sees, and what it knows of it.
// Needs the built engine and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import type { Game } from '../bridge/game.ts'
import { CHEATS_ON, GLOBE, STATISTICS_OPEN, TUTORIAL } from '../bridge/situation.ts'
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
        const land = game.engine.call('calc_point_height', toX & 0xffff, toY & 0xffff)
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
    ownRow: { takesKey: () => false },
    pressOwnRow: () => false,
    at: (x: number) => (x < 100 ? 'panel.map' : undefined),
    inPanel: () => undefined,
    under: () => ({}),
    near: () => undefined,
    touch() {},
    movePage: () => false,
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
      view.isRound = camera.isFree
      if (camera.isFree) camera.free(0.02, SCREEN)
      view.look({ camera: shown, screen: SCREEN } as Moment)
      seen.push({ angle: shown.angle, back: shown.back! })
    }
  }
  run(0.2)
  return {
    camera,
    view,
    seen,
    run,
    picture,
    wheel(deltaY: number, times = 1) {
      for (let i = 0; i < times; i++) page.fire('wheel', { deltaY, timeStamp: time + 10 * i })
    },
    at: (x: number, y: number) => page.fire('pointermove', { clientX: x, clientY: y }),
    button: (name: 'down' | 'up', button = 0) => page.fire(`mouse${name}`, { button }),
    finger: (name: 'down' | 'move' | 'up', pointerId: number, x: number, y: number) =>
      page.fire(`pointer${name}`, {
        pointerType: 'touch',
        pointerId,
        button: 0,
        clientX: x,
        clientY: y,
        timeStamp: time,
      }),
    down: (code: string, key = code) => page.fire('keydown', { code, key }),
    up: (code: string) => page.fire('keyup', { code, key: code }),
    key(code: string, key = code) {
      page.fire('keydown', { code, key })
      page.fire('keyup', { code, key })
    },
  }
}

const skip = !isBuilt() || !isPacked()

test(
  'the wheel goes from close up to the whole world, and the engine gets the nearest view',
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
    // One notch is less than a view, so the engine keeps its own for a while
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
  // The engine knows the place too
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
    // The button belongs to the engine. They look north out there, and come back to the old angle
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
  'in the tutorial the engine goes into its world view too, and he still looks where he looked',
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

test(
  'two fingers zoom out to the whole world, one holds it, and a tap flies down',
  { skip },
  async () => {
    const game = await begin()
    const { camera, run, finger, picture } = play(game)
    finger('down', 1, 200, 240)
    finger('down', 2, 600, 240)
    run(0.1)
    for (let i = 1; i <= 20; i++) {
      finger('move', 1, 200 + 9 * i, 240)
      finger('move', 2, 600 - 9 * i, 240)
      run(0.05)
    }
    finger('up', 1, 380, 240)
    finger('up', 2, 420, 240)
    run(1)
    assert.ok(camera.isFar, String(camera.zoom.z))
    const { ground } = picture.pick(382, 240)
    finger('down', 3, 370, 240)
    finger('move', 3, 382, 240)
    run(0.2)
    finger('move', 3, 430, 260)
    run(0.5)
    const now = picture.pick(430, 260).ground!
    assert.ok(Math.hypot(apart(now.x, ground!.x), apart(now.y, ground!.y)) < 400)
    finger('up', 3, 430, 260)
    run(1)
    const wanted = picture.pick(340, 220).ground!
    finger('down', 4, 340, 220)
    run(0.1)
    finger('up', 4, 340, 220)
    run(3)
    assert.ok(!camera.isFar)
    const { camera_x: x, camera_y: y } = game.player
    assert.ok(apart(x, wanted.x) < 30 && apart(y, wanted.y) < 30)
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

test(
  'a held key moves the camera in each picture, all the way out and in, while the wheel turns',
  { skip },
  async () => {
    const game = await begin()
    for (const [code, ahead, aside] of [
      ['KeyW', 1, 0],
      ['KeyD', 0, 1],
    ] as const) {
      const { camera, run, wheel, at, down, key } = play(game)
      // Anywhere but in the middle the land under the pointer would move the camera too
      at(370, 284)
      down(code)
      run(0.5)
      let before = { ...camera.seen }
      let last = 0
      const see = (seconds: number) => {
        for (let i = 0; i < 50 * seconds; i++) {
          run(0.02)
          const now = { ...camera.seen }
          const angle = (now.angle * Math.PI) / 1024
          const way = [now.x - before.x, now.y - before.y].map(
            one => one - WORLD * Math.round(one / WORLD)
          )
          const [forward, right] = [
            way[0]! * Math.sin(angle) + way[1]! * Math.cos(angle),
            way[0]! * Math.cos(angle) - way[1]! * Math.sin(angle),
          ]
          // As a part of the picture
          const speed = ((forward * ahead + right * aside) / now.back!) * 6500 * 50
          assert.ok(speed > 2500 && speed < 14_000, `${code}, ${camera.zoom.z}: ${speed}`)
          if (last)
            assert.ok(
              Math.abs(speed - last) < 2500,
              `${code}, ${camera.zoom.z}: ${last} to ${speed}`
            )
          last = speed
          before = now
        }
      }
      for (let i = 0; i < 14; i++) {
        wheel(100)
        see(0.12)
      }
      see(1)
      assert.equal(camera.zoom.z, camera.zoom.most)
      for (let i = 0; i < 14; i++) {
        wheel(-100)
        see(0.12)
      }
      see(1)
      // It stops softly, and soon
      key(code)
      run(0.5)
      before = { ...camera.seen }
      run(0.2)
      assert.ok(apart(camera.seen.x, before.x) < 1 && apart(camera.seen.y, before.y) < 1)
    }
  }
)

test('the normal look has its own size again once 2D-HD is switched off', { skip }, async () => {
  const { camera, view, run, wheel, at } = play(await begin())
  const switchTo = (isFree: boolean) => {
    camera.isFree = isFree
    run(1)
  }
  switchTo(false)
  /** The engine may have another of its own views by now. */
  const size = () => view.zoom.value.x / camera.seen.scale
  const usual = size()
  for (const [way, notches] of [
    [-100, 6],
    [100, 26],
  ] as const) {
    switchTo(true)
    at(400, 260)
    wheel(way, notches)
    run(3)
    assert.ok(Math.abs(camera.zoom.z) > 0.9)
    switchTo(false)
    assert.ok(Math.abs(size() / usual - 1) < 1e-9)
    assert.equal(camera.seen.back, undefined)
  }
})

test('Enter closes the statistics, and the view stays', { skip }, async () => {
  const game = await begin()
  const { camera, run, down, key, up } = play(game)
  const isOpen = () => (game.globals.level_flags_1 & STATISTICS_OPEN) !== 0
  const tap = (code: string, typed: string) => {
    down(code, typed)
    run(0.2)
    up(code)
    run(0.2)
  }
  tap('KeyI', 'i')
  assert.ok(isOpen())
  tap('Enter', 'Enter')
  assert.ok(!isOpen())
  assert.equal(camera.zoom.z, 0)
  key('Enter')
  run(2)
  assert.ok(camera.isFar)
})

test('a button that went down near the land comes up again from far out', { skip }, async () => {
  const game = await begin()
  const { camera, run, wheel, at, button } = play(game)
  const isHeld = () => game.engine.data.getUint8(game.engine.address('keys_held') + 0xf0) !== 0
  at(400, 260)
  button('down')
  run(0.2)
  assert.ok(isHeld())
  wheel(100, 26)
  run(3)
  assert.ok(camera.isFar)
  button('down', 2)
  button('up')
  button('up', 2)
  run(0.2)
  assert.ok(!isHeld())
})

test('T finds people also while the cheats of the original are on', { skip }, async () => {
  const game = await begin()
  const { run, key } = play(game)
  game.globals.session_flags |= CHEATS_ON
  key('KeyT', 't')
  run(0.5)
  const { turn } = game.state
  run(1)
  assert.ok(game.state.turn > turn, 'the original would pause')
  key('KeyI', 'i')
  run(0.5)
  assert.ok(game.globals.level_flags_1 & STATISTICS_OPEN)
  key('KeyT', 't')
  run(0.5)
  assert.ok(!(game.globals.level_flags_1 & STATISTICS_OPEN), 'any key closes them')
})

test('the free camera is calm over hills, and there at once after a flight', { skip }, async () => {
  const game = await begin()
  const { camera, run, key, down, up } = play(game)
  const meanAt = ({ x, y, angle }: { x: number; y: number; angle: number }) => {
    const [sin, cos] = [Math.sin((angle * Math.PI) / 1024), Math.cos((angle * Math.PI) / 1024)]
    let all = 0
    for (const ahead of [-1200, 0, 1200])
      for (const aside of [-1200, 0, 1200]) {
        const at = [x + ahead * sin + aside * cos, y + ahead * cos - aside * sin] as const
        all += Math.max(game.engine.call('calc_point_height', at[0] & 0xffff, at[1] & 0xffff), 0)
      }
    return all / 9
  }
  const off = () => Math.abs(camera.seen.raise! - meanAt(camera.seen))
  /** The highest speed up or down while he goes forward. */
  let [fastest, before] = [0, camera.seen.raise!]
  down('KeyW', 'w')
  for (let i = 0; i < 200; i++) {
    run(0.02)
    fastest = Math.max(fastest, Math.abs(camera.seen.raise! - before) / 0.02)
    before = camera.seen.raise!
  }
  up('KeyW')
  assert.ok(fastest < 300, `${fastest} units in a second`)
  run(3)
  assert.ok(off() < 5, `${off()} at rest`)
  // Home is on land. From the sea far away
  game.player.camera_x = (game.player.camera_x + 0x5000) & 0xffff
  run(3)
  const steepest = camera.seen.pitch
  key('KeyH', 'h')
  for (let i = 0; i < 50; i++) {
    run(0.02)
    // Less is steeper. It does not nod to hills that it flies past
    if (game.globals.camera_glides) assert.ok(camera.seen.pitch > steepest - 12, `picture ${i}`)
  }
  assert.ok(off() < 60, `${off()} after the flight`)
})
