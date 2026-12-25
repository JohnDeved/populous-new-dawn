/**
 * Plays in the page with the mouse and the keyboard of a real browser, and says after each step what
 * has changed in the game.
 *
 *     node judge/page-hands.ts [width height]
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/hands/.
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import type { Game } from '../game/game.ts'
import type { Picture } from '../app/parts.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const picture: Picture

const [width, height] = process.argv.slice(2, 4).map(Number)
const size = { width: width || 640, height: height || 480 }
const FOLDER = 'work/hands'
const [PERSON, BUILDING, PLAN, SPELL] = [1, 2, 9, 11]
const [BRAVE, FIREWARRIOR, SHAMAN, FIREWARRIOR_CAMP] = [2, 6, 7, 8]
const BOX_OPEN = 2
/** `set_tribe_command`: an order to all who are selected. */
const ORDER = 0x57
/** Milliseconds until a brave has walked to the camp and is trained. */
const TRAINS = 60_000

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
const page = await browser.newPage({ viewport: size })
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
    ([person, building, plan, spell]) => {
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
        locked: (globals.level_flags_1 & 0x10000000) !== 0,
        paused: (globals.session_flags & 2) !== 0,
        blocked: (globals.session_flags & 0x200000) !== 0,
        x: player.camera_x,
        y: player.camera_y,
        angle: player.camera_angle,
      }
    },
    [PERSON, BUILDING, PLAN, SPELL] as const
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
        if (x < 110 || y < 5 || (alone && picture.pick(x, y).person !== person.id)) return
        found.push({ id: person.id, x: x * unit, y: y * unit })
      }, 1)
      return found
    },
    [model, free] as const
  )

/** Middle of a button of the control panel, by its id. */
const button = (id: number) =>
  page.evaluate(number => {
    const { rules } = game
    const address = rules.call('find_button', number)
    if (!address) return undefined
    const { click_place, size: extent } = game.view('button', address)
    const unit = Math.min(innerWidth / 640, innerHeight / 480)
    const read = (place: number) => rules.data.getInt32(place, true)
    const along = (i: number, whole: number) =>
      ((read(click_place + 4 * i) + read(extent + 4 * i) / 2) * whole * unit) / 65536
    return { x: along(0, 640), y: along(1, 480) }
  }, id)

async function click(at: Spot | undefined, which: 'left' | 'right' = 'left') {
  if (!at) return report(false, 'nothing to click on', which)
  await mouse.move(at.x, at.y)
  await wait(60)
  await mouse.down({ button: which })
  await wait(40)
  await mouse.up({ button: which })
}
/** Click on somebody until that many are selected: who walks may be gone before the button is up. */
async function select(what: string, count: number, who: () => Promise<Spot | undefined>) {
  let now = await state()
  for (let i = 0; i < 6 && now.selected !== count; i++) {
    const spot = await who()
    if (spot) await click(spot)
    now = await until(({ selected }) => selected === count, 1.5)
  }
  return step(what, ({ selected, tool }) => selected === count && tool === SELECTED)
}
const photo = (name: string) => page.screenshot({ path: `${FOLDER}/${name}-${size.width}.png` })

/** Middle of the first button of the message box. */
const boxButton = () =>
  page.evaluate(() => {
    const { data } = game.rules
    const at = game.rules.address('message_box_places')
    const middle = (i: number) =>
      (data.getInt32(at + i, true) + data.getInt32(at + i + 8, true)) / 2
    const unit = Math.min(innerWidth / 640, innerHeight / 480)
    const aside = (innerWidth / unit - 640) / 2
    return { x: (middle(0) + aside) * unit, y: middle(4) * unit }
  })

async function open(mission: number) {
  await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=${mission}&state`)
  await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 60_000 })
  // Boxes and tours at the start
  for (let i = 0; i < 40; i++) {
    const now = await until(({ box, locked }) => box === BOX_OPEN || !locked, 5)
    if (now.box === BOX_OPEN) {
      await click(await boxButton())
      await step('the button of the message box closes it', ({ box }) => box !== BOX_OPEN)
    } else if (now.locked) await keyboard.press('Space')
    else if (i > 2) break
    await wait(100)
  }
}

/** A place on the screen with nothing but ground, towards the middle. */
const openGround = () =>
  page.evaluate(() => {
    const unit = Math.min(innerWidth / 640, innerHeight / 480)
    const [middleX, middleY] = [innerWidth / unit / 2 + 50, innerHeight / unit / 2]
    for (let i = 4; i < 200; i++) {
      const [x, y] = [middleX + i * Math.cos(i) * 1.2, middleY + i * Math.sin(i)]
      const { ground, person, thing } = picture.pick(x, y)
      if (ground && !person && !thing) return { x: x * unit, y: y * unit }
    }
    return undefined
  })

/** Move what is in hand over the ground around the camera until it can stand there. */
async function freeGround() {
  for (let i = 8; i < 400; i++) {
    const at = await page.evaluate(number => {
      const { camera_x, camera_y } = game.player
      const far = 512 * Math.sqrt(number) * 0.8
      const [x, y] = [
        camera_x + far * Math.cos(2.4 * number),
        camera_y + far * Math.sin(2.4 * number),
      ]
      const place = picture.project(x, y, game.rules.call('calc_point_height', x, y))
      const unit = Math.min(innerWidth / 640, innerHeight / 480)
      if (!place || place.x < 110 || !picture.pick(place.x, place.y).ground) return undefined
      return { x: place.x * unit, y: place.y * unit }
    }, i)
    if (!at) continue
    await mouse.move(at.x, at.y)
    await wait(150)
    if (!(await state()).blocked) return at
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
const [NOTHING, HUT_IN_HAND, SELECTED, SPELL_IN_HAND] = [0, 7, 12, 13]

async function missionOne() {
  await open(1)
  await keyboard.press('Period')
  await wait(1500)
  await step('the player has the game', now => !now.locked)
  const first = await select('click on a brave', 1, async () => (await shown(BRAVE))[0])
  await keyboard.down('Control')
  let other = 1
  await select('Ctrl and click on another', 2, async () => (await shown(BRAVE))[other++])
  await keyboard.up('Control')
  await photo('selected')
  await click(await openGround(), 'right')
  await step('right click lets go', now => now.selected === 0 && now.tool === NOTHING)

  // A box around all that are in the picture, from below, where there is ground
  const braves = await shown(BRAVE)
  const [xs, ys] = [braves.map(({ x }) => x), braves.map(({ y }) => y)]
  await mouse.move(Math.min(...xs) - 40, Math.max(...ys) + 40)
  await wait(60)
  await mouse.down()
  await mouse.move(Math.max(...xs) + 40, Math.min(...ys) - 40, { steps: 8 })
  await wait(150)
  await photo('box')
  await mouse.up()
  const boxed = await step('a box around them', now => now.selected > 2)

  const before = await places()
  const goal = await openGround()
  await click(goal)
  await wait(3000)
  const after = await places()
  const moved = Object.keys(before).filter(id => before[id] !== after[id]).length
  report(moved > boxed.selected / 2, 'click on the ground, they walk', { moved })

  await click(await button(BUILDINGS_TAB))
  await until(() => false, 0.6)
  await click(await button(HUT))
  await step('hut in hand', now => now.tool === HUT_IN_HAND)
  const spot = await freeGround()
  await photo('hut')
  await click(spot)
  const placed = await step(
    'hut placed',
    now => now.plans === first.plans + 1 && now.tool === SELECTED
  )
  // People still are selected: they build it
  await click(spot)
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

  let now = await state()
  await keyboard.down('KeyW')
  await wait(700)
  await keyboard.up('KeyW')
  await wait(500)
  let then = await state()
  report(then.x !== now.x || then.y !== now.y, 'W moves', way(now, then))
  now = then
  await keyboard.down('KeyE')
  await wait(500)
  await keyboard.up('KeyE')
  await wait(300)
  then = await state()
  report(then.angle !== now.angle, 'E turns', [now.angle, then.angle])
  now = then
  await mouse.move(size.width / 2, size.height / 3)
  await mouse.down({ button: 'middle' })
  await mouse.move(size.width / 2 + 60, size.height / 3 + 20, { steps: 6 })
  await mouse.up({ button: 'middle' })
  await wait(300)
  then = await state()
  report(then.x !== now.x || then.y !== now.y, 'the middle button moves', way(now, then))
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
/** The camera to an object, once nothing else moves it, and until it rests there. */
async function look(id: number) {
  await rest()
  await page.evaluate(number => {
    const { player } = game
    const { x, y } = game.object(number)!
    player.camera_x = x
    player.camera_y = y
  }, id)
  await rest()
}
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
      for (let x = 110; x < innerWidth / scale; x += 6) {
        if (picture.pick(x, y).thing === id) return { x: x * scale, y: y * scale }
      }
    }
    return undefined
  }, thing)
/** The orders that clicks give, from now on. */
const listen = () =>
  page.evaluate(first => {
    const orders: number[] = []
    game.mod().hook('set_tribe_command', {
      before({ args: [, command, order] }) {
        // The upper half is the thing that the order is about
        if (command === first) orders.push(order! >>> 16)
      },
    })
    Object.assign(globalThis, { orders })
  }, ORDER)
const orders = () => page.evaluate(() => Reflect.get(globalThis, 'orders') as number[])

/** A mission in which the player has a camp and braves from the start. */
async function training() {
  await open(10)
  const [camp] = await own(BUILDING, FIREWARRIOR_CAMP)
  const before = (await own(PERSON, FIREWARRIOR)).length
  // Hills and houses hide some of them
  const braves = await own(PERSON, BRAVE)
  await select('a brave selected', 1, async () => {
    const id = braves.pop()!
    await look(id)
    return (await shown(BRAVE)).find(one => one.id === id)
  })
  await look(camp!)
  await photo('camp')
  await listen()
  // Somebody may walk through the picture just then
  let given: number[] = []
  for (let i = 0; i < 3 && given.at(-1) !== camp; i++) {
    await click(await placeOf(camp!))
    await wait(300)
    given = await orders()
  }
  report(given.at(-1) === camp, 'he is sent to the camp', { given, camp })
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
