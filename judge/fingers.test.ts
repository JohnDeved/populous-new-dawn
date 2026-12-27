// Mission 1 through the real rules, once with the mouse and once with fingers: the same orders reach
// the rules. Needs the built rules and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../game/built.ts'
import { BUILDING_IN_HAND, SELECTED, SPELL_IN_HAND } from '../game/situation.ts'
import type { Interface, Moment, Picture } from '../app/parts.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import { begin } from './first.ts'

const [PERSON, BRAVE, SHAMAN] = [1, 2, 7]
/** Buttons of the control panel. */
const [HUT, BUILDINGS, SPELLS, BLAST] = [2, 39, 38, 14]
const NOTHING = 0
/** Bit of `session_flags`: the building in hand cannot stand there. */
const BLOCKED = 0x200000
/** Units of the map for one of the screen, and the middle of the world on the screen. */
const [LARGE, MIDDLE_X, MIDDLE_Y] = [32, 370, 240]
/** Longer than a finger rests before it is the right button. */
const RESTS = 400
/** Where the button for Ctrl is. */
const ADD = { x: 620, y: 300 }
/** So far a finger moves before what is in hand stands this far above it. */
const [MOVES, ABOVE] = [60, 44]

interface Place {
  x: number
  y: number
}
/** What a player does, with either of the two. */
interface Hand {
  tap(at: Place): void
  add(at: Place): void
  letGo(at: Place): void
  box(from: Place, to: Place): void
  turnAndPut(at: Place): void
}

/** The short way around the world. */
const short = (way: number) => (way << 16) >> 16

const skip = !isBuilt() || !isPacked()

test('fingers give the same orders as the mouse', { skip }, async context => {
  const game = await begin()
  const { globals, rules, player } = game
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const orders: string[] = []
  const order = game.view('order_packet', rules.address('temp_tribe_command_buffer'))
  // Once per turn the order of the player goes into the queue
  game.mod().hook('queue_order_packet', {
    before() {
      const { command, arg1, arg2 } = order
      if (command) orders.push([command, arg1, arg2].map(one => (one >>> 0).toString(16)).join(' '))
    },
  })

  // The land lies flat under the screen, and people stand on it
  const [cameraX, cameraY] = [player.camera_x, player.camera_y]
  const onScreen = ({ x, y }: Place) => ({
    x: MIDDLE_X + short(x - cameraX) / LARGE,
    y: MIDDLE_Y - short(y - cameraY) / LARGE,
  })
  const picture = {
    pick(x: number, y: number) {
      let person = 0
      game.each(one => {
        const at = onScreen(one)
        if (Math.hypot(at.x - x, at.y - 8 - y) < 6) person ||= one.id
      }, PERSON)
      const ground = {
        x: (cameraX + (x - MIDDLE_X) * LARGE) & 0xffff,
        y: (cameraY - (y - MIDDLE_Y) * LARGE) & 0xffff,
      }
      return person ? { ground, person } : { ground }
    },
    through: (x: number, y: number) => ({ x, y }),
    project: (x: number, y: number) => onScreen({ x, y }),
  }
  const interfaces = {
    at: (x: number, y: number) => (x === ADD.x && y === ADD.y ? 'touch.add' : undefined),
    inPanel: () => undefined,
    near: () => undefined,
    under: () => ({}),
    touch() {},
  }

  const page = pretendPage()
  const controls = createControls(
    game,
    picture as unknown as Picture,
    interfaces as unknown as Interface,
    new CameraMan(game)
  )
  const screen = { ratio: 1, scale: 1, seen: 1, width: 640, height: 480, panel: 100 }
  controls.draw!({ screen } as Moment)
  // The hooks stand in the memory too
  const start = rules.bytes.slice()

  function play(kind: 'mouse' | 'fingers') {
    rules.bytes.set(start)
    controls.mission!()
    let ticks = 0
    const run = (count: number) => {
      for (let i = 0; i < count; i++) {
        controls.aim()
        game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
      }
    }
    const mouseTo = ({ x, y }: Place) => page.fire('pointermove', { clientX: x, clientY: y })
    const mouse = (name: 'down' | 'up', button = 0) => page.fire(`mouse${name}`, { button })
    const key = (name: 'down' | 'up', code: string, typed: string) =>
      page.fire(`key${name}`, { code, key: typed })
    let time = 1000
    const finger = (name: 'down' | 'move' | 'up', { x, y }: Place, pointerId = 1) =>
      page.fire(`pointer${name}`, {
        pointerType: 'touch',
        pointerId,
        clientX: x,
        clientY: y,
        timeStamp: (time += 10),
      })
    const withMouse: Hand = {
      tap(at) {
        mouseTo(at)
        mouse('down')
        mouse('up')
      },
      add(at) {
        key('down', 'ControlLeft', 'Control')
        this.tap(at)
        key('up', 'ControlLeft', 'Control')
      },
      letGo(at) {
        mouseTo(at)
        mouse('down', 2)
        mouse('up', 2)
      },
      box(from, to) {
        mouseTo(from)
        mouse('down')
        run(3)
        mouseTo(to)
        run(3)
        mouse('up')
      },
      turnAndPut(at) {
        mouseTo(at)
        run(6)
        key('down', 'Space', ' ')
        key('up', 'Space', ' ')
        run(6)
        mouse('down')
        mouse('up')
      },
    }
    const withFingers: Hand = {
      tap(at) {
        finger('down', at)
        finger('up', at)
      },
      add(at) {
        finger('down', ADD, 2)
        finger('up', ADD, 2)
        this.tap(at)
      },
      letGo({ x, y }) {
        finger('down', { x: x - 20, y })
        finger('down', { x: x + 20, y }, 2)
        finger('up', { x: x - 20, y })
        finger('up', { x: x + 20, y }, 2)
      },
      box(from, to) {
        finger('down', from)
        context.mock.timers.tick(RESTS)
        run(3)
        finger('move', to)
        run(3)
        finger('up', to)
      },
      turnAndPut({ x, y }) {
        const to = { x, y: y + ABOVE }
        finger('down', { x: x - MOVES, y: to.y })
        finger('move', to)
        run(6)
        time += RESTS
        finger('down', { x: x - 100, y }, 2)
        finger('up', { x: x - 100, y }, 2)
        run(6)
        finger('up', to)
      },
    }
    const hand = kind === 'mouse' ? withMouse : withFingers
    const done: Record<string, string[]> = {}
    const step = (name: string, act: () => void, tool: number) => {
      orders.length = 0
      act()
      run(12)
      done[name] = orders.slice()
      assert.equal(globals.pointer_tool, tool, `${kind}, ${name}: tool ${globals.pointer_tool}`)
    }
    const people = (model: number) => {
      const found: Place[] = []
      game.each(one => {
        const { x, y } = onScreen(one)
        const isOwn = one.model === model && one.tribe === globals.player_tribe
        const isSeen = x > 110 && x < 600 && y > 10 && y < 470
        if (isOwn && isSeen && picture.pick(x, y - 8).person === one.id) found.push({ x, y: y - 8 })
      }, PERSON)
      return found
    }

    run(3)
    step('one person', () => hand.tap(people(BRAVE)[0]!), SELECTED)
    step('another one', () => hand.add(people(BRAVE)[1]!), SELECTED)
    assert.equal(player.selected_count, 2)
    const [other] = people(BRAVE)
    step('to the ground', () => hand.tap({ x: other!.x + 14, y: other!.y + 20 }), SELECTED)
    step('let go', () => hand.letGo({ x: 500, y: 150 }), NOTHING)
    step('a box', () => hand.box({ x: 130, y: 20 }, { x: 630, y: 460 }), SELECTED)
    step('let all go', () => hand.letGo({ x: 500, y: 150 }), NOTHING)

    game.pressButton(BUILDINGS)
    run(40)
    step('hut in hand', () => game.pressButton(HUT), BUILDING_IN_HAND)
    step('hut', () => hand.turnAndPut(freePlace()), NOTHING)
    game.pressButton(SPELLS)
    run(40)
    step('Blast in hand', () => game.pressButton(BLAST), SPELL_IN_HAND)
    const [she] = people(SHAMAN)
    step('Blast', () => hand.tap({ x: she!.x + 50, y: she!.y + 30 }), NOTHING)
    return done
  }

  /** Where the building in hand can stand after a quarter turn. */
  function freePlace(): Place {
    const entry = rules.address('build_menu_models') + 18 * globals.preview_menu_entry
    const [model, turn] = [rules.data.getInt16(entry, true), (rules.bytes[entry + 2]! + 1) & 3]
    for (let i = 0; i < 400; i++) {
      const at = {
        x: MIDDLE_X + Math.round(i * 0.5 * Math.cos(i)),
        y: MIDDLE_Y + Math.round(i * 0.4 * Math.sin(i)),
      }
      const { x, y } = picture.pick(at.x, at.y).ground
      const plan = [0x10000 | (y & 0xff00) | (x >> 8), model, turn, globals.player_tribe] as const
      globals.session_flags &= ~BLOCKED
      rules.call('apply_plan_to_ground', ...plan, 0)
      const isFree = !(globals.session_flags & BLOCKED)
      rules.call('apply_plan_to_ground', ...plan, 1)
      if (isFree) return at
    }
    throw new Error('no room for a hut')
  }

  const mouse = play('mouse')
  const silent = Object.keys(mouse).filter(name => !mouse[name]!.length)
  // A spell is only taken from its button
  assert.deepEqual(silent, ['Blast in hand'])
  assert.deepEqual(play('fingers'), mouse)
})
