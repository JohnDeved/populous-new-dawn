/**
 * Goes through all screens of the page with nothing but the fingers of a real browser: title page,
 * menus, options, star map, a saved game with a name from the keyboard on the glass, a mission with
 * message box, encyclopaedia, statistics and menu, its end, and back to the main menu.
 *
 *     node tests/page/fingers-page.ts [width height [ratio]] [--pen]
 *
 * With --pen all touches say that they come from a pen, as on a tablet.
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/fingers/.
 */
import { mkdirSync } from 'node:fs'
import type { Flow } from '../../app/flow.ts'
import type { Interface, Saves, Windows } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import {
  BOX_OPEN,
  CREDITS,
  ENCYCLOPAEDIA,
  FIRST_TIME,
  GAME_MENU,
  HAS_WON,
  LOAD_MENU,
  LOCKED,
  MAIN_MENU,
  MENU_OPEN,
  MENUS,
  OPTIONS,
  PLAYING,
  QUIT_GAME,
  RUNS,
  STAR_MAP,
  STAR_MAP_MENU,
  STATISTICS_OPEN,
  WON,
} from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const interfaces: Interface
declare const saves: Saves
declare const windows: Windows

const [width = 757, height = 248, ratio = 3] = process.argv.slice(2).map(Number).filter(Boolean)
const FOLDER = 'work/fingers'
/** The menu Save Game. */
const SAVE = 14
/** The button with the question mark on the control panel. */
const HELP = 'panel.help'
/** `pointer_tool` with the question mark. */
const ASKS = 0x11
const NAME = 'Island 7'

mkdirSync(FOLDER, { recursive: true })
const browser = await openBrowser()
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: ratio,
  hasTouch: true,
  isMobile: true,
})
if (process.argv.includes('--pen'))
  await context.addInitScript(() =>
    Object.defineProperty(PointerEvent.prototype, 'pointerType', { get: () => 'pen' })
  )
const page = await context.newPage()
let bad = 0
function report(good: boolean, what: string, value: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '     ' : 'WRONG'} ${what} ${JSON.stringify(value)}`)
}
page.on('pageerror', error => report(false, 'error', error.message))
page.on('console', message => message.type() === 'error' && report(false, message.text()))
const wait = (milliseconds: number) => page.waitForTimeout(milliseconds)
const photo = (name: string) =>
  page.screenshot({ path: `${FOLDER}/${width}x${height}-${name}.png` })

const tools = await context.newCDPSession(page)
interface Spot {
  x: number
  y: number
  id?: number
}
const touch = (what: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: Spot[]) =>
  tools.send('Input.dispatchTouchEvent', { type: what, touchPoints })
/** Without waiting for the page, which is slow here: a finger that rests is another button. */
const tap = async (at: Spot) =>
  void (await Promise.all([touch('touchStart', at), touch('touchEnd')]))
async function rest(at: Spot) {
  await touch('touchStart', at)
  await wait(700)
  await touch('touchEnd')
}
async function threeFingers({ x, y }: Spot) {
  const fingers = [0, 40, 80].map((more, id) => ({ x: x + more, y, id }))
  await Promise.all([touch('touchStart', ...fingers), touch('touchEnd')])
  await wait(400)
}
async function drag(from: Spot, to: Spot, steps = 6) {
  await touch('touchStart', from)
  for (let i = 1; i <= steps; i++)
    await touch('touchMove', {
      x: from.x + ((to.x - from.x) * i) / steps,
      y: from.y + ((to.y - from.y) * i) / steps,
    })
  await touch('touchEnd')
}

/** What is asked of a place: the row of a menu, the button of the encyclopaedia, or an element. */
interface Wanted {
  /** The words of a row, or how they begin. */
  row?: string
  entry?: number
  button?: number
  topic?: boolean
  /** Of an element, and whether a click there has to do something. */
  name?: string
  click?: boolean
  /** The button at the right end of the star map. */
  start?: boolean
}
/** The middle of what is wanted, in CSS pixels, as the page itself finds it. */
const find = (wanted: Wanted) =>
  page.evaluate(({ row: words, entry, button, topic, name, click, start }) => {
    const { rows, row_count } = game.list('menus', 'menu')[game.globals.menu]!
    const texts = Array.from({ length: row_count }, (_, i) => {
      const { kind, item } = game.view('menu_row', rows + 8 * i)
      if (![4, 5].includes(kind)) return ''
      return game.text(game.view('menu_button', item).text)
    })
    const unit = 1 / Math.min(innerWidth / 640, innerHeight / 480)
    const box = { left: Infinity, top: Infinity, right: 0, bottom: 0 }
    for (let x = 3; x < innerWidth; x += 6)
      for (let y = 3; y < innerHeight; y += 6) {
        const at = interfaces.at(x * unit, y * unit)
        const does = !(click ?? start) || interfaces.near(x * unit, y * unit, 0) !== undefined
        if (!does) continue
        const under = name ? {} : interfaces.under(x * unit, y * unit)
        const is = name
          ? at === name
          : !at?.startsWith('touch.') &&
            (words === undefined || (under.row !== undefined && texts[under.row] === words)) &&
            (entry === undefined || under.entryOfList === entry) &&
            (button === undefined || under.button === button) &&
            (!topic || under.link?.contents)
        if (!is) continue
        // It ends there, and begins after the last level
        if (start && x > box.right + 6)
          Object.assign(box, { left: Infinity, top: Infinity, bottom: 0 })
        // The first link will do
        if (topic) return { x, y }
        box.left = Math.min(box.left, x)
        box.right = Math.max(box.right, x)
        box.top = Math.min(box.top, y)
        box.bottom = Math.max(box.bottom, y)
      }
    return box.right ? { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 } : undefined
  }, wanted)

/** The page moves until it is there, down and then up. */
async function reach(wanted: Wanted): Promise<Spot | undefined> {
  const [x, low, high] = [width / 2, height * 0.8, height * 0.25]
  for (const [from, to] of [
    [low, high],
    [high, low],
  ] as const)
    for (let i = 0; i < 6; i++) {
      const at = await find(wanted)
      if (at) return at
      await drag({ x, y: from }, { x, y: to })
      await wait(200)
    }
  return undefined
}
async function press(what: string, wanted: Wanted) {
  const at = await reach(wanted)
  if (!at) {
    await photo('missing')
    return report(false, `${what} is not to be found`, wanted)
  }
  await tap(at)
  await wait(150)
}

const state = () =>
  page.evaluate(book => {
    const { globals } = game
    const { interface_state, interface_state_3, menu, level_flags_1, session_flags } = globals
    return {
      ready: flow.ready,
      screen: interface_state,
      phase: interface_state_3,
      menu,
      flags: level_flags_1 >>> 0,
      session: session_flags >>> 0,
      box: globals.message_box_state,
      onStarMap: globals.star_map_flags,
      book: game.engine.call('window_is_open', book),
      typed: globals.typed_text !== 0,
      turn: game.state.turn,
      tool: globals.pointer_tool,
    }
  }, ENCYCLOPAEDIA)
type State = Awaited<ReturnType<typeof state>>
/** Until the page says so. `meanwhile` happens again and again. */
async function until(
  what: string,
  right: (now: State) => boolean,
  meanwhile?: (now: State) => Promise<void>
) {
  let now: State | undefined
  for (const end = Date.now() + 90_000; Date.now() < end;) {
    now = (await page.evaluate(() => 'flow' in globalThis && !flow.loads && 'drawn' in globalThis))
      ? await state()
      : undefined
    if (now && right(now)) return report(true, what)
    // A tap ends a film
    if (
      await page.evaluate(() =>
        Boolean(document.querySelector('body > div[style*="z-index: 100"]'))
      )
    )
      await tap(corner)
    else if (now) await meanwhile?.(now)
    await wait(200)
  }
  report(false, what, now)
  await photo('late')
  throw new Error(what)
}
const isMenu = (number: number) => (now: State) =>
  now.ready && now.phase === RUNS && now.screen === MENUS && now.menu === number
const isOver = (number: number) => (now: State) =>
  now.screen === PLAYING && (now.flags & MENU_OPEN) !== 0 && now.menu === number
/** The same without a report. The machine may be busy. */
async function soon(right: () => Promise<boolean>): Promise<boolean> {
  for (const end = Date.now() + 5000; Date.now() < end; await wait(100))
    if (await right()) return true
  return false
}
/** A place that means nothing, and ends films and the title page. */
const corner = { x: 4, y: height - 4 }
const middle = { x: width * 0.7, y: height * 0.55 }

/** The unseen field takes the letters, as with the keyboard on the glass. */
async function type(name: string, prefix: string, entry: number) {
  await until(`${prefix}: a name can be typed`, now => now.typed)
  const isField = () => page.evaluate(() => document.activeElement?.tagName === 'INPUT')
  report(await soon(isField), `${prefix}: the keyboard on the glass is asked for`)
  // The keyboard covers the lower part of a window that is not high
  const next = await find({ entry: entry + 1 })
  report(
    !!next && next.y < height * (width > height ? 0.35 : 0.6),
    `${prefix}: it can be seen`,
    next
  )
  await photo(`${prefix}-typing`)
  await tools.send('Input.insertText', { text: name })
  await wait(200)
  await page.keyboard.press('Enter')
  await until(`${prefix}: the name is there`, now => !now.typed)
}

await page.goto(process.env.PAGE ?? 'http://localhost:5173/')
await until('the title page', isMenu(20))
await photo('title')
await tap(corner)
await until('the main menu', isMenu(MAIN_MENU))
await photo('main')

await press('Options', { row: 'Options' })
await until('the options', isMenu(OPTIONS))
/** Our own window with the settings, see tests/page/settings.ts for all of it. */
const inWindow = (words: string) =>
  page.evaluate(text => {
    const all = [...document.querySelectorAll('.pop-window button, .pop-heading')]
    const box = all.find(({ textContent }) => textContent === text)?.getBoundingClientRect()
    return box && { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }, words)
await page.waitForSelector('.pop-window')
for (const [tab, first] of [
  ['Sound', 'Music'],
  ['Graphics', 'Screen'],
  ['Game', 'Followers'],
] as const) {
  await tap((await inWindow(tab))!)
  await wait(400)
  report((await inWindow(first)) !== undefined, `${tab} of the options`)
  await photo(`options-${tab}`)
}
await tap((await inWindow('Back'))!)
await until('the main menu again', isMenu(MAIN_MENU))
// A mouse makes the page small again, and that is how it stays until the next finger has gone
await page.mouse.move(4, 4)
await wait(1000)
const credits = await reach({ row: 'Credits' })
await touch('touchStart', credits!)
await wait(1000)
await touch('touchEnd')
await until('the credits', now => now.screen === CREDITS && now.phase === RUNS)
await wait(1500)
await photo('credits')
await tap(middle)
await until('the main menu after them', isMenu(MAIN_MENU))

await press('New Game', { row: 'New Game' })
await until('the question about the tutorial', isMenu(FIRST_TIME))
await photo('question')
await press('No', { row: 'No' })
await until('the star map', now => now.ready && now.screen === STAR_MAP && now.phase === RUNS)
await wait(1500)
await photo('star-map')

/** The star map keeps its first world. Its menu saves the campaign. */
await press('the button of the menu', { name: 'touch.menu' })
await until('the menu over the star map', now => (now.onStarMap & STAR_MAP_MENU) !== 0)
await photo('star-map-menu')
await save('star map', NAME)
await press('Continue', { row: 'Continue Game' })
await until('the star map again', now => (now.onStarMap & STAR_MAP_MENU) === 0)
await press('the start button', { start: true })
await until('the mission', now => now.ready && now.screen === PLAYING && now.phase === RUNS)

/** Boxes and tours at the start: a tap goes on. */
let boxes = 0
/** Between the flight and the first box there is a turn without both. */
const isFree = (now: State) => boxes > 0 && !now.box && !(now.flags & LOCKED)
const goOn = async (now: State) => {
  if (now.box !== BOX_OPEN) return tap(middle)
  await wait(300)
  if (!boxes++) await photo('box')
  const button = await find({ name: 'messageBox', click: true })
  if (button) await tap(button)
}
await until('a message is read, and the player has the game', isFree, async now => {
  if (now.box || now.flags & LOCKED) await goOn(now)
})
await photo('mission')

await threeFingers(middle)
/** The middle of a button of the page, by its words. */
const buttonOf = async (words: string) => {
  const box = await page.getByRole('button', { name: words, exact: true }).boundingBox()
  if (!box) throw new Error(`There is no button ${words}`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
const isShown = () => page.evaluate(() => document.querySelector('.box') !== null)
report(await soon(isShown), 'three fingers show the performance display')
const [less, more] = width < 640 ? ['More', 'Less'] : ['Less', 'More']
await tap(await buttonOf(less!))
await photo('performance')
await tap(await buttonOf(more!))
await tap(await buttonOf('Close'))
report(await soon(async () => !(await isShown())), 'its buttons take fingers')

await page.evaluate(async () => {
  const { createElement } = await windows.react()
  const style = { position: 'absolute', right: 80, top: 60, width: 200, height: 100 } as const
  const place = { style: { ...style, overflow: 'auto', background: '#123' }, id: 'mine' }
  Object.assign(globalThis, { pressed: 0 })
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- all of this runs in the page
  const count = () => Reflect.set(globalThis, 'pressed', Reflect.get(globalThis, 'pressed') + 1)
  const remove = windows.add('mine', () =>
    createElement(
      'div',
      place,
      createElement('button', { onClick: count }, 'Mine'),
      createElement('div', { style: { height: 400 } })
    )
  )
  Object.assign(globalThis, { remove })
})
await page.waitForSelector('#mine')
const mine = await buttonOf('Mine')
const { tool: before } = await state()
await tap(mine)
await wait(300)
await drag({ x: mine.x + 60, y: mine.y + 50 }, { x: mine.x + 60, y: mine.y + 5 })
await wait(300)
const [pressed, moved, tool] = await page.evaluate(() => [
  Reflect.get(globalThis, 'pressed') as number,
  document.getElementById('mine')!.scrollTop,
  game.globals.pointer_tool,
])
report(pressed === 1 && moved! > 10 && tool === before, 'a new window takes fingers', [
  pressed,
  moved,
])
await photo('window')
await page.evaluate(() => (Reflect.get(globalThis, 'remove') as () => void)())

const menuButton = (await find({ name: 'touch.menu' }))!
await rest(menuButton)
await until('the statistics', now => (now.flags & STATISTICS_OPEN) !== 0)
await photo('statistics')
await tap(middle)
await until('they are gone', now => !(now.flags & STATISTICS_OPEN))

await press('the question mark', { name: HELP, click: true })
await wait(300)
await press('a spell to ask about', { name: 'panel.spells', click: true })
await until('the encyclopaedia', now => now.book !== 0)
await photo('book')
/** Milliseconds to look for a button around a finger where there is none. */
const slow = await page.evaluate(() => {
  const start = performance.now()
  const unit = 1 / Math.min(innerWidth / 640, innerHeight / 480)
  const [x, y] = [0.8 * innerWidth * unit, 0.6 * innerHeight * unit]
  for (let i = 0; i < 20; i++) interfaces.near(x + i / 10, y, 14)
  return (performance.now() - start) / 20
})
report(slow < 20, 'a finger beside all buttons takes milliseconds:', slow.toFixed(1))
await drag({ x: width * 0.7, y: height * 0.8 }, { x: width * 0.7, y: height * 0.1 })
await wait(300)
await photo('book-moved')
await press('a topic', { topic: true })
await wait(500)
await photo('book-topic')
/** Numbers of the buttons of the book. */
await press('home', { button: 2 })
await wait(300)
await press('close', { button: 3 })
await until('it is closed', now => now.book === 0)
await press('putting the question mark away', { name: 'touch.away' })
await until('it is away', now => now.tool !== ASKS)

await openMenu()
await save('mission', 'In the hills')
await press('Continue Game', { row: 'Continue Game' })
await until('the mission goes on', now => !(now.flags & MENU_OPEN))

await page.evaluate(flag => (game.tribe(0).flags |= flag), HAS_WON)
await until('it is won', now => (now.session & WON) !== 0)
await wait(1500)
await photo('won')
await until(
  'the statistics of the end',
  now => (now.flags & STATISTICS_OPEN) !== 0,
  async () => {
    await tap(middle)
    await wait(1200)
  }
)
await photo('end')
await until(
  'the star map after it',
  now => now.ready && now.screen === STAR_MAP && now.phase === RUNS,
  async () => tap(middle)
)
await wait(1500)
await photo('star-map-after')
const [first] = await page.evaluate(() => saves.list().map(({ name }) => name))
report(first !== undefined, 'saved games', first)

await press('the button of the menu', { name: 'touch.menu' })
await until('the menu over the star map', now => (now.onStarMap & STAR_MAP_MENU) !== 0)
await press('Load Game', { row: 'Load Game' })
await until('the list of saved games', now => now.menu === LOAD_MENU)
await photo('load')
// Two clicks within half a second of the game load an entry, and the one on Load Game counts
const opened = await page.evaluate(() => game.milliseconds)
await page.waitForFunction(from => game.milliseconds > from + 600, opened)
await press('the second one', { entry: 1 })
await wait(500)
await until('one tap only chooses', now => now.menu === LOAD_MENU && now.screen === STAR_MAP)
await press('Load', { row: 'Load' })
await until('the saved mission', now => now.ready && now.screen === PLAYING && now.turn > 30)
await openMenu()
await press('Quit Game', { row: 'Quit Game' })
await until('the question', isOver(QUIT_GAME))
await photo('quit')
await press('Yes', { row: 'Yes' })
await until('the main menu at the end', isMenu(MAIN_MENU))

await browser.close()
console.log(bad ? `${bad} problems` : 'Fingers alone are enough')
process.exitCode = bad ? 1 : 0

async function openMenu() {
  await press('the button of the menu', { name: 'touch.menu' })
  await until('the menu over the game', isOver(GAME_MENU))
  await wait(700)
  await photo('menu')
}

/** Into the first place, from an open menu, and back to it. */
async function save(where: string, name: string) {
  await press('Save Game', { row: 'Save Game' })
  await until(`${where}: the places`, now => now.menu === SAVE)
  const entry = where === 'mission' ? 1 : 0
  await press(`${where}: a place`, { entry })
  await type(name, where, entry)
  await wait(500)
  const names = await page.evaluate(() => saves.list().map(one => one.name))
  report(names.includes(name), `${where}: it is saved`, names)
  await photo(`${where}-saved`)
}
