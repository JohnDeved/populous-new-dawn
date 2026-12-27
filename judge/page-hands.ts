/**
 * Plays in the page with the mouse and the keyboard of a real browser, or with its fingers, and says
 * after each step what has changed in the game.
 *
 *     node judge/page-hands.ts [width height] [--touch]
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/hands/.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import type { Game } from '../game/game.ts'
import {
  BOX_OPEN,
  BUILDING_IN_HAND,
  LOCKED,
  MENU_OPEN,
  PAUSED,
  SELECTED,
  SPELL_IN_HAND,
} from '../game/situation.ts'
import type { Picture } from '../app/parts.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const picture: Picture

/** The modules of the page, as its server has them. */
type Modules = {
  '/app/screen.ts': typeof import('../app/screen.ts')
  '/app/interface/panel/place.ts': typeof import('../app/interface/panel/place.ts')
  '/app/interface/messages/box.ts': typeof import('../app/interface/messages/box.ts')
  '/app/interface/zoom.ts': typeof import('../app/interface/zoom.ts')
  '/app/interface/messages/messages.ts': typeof import('../app/interface/messages/messages.ts')
  '/app/interface/touch/touch.ts': typeof import('../app/interface/touch/touch.ts')
}
/** Comes into the page in `open`. */
declare const load: <Path extends keyof Modules>(path: Path) => Promise<Modules[Path]>
declare const FINGERS: boolean
/** Units from the left and right end of the window to where the world is free. */
declare const LAND: [left: number, right: number]

const fingers = process.argv.includes('--touch')
const [width, height] = process.argv.slice(2).map(Number).filter(Boolean)
const size = { width: width || 640, height: height || 480 }
const FOLDER = 'work/hands'
const [PERSON, BUILDING, PLAN, SPELL] = [1, 2, 9, 11]
const [BRAVE, FIREWARRIOR, SHAMAN, FIREWARRIOR_CAMP] = [2, 6, 7, 8]
/** Bit of `session_flags`: the building in hand cannot stand there. */
const BLOCKED = 0x200000
/** `set_tribe_command`: an order to all who are selected. */
const ORDER = 0x57
/** Milliseconds until a brave has walked to the camp and is trained. */
const TRAINS = 60_000
/** Units around a person in which a click may still find him once he has moved. */
const ROOM = 30
/** CSS pixels from a finger to what it carries. */
const ABOVE_FINGER = 44

mkdirSync(FOLDER, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: [
    '--no-sandbox',
    '--ignore-gpu-blocklist',
    '--use-angle=swiftshader',
    '--enable-unsafe-webgpu',
    '--enable-features=Vulkan',
    '--use-vulkan=swiftshader',
    '--use-webgpu-adapter=swiftshader',
  ],
})
const context = await browser.newContext({ viewport: size, hasTouch: fingers, isMobile: fingers })
const page = await context.newPage()
const tools = await context.newCDPSession(page)
let bad = 0
page.on('pageerror', error => {
  bad++
  console.log('ERROR', error.message)
})
const { mouse, keyboard } = page
const wait = (milliseconds: number) => page.waitForTimeout(milliseconds)

function report(good: boolean, what: string, seen: unknown) {
  if (!good) bad++
  console.log(`${good ? '     ' : 'WRONG'} ${what}: ${JSON.stringify(seen)}`)
}

/** The state after a step, as far as the hands change it. */
const state = () =>
  page.evaluate(
    ([person, building, plan, spell, blocks, locks, opens, pauses]) => {
      const own = { people: 0, buildings: 0, plans: 0, spells: 0 }
      game.each(({ class: kind, tribe, state: phase }) => {
        if (tribe !== game.globals.player_tribe) return
        if (kind === person) own.people++
        if (kind === building && phase === 2) own.buildings++
        if (kind === plan) own.plans++
        if (kind === spell) own.spells++
      })
      const { globals, player } = game
      return {
        ...own,
        turn: game.state.turn,
        tool: globals.pointer_tool,
        selected: player.selected_count,
        box: globals.message_box_state,
        locked: (globals.level_flags_1 & locks) !== 0,
        menu: (globals.level_flags_1 & opens) !== 0,
        view: globals.vconfig_index_start,
        paused: (globals.session_flags & pauses) !== 0,
        blocked: (globals.session_flags & blocks) !== 0,
        x: player.camera_x,
        y: player.camera_y,
        angle: player.camera_angle,
      }
    },
    [PERSON, BUILDING, PLAN, SPELL, BLOCKED, LOCKED, MENU_OPEN, PAUSED] as const
  )
type State = Awaited<ReturnType<typeof state>>

/** Wait until the game says so, for at most so many seconds. */
async function until(right: (now: State) => boolean, seconds = 10) {
  let now = await state()
  for (const end = Date.now() + seconds * 1000; !right(now) && Date.now() < end;) {
    await wait(50)
    now = await state()
  }
  return now
}
async function step(what: string, right: (now: State) => boolean, seconds?: number) {
  const now = await until(right, seconds)
  report(right(now), what, now)
  if (!right(now)) await photo(`wrong-${bad}`)
  return now
}

interface Spot {
  x: number
  y: number
}

/** Own people of a kind in the picture, and where, in CSS pixels. `free`: nothing covers them. */
const shown = (model: number, free = true) =>
  page.evaluate(
    ([wanted, alone]) => {
      const found: { id: number; x: number; y: number }[] = []
      game.each(person => {
        if (person.model !== wanted || person.tribe !== game.globals.player_tribe) return
        const foot = picture.project(person.x, person.y, person.height)
        if (!foot) return
        const { x } = foot
        const y = foot.y - 8
        const unit = Math.min(innerWidth / 640, innerHeight / 480)
        if (
          x < LAND[0] ||
          x > innerWidth / unit - LAND[1] ||
          y < 5 ||
          (alone && picture.pick(x, y).person !== person.id)
        )
          return
        found.push({ id: person.id, x: x * unit, y: y * unit })
      }, 1)
      return found
    },
    [model, free] as const
  )

/** Middle of a button of the control panel, by its id. After a tab it needs a tick, and a slow page a while. */
async function button(id: number): Promise<Spot | undefined> {
  let found: Spot | undefined
  for (const end = Date.now() + 5000; !found && Date.now() < end; await wait(100))
    found = await buttonNow(id)
  return found
}
const buttonNow = (id: number) =>
  page.evaluate(async number => {
    const { screenOf, enlarged } = await load('/app/screen.ts')
    const { movedBy } = await load('/app/interface/panel/place.ts')
    const { rules } = game
    const address = rules.call('find_button', number)
    if (!address) return undefined
    const { click_place, size: extent } = game.view('button', address)
    const window = { width: innerWidth, height: innerHeight, ratio: 1, fingers: FINGERS }
    const screen = enlarged(screenOf(window))
    const read = (place: number) => rules.data.getInt32(place, true)
    const along = (i: number, whole: number) =>
      ((read(click_place + 4 * i) + read(extent + 4 * i) / 2) * whole) / 65536
    const [x, y] = [along(0, 640), along(1, 480)]
    const by = movedBy(screen, y)
    return { x: (x + by.x) * screen.scale, y: (y + by.y) * screen.scale }
  }, id)

/** Fingers on the glass, by number. */
const touches = new Map<number, Spot>()
const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
  tools.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [...touches].map(([id, at]) => ({ id, ...at })),
  })
const put = (id: number, at: Spot) => touch(touches.set(id, at) && 'touchStart')
const slide = (id: number, at: Spot) => touch(touches.set(id, at) && 'touchMove')
/** The browser takes a finger that is missing from the list for gone. */
const lift = (id: number) => touch(touches.delete(id) && touches.size ? 'touchMove' : 'touchEnd')
/** From where the finger is to another place. */
async function glide(id: number, to: Spot, steps = 6) {
  const from = touches.get(id)!
  for (let i = 1; i <= steps; i++) {
    await slide(id, {
      x: from.x + ((to.x - from.x) * i) / steps,
      y: from.y + ((to.y - from.y) * i) / steps,
    })
    await wait(30)
  }
}

/** Middle of what a test finds on the screen, in CSS pixels. */
const middleOf = (what: string) =>
  page.evaluate(async name => {
    const { screenOf } = await load('/app/screen.ts')
    const { nameAt } = await load('/app/interface/messages/messages.ts')
    const { touchButtonAt } = await load('/app/interface/touch/touch.ts')
    const { screensOf } = await load('/app/interface/zoom.ts')
    const screen = screenOf({
      width: innerWidth,
      height: innerHeight,
      ratio: 1,
      fingers: FINGERS,
    })
    const { scale, zoom } = screen
    const screens = screensOf(game, screen)
    const found = { left: Infinity, top: Infinity, right: 0, bottom: 0 }
    for (let x = 1; x < innerWidth; x += 3)
      for (let y = 1; y < innerHeight; y += 3) {
        const [right, down] = [x / scale, y / scale]
        const here =
          nameAt(game, screens, right, down) ??
          touchButtonAt(game, screens.large, right / zoom, down / zoom)
        if (here !== name) continue
        found.left = Math.min(found.left, x)
        found.right = Math.max(found.right, x)
        found.top = Math.min(found.top, y)
        found.bottom = Math.max(found.bottom, y)
      }
    const { left, top, right, bottom } = found
    // Of several message tabs the lowest one
    return right
      ? { x: (left + right) / 2, y: name === 'messageTabs' ? bottom - 6 : (top + bottom) / 2 }
      : undefined
  }, what)

async function click(at: Spot | undefined, which: 'left' | 'right' = 'left') {
  if (!at) return report(false, 'nothing to click on', which)
  if (fingers) {
    // Without waiting for the page, which is slow here: a finger that rests is another button
    const all = [put(1, at)]
    if (which === 'right') all.push(put(2, { x: at.x + 40, y: at.y }), lift(2))
    return void (await Promise.all([...all, lift(1)]))
  }
  await mouse.move(at.x, at.y)
  await wait(60)
  await mouse.down({ button: which })
  await wait(40)
  await mouse.up({ button: which })
}
/** Click on somebody until that many are selected: who walks may be gone before the button is up. */
async function select(
  what: string,
  count: number,
  who: () => Promise<Spot | undefined>,
  before = async () => {}
) {
  let now = await state()
  for (let i = 0; i < 6 && now.selected !== count; i++) {
    const spot = await who()
    if (spot) {
      await before()
      await click(spot)
    }
    now = await until(({ selected }) => selected === count, 1.5)
  }
  return step(what, ({ selected, tool }) => selected === count && tool === SELECTED)
}
const photo = (name: string) =>
  page.screenshot({ path: `${FOLDER}/${name}-${size.width}${fingers ? '-touch' : ''}.png` })

/** Middle of the first button of the message box. */
const boxButton = () =>
  page.evaluate(async () => {
    const { screenOf } = await load('/app/screen.ts')
    const { aside } = await load('/app/interface/messages/box.ts')
    const { screensOf } = await load('/app/interface/zoom.ts')
    const window = { width: innerWidth, height: innerHeight, ratio: 1, fingers: FINGERS }
    const { box: screen } = screensOf(game, screenOf(window))
    const { data } = game.rules
    const at = game.rules.address('message_box_places')
    const middle = (i: number) =>
      (data.getInt32(at + i, true) + data.getInt32(at + i + 8, true)) / 2
    return { x: (middle(0) + aside(screen)) * screen.scale, y: middle(4) * screen.scale }
  })

/** Keep what the orders of clicks are about: the id of a thing, or 0 for the ground. */
const listen = () =>
  page.evaluate(first => {
    const orders: number[] = []
    game.mod().hook('set_tribe_command', {
      before({ args: [, command, order] }) {
        if (command === first) orders.push(order! >>> 16)
      },
    })
    Object.assign(globalThis, { orders })
  }, ORDER)
const orders = () => page.evaluate(() => Reflect.get(globalThis, 'orders') as number[])

/** Click until the selected people have the right order. Somebody may walk under the pointer. */
async function send(
  what: string,
  where: () => Promise<Spot | undefined>,
  right: (order: number) => boolean
) {
  const before = (await orders()).length
  let given: number[] = []
  for (let i = 0; i < 3 && !given.some(right); i++) {
    await click(await where())
    for (let waits = 0; waits < 20 && !given.some(right); waits++) {
      await wait(50)
      given = (await orders()).slice(before)
    }
  }
  report(given.some(right), what, given)
}

async function open(mission: number) {
  await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=${mission}&state`)
  await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 60_000 })
  await page.evaluate(async withFingers => {
    Object.assign(globalThis, { load: (path: string) => import(path), FINGERS: withFingers })
    const { screenOf } = await load('/app/screen.ts')
    const window = { width: innerWidth, height: innerHeight, ratio: 1, fingers: withFingers }
    const { panel, scale } = screenOf(window)
    // Buttons for fingers are at the right end
    Object.assign(globalThis, { LAND: [panel + 10, withFingers ? 60 / scale : 0] })
  }, fingers)
  await listen()
  // Boxes and tours at the start
  for (let i = 0; i < 40; i++) {
    const now = await until(({ box, locked }) => box === BOX_OPEN || !locked, 5)
    if (now.box === BOX_OPEN) {
      await click(await boxButton())
      await step('the button of the message box closes it', ({ box }) => box !== BOX_OPEN)
    } else if (now.locked) await (fingers ? click(middle) : keyboard.press('Space'))
    else if (i > 2) break
    await wait(100)
  }
}

const middle = { x: size.width * 0.62, y: size.height / 2 }

/** A place on the screen with nothing but ground, towards the middle. */
const openGround = () =>
  page.evaluate(room => {
    const people: Spot[] = []
    game.each(person => {
      const foot = picture.project(person.x, person.y, person.height)
      if (foot) people.push({ x: foot.x, y: foot.y - 8 })
    }, 1)
    const unit = Math.min(innerWidth / 640, innerHeight / 480)
    const middleX = (innerWidth / unit + LAND[0] - LAND[1]) / 2
    const middleY = innerHeight / unit / 2
    for (let i = 4; i < 200; i++) {
      const [x, y] = [middleX + i * Math.cos(i) * 1.2, middleY + i * Math.sin(i)]
      if (people.some(one => Math.hypot(one.x - x, one.y - y) < room)) continue
      const { ground, person, thing } = picture.pick(x, y)
      if (ground && !person && !thing) return { x: x * unit, y: y * unit }
    }
    return undefined
  }, ROOM)

/**
 * Move the building in hand to the nearest place where it can stand. The first island has few of
 * them, and not in every view.
 */
async function freeGround() {
  const cells = await page.evaluate(
    ([blocked, far]) => {
      const { globals, rules, player } = game
      const entry = rules.address('build_menu_models') + 18 * globals.preview_menu_entry
      const [model, turn] = [rules.data.getInt16(entry, true), rules.bytes[entry + 2]!]
      const found: { x: number; y: number; way: number }[] = []
      for (let i = -far; i <= far; i++) {
        for (let j = -far; j <= far; j++) {
          const x = ((player.camera_x + 512 * i) & 0xfe00) + 256
          const y = ((player.camera_y + 512 * j) & 0xfe00) + 256
          const plan = [0x10000 | y | (x >> 8), model, turn, globals.player_tribe] as const
          globals.session_flags &= ~blocked
          rules.call('apply_plan_to_ground', ...plan, 0)
          if (!(globals.session_flags & blocked)) found.push({ x, y, way: Math.hypot(i, j) })
          rules.call('apply_plan_to_ground', ...plan, 1)
        }
      }
      return found.toSorted((one, other) => one.way - other.way)
    },
    [BLOCKED, 16] as const
  )
  for (const cell of cells) {
    await look(cell)
    const at = await page.evaluate(({ x, y }) => {
      const place = picture.project(x, y, game.rules.call('calc_point_height', x, y))
      const unit = Math.min(innerWidth / 640, innerHeight / 480)
      return place && { x: place.x * unit, y: place.y * unit }
    }, cell)
    if (!at) continue
    if (!fingers) await mouse.move(at.x, at.y)
    if (fingers) await glide(1, { x: at.x, y: at.y + ABOVE_FINGER }, 2)
    // The rules look at the place once the pointer is there
    const { turn } = await state()
    if (!(await until(now => now.turn > turn + 2)).blocked) return at
  }
  return undefined
}

/** Where the braves of the player are. */
const places = () =>
  page.evaluate(brave => {
    const found: Record<string, string> = {}
    game.each(({ id, model, tribe, x, y }) => {
      if (model === brave && tribe === game.globals.player_tribe) found[id] = `${x} ${y}`
    }, 1)
    return found
  }, BRAVE)
const way = (from: State, to: State) => [to.x - from.x, to.y - from.y]

/** Buttons of the control panel. */
const [HUT, BUILDINGS_TAB, SPELLS_TAB, BLAST] = [2, 39, 38, 14]
/** `pointer_tool` */
const NOTHING = 0

async function missionOne() {
  await open(1)
  await keyboard.press('Period')
  await wait(1500)
  await step('the player has the game', now => !now.locked)
  // The last one again, as a script would bring it
  await page.evaluate(() => {
    const { globals, rules } = game
    rules.guarded(() => rules.call('show_script_message_3', globals.message_box_text))
  })
  // It falls down first
  await wait(3000)
  await click(await middleOf('messageTabs'))
  await step('a message is read', ({ box }) => box === BOX_OPEN)
  await photo('message')
  await click(await boxButton())
  await step('and closed', ({ box }) => box === 0)
  const first = await select('click on a brave', 1, async () => (await shown(BRAVE))[0])
  if (!fingers) await keyboard.down('Control')
  let other = 1
  await select(
    'Ctrl and click on another',
    2,
    async () => (await shown(BRAVE))[other++],
    async () => void (fingers && (await click(await middleOf('touch.add'))))
  )
  if (!fingers) await keyboard.up('Control')
  await photo('selected')
  await click(await openGround(), 'right')
  await step('right click lets go', now => now.selected === 0 && now.tool === NOTHING)

  // A box around all that are in the picture, from below, where there is ground
  const braves = await shown(BRAVE)
  const [xs, ys] = [braves.map(({ x }) => x), braves.map(({ y }) => y)]
  const [from, to] = [
    { x: Math.min(...xs) - 40, y: Math.min(Math.max(...ys) + 40, size.height - 5) },
    { x: Math.max(...xs) + 40, y: Math.max(Math.min(...ys) - 40, 5) },
  ]
  if (fingers) {
    await put(1, from)
    await wait(500)
    await glide(1, to)
  } else {
    await mouse.move(from.x, from.y)
    await wait(60)
    await mouse.down()
    await mouse.move(to.x, to.y, { steps: 8 })
  }
  await wait(150)
  await photo('box')
  await (fingers ? lift(1) : mouse.up())
  const boxed = await step('a box around them', now => now.selected > 2)

  const before = await places()
  await send('they are sent there', openGround, order => order === 0)
  await wait(3000)
  const after = await places()
  const moved = Object.keys(before).filter(id => before[id] !== after[id]).length
  report(moved > boxed.selected / 2, 'click on the ground, they walk', { moved })

  await click(await button(BUILDINGS_TAB))
  await until(() => false, 0.6)
  await click(await button(HUT))
  await step('hut in hand', now => now.tool === BUILDING_IN_HAND)
  if (fingers) {
    // From the button straight to the land, and a second finger turns it
    await put(1, middle)
    await glide(1, { x: middle.x + 60, y: middle.y + 30 })
    await wait(300)
    const quarter = await turnOfPlan()
    await Promise.all([put(2, { x: middle.x - 60, y: middle.y }), lift(2)])
    let next = quarter
    for (const end = Date.now() + 10_000; next === quarter && Date.now() < end; await wait(50))
      next = await turnOfPlan()
    report(next === ((quarter + 1) & 3), 'another finger turns it', [quarter, next])
  }
  const spot = await freeGround()
  await photo('hut')
  await (fingers ? lift(1) : click(spot))
  const placed = await step(
    'hut placed',
    now => now.plans === first.plans + 1 && now.tool === SELECTED
  )
  // People still are selected: they build it
  await send(
    'they are sent to the plan',
    async () => spot,
    order => order > 0
  )
  await keyboard.down('Shift')
  for (let i = 0; i < 4; i++) await keyboard.press('Equal')
  await keyboard.up('Shift')
  await step('hut built', now => now.buildings > placed.buildings && now.plans === first.plans, 100)
  await photo('built')
  await keyboard.down('Shift')
  for (let i = 0; i < 4; i++) await keyboard.press('Minus')
  await keyboard.up('Shift')

  await click(await openGround(), 'right')
  await click(await button(SPELLS_TAB))
  await wait(600)
  await click(await button(BLAST))
  await step('Blast in hand', now => now.tool === SPELL_IN_HAND)
  await keyboard.press('Period')
  await wait(1200)
  const [she] = await shown(SHAMAN, false)
  await click(she && { x: she.x + 60, y: she.y + 20 })
  await step('Blast cast', now => now.spells > 0)
  await photo('blast')
  await step('nothing in hand', now => now.tool === NOTHING)

  await rest()
  const start = await state()
  await keyboard.down('KeyW')
  await step('W moves', now => way(start, now).some(Boolean))
  await keyboard.up('KeyW')
  await keyboard.down('KeyE')
  await step('E turns', now => now.angle !== start.angle)
  await keyboard.up('KeyE')
  await rest()
  const now = await state()
  if (fingers) return lookAround(now)
  await mouse.move(size.width / 2, size.height / 3)
  await mouse.down({ button: 'middle' })
  await mouse.move(size.width / 2 + 60, size.height / 3 + 20, { steps: 6 })
  await mouse.up({ button: 'middle' })
  await step('the middle button moves', then => way(now, then).some(Boolean))
  await keyboard.press('Escape')
  await step('Esc opens the menu', ({ menu }) => menu)
}

/** Quarter turns of the building in hand. */
const turnOfPlan = () =>
  page.evaluate(() => {
    const { globals, rules } = game
    return rules.bytes[rules.address('build_menu_models') + 18 * globals.preview_menu_entry + 2]!
  })
const ground = (at: Spot) =>
  page.evaluate(({ x, y }) => {
    const unit = Math.min(innerWidth / 640, innerHeight / 480)
    return picture.pick(x / unit, y / unit).ground
  }, at)

/** The short way around the world. */
const short = (one: number, other: number) => ((one - other) << 16) >> 16

/** What only fingers do. */
async function lookAround(before: State) {
  const { x, y } = middle
  // Once it has moved this far it holds the land
  const from = { x: x + 12, y: y + 6 }
  const held = await ground(from)
  await Promise.all([put(1, middle), slide(1, from)])
  await glide(1, { x: x + 80, y: y + 40 }, 10)
  await wait(200)
  const there = await ground({ x: x + 80, y: y + 40 })
  const missed = Math.hypot(short(held!.x, there!.x), short(held!.y, there!.y))
  // Its height counts, and between there may be a hill
  report(missed < 512, 'the land stays under the finger', { held, there, missed })
  await lift(1)
  await step('one finger moves the land', now => way(before, now).some(Boolean))

  await rest()
  const straight = await state()
  await Promise.all([put(1, { x: x - 60, y }), put(2, { x: x + 60, y })])
  await glide(2, { x: x + 50, y: y + 60 }, 10)
  await lift(2)
  await lift(1)
  await step('two fingers turn the view', now => now.angle !== straight.angle)
  await photo('turned')
  for (const [what, apart, to, view] of [
    ['apart: nearer', 30, 75, 3],
    ['together: normal', 75, 35, 0],
    ['together: high', 75, 35, 2],
    ['together: world view', 90, 20, 4],
    ['apart: back to the land', 30, 80, 2],
  ] as const) {
    await rest()
    await Promise.all([put(1, { x: x - apart, y }), put(2, { x: x + apart, y })])
    for (let i = 1; i <= 10; i++) {
      const away = apart + ((to - apart) * i) / 10
      touches.set(1, { x: x - away, y })
      await slide(2, { x: x + away, y })
      await wait(30)
    }
    await wait(100)
    await lift(2)
    await lift(1)
    await step(`two fingers ${what}`, now => now.view === view)
    await photo(`view-${view}`)
  }
  await rest()
  await click(await middleOf('touch.menu'))
  await step('a button opens the menu', ({ menu }) => menu)
  await photo('menu')
}

/** Ids of the player's own objects of a kind. */
const own = (kind: number, model: number) =>
  page.evaluate(
    ([wanted, which]) => {
      const ids: number[] = []
      game.each(object => {
        if (object.model === which && object.tribe === game.globals.player_tribe)
          ids.push(object.id)
      }, wanted)
      return ids
    },
    [kind, model] as const
  )
/** The camera to a place on the map, once nothing else moves it, and until it rests there. */
async function look(place: Spot) {
  await rest()
  await page.evaluate(({ x, y }) => {
    const { player } = game
    player.camera_x = x
    player.camera_y = y
  }, place)
  await rest()
}
const spotOf = (id: number) =>
  page.evaluate(number => {
    const { x, y } = game.object(number)!
    return { x, y }
  }, id)
/** Wait until the camera stands still. */
async function rest() {
  let before = await state()
  for (let i = 0, still = 0; i < 60 && still < 3; i++) {
    await wait(150)
    const now = await state()
    const moves = way(before, now).some(Boolean) || now.angle !== before.angle || now.locked
    still = moves ? 0 : still + 1
    before = now
  }
}

/** A place where the picture shows this thing, in CSS pixels. */
const placeOf = (thing: number) =>
  page.evaluate(id => {
    const scale = Math.min(innerWidth / 640, innerHeight / 480)
    for (let y = 5; y < innerHeight / scale; y += 6) {
      for (let x = LAND[0]; x < innerWidth / scale - LAND[1]; x += 6) {
        if (picture.pick(x, y).thing === id) return { x: x * scale, y: y * scale }
      }
    }
    return undefined
  }, thing)

/** A mission in which the player has a camp and braves from the start. */
async function training() {
  await open(10)
  const [camp] = await own(BUILDING, FIREWARRIOR_CAMP)
  const before = (await own(PERSON, FIREWARRIOR)).length
  // Hills and houses hide some of them
  const braves = await own(PERSON, BRAVE)
  await select('a brave selected', 1, async () => {
    const id = braves.pop()!
    await look(await spotOf(id))
    return (await shown(BRAVE)).find(one => one.id === id)
  })
  await look(await spotOf(camp!))
  await photo('camp')
  await send(
    'he is sent to the camp',
    () => placeOf(camp!),
    order => order === camp
  )
  let now = before
  for (const end = Date.now() + TRAINS; now === before && Date.now() < end;) {
    await wait(200)
    now = (await own(PERSON, FIREWARRIOR)).length
  }
  report(now > before, 'a brave is trained', { before, now })
  await photo('trained')
}

await missionOne()
await training()
await browser.close()
console.log(bad ? `${bad} steps went wrong` : 'every step went right')
process.exitCode = bad ? 1 : 0
