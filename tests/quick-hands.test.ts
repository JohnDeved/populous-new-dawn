// Keys and clicks for players against others, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Controls } from '../app/parts.ts'
import { MoveKeys } from '../app/controls/move-keys.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import type { Pointed } from '../bridge/game.ts'
import { BOX_OPEN, IMPROVED, NO_HINTS, PAUSED } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const [SELECTED, SHAMAN, BRAVE, WARRIOR, NEAR, IDLE] = [0x80, 7, 2, 3, 0x80, 2]
const NONE = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
const LEFT = 0
/** So many times six keys. */
const ROUNDS = Number(process.env.ROUNDS ?? 40)
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Number of the action for the pause. */
const PAUSES = 15
const MODIFIERS = { shiftKey: 'ShiftLeft', ctrlKey: 'ControlLeft', altKey: 'AltLeft' }
/** The short way around the world. */
const short = (way: number) => (way << 16) >> 16
const press = (code: string, more = {}) => ({
  code,
  key: code.at(-1)!.toLowerCase(),
  ...NONE,
  ...more,
})
const rowOf = (controls: Controls, name: string) =>
  controls.ownKeys.list().find(one => one.name === name)!
const give = (controls: Controls, name: string, code: string, second = false, more = {}) =>
  controls.ownKeys.change(rowOf(controls, name).action, press(code, more), second)
const shown = (controls: Controls, name: string) => {
  const { key, second } = rowOf(controls, name)
  return [key, second]
}

async function mission(improved = true) {
  const game = await begin()
  const { globals, player } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  globals.session_flags_2 |= NO_HINTS
  let under: Omit<Pointed, 'screen'> = {}
  const { page, controls, camera } = connect(game, () => under)
  game.engine.call('set_up_menus')
  let [ticks, time] = [0, 1000]
  const tick = (count = 1) => {
    for (; count; count--) {
      time += 25
      controls.move(0.025)
      controls.aim()
      game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
    }
    camera.at(1, 1)
  }
  /** With the keys down that the engine looks for itself. */
  const tap = (code: string, more: Partial<typeof NONE> = {}) => {
    const held = Object.entries(MODIFIERS).filter(([name]) => more[name as keyof typeof NONE])
    for (const [, place] of held) page.fire('keydown', { ...press(place), ...more, key: place })
    if (held.length) tick()
    page.fire('keydown', { ...press(code, more), timeStamp: time })
    tick()
    page.fire('keyup', press(code, more))
    for (const [, place] of held) page.fire('keyup', { ...press(place), key: place })
    tick(2)
  }
  const people = () => {
    const all = []
    for (let at = player.people; at; at = all.at(-1)!.next_in_list)
      all.push(game.view('person', at))
    return all
  }
  const selected = () => people().filter(one => one.selection_flags & SELECTED)
  const click = (detail: number, more = {}) => {
    page.fire('mousedown', { button: LEFT, detail, ...more })
    tick()
    page.fire('mouseup', { button: LEFT, detail, ...more })
    tick(2)
  }
  const pointAt = (now: typeof under) => {
    under = now
    page.fire('pointermove', { clientX: 300, clientY: 200 })
    tick()
  }
  const isIdle = (one: { address: number }) =>
    game.engine.call('classify_follower_task', one.address) === IDLE
  /** How far the camera is from him. */
  const farFrom = ({ x, y }: { x: number; y: number }) => {
    return Math.hypot(short(camera.seen.x - x), short(camera.seen.y - y))
  }
  return {
    game,
    globals,
    player,
    page,
    controls,
    camera,
    tick,
    tap,
    people,
    selected,
    click,
    pointAt,
    isIdle,
    farFrom,
  }
}

for (const improved of [true, false])
  test(
    `each press takes the next idle Brave, ${improved ? 'improved' : 'original'} gameplay`,
    { skip },
    async () => {
      const { tap, tick, people, selected, isIdle, farFrom } = await mission(improved)
      const idle = people().filter(one => one.model === BRAVE && isIdle(one))
      assert.ok(idle.length > 2, `${idle.length}`)
      const seen: number[] = []
      for (let i = 0; i <= idle.length; i++) {
        tap('KeyJ')
        tick(45)
        const [one, ...more] = selected()
        assert.equal(more.length, 0)
        assert.equal(one!.model, BRAVE)
        assert.ok(farFrom(one!) < 600, `${farFrom(one!)}`)
        seen.push(one!.id)
      }
      // All of them, and then the first one again
      assert.equal(new Set(seen).size, idle.length)
      assert.equal(seen.at(-1), seen[0])
    }
  )

for (const improved of [true, false])
  test(
    `with Shift one more idle Brave joins, ${improved ? 'improved' : 'original'} gameplay`,
    { skip },
    async () => {
      const { tap, tick, people, selected, isIdle, camera } = await mission(improved)
      const idle = people().filter(one => one.model === BRAVE && isIdle(one)).length
      const more = () => tap('KeyJ', { shiftKey: true })
      // The first one needs nobody before him
      more()
      tick(9)
      assert.equal(selected().length, 1)
      // At once one after the other, also right behind the one who is chosen alone
      tap('KeyJ')
      more()
      more()
      tick(45)
      assert.equal(selected().length, 3)
      const { x, y } = camera.seen
      more()
      tick(45)
      assert.equal(selected().length, 4)
      assert.deepEqual([camera.seen.x, camera.seen.y], [x, y])
      // Nobody is let go when all are chosen
      for (let i = 0; i < idle + 2; i++) more()
      tick(45)
      assert.equal(selected().length, idle)
      assert.ok(selected().every(one => one.model === BRAVE))
      // One who is let go can join again
      tap('KeyU')
      tick(9)
      assert.equal(selected().length, idle - 1)
      more()
      tick(9)
      assert.equal(selected().length, idle)
      more()
      tap('KeyJ')
      tick(45)
      assert.equal(selected().length, 1)
    }
  )

for (const improved of [true, false])
  test(
    `however fast these keys follow each other, each counts, ${improved ? 'improved' : 'original'} gameplay`,
    { skip },
    async () => {
      const chance = random(7)
      const keys = ['J', 'Shift+J', 'Shift+J', 'U', 'Shift+U'] as const
      let checked = 0
      while (checked < ROUNDS) {
        const { game, tap, tick, people, selected, isIdle } = await mission(improved)
        const idle = () => people().filter(one => one.model === BRAVE && isIdle(one)).length
        const all = idle()
        let [braves, shaman] = [0, 0]
        for (;;) {
          if (!shaman && chance() < 0.5) {
            game.order(0x2a, 0, game.view('person', game.player.shaman).id)
            tick(9)
            shaman = 1
          }
          const done = [`${braves} and ${shaman}`]
          for (let i = 0; i < 6; i++) {
            const key = keys[~~(chance() * keys.length)]!
            const gap = ~~(chance() * 10)
            done.push(`${key} ${gap}`)
            tap(key.endsWith('J') ? 'KeyJ' : 'KeyU', { shiftKey: key.startsWith('Shift') })
            tick(gap)
            if (key === 'J') [braves, shaman] = [1, 0]
            if (key === 'Shift+J') braves = Math.min(all, braves + 1)
            const less = key === 'U' ? 1 : key === 'Shift+U' ? 5 : 0
            if (less > braves) shaman = 0
            braves = Math.max(0, braves - less)
          }
          tick(45)
          // Somebody has found work or lost it meanwhile
          if (idle() !== all) break
          const now = selected()
          const count = now.filter(one => one.model === BRAVE).length
          assert.deepEqual([count, now.length - count], [braves, shaman], done.join(', '))
          checked++
        }
      }
    }
  )

test('in a pause they do not wait for a turn, and undo no later choice', { skip }, async () => {
  for (const shiftKey of [false, true]) {
    const { controls, tap, tick, selected } = await mission()
    assert.ok(give(controls, 'Select Shaman', 'F6'))
    tap('KeyJ')
    tick(12)
    tap('KeyP')
    tick(9)
    tap('KeyU')
    tap('KeyJ', { shiftKey })
    tick(20)
    assert.equal(selected().length, 1)
    tap('F6')
    tick(20)
    const chosen = selected().map(({ id }) => id)
    assert.ok(selected().some(({ model }) => model === SHAMAN))
    tap('KeyP')
    tick(45)
    assert.deepEqual(
      selected().map(({ id }) => id),
      chosen
    )
  }
})

test('a double click takes all of his kind around him', { skip }, async () => {
  for (const near of [false, true]) {
    const { player, people, selected, click, pointAt, globals } = await mission()
    if (near) player.flags |= NEAR
    const all = people().filter(({ model }) => model === BRAVE)
    const one = all[0]!
    // A Warrior beside him is none of them
    all[1]!.model = WARRIOR
    pointAt({ person: one.id, ground: { x: one.x, y: one.y } })
    click(1)
    assert.deepEqual(
      selected().map(({ id }) => id),
      [one.id]
    )
    click(2)
    const now = selected()
    assert.ok(now.length > 2, `${now.length}`)
    assert.ok(now.every(({ model }) => model === BRAVE))
    assert.equal((player.flags & NEAR) !== 0, near, 'his own choice is as it was')
    assert.equal(globals.pointer_tool, 12)
  }
})

test('without the double click he alone stays chosen', { skip }, async () => {
  const { controls, people, selected, click, pointAt } = await mission()
  controls.doubleClick = false
  const one = people().find(({ model }) => model === BRAVE)!
  pointAt({ person: one.id, ground: { x: one.x, y: one.y } })
  click(1)
  click(2)
  assert.deepEqual(
    selected().map(({ id }) => id),
    [one.id]
  )
})

test(
  'a double click is two clicks for the Shaman, on land, and in the original gameplay',
  { skip },
  async () => {
    const { people, selected, click, pointAt } = await mission()
    const shaman = people().find(({ model }) => model === SHAMAN)!
    pointAt({ person: shaman.id, ground: { x: shaman.x, y: shaman.y } })
    click(1)
    click(2)
    assert.equal(selected().length, 1)
    const old = await mission(false)
    const one = old.people().find(({ model }) => model === BRAVE)!
    old.pointAt({ person: one.id, ground: { x: one.x, y: one.y } })
    old.click(1)
    old.tick(6)
    old.click(2)
    old.tick(9)
    assert.equal(old.selected().length, 1)
  }
)

test('with something in hand, or a message, a double click is none', { skip }, async () => {
  const { game, globals, player, people, selected, click, pointAt, tick } = await mission()
  const one = people().find(({ model }) => model === BRAVE)!
  pointAt({ person: one.id, ground: { x: one.x, y: one.y } })
  click(1)
  game.engine.call('choose_building_button', 1)
  game.engine.call('enter_building_placement')
  tick(3)
  assert.equal(globals.pointer_tool, 7)
  const orders: number[] = []
  game.hooks.add('process_tribe_cmd', {
    before: ({ args }) => void orders.push(game.engine.bytes[args[1]! + 12]!),
  })
  click(2)
  assert.ok(!orders.includes(0x55), `${orders}`)
  assert.equal(selected().length, 1)
  // A message opens between the press and its tick
  const other = await mission()
  const him = other.people().find(({ model }) => model === BRAVE)!
  other.pointAt({ person: him.id, ground: { x: him.x, y: him.y } })
  other.click(1)
  other.page.fire('mousedown', { button: LEFT, detail: 2 })
  other.globals.message_box_state = BOX_OPEN
  other.tick(2)
  other.globals.message_box_state = 0
  other.tick(9)
  assert.equal(other.player.flags & NEAR, 0)
  assert.equal(player.flags & NEAR, 0)
})

test('two quick taps of a group key fly there, slow ones do not', { skip }, async () => {
  for (const second of [false, true]) {
    const { game, controls, people, tap, tick, farFrom } = await mission()
    if (second) assert.ok(give(controls, 'Select group 2', 'KeyO', true))
    const code = second ? 'KeyO' : 'Digit2'
    const one = people().find(({ model }) => model === BRAVE)!
    game.order(0x7b, 0, one.id)
    tick(9)
    tap('Digit2', { shiftKey: true })
    tick(9)
    const away = () => {
      game.player.camera_x = (one.x + 0x4000) & 0xffff
      tick(3)
      assert.ok(farFrom(one) > 8000)
    }
    away()
    tap(code)
    tick(20)
    tap(code)
    tick(45)
    assert.ok(farFrom(one) > 8000, 'too slow')
    tap(code)
    tick(45)
    assert.ok(farFrom(one) > 8000, 'one tap')
    // With Ctrl it adds the group, however often
    tap(code, { ctrlKey: true })
    tap(code, { ctrlKey: true })
    tick(45)
    assert.ok(farFrom(one) > 8000, 'with Ctrl')
    tap(code)
    tap(code)
    tick(45)
    assert.ok(farFrom(one) < 600, `${farFrom(one)}`)
  }
})

test('keys for all of a kind choose what the page of the followers chooses', { skip }, async () => {
  const { controls, people, selected, tap, tick, isIdle } = await mission()
  assert.ok(give(controls, 'All Braves', 'KeyO'))
  assert.ok(give(controls, 'All idle', 'KeyO', false, { ctrlKey: true }))
  assert.ok(give(controls, 'All followers', 'KeyO', false, { altKey: true }))
  tap('KeyO')
  tick(6)
  const braves = people().filter(({ model }) => model === BRAVE).length
  assert.equal(selected().length, braves)
  tap('Escape', { shiftKey: true })
  tick(9)
  tap('KeyO', { ctrlKey: true })
  tick(6)
  assert.ok(selected().length > 0 && selected().length <= people().filter(isIdle).length + 1)
  tap('KeyO', { altKey: true })
  tick(6)
  assert.ok(selected().length >= braves)
})

test('keys and the edge move as fast as the player wants', { skip }, async () => {
  const moved = async (speed: number, edge: boolean) => {
    const { controls, page, camera, tick } = await mission()
    controls.moveSpeed = speed
    const { x, y } = camera.seen
    if (edge) page.fire('pointermove', { clientX: 400, clientY: 0 })
    else page.fire('keydown', press('KeyW'))
    tick(10)
    if (edge) page.fire('pointermove', { clientX: 400, clientY: 300 })
    else page.fire('keyup', press('KeyW'))
    tick(20)
    return Math.hypot(camera.seen.x - x, camera.seen.y - y)
  }
  for (const edge of [false, true]) {
    const usual = await moved(1, edge)
    assert.ok(usual > 500, `${usual}`)
    const ratio = (await moved(2, edge)) / usual
    assert.ok(Math.abs(ratio - 2) < 0.1, `${ratio}`)
  }
})

test('keys turn as fast as the player wants, and faster with Shift', { skip }, async () => {
  const turned = async (speed: number, faster: boolean, shiftKey: boolean) => {
    const { controls, page, camera, tick } = await mission()
    controls.turnSpeed = speed
    controls.turnsFaster = faster
    const { angle } = camera.seen
    if (shiftKey) page.fire('keydown', press('ShiftLeft', { key: 'Shift', shiftKey }))
    page.fire('keydown', press('KeyE', { shiftKey }))
    tick(10)
    page.fire('keyup', press('KeyE'))
    tick(20)
    return ((camera.seen.angle - angle + 2048 + 1024) % 2048) - 1024
  }
  const usual = await turned(1, false, false)
  assert.ok(usual > 100)
  assert.ok(Math.abs((await turned(1, false, true)) - usual) < 3, 'as in the original')
  assert.ok(Math.abs((await turned(2, false, false)) / usual - 2) < 0.1)
  assert.ok(Math.abs((await turned(1, true, true)) / usual - 2) < 0.1)
  assert.ok(Math.abs((await turned(1, true, false)) - usual) < 3)
})

test('a second key does what the first does', { skip }, async () => {
  const { controls, globals, tap, tick, camera, page, selected } = await mission()
  const isPaused = () => (globals.session_flags & PAUSED) !== 0
  assert.ok(give(controls, 'Pause', 'KeyO', true))
  assert.deepEqual(shown(controls, 'Pause'), ['P', 'O'])
  tap('KeyO')
  assert.ok(isPaused())
  tap('KeyP')
  assert.ok(!isPaused())
  tap('KeyO')
  tap('KeyO')
  assert.ok(!isPaused())
  // Of an own action, and of the camera
  assert.ok(give(controls, 'Next idle Brave', 'Mouse4', true))
  page.fire('mousedown', { button: 3 })
  tick(3)
  page.fire('mouseup', { button: 3 })
  tick(3)
  assert.equal(selected().length, 1)
  assert.ok(give(controls, 'Forward', 'Comma', true, { key: ',' }))
  assert.deepEqual(shown(controls, 'Forward'), ['W', ','])
  const { x, y } = camera.seen
  page.fire('keydown', press('Comma', { key: ',' }))
  tick(20)
  page.fire('keyup', press('Comma', { key: ',' }))
  tick(20)
  assert.ok(Math.hypot(camera.seen.x - x, camera.seen.y - y) > 500)
  // What has it gives it away, and nothing has two
  assert.ok(!give(controls, 'Chat message', 'KeyO', true) || shown(controls, 'Pause')[1] === '')
  controls.ownKeys.clear(rowOf(controls, 'Forward').action, true)
  assert.deepEqual(shown(controls, 'Forward'), ['W', ''])
  controls.ownKeys.reset()
  for (const { second, name } of controls.ownKeys.list()) assert.equal(second, '', name)
})

test(
  'a second key of a group adds with Ctrl, and rests while a message is open',
  { skip },
  async () => {
    const { game, controls, globals, people, selected, tap, tick } = await mission()
    const [one, two] = people().filter(({ model }) => model === BRAVE)
    for (const [who, code] of [
      [one!, 'Digit1'],
      [two!, 'Digit2'],
    ] as const) {
      game.order(0x7b, 0, who.id)
      tick(9)
      tap(code, { shiftKey: true })
      tick(9)
    }
    assert.ok(give(controls, 'Select group 1', 'KeyO', true))
    assert.ok(give(controls, 'Pause', 'F6', true))
    assert.equal(selected().length, 1)
    tap('KeyO', { ctrlKey: true })
    tick(6)
    assert.equal(selected().length, 2)
    const actions: number[] = []
    game.hooks.add('process_cmd', { before: ({ args }) => void actions.push(args[0]!) })
    tap('F6')
    assert.deepEqual(
      actions.splice(0).filter(action => action === PAUSES),
      [PAUSES]
    )
    tap('F6')
    actions.length = 0
    globals.message_box_state = BOX_OPEN
    tap('F6')
    assert.ok(!actions.includes(PAUSES))
  }
)

test('a second key stays after a reload, and turns with its building', { skip }, async () => {
  const { controls, game, tap, tick, globals } = await mission()
  assert.ok(give(controls, 'Rotate building marker', 'KeyO', true))
  const turn = () =>
    game.engine.data.getUint16(
      game.engine.address('build_menu_models') + 18 * (globals.preview_menu_entry & 0xff) + 2,
      true
    )
  // Nothing in hand: nothing to turn
  const before = turn()
  tap('KeyO')
  assert.equal(turn(), before)
  game.engine.call('choose_building_button', 1)
  game.engine.call('enter_building_placement')
  tick(3)
  tap('KeyO')
  assert.notEqual(turn(), before)
  assert.ok(give(controls, 'Forward', 'Comma', true, { key: ',' }))
  assert.equal(new MoveKeys().list()[0]!.second, ',')
  assert.match(localStorage.getItem('mod keys')!, /row 123 \(2\)/)
})

test('keys that only version 1.5 changes can be changed', { skip }, async () => {
  const { controls, game, tap, tick } = await mission()
  const names = ['Guard the Shaman', 'Page of the buildings', 'World view at once', 'Game faster']
  assert.ok(
    names.every(name => rowOf(controls, name).key),
    `${names.map(n => rowOf(controls, n).key)}`
  )
  const tab = () => game.list('buttons', 'button').findIndex(one => one.toggled && one.on_left)
  // It has the key O at first
  controls.ownKeys.clear('beacon')
  assert.ok(give(controls, 'Page of the followers', 'KeyO'))
  assert.ok(give(controls, 'Page of the buildings', 'KeyO', false, { ctrlKey: true }))
  tap('KeyO')
  tick(9)
  const followers = tab()
  tap('KeyO', { ctrlKey: true })
  tick(9)
  assert.notEqual(tab(), followers)
  controls.ownKeys.reset()
  assert.deepEqual(shown(controls, 'Guard the Shaman'), ['G', ''])
})

test('a group does not take the key that a spell has with Ctrl', { skip }, async () => {
  const { controls } = await mission()
  controls.ownKeys.clear('beacon')
  assert.ok(give(controls, 'Blast', 'KeyO', false, { ctrlKey: true }))
  assert.ok(!give(controls, 'Select group 2', 'KeyO'))
  assert.deepEqual(shown(controls, 'Select group 2'), ['2', ''])
  assert.deepEqual(shown(controls, 'Blast'), ['Ctrl+O', ''])
  // One that wants it without Ctrl is no harm
  assert.ok(give(controls, 'Pause', 'KeyO'))
  assert.deepEqual(shown(controls, 'Blast'), ['Ctrl+O', ''])
})

test('after Reset a mod whose key the game has now stops nobody', { skip }, async () => {
  const { controls } = await mission()
  const { ownKeys } = controls
  controls.originalKeys = true
  controls.actions!.bind('mine', { label: 'Mine', key: 'R' })
  assert.deepEqual(shown(controls, 'Mine'), ['R', ''])
  // Scatter goes there
  controls.originalKeys = false
  ownKeys.reset()
  assert.deepEqual(shown(controls, 'Scatter people'), ['R', ''])
  assert.deepEqual(shown(controls, 'Mine'), ['', ''])
  ownKeys.clear('beacon')
  assert.ok(give(controls, 'Pause', 'KeyO'))
  controls.originalKeys = true
  assert.deepEqual(shown(controls, 'Mine'), ['R', ''])
})

test('a key that is taken has the name of who has it', { skip }, async () => {
  const { controls } = await mission()
  const user = (code: string, more: Partial<typeof NONE> = {}, key?: string) =>
    controls.ownKeys.userOf({ ...press(code, more), ...(key !== undefined && { key }) }, 'shaman')
  assert.equal(user('KeyK'), 'Chat with your team')
  // That one shares it
  assert.equal(user('KeyK', { shiftKey: true }), undefined)
  assert.equal(user('KeyW'), 'Forward')
  assert.equal(user('KeyP'), 'Pause')
  assert.equal(user('KeyN'), 'Release guarding people')
  assert.equal(user('Home'), 'Page of the spells')
  assert.equal(user('Backslash', {}, '#'), 'Command tracking')
  assert.equal(user('KeyK', { ctrlKey: true }), undefined)
  assert.ok(give(controls, 'Pause', 'KeyY', true, { ctrlKey: true }))
  assert.equal(user('KeyY', { ctrlKey: true }), 'Pause', 'also as a second key')
})
