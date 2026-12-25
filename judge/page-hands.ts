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
const [PERSON, BUILDING, PLAN] = [1, 2, 9]
const [BRAVE, FIREWARRIOR, SHAMAN, FIREWARRIOR_CAMP] = [2, 6, 7, 8]
const BOX_OPEN = 2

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
    ([person, building, plan]) => {
      const own = { people: 0, buildings: 0, plans: 0 }
      game.each(({ class: kind, tribe }) => {
        if (tribe !== game.globals.player_tribe) return
        if (kind === person) own.people++
        if (kind === building) own.buildings++
        if (kind === plan) own.plans++
      })
      const { globals, player } = game
      return {
        ...own,
        turn: game.state.turn,
        tool: globals.pointer_tool,
        selected: player.selected_count,
        box: globals.message_box_state,
        locked: (globals.level_flags_1 & 0x10000000) !== 0,
        blocked: (globals.session_flags & 0x200000) !== 0,
        x: player.camera_x,
        y: player.camera_y,
        angle: player.camera_angle,
      }
    },
    [PERSON, BUILDING, PLAN] as const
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
  return now
}

/** Own people of a kind who can be clicked on, and where, in CSS pixels. */
const shown = (model: number) =>
  page.evaluate(wanted => {
    const found: { id: number; x: number; y: number }[] = []
    game.each(person => {
      if (person.model !== wanted || person.tribe !== game.globals.player_tribe) return
      const foot = picture.project(person.x, person.y, person.height)
      if (!foot) return
      const { x } = foot
      const y = foot.y - 8
      const unit = Math.min(innerWidth / 640, innerHeight / 480)
      if (x < 110 || y < 5 || picture.pick(x, y).person !== person.id) return
      found.push({ id: person.id, x: x * unit, y: y * unit })
    }, 1)
    return found
  }, model)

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

async function click(at: { x: number; y: number } | undefined, which: 'left' | 'right' = 'left') {
  if (!at) return report(false, 'nothing to click on', which)
  await mouse.move(at.x, at.y)
  await wait(60)
  await mouse.down({ button: which })
  await wait(40)
  await mouse.up({ button: which })
}
const photo = (name: string) => page.screenshot({ path: `${FOLDER}/${name}-${size.width}.png` })

async function open(mission: number) {
  await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=${mission}&state`)
  await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 60_000 })
  // Boxes and tours at the start
  for (let i = 0; i < 40; i++) {
    const now = await until(({ box, locked }) => box === BOX_OPEN || !locked, 5)
    if (now.box === BOX_OPEN) await keyboard.press('Enter')
    else if (now.locked) await keyboard.press('Space')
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

/** Move what is in hand until it can stand there. */
async function freeGround() {
  const unit = Math.min(size.width / 640, size.height / 480)
  for (let i = 1; i < 300; i++) {
    const x = size.width / 2 + unit * (50 + i * 0.8 * Math.cos(i / 2))
    const y = size.height / 2 + unit * i * 0.6 * Math.sin(i / 2)
    if (y < 10 || y > size.height - 10 || x > size.width - 10 || x < 110 * unit) continue
    await mouse.move(x, y)
    await wait(120)
    if (!(await state()).blocked) return { x, y }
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
  let braves = await shown(BRAVE)
  await click(braves[0])
  const first = await step('click on a brave', now => now.selected === 1 && now.tool === SELECTED)
  braves = await shown(BRAVE)
  const other = braves.find(({ id }) => id !== braves[0]!.id)
  await keyboard.down('Control')
  await click(other)
  await keyboard.up('Control')
  await step('Ctrl and click on another', now => now.selected === 2)
  await photo('selected')
  await click(await openGround(), 'right')
  await step('right click lets go', now => now.selected === 0 && now.tool === NOTHING)

  // A box around all that are in the picture
  braves = await shown(BRAVE)
  const [xs, ys] = [braves.map(({ x }) => x), braves.map(({ y }) => y)]
  await mouse.move(Math.min(...xs) - 40, Math.min(...ys) - 40)
  await wait(60)
  await mouse.down()
  await mouse.move(Math.max(...xs) + 40, Math.max(...ys) + 40, { steps: 8 })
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
  await keyboard.press('Space')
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
  const [she] = await shown(SHAMAN)
  const cast = page.evaluate(
    () =>
      new Promise<number[]>(tell => {
        const spells: number[] = []
        game.each(({ id }) => void spells.push(id), 11)
        const known = new Set(spells)
        const found: number[] = []
        const look = setInterval(() => {
          game.each(({ id, model }) => {
            if (!known.has(id)) found.push(model)
            known.add(id)
          }, 11)
        }, 30)
        setTimeout(() => (clearInterval(look), tell(found)), 4000)
      })
  )
  await click(she && { x: she.x + 60, y: she.y + 20 })
  report((await cast).length > 0, 'Blast cast, spells in the world', await cast)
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

const firewarriors = () =>
  page.evaluate(model => {
    let count = 0
    game.each(person => {
      if (person.model === model && person.tribe === game.globals.player_tribe) count++
    }, 1)
    return count
  }, FIREWARRIOR)

/** A mission in which the player has a camp and braves from the start. */
async function training() {
  await open(10)
  // The camera to the camp, as the map does it
  const camp = await page.evaluate(model => {
    let id = 0
    game.each(building => {
      if (building.model === model && building.tribe === game.globals.player_tribe)
        ({ id } = building)
    }, 2)
    const { x, y } = game.object(id)!
    const { player } = game
    player.camera_x = x
    player.camera_y = y
    return id
  }, FIREWARRIOR_CAMP)
  await wait(500)
  const before = await firewarriors()
  // All braves: Shift and a click on their button
  await keyboard.press('PageUp')
  await wait(600)
  const unit = Math.min(size.width / 640, size.height / 480)
  await keyboard.down('Shift')
  await click({ x: 7 * unit, y: 225 * unit })
  await keyboard.up('Shift')
  await step('braves selected on the panel', now => now.selected > 0)
  const door = await page.evaluate(id => {
    const scale = Math.min(innerWidth / 640, innerHeight / 480)
    for (let y = 5; y < innerHeight / scale; y += 6) {
      for (let x = 110; x < innerWidth / scale; x += 6) {
        if (picture.pick(x, y).thing === id) return { x: x * scale, y: y * scale }
      }
    }
    return undefined
  }, camp)
  await photo('camp')
  await click(door)
  let now = before
  for (let i = 0; i < 600 && now === before; i++) {
    await wait(200)
    now = await firewarriors()
  }
  report(now > before, 'a brave is trained', { before, now })
  await photo('trained')
}

await missionOne()
await training()
await browser.close()
console.log(bad ? `${bad} steps went wrong` : 'every step went right')
process.exitCode = bad ? 1 : 0
