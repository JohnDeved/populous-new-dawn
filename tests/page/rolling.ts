/**
 * Rolling Demo and Coming Soon in the page, with the real mouse, keys and a finger.
 *
 *     node tests/page/rolling.ts [demos] [width height]
 *
 * It clicks the row, goes into the full screen and out with F, which must not end the demo, watches so
 * many demos, each with its first and last seconds, and ends the last one with a key. Between two demos
 * nothing may be loaded, and the picture must not stand still for long. Then demos that begin by
 * themselves end with a click, a tap and keys that the original's table does not have, and the trailer
 * ends with a key. After each, the main menu must be back, with the player's options, saved games and
 * campaign as before.
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import { mkdirSync } from 'node:fs'
import type { Flow } from '../../app/flow.ts'
import type { Films } from '../../app/interface/film/films.ts'
import type { Saves } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import {
  DEMO_PLAYS,
  FINE_LAND,
  GAME_OPTIONS,
  MAIN_MENU,
  MENUS,
  NO_FOOTSTEPS,
  PLAYING,
  SKY,
} from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { shows } from './screens.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const saves: Saves
declare const films: Films

const [demos = 5, width = 640, height = 480] = process.argv.slice(2).map(Number)
const OUT = 'work/rolling'
/** Milliseconds: how long to wait, and between two looks. */
const [PATIENCE, REST] = [60_000, 100]
/** Turns of a demo to watch before its end. */
const LAST = 25
/** Without a key or a move of the mouse, in milliseconds. */
const IDLE = 180_001

const scale = Math.min(width / 640, height / 480)
const problems: string[] = []
mkdirSync(OUT, { recursive: true })
const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width, height }, hasTouch: true })
page.on('pageerror', error => problems.push(error.message))
page.on('console', message => message.type() === 'error' && problems.push(message.text()))
await page.goto(process.env.PAGE ?? 'http://localhost:5173/')

async function click(x: number, y: number) {
  await page.mouse.move(width / 2 + (x - 320) * scale, height / 2 + (y - 240) * scale)
  await page.waitForTimeout(REST)
  await page.mouse.down()
  await page.waitForTimeout(REST)
  await page.mouse.up()
}

/** What belongs to the player. */
const own = () =>
  page.evaluate(
    ([mine, more]) => {
      const { globals, engine } = game
      const { sound_volume, sound_on, music_mode, music_volume, gamma, turns_per_second } = globals
      const { extra_turns, level_flags_2, frame_rate_limit, player_tribe } = globals
      const record = engine.address('campaign_record')
      return {
        sound: [sound_volume, sound_on, music_mode, music_volume, gamma],
        speed: [turns_per_second, extra_turns, frame_rate_limit, game.state.frame_limiters],
        options: [level_flags_2 & mine, game.globals.level_flags & more],
        tribe: player_tribe,
        campaign: engine.bytes.slice(record, record + 0x1390).join(),
        saves: saves.list(),
        kept: Object.entries(localStorage),
      }
    },
    [SKY | NO_FOOTSTEPS | FINE_LAND, GAME_OPTIONS] as const
  )
async function menuIsBack(after: string) {
  await shows(page, MENUS, MAIN_MENU)
  await page.waitForTimeout(500)
  const now = await own()
  for (const part of Object.keys(now) as (keyof typeof now)[]) {
    const [was, is] = [before[part], now[part]].map(one => JSON.stringify(one))
    if (was !== is) problems.push(`${after} has changed ${part}: ${was} -> ${is}`)
  }
  await page.screenshot({ path: `${OUT}/menu-after-${after}.png` })
}

// A key ends the first film and the title page
await shows(page, MENUS)
await page.keyboard.press('Enter', { delay: REST })
await shows(page, MENUS, MAIN_MENU)
await page.waitForTimeout(500)
const before = await own()

// How long each picture stands, and whether something is loaded meanwhile
await page.evaluate(plays => {
  const seen = { longest: 0, loads: 0, demo: 0, last: performance.now(), turn: 0 }
  Object.assign(globalThis, { seen })
  const look = () => {
    requestAnimationFrame(look)
    const { demo_number, demo_flags } = game.globals
    const now = performance.now()
    if (demo_flags & plays && seen.demo) {
      if (flow.loads) seen.loads++
      if (demo_number !== seen.demo || !flow.ready)
        seen.longest = Math.max(seen.longest, now - seen.last)
    }
    if (flow.ready) {
      seen.last = now
      seen.demo = demo_number
    }
  }
  look()
}, DEMO_PLAYS)
await click(320, 332)
await shows(page, PLAYING)
await page.waitForTimeout(1000)
for (const wanted of [true, false]) {
  await page.keyboard.press('f', { delay: REST })
  await page.waitForTimeout(1000)
  const [full, plays] = await page.evaluate(
    bit => [document.fullscreenElement !== null, (game.globals.demo_flags & bit) !== 0],
    DEMO_PLAYS
  )
  if (full !== wanted || !plays) problems.push(`F: full screen ${full}, the demo plays ${plays}`)
}
for (let i = 1; i <= demos; i++) {
  const first = await page.evaluate(() => [game.globals.demo_number, game.state.turn])
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${OUT}/demo-${first[0]}.png` })
  if (i === demos) break
  // The engine alone plays most of it
  await page.evaluate(last => {
    const order = game.view('demo_record', game.engine.address('demo_next_order'))
    while (order.kind || game.state.turn < order.turn - last) game.tick({ turn: true })
    Object.assign((globalThis as unknown as { seen: object }).seen, { longest: 0, loads: 0 })
  }, LAST)
  await page.waitForFunction(
    number => flow.ready && game.globals.demo_number !== number,
    first[0]!,
    { timeout: PATIENCE, polling: REST }
  )
  const { longest, loads } = await page.evaluate(
    () => (globalThis as unknown as { seen: { longest: number; loads: number } }).seen
  )
  console.log(
    `demo ${first[0]} from turn ${first[1]}; the change to the next one took ${Math.round(longest)} ms`
  )
  if (loads) problems.push(`${loads} pictures waited for files after demo ${first[0]}`)
}
await page.keyboard.press('x', { delay: REST })
await menuIsBack('a key')

const [x, y] = [width / 2, height / 2]
for (const [what, touches] of Object.entries({
  'a click': () => page.mouse.click(x, y, { delay: REST }),
  'a tap': () => page.touchscreen.tap(x, y),
  F12: () => page.keyboard.press('F12', { delay: REST }),
  'the keypad': () => page.keyboard.press('NumpadDivide', { delay: REST }),
})) {
  await page.evaluate(idle => void (game.globals.menu_idle_since -= idle), IDLE)
  await shows(page, PLAYING)
  await page.waitForTimeout(1000)
  await touches()
  await menuIsBack(what)
}

await click(320, 392)
await page.waitForFunction(() => films.playing, undefined, { timeout: PATIENCE })
await page.waitForTimeout(6000)
await page.screenshot({ path: `${OUT}/trailer.png` })
await page.keyboard.press('x', { delay: REST })
await page.waitForFunction(() => !films.playing, undefined, { timeout: PATIENCE })
await menuIsBack('the trailer')
await browser.close()
for (const problem of problems) console.log(problem)
console.log(problems.length ? `${problems.length} problems` : 'No problem')
process.exitCode = problems.length ? 1 : 0
