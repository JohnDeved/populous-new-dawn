/**
 * Changes every option in the running page with the real mouse, in the menu over the game, and says
 * what it did to the memory of the rules, the picture and the sound. Then it loads the page again:
 * everything must be as the player left it.
 *
 *     node judge/options.ts [width height]
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/.
 */
import { mkdirSync } from 'node:fs'
import type { Game } from '../game/game.ts'
import type { Globals } from '../game/names.ts'
import {
  AUTOCAST,
  FINE_LAND,
  FLIPPED,
  GOOD_SOUND,
  LETS_GO,
  LOCKED,
  MENU_OPEN,
  MENUS,
  NO_FOOTSTEPS,
  PAUSED,
  PLAYING,
  ROTATES,
  SCROLLS,
  SKY,
} from '../game/situation.ts'
import { openBrowser } from '../tools/browser.ts'
import { readPng } from './png.ts'
import { shows as untilShows } from './screens.ts'

declare const game: Game

const [width, height] = process.argv.slice(2).length
  ? process.argv.slice(2).map(Number)
  : [800, 600]
const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
const ESC = 'Escape'
/** Menu 13, and its pages. */
const OPTIONS = 13
const [GAME, SOUND, GRAPHICS, DIRECT3D] = [0, 1, 2, 3]
/** Rows that open a page. */
const PAGES = [25, 27, 29, 31]
const SLIDER = 13
const RESOLUTION = 12
/** Our row for own keys, and the menu it opens. */
const [DEFINE_KEYS, KEYS] = [20, 5]
/** The main menu, and its row for the options. */
const [MAIN, MAIN_OPTIONS] = [0, 5]

interface Case {
  page: number
  row: number
  name: string
  /** The value in memory, before and after the click. */
  global?: keyof Globals
  bits?: number
  /** What else shows that it acts, as an expression of the page. */
  shows?: string
  /** The world must look different. */
  picture?: boolean
  /** It does not outlive the page. */
  once?: boolean
}
const cases: Case[] = [
  { page: GAME, row: 2, name: 'Tooltips', global: 'level_flags', bits: SCROLLS },
  { page: GAME, row: 3, name: 'Rotation', global: 'level_flags', bits: ROTATES },
  { page: GAME, row: 4, name: 'Flip Rotation', global: 'level_flags', bits: FLIPPED },
  { page: GAME, row: 5, name: 'Stay Selected', global: 'level_flags', bits: LETS_GO },
  { page: GAME, row: 6, name: 'Autocast Spell', global: 'level_flags', bits: AUTOCAST },
  { page: SOUND, row: 7, name: 'Sound', global: 'sound_on' },
  { page: SOUND, row: 8, name: 'Sound volume', global: 'sound_volume' },
  { page: SOUND, row: 9, name: 'Music', global: 'music_mode' },
  { page: SOUND, row: 10, name: 'Music volume', global: 'music_volume' },
  { page: SOUND, row: 11, name: 'Sound quality', global: 'level_flags', bits: GOOD_SOUND },
  {
    page: GRAPHICS,
    row: 19,
    name: 'Quick Defaults',
    shows:
      `[game.globals.level_flags_2 & ${SKY | NO_FOOTSTEPS | FINE_LAND}, ` +
      `game.globals.level_flags & ${GOOD_SOUND}].join()`,
    picture: true,
  },
  { page: GRAPHICS, row: 13, name: 'Sky', global: 'level_flags_2', bits: SKY, picture: true },
  { page: GRAPHICS, row: 14, name: 'Footsteps', global: 'level_flags_2', bits: NO_FOOTSTEPS },
  {
    page: GRAPHICS,
    row: 16,
    name: 'Landscape Detail',
    global: 'level_flags_2',
    bits: FINE_LAND,
    picture: true,
  },
  {
    page: GRAPHICS,
    row: 12,
    name: 'Screen Resolution',
    shows: 'resolution()',
    picture: true,
  },
  {
    page: DIRECT3D,
    row: 15,
    name: 'W A S D Keys',
    shows: "localStorage.getItem('original keys')",
  },
  {
    page: DIRECT3D,
    row: 22,
    name: 'Full Screen',
    shows: '!!document.fullscreenElement',
    once: true,
  },
  {
    page: DIRECT3D,
    row: 24,
    name: 'Anti-Aliasing',
    shows: 'picture.inside().renderer.samples',
    picture: true,
  },
]

mkdirSync('work', { recursive: true })
const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width: width!, height: height! } })
let bad = 0
const report = (good: boolean, text: string) => {
  if (!good) bad++
  console.log(`${good ? 'good' : 'BAD '} ${text}`)
}
page.on('pageerror', error => report(false, error.message))
page.on('console', message => message.type() === 'error' && report(false, message.text()))

const ticks = (count: number) =>
  page.evaluate(
    wanted =>
      new Promise<void>(done => {
        let left = wanted
        const stop = game.events.on('tick', () => {
          if (--left) return
          stop()
          done()
        })
      }),
    count
  )
async function open() {
  await page.goto(`${PAGE}?mission=1&webgl`)
  await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 90_000 })
  await page.evaluate(row => {
    /** The text in the row Screen Resolution. It is empty until the options were open once. */
    const resolution = () => {
      const { rows } = game.list('menus', 'menu')[13]!
      const { value } = game.view('menu_item', game.view('menu_row', rows + 8 * row).item)
      let [text, at] = ['', value]
      for (let code; at && (code = game.rules.data.getUint16(at, true)); at += 2)
        text += String.fromCharCode(code)
      return text || '640 x 480'
    }
    Object.assign(globalThis, { resolution })
  }, RESOLUTION)
  // Skip the flight and close the first box, until the player has the ground before him
  const box = () => page.evaluate(() => game.globals.message_box_state)
  const flies = () =>
    page.evaluate(bit => game.globals.level_flags_1 & bit || game.globals.draw_mode, LOCKED)
  while (await flies()) {
    await page.keyboard.press((await box()) ? 'Enter' : 'Space')
    await ticks(10)
  }
  await ticks(40)
}

/** Clicks at a place of the original's screen, which stands in the middle of the window. */
async function click(x: number, y: number) {
  const inMission = await page.evaluate(
    playing => game.globals.interface_state === playing,
    PLAYING
  )
  const size = inMission ? ((await page.evaluate('resolution()')) as string) : '640 x 480'
  const [across, down] = size.split(' x ').map(Number)
  const zoom = Math.min(width! / across!, height! / down!)
  await page.mouse.move(width! / 2 + (x - 320) * zoom, height! / 2 + (y - 240) * zoom)
  await ticks(2)
  await page.mouse.down()
  await ticks(2)
  await page.mouse.up()
  await ticks(2)
}
/** Middle of a row, from the tables of the rules. */
const placeOf = (menu: number, row: number) =>
  page.evaluate(
    ([number, wanted, slider]) => {
      const { rows } = game.list('menus', 'menu')[number!]!
      const { kind, item: at } = game.view('menu_row', rows + 8 * wanted!)
      const item = game.view('menu_item', at)
      const isSlider = kind === slider
      // The tabs stand beside the middle
      const x = isSlider ? 0 : (game.rules.data.getInt32(at + 0x10, true) * 640) >> 16
      return { x: 320 + x, y: (((isSlider ? item.slider_y : item.y) * 480) >> 16) + 10 }
    },
    [menu, row, SLIDER] as const
  )
async function clickRow(menu: number, row: number) {
  const { x, y } = await placeOf(menu, row)
  await click(x, y)
}
const valueOf = ({ global, bits = -1, shows }: Case) =>
  shows
    ? page.evaluate(shows)
    : page.evaluate(([name, mask]) => game.globals[name] & mask, [global!, bits] as const)
/** The world without the menu, which stands still while that is open. */
async function world(name: string) {
  await page.evaluate('[globalThis.over, picture.over] = [picture.over, undefined]')
  await page.waitForTimeout(400)
  const shot = await page.screenshot({ path: `work/option-${name}.png` })
  await page.evaluate('picture.over = over')
  return readPng(shot).data
}
const share = (a: Uint8Array, b: Uint8Array) => {
  let other = 0
  for (let i = 0; i < a.length; i += 3)
    if (
      Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) >
      12
    )
      other++
  return Math.round((300 * other) / a.length)
}

await open()
await page.keyboard.press(ESC)
await ticks(30)
await clickRow(16, 4)
let shown = GAME
for (const one of cases) {
  if (one.page === DIRECT3D && shown !== DIRECT3D && shown !== GRAPHICS)
    await clickRow(OPTIONS, PAGES[GRAPHICS]!)
  if (one.page !== shown) await clickRow(OPTIONS, PAGES[one.page]!)
  shown = one.page
  const before = await valueOf(one)
  const [was, slug] = [one.picture && (await world('before')), one.name.replaceAll(' ', '-')]
  await clickRow(OPTIONS, one.row)
  await page.waitForTimeout(one.shows ? 2500 : 200)
  const after = await valueOf(one)
  let text = `${one.name}: ${before} -> ${after}`
  let good = before !== after
  if (was) {
    const part = share(was, await world(slug))
    text += `, ${part} % of the picture differs`
    good &&= part > 0
  }
  report(good, text)
}
const left = new Map<Case, unknown>()
for (const one of cases) left.set(one, await valueOf(one))
await open()
await page.keyboard.press(ESC)
await ticks(10)
await clickRow(16, 4)
for (const [one, wanted] of left) {
  if (one.once) continue
  const now = await valueOf(one)
  report(now === wanted, `${one.name} after a reload: ${now}`)
}

// Own keys: Pause gets U, and keeps it
const pauses = async () => {
  const paused = () => page.evaluate(bit => game.globals.session_flags & bit, PAUSED)
  const before = await paused()
  await page.keyboard.press('u')
  await ticks(4)
  const after = await paused()
  await page.keyboard.press('u')
  await ticks(4)
  return !before && Boolean(after)
}
const leave = async () => {
  while (await page.evaluate(bit => game.globals.level_flags_1 & bit, MENU_OPEN)) {
    await page.keyboard.press(ESC)
    await ticks(4)
  }
}
await clickRow(OPTIONS, PAGES[GRAPHICS]!)
await clickRow(OPTIONS, PAGES[DIRECT3D]!)
await clickRow(OPTIONS, DEFINE_KEYS)
await page.screenshot({ path: 'work/option-keys.png' })
await click(200, 180)
await page.screenshot({ path: 'work/option-key-waits.png' })
// The camera keeps this one, and the page goes on waiting
await page.keyboard.press('ArrowUp')
await ticks(4)
await page.keyboard.press('u')
await ticks(4)
await page.screenshot({ path: 'work/option-key-taken.png' })
await leave()
report(await pauses(), 'Pause is on U')
await open()
report(await pauses(), 'Pause is on U after a reload')
await page.keyboard.press(ESC)
await ticks(10)
await clickRow(16, 4)
await clickRow(OPTIONS, PAGES[GRAPHICS]!)
await clickRow(OPTIONS, PAGES[DIRECT3D]!)
await clickRow(OPTIONS, DEFINE_KEYS)
await clickRow(KEYS, 2)
await leave()
report(!(await pauses()), 'Pause is not on U after Reset')

// The same pages in the main menu
await page.goto(`${PAGE}?webgl`)
await untilShows(page, MENUS)
await page.keyboard.press('Enter')
await untilShows(page, MENUS, MAIN)
await clickRow(MAIN, MAIN_OPTIONS)
for (const [tab, row] of [
  [GRAPHICS, 13],
  [DIRECT3D, 24],
] as const) {
  await clickRow(OPTIONS, PAGES[tab]!)
  const one = cases.find(({ page: on, row: at }) => on === tab && at === row)!
  const before = await valueOf(one)
  await clickRow(OPTIONS, row)
  await page.waitForTimeout(2000)
  const after = await valueOf(one)
  report(before !== after, `${one.name} in the main menu: ${before} -> ${after}`)
}
await page.screenshot({ path: 'work/option-front.png' })
await clickRow(OPTIONS, DEFINE_KEYS)
await page.screenshot({ path: 'work/option-front-keys.png' })
await browser.close()
console.log(bad ? `${bad} BAD` : 'all good')
process.exitCode = bad ? 1 : 0
