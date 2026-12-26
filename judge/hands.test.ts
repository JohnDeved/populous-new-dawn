// Keys and mouse through the real rules: the camera moves as far as the original's own code moves it.
// Needs the built rules and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Clock, SHOW_TURN } from '../game/clock.ts'
import { Game } from '../game/game.ts'
import { MOUSE, type Pointed } from '../game/input.ts'
import { createFiles } from '../app/files/files.ts'
import type { Interface, Moment, Picture } from '../app/parts.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'

const [LOCKED, BOX_OPEN, ENTER] = [0x10000000, 2, 0x1c]
const [PERSON, BRAVE] = [1, 2]
/** Milliseconds: while a key is held or the mouse moves, and until the camera has come to rest. */
const [HELD, REST] = [500, 700]
/** The mouse rests before its button comes up: the original forgets the last way of a drag. */
const MOVES = 450
/**
 * It rounds down each way in each tick, and most of a slow turn: 5 units of the mouse make 2 more
 * instead of 2.97. In units of the map, and of 2048 around.
 */
const [FAR, TURNED] = [50, 14]
const FROM = { x: 300, y: 200 }

/** Mission 1, once the player has it and the camera rests. */
async function begin() {
  const files = createFiles(async name => new Response(readPack(name)))
  await files.load('core', 'mission 1')
  const game = new Game(readProgram(), { readFile: files.read })
  game.boot()
  game.start(1, 'single')
  let still = 0
  for (let tick = 0; still < 40; tick++) {
    assert.ok(tick < 4000, 'the input stays locked')
    const { x, y } = where(game)
    game.point({ screen: FROM })
    game.tick({
      turn: tick % 3 === 0,
      controls() {
        if (game.globals.message_box_state !== BOX_OPEN) return
        game.key(ENTER, true)
        game.key(ENTER, false)
      },
    })
    const now = where(game)
    const moves = now.x !== x || now.y !== y || game.globals.level_flags_1 & LOCKED
    still = moves ? 0 : still + 1
  }
  return game
}

/** What the player does: keys of the browser with their scan codes, or the way of a drag. */
interface Deed {
  keys?: [place: string, code: number][]
  drag?: { x: number; y: number; from: number }
}
const DEEDS: Record<string, Deed> = {
  forward: { keys: [['KeyW', 0x48]] },
  'fast and turning': {
    keys: [
      ['ShiftLeft', 0x2a],
      ['ArrowUp', 0xc8],
      ['KeyQ', 0x47],
    ],
  },
  'the same way twice': {
    keys: [
      ['KeyA', 0x4b],
      ['Delete', 0xd3],
    ],
  },
  pan: { drag: { x: 60, y: 30, from: 200 } },
  turn: { drag: { x: 80, y: 0, from: 440 } },
}

const where = ({ player: { camera_x: x, camera_y: y, camera_angle: angle } }: Game) => ({
  x,
  y,
  angle,
})
/** The short way around. */
const apart = (a: number, b: number, whole: number) =>
  Math.abs(a - b - whole * Math.round((a - b) / whole))

/** The original's code, 40 times in a second. */
function original(game: Game, { keys = [], drag }: Deed) {
  for (let time = 0; time < HELD + REST; time += 25) {
    const part = Math.min(time / MOVES, 1)
    const { x, from } = { x: 0, from: FROM.y, ...drag }
    game.point({
      screen: {
        x: Math.round(FROM.x + x * part),
        y: Math.round(from + (drag?.y ?? 0) * part),
      },
    })
    game.tick({
      controls() {
        if (time !== 0 && time !== HELD) return
        for (const [, code] of keys) game.key(code, time === 0)
        if (drag) game.mouse(MOUSE.middle, time === 0)
      },
    })
  }
  return where(game)
}

/** Our controls on a page of 640 x 480, with what is under the pointer. */
function connect(game: Game, under: () => Omit<Pointed, 'screen'> = () => ({})) {
  const page = pretendPage()
  const camera = new CameraMan(game)
  const controls = createControls(
    game,
    { pick: under } as unknown as Picture,
    { at: () => undefined } as unknown as Interface,
    camera
  )
  controls.mission!()
  controls.draw!({
    screen: { ratio: 1, scale: 1, width: 640, height: 480, panel: 100 },
  } as Moment)
  camera.at(1, 1)
  return { page, camera, controls }
}

/** The page at so many pictures per second. */
function ours(game: Game, { keys = [], drag }: Deed, rate: number) {
  const { page, camera, controls } = connect(game)
  const clock = new Clock()
  let pressed = false
  const dt = 1000 / rate
  for (let time = 0; time < HELD + REST; time += dt) {
    const part = Math.min(time / MOVES, 1)
    const from = drag?.from ?? FROM.y
    page.fire('pointermove', {
      clientX: FROM.x + (drag?.x ?? 0) * part,
      clientY: from + (drag?.y ?? 0) * part,
    })
    if (pressed !== time < HELD) {
      pressed = !pressed
      for (const [place] of keys) page.fire(pressed ? 'keydown' : 'keyup', { code: place, key: '' })
      if (drag) page.fire(pressed ? 'mousedown' : 'mouseup', { button: 1 })
    }
    controls.move(dt / 1000)
    for (const due of clock.advance(time, () => 25)) {
      if (due === SHOW_TURN) continue
      camera.before()
      controls.aim()
      game.tick({ controls: () => controls.deliver() })
      camera.after()
    }
    camera.at(clock.tickPart, 1)
  }
  return where(game)
}

const skip = !isBuilt() || !isPacked()

test('a click that the window loses is no order, and no key stays down', { skip }, async () => {
  const game = await begin()
  const { globals, rules, player } = game
  const order = game.view('order_packet', rules.address('temp_tribe_command_buffer'))
  let brave: { id: number; x: number; y: number } | undefined
  game.each(({ id, model, tribe, x, y }) => {
    if (model === BRAVE && tribe === globals.player_tribe) brave = { id, x, y }
  }, PERSON)
  const { id, x, y } = brave!
  let under: Omit<Pointed, 'screen'> = { person: id, ground: { x, y } }
  const { page, controls } = connect(game, () => under)
  const tick = (turn: boolean) => {
    controls.move(0.025)
    controls.aim()
    game.tick({ turn, controls: () => controls.deliver() })
  }
  page.fire('pointermove', { clientX: 300, clientY: 200 })
  page.fire('mousedown', { button: 0 })
  page.fire('mouseup', { button: 0 })
  for (let i = 0; i < 6; i++) tick(i % 2 === 1)
  assert.equal(player.selected_count, 1)

  under = { ground: { x: x + 2000, y } }
  page.fire('mousedown', { button: 0 })
  page.fire('keydown', { code: 'ArrowUp', key: 'ArrowUp' })
  tick(false)
  assert.equal(rules.bytes[rules.address('keys_held') + 0xc8], 1)
  page.fire('blur')
  page.fire('mouseup', { button: 0 })
  tick(false)
  tick(false)
  assert.equal(rules.bytes[rules.address('keys_held') + 0xc8], 0)
  assert.deepEqual([order.command, player.selected_count], [0, 1])
})

test('Z, Y and the camera places go by the letter on a German keyboard', { skip }, async () => {
  const game = await begin()
  const { page, controls } = connect(game)
  const actions: number[] = []
  game.mod().hook('process_cmd', {
    before: call => void (call.args[0] && actions.push(call.args[0])),
  })
  for (const [code, key] of [
    ['KeyY', 'z'],
    ['KeyZ', 'y'],
    ['KeyX', 'x'],
    ['KeyC', 'c'],
    ['KeyV', 'v'],
  ] as const) {
    page.fire('keydown', { code, key })
    page.fire('keyup', { code })
    for (let i = 0; i < 3; i++) {
      controls.move(0.025)
      controls.aim()
      game.tick({ controls: () => controls.deliver() })
    }
  }
  // Y does nothing without a question
  assert.deepEqual(actions, [0x22, 0x23, 0x24, 0x25])
})

test('keys and drags move the camera as far as the original', { skip }, async t => {
  const game = await begin()
  const start = game.rules.bytes.slice()
  for (const [name, deed] of Object.entries(DEEDS)) {
    game.rules.bytes.set(start)
    const wanted = original(game, deed)
    for (const rate of [40, 60, 144]) {
      await t.test(`${name} at ${rate}`, () => {
        const copy = new Game(readProgram())
        copy.restore([{ address: 0, content: start }])
        const found = ours(copy, deed, rate)
        const far = Math.hypot(apart(found.x, wanted.x, 0x10000), apart(found.y, wanted.y, 0x10000))
        assert.ok(far < FAR, `${far} units`)
        assert.ok(apart(found.angle, wanted.angle, 2048) <= TURNED)
      })
    }
  }
})
