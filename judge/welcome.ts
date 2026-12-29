/**
 * The questions for a new player, in the running page: with the mouse, the keys and fingers, on a second
 * visit, and when a file of theirs does not come. The menu has to come each time.
 *
 *     node judge/welcome.ts [--card]        with the graphics card, which is faster
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/welcome-*.png.
 */
import { mkdirSync } from 'node:fs'
import type { BrowserContextOptions, Page } from 'playwright-core'
import type { Settings } from '../app/parts.ts'
import type { Game } from '../game/game.ts'
import { IMPROVED, MENUS } from '../game/situation.ts'
import { openBrowser } from '../tools/browser.ts'
import { shows } from './screens.ts'

declare const game: Game
declare const settings: Settings

const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
mkdirSync('work', { recursive: true })
const browser = await openBrowser(process.argv.includes('--card'))
let bad = 0
function say(good: boolean, text: string, more: unknown = '') {
  if (!good) bad++
  console.log(`${good ? 'good' : 'BAD '} ${text} ${more === '' ? '' : JSON.stringify(more)}`)
}

/** Nobody is asked while a program drives the page, so it must not look like one. */
async function visitor(size: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...size })
  await context.addInitScript(() =>
    Object.defineProperty(navigator, 'webdriver', { get: () => false })
  )
  const page = await context.newPage()
  page.on('pageerror', ({ message }) => say(false, 'an error of the page', message))
  await page.goto(PAGE)
  return page
}
const asked = (page: Page, title: string) =>
  page.waitForSelector(`.first h1:text("${title}")`, { timeout: 60_000 })
async function reachesMenu(page: Page, text: string) {
  await shows(page, MENUS)
  say((await page.locator('.first').count()) === 0, `${text}: the menu comes`)
}
const chosen = (page: Page) =>
  page.evaluate(
    improved => ({
      look: settings.get('2d-hd') as string,
      improved: settings.get('improved') as boolean,
      rules: (game.globals.session_flags_2 & improved) !== 0,
    }),
    IMPROVED
  )
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

{
  const page = await visitor()
  await asked(page, 'Graphics')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: 'work/welcome-graphics.png' })
  await page.hover('.first button:has-text("Modern")')
  await page.waitForTimeout(700)
  await page.screenshot({ path: 'work/welcome-modern.png' })
  await page.click('.first button:has-text("Modern")')
  await asked(page, 'Gameplay')
  await page.waitForTimeout(1200)
  await page.screenshot({ path: 'work/welcome-gameplay.png' })
  await page.click('.first button:has-text("Improved")')
  await reachesMenu(page, 'mouse')
  const now = await chosen(page)
  say(same(now, { look: 'high', improved: true, rules: true }), 'modern and improved', now)

  await page.reload()
  await reachesMenu(page, 'second visit')
  const again = await chosen(page)
  say(same(again, now), 'the choice is kept', again)
  await page.context().close()
}
{
  const page = await visitor()
  await asked(page, 'Graphics')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await asked(page, 'Gameplay')
  await page.keyboard.press('Escape')
  await asked(page, 'Graphics')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await asked(page, 'Gameplay')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await reachesMenu(page, 'keys')
  const now = await chosen(page)
  say(same(now, { look: 'off', improved: false, rules: false }), 'classic and original', now)
  await page.context().close()
}
{
  const page = await visitor({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await asked(page, 'Graphics')
  await page.waitForTimeout(1000)
  await page.screenshot({ path: 'work/welcome-phone.png' })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'work/welcome-phone-flat.png' })
  await page.tap('.first button:has-text("Classic")')
  await asked(page, 'Gameplay')
  await page.waitForTimeout(1000)
  await page.screenshot({ path: 'work/welcome-phone-gameplay.png' })
  await page.tap('.first button:has-text("Improved")')
  await reachesMenu(page, 'fingers')
  await page.reload()
  await reachesMenu(page, 'both as they are for everybody, second visit')
  await page.context().close()
}
{
  const page = await visitor()
  await page.route('**/windows/first/page*', route => route.abort())
  await page.reload()
  await reachesMenu(page, 'without its file')
  await page.context().close()
}
await browser.close()
console.log(bad ? `${bad} BAD` : 'all good')
process.exitCode = bad ? 1 : 0
