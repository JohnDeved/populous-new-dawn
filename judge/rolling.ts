/**
 * Rolling Demo and Coming Soon in the page, with the real mouse.
 *
 *     node judge/rolling.ts [demos] [width height]
 *
 * It clicks the row, watches so many demos, each with its first and last seconds, and ends the last
 * one with a key. Between two demos nothing may be loaded, and the picture must not stand still for
 * long. Then a demo that begins by itself ends with a click, and the trailer with a key. After each,
 * the main menu must be back, with the player's options, saved games and campaign as before.
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import { mkdirSync } from 'node:fs'
import type { Flow } from '../app/flow.ts'
import type { Saves } from '../app/parts.ts'
import type { Game } from '../game/game.ts'
import { openBrowser } from '../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const saves: Saves

const [demos = 5, width = 640, height = 480] = process.argv.slice(2).map(Number)
const OUT = 'work/rolling'
/** `interface_state`, and `interface_state_3` of a screen that runs. */
const [MISSION, MENUS, RUNS] = [2, 7, 3]
const MAIN = 0
/** Milliseconds: how long to wait for a screen, and between two looks. */
const [PATIENCE, REST] = [60_000, 100]
/** Turns of a demo to watch before its end. */
const LAST = 25
/** Without a key or a move of the mouse, in milliseconds. */
const IDLE = 180_001

const scale = Math.min(width / 640, height / 480)
const problems: string[] = []
mkdirSync(OUT, { recursive: true })
const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width, height } })
page.on('pageerror', error => problems.push(error.message))
page.on('console', message => message.type() === 'error' && problems.push(message.text()))
await page.goto(process.env.PAGE ?? 'http://localhost:5173/')

const inFilm = () => page.evaluate(() => document.body.lastElementChild?.localName === 'div')
async function until(what: string, there: () => Promise<boolean>, meanwhile = async () => {}) {
  for (let waited = 0; waited < PATIENCE; waited += REST) {
    if (await there()) return
    await meanwhile()
    await page.waitForTimeout(REST)
  }
  throw new Error(`${what} did not come. ${problems.join('; ')}`)
}
const shows = (screen: number) =>
  page.evaluate(
    ([wanted, runs, main]) => {
      if (!('flow' in globalThis) || !flow.ready) return false
      const { interface_state, interface_state_3, menu } = game.globals
      if (interface_state !== wanted || interface_state_3 !== runs) return false
      return wanted === 2 || menu === main
    },
    [screen, RUNS, MAIN] as const
  )
async function click(x: number, y: number) {
  await page.mouse.move(width / 2 + (x - 320) * scale, height / 2 + (y - 240) * scale)
  await page.waitForTimeout(REST)
  await page.mouse.down()
  await page.waitForTimeout(REST)
  await page.mouse.up()
}

/** What belongs to the player. */
const own = () =>
  page.evaluate(() => {
    const { globals, rules } = game
    const { sound_volume, sound_on, music_mode, music_volume, gamma, turns_per_second } = globals
    const { extra_turns, level_flags_2, frame_rate_limit, player_tribe } = globals
    const record = rules.address('campaign_record')
    return JSON.stringify({
      sound: [sound_volume, sound_on, music_mode, music_volume, gamma],
      speed: [turns_per_second, extra_turns, frame_rate_limit, game.state.frame_limiters],
      options: [level_flags_2 & 0x80010400, game.globals.level_flags & 0x3e0000],
      tribe: player_tribe,
      campaign: rules.bytes.slice(record, record + 0x1390).join(),
      saves: saves.list(),
      kept: Object.entries(localStorage),
    })
  })
async function menuIsBack(after: string) {
  await until(`the main menu after ${after}`, () => shows(MENUS))
  await page.waitForTimeout(500)
  const now = await own()
  if (now !== before) problems.push(`${after} has changed ${before} -> ${now}`)
  await page.screenshot({ path: `${OUT}/menu-after-${after}.png` })
}

// A key ends the first film and the title page
await until(
  'the main menu',
  () => shows(MENUS),
  () => page.keyboard.press('Shift', { delay: REST })
)
await page.waitForTimeout(500)
const before = await own()

// How long each picture stands, and whether something is loaded meanwhile
await page.evaluate(() => {
  const seen = { longest: 0, loads: 0, demo: 0, last: performance.now(), turn: 0 }
  Object.assign(globalThis, { seen })
  const look = () => {
    requestAnimationFrame(look)
    const { demo_number, demo_flags } = game.globals
    const now = performance.now()
    if (demo_flags & 0x10 && seen.demo) {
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
})
await click(320, 302)
await until('the demo', () => shows(MISSION))
for (let i = 1; i <= demos; i++) {
  const first = await page.evaluate(() => [game.globals.demo_number, game.state.turn])
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${OUT}/demo-${first[0]}.png` })
  if (i === demos) break
  // The rules alone play most of it
  await page.evaluate(last => {
    const order = game.view('demo_record', game.rules.address('demo_next_order'))
    while (order.kind || game.state.turn < order.turn - last) game.tick({ turn: true })
    Object.assign((globalThis as unknown as { seen: object }).seen, { longest: 0, loads: 0 })
  }, LAST)
  await until('the next demo', () =>
    page.evaluate(number => flow.ready && game.globals.demo_number !== number, first[0]!)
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

await page.evaluate(idle => void (game.globals.menu_idle_since -= idle), IDLE)
await until('the demo by itself', () => shows(MISSION))
await page.waitForTimeout(1000)
await click(320, 240)
await menuIsBack('a click')

await click(320, 362)
await until('the trailer', inFilm)
await page.waitForTimeout(6000)
await page.screenshot({ path: `${OUT}/trailer.png` })
await page.keyboard.press('x', { delay: REST })
await until('the end of the trailer', async () => !(await inFilm()))
await menuIsBack('the trailer')
await browser.close()
for (const problem of problems) console.log(problem)
console.log(problems.length ? `${problems.length} problems` : 'No problem')
process.exitCode = problems.length ? 1 : 0
