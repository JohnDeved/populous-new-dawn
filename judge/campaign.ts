/**
 * Plays the whole campaign in the page with the mouse and the keyboard: New Game, then on the star
 * map always the world that it proposes. Each mission is won at once by a flag of the rules.
 *
 *     node judge/campaign.ts [LAST]       up to mission LAST, 25 and the credits as a rule
 *
 * After each win the open worlds and the proposed one must be those of the original
 * (game/campaign.json). It starts the page itself; PAGE=http://localhost:5202/ uses one that runs.
 */
import { createServer } from 'vite'
import cases from '../game/campaign.json' with { type: 'json' }
import { openBrowser } from '../tools/browser.ts'
import { CREDITS, MENUS, PLAYING, STAR_MAP } from '../game/situation.ts'

const last = Number(process.argv[2] ?? 25)
/** Pixels of a unit. The original's 640 x 480 stand in the middle. */
const [SCALE, WIDTH, HEIGHT] = [1.5, 1280, 720]
/** The player's tribe has won, in the flags of the tribe. */
const HAS_WON = 0x40000
const LEVELS = 25

const server = process.env.PAGE
  ? undefined
  : await (await createServer({ server: { port: 0 }, logLevel: 'error' })).listen()
const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
let errors = 0
page.on('pageerror', error => {
  errors++
  console.log(`  ${error.message}`)
})

/** A film ends with the next key. */
const FILM = 'document.body.lastElementChild?.style.zIndex === "100"'
async function until(what: string) {
  for (;;) {
    await page.waitForFunction(`${what} || ${FILM}`, undefined, { timeout: 90_000, polling: 100 })
    if (await page.evaluate(what)) return
    await page.keyboard.press('Shift')
  }
}
/** It is on, and has had its first tick. */
const screen = (number: number) =>
  until(`globalThis.flow?.ready && game.globals.interface_state === ${number} && !game.begins`)
const pause = () => page.waitForTimeout(200)
async function click(x: number, y: number) {
  await page.mouse.move(WIDTH / 2 + (x - 320) * SCALE, y * SCALE)
  await pause()
  await page.mouse.down()
  await pause()
  await page.mouse.up()
  await pause()
}

/** Level of the chosen and of the next world, and those that can be chosen as bits: open or won. */
const starMap = () =>
  page.evaluate<[chosen: number, next: number, open: number]>(`(() => {
    const { globals, rules } = game
    const { star_map_body, star_map_next } = globals
    const bodies = game.list('star_map_bodies', 'star_map_body', ${LEVELS})
    let open = 0
    for (let level = 0; level < ${LEVELS}; level++)
      if (rules.bytes[rules.address('campaign_record') + 0x60 + 0xa4 * level] & 5) open |= 1 << level
    return [bodies[star_map_body].level, bodies[star_map_next].level, open]
  })()`)

const wrong: string[] = []
function check(won: number, level: number, [chosen, next, open]: [number, number, number]) {
  const line = cases.find(
    one => one.startsWith(`${won.toString(16)} `) && one.split(' ')[2] === `${level}`
  )
  const [, , , after, proposed] = line?.split(' ') ?? []
  const same = after === open.toString(16) && Number(proposed) === next && chosen === next
  console.log(`${level} won: next ${next}, open ${open.toString(2)}${line ? '' : ', no such case'}`)
  if (line && !same) wrong.push(`after ${level}: ${line}`)
}

await page.goto(process.env.PAGE ?? server!.resolvedUrls!.local[0]!)
await screen(MENUS)
await page.evaluate(
  `game.events.on('play_video', () => globalThis.films = (globalThis.films ?? 0) + 1)`
)
await page.keyboard.press('Enter')
await until('game.globals.menu === 0')
await click(320, 152)
// No, not the tutorial
await until('game.globals.menu === 2')
await click(320, 383)
await screen(STAR_MAP)
let won = 0
for (let level = (await starMap())[0]; level <= last;) {
  await click(596, 448)
  await screen(PLAYING)
  const [number, how] = await page.evaluate<[number, number]>(
    '[game.globals.level_number, game.state.game_flags & 1]'
  )
  if (number !== level || how) wrong.push(`${level} started as ${number}`)
  await page.evaluate(`game.tribe(0).flags |= ${HAS_WON}`)
  // A message can wait for Enter. Then come the result and the statistics
  while (await page.evaluate(`game.globals.interface_state === ${PLAYING}`)) {
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await page.waitForTimeout(400)
  }
  if (level === LEVELS) break
  await screen(STAR_MAP)
  const now = await starMap()
  check(won, level, now)
  won |= 1 << (level - 1)
  level = now[0]
}
if (last === LEVELS) await screen(CREDITS)
console.log(`${await page.evaluate('globalThis.films ?? 0')} films asked for`)
await browser.close()
await server?.close()
console.log(...(wrong.length ? wrong : ['All worlds open as in the original']))
process.exitCode = wrong.length || errors ? 1 : 0
