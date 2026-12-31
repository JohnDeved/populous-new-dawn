/**
 * The questions for a new player, in the running page: with the mouse, the keys and fingers, on a second
 * visit, before a mission or a match, and when a file of theirs does not come. What he came for has to come each time.
 *
 *     node tests/page/welcome.ts [--card]        with the graphics card, which is faster
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/welcome-*.png.
 */
import { mkdirSync } from 'node:fs'
import type { BrowserContextOptions, Page } from 'playwright-core'
import type { Settings } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { IMPROVED, MENUS, MULTIPLAYER, PLAYING } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { shows } from './screens.ts'

declare const game: Game
declare const settings: Settings

const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
/** The page of the questions: its name while we work on it, and in a build. */
const FILES = /windows\/first\/page|assets\/page-/
mkdirSync('work', { recursive: true })
const browser = await openBrowser(process.argv.includes('--card'))
let bad = 0
function say(good: boolean, text: string, more: unknown = '') {
  if (!good) bad++
  console.log(`${good ? 'good' : 'BAD '} ${text} ${more === '' ? '' : JSON.stringify(more)}`)
}

/** Nobody is asked while a program drives the page, so it must not look like one. */
async function visitor(size: BrowserContextOptions = {}, search = ''): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...size })
  await context.addInitScript(() =>
    Object.defineProperty(navigator, 'webdriver', { get: () => false })
  )
  const page = await context.newPage()
  page.on('pageerror', ({ message }) => say(false, 'an error of the page', message))
  // A room that never answers
  await page.routeWebSocket(/./, line => {
    if (new URL(line.url()).host === new URL(PAGE).host) line.connectToServer()
  })
  await page.goto(PAGE + search)
  return page
}
const asked = (page: Page, title: string) =>
  page.waitForSelector(`.first h1 > b:text("${title}")`, { timeout: 20_000 })
async function reachesMenu(page: Page, text: string) {
  await shows(page, MENUS)
  say((await page.locator('.first').count()) === 0, `${text}: the menu comes`)
}
const chosen = (page: Page) =>
  page.evaluate(
    improved => ({
      look: settings.get('2d-hd') as string,
      improved: settings.get('improved') as boolean,
      engine: (game.globals.session_flags_2 & improved) !== 0,
    }),
    IMPROVED
  )
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

{
  const page = await visitor()
  await asked(page, 'Graphics')
  await page.waitForTimeout(1500)
  const border = await page.$eval('.first-cut', ({ style }) => parseFloat(style.left))
  say(border < 45, 'the border shows more of the modern look first', border)
  const cursors = await page.$$eval('.first, .first button', all =>
    all.map(one => getComputedStyle(one).cursor)
  )
  say(
    same(cursors, ['default', 'pointer', 'pointer']),
    'the pointer tells what one can click',
    cursors
  )
  await page.screenshot({ path: 'work/welcome-graphics.png' })

  await page.mouse.move(300, 300)
  await page.waitForTimeout(1000)
  // In the very picture that comes after a move
  await page.evaluate(() => {
    const places: [number, number][] = []
    const look = ({ clientX }: PointerEvent) =>
      requestAnimationFrame(() => {
        const cut = document.querySelector<HTMLElement>('.first-cut')
        if (cut) places.push([clientX / innerWidth, parseFloat(cut.style.left) / 100])
      })
    // The place of the windows lets none of them out
    addEventListener('pointermove', look, true)
    Object.assign(globalThis, { places })
  })
  await page.mouse.move(900, 320, { steps: 12 })
  await page.waitForTimeout(100)
  const ways = (
    await page.evaluate(() => Reflect.get(globalThis, 'places') as [number, number][])
  ).map(([pointer, at]) => Math.abs(pointer - at))
  say(ways.length > 5 && Math.max(...ways) < 0.001, 'the border stays with the pointer', ways)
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
  say(same(now, { look: 'high', improved: true, engine: true }), 'modern and improved', now)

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
  say(same(now, { look: 'off', improved: false, engine: false }), 'classic and original', now)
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
for (const [search, screen, menu] of [
  ['?mission=1', PLAYING],
  ['?match=new', MENUS, MULTIPLAYER],
] as const) {
  const page = await visitor({}, search)
  await asked(page, 'Graphics')
  await page.click('.first button:has-text("Classic")')
  await asked(page, 'Gameplay')
  await page.waitForTimeout(1200)
  await page.click('.first button:has-text("Original")')
  await shows(page, screen, menu)
  const now = await chosen(page)
  // A match has its own rule for the engine, once it begins
  say(same(now, { look: 'off', improved: false, engine: false }), `${search}: asked before`, now)
  await page.screenshot({ path: `work/welcome-${screen}.png` })
  await page.reload()
  await shows(page, screen, menu)
  say((await page.locator('.first').count()) === 0, `${search}: once`)
  await page.context().close()
}
{
  // Before there were questions for him he came into a match, and loads the page again in the middle of it
  const code = 'abcdefghijklmn'
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  await context.addInitScript(room => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false })
    localStorage.settings ??= '{"welcomed":false}'
    localStorage.match ??= JSON.stringify({ [room]: '0123456789abcdef0123456789abcdef' })
  }, code)
  const page = await context.newPage()
  await page.routeWebSocket(/match\.stonehead\.app/, () => {})
  await page.goto(`${PAGE}?match=${code}`)
  await shows(page, MENUS, MULTIPLAYER)
  say((await page.locator('.first').count()) === 0, 'back into a match: nobody is asked')
  await page.goto(PAGE)
  await asked(page, 'Graphics')
  say(true, 'and the next time he is')
  await context.close()
}
for (const search of ['?nowelcome', '?nowelcome&mission=1', '?watch=speedrun-3']) {
  const page = await visitor({}, search)
  await shows(page, search === '?nowelcome' ? MENUS : PLAYING)
  say((await page.locator('.first').count()) === 0, `${search}: nobody is asked`)
  await page.context().close()
}
{
  const page = await visitor()
  await page.route(FILES, route => route.abort())
  await page.reload()
  await reachesMenu(page, 'without its file')
  await page.context().close()
}
{
  // Nothing is cut off, and the wall fills every window
  const page = await visitor()
  await asked(page, 'Graphics')
  for (const question of ['Graphics', 'Gameplay']) {
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [844, 390],
      [1280, 720],
      [2560, 1080],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(400)
      const cut = await page.$$eval('.first :is(b, small)', words =>
        words.flatMap(word => {
          const { left, top, right, bottom } = word.getBoundingClientRect()
          const { left: from, right: to } = word.parentElement!.getBoundingClientRect()
          const beside = word.closest('button') && (left < from - 1 || right > to + 1)
          const out = left < 0 || top < 0 || right > innerWidth || bottom > innerHeight
          return beside || out ? [word.textContent] : []
        })
      )
      say(!cut.length, `${question} at ${width} x ${height}`, cut)
    }
    if (question === 'Graphics') await page.click('.first button:has-text("Modern")')
  }
  // Also at once, while somebody drags the edge of the window
  await page.setViewportSize({ width: 900, height: 600 })
  await page.waitForTimeout(500)
  await page.setViewportSize({ width: 1500, height: 840 })
  // The page hears of it with its next picture, long before the new wall is made
  const uncovered = await page.$eval('.first-wall', async one => {
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    const { right, bottom } = one.getBoundingClientRect()
    return [innerWidth - right, innerHeight - bottom].map(size => Math.max(Math.round(size), 0))
  })
  say(same(uncovered, [0, 0]), 'the wall covers a window that grows', uncovered)
  await page.context().close()
}
{
  // On a slow line something moves until the questions stand there
  const page = await visitor()
  await page.route(FILES, async route => {
    await new Promise(done => setTimeout(done, 3000))
    await route.continue()
  })
  await page.reload()
  await page.waitForFunction('globalThis.flow')
  await page.waitForTimeout(1500)
  say(await page.locator('#loader').isVisible(), 'the loader shows while they come')
  await asked(page, 'Graphics')
  await page.waitForTimeout(500)
  say(!(await page.locator('#loader').isVisible()), 'and goes when they are there')
  // A second press that comes too fast answers nothing, and does not end the film
  await page.dblclick('.first button:has-text("Modern")')
  const seen = await page.$$eval('.first-rows button', all =>
    all.map(one => getComputedStyle(one).visibility)
  )
  say(same(seen, ['hidden', 'hidden']), 'answers that are not seen yet cannot be chosen', seen)
  await asked(page, 'Gameplay')
  await page.waitForTimeout(300)
  say((await page.locator('.first h1').innerText()) === 'Gameplay', 'a double click answers once')
  await page.dblclick('.first button:has-text("Improved")')
  await page.waitForFunction('globalThis.films?.playing', undefined, { timeout: 20_000 })
  await page.waitForTimeout(400)
  say(Boolean(await page.evaluate('films.playing')), 'and the logo plays')
  await page.context().close()
}
{
  // Without the large film the small one plays
  const page = await visitor({ viewport: { width: 2560, height: 1080 } })
  await page.route(/looks-large/, route => route.abort())
  const asks: string[] = []
  page.on('request', request => {
    if (request.url().includes('.mp4')) asks.push(request.url())
  })
  await page.reload()
  await asked(page, 'Graphics')
  for (let i = 0; i < 40 && (!asks.length || asks.at(-1)!.includes('looks-large')); i++)
    await page.waitForTimeout(250)
  say(
    asks.length > 0 && !asks.at(-1)!.includes('looks-large'),
    'without the large film the small one comes'
  )
  await page.context().close()
}
await browser.close()
console.log(bad ? `${bad} BAD` : 'all good')
process.exitCode = bad ? 1 : 0
