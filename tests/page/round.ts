/**
 * Goes round through the page as a player does: title page, main menu, New Game, star map, first
 * mission, and back to the main menu with Quit Game. Everything with the real mouse. Only Esc opens
 * the menu over the game, as in the original.
 *
 *     node tests/page/round.ts [rounds] [width height]
 *
 * After each round it counts what is in use: memory of the page and of the engine, canvases, and
 * what is on the graphics card. It must not grow from the second round on, and no error may come up.
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import type { Picture } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import {
  FIRST_TIME,
  GAME_MENU,
  MAIN_MENU,
  MENUS,
  PLAYING,
  QUIT_GAME,
  STAR_MAP,
  TITLE_PAGE,
} from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { shows } from './screens.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const picture: Picture

const [rounds = 3, width = 640, height = 480] = process.argv.slice(2).map(Number)
/** Things of the browser that come and go. More than this is growth: a share, and a number. */
const [SHARE, FEW] = [0.1, 4]

const scale = Math.min(width / 640, height / 480)
const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width, height } })
const errors: string[] = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => message.type() === 'error' && errors.push(message.text()))
await page.goto(process.env.PAGE ?? 'http://localhost:5173/')

/**
 * A click at a place of the original's screen, which stands in the middle of ours. The panel of the
 * star map stands at the bottom.
 */
async function click(x: number, y: number, bottom = height / 2 + 240 * scale) {
  await page.mouse.move(width / 2 + (x - 320) * scale, bottom + (y - 480) * scale)
  // The original looks once per picture where the pointer is
  await page.waitForTimeout(100)
  await page.mouse.down()
  await page.waitForTimeout(100)
  await page.mouse.up()
}

const client = await page.context().newCDPSession(page)
async function used() {
  await client.send('HeapProfiler.collectGarbage')
  const { usedSize } = await client.send('Runtime.getHeapUsage')
  const more = await page.evaluate(() => {
    const { memory } = picture.inside()!.renderer.info
    return {
      engine: game.engine.memory.buffer.byteLength,
      canvases: document.querySelectorAll('canvas').length,
      geometries: memory.geometries,
      textures: memory.textures,
    }
  })
  return { heap: usedSize, ...more }
}

await shows(page, MENUS, TITLE_PAGE)
await click(4, 4)
let before: Awaited<ReturnType<typeof used>> | undefined
for (let round = 1; round <= rounds; round++) {
  await shows(page, MENUS, MAIN_MENU)
  await click(320, 152)
  await shows(page, MENUS, FIRST_TIME)
  await click(304, 382)
  await shows(page, STAR_MAP)
  await page.waitForTimeout(500)
  await click(598, 448, height)
  await shows(page, PLAYING)
  await page.waitForTimeout(2000)
  await page.keyboard.press('Escape', { delay: 100 })
  await shows(page, PLAYING, GAME_MENU)
  await page.waitForTimeout(600)
  await click(320, 353)
  await shows(page, PLAYING, QUIT_GAME)
  await click(304, 203)
  await shows(page, MENUS, MAIN_MENU)
  const now = await used()
  console.log(`round ${round}: ${JSON.stringify(now)}`)
  if (round > 2 && before)
    for (const [name, value] of Object.entries(now)) {
      const old = before[name as keyof typeof now]
      if (value - old > old * SHARE && value - old > FEW) errors.push(`${name}: ${old} -> ${value}`)
    }
  if (round === 2) before = now
}
await browser.close()
for (const error of errors) console.log(error)
console.log(errors.length ? `${errors.length} problems` : 'No error, and nothing grows')
process.exitCode = errors.length ? 1 : 0
