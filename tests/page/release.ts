/**
 * A new release while pages are open. For about a minute some servers of Cloudflare still have the last one, and
 * later nobody has its files. The page must wait for what is missing, go on by itself, and never mix two releases.
 *
 *     node tests/page/release.ts [chromium | firefox | webkit]
 *
 * It needs the engine and the packs, and makes two builds in work/release/. All pages are open at the same time, for
 * two minutes. What it says at the end of a line: how often the page was loaded, and how many files were missing.
 */
import type { Page } from 'playwright-core'
import type { Game } from '../../bridge/game.ts'
import { OPTIONS, TITLE_PAGE } from '../../bridge/situation.ts'
import type { Settings } from '../../app/parts.ts'
import { builds, host, open, ROOT, type Site } from './releases.ts'

declare const [game, settings]: [Game, Settings]
declare const play: (mission: number) => Promise<void>

const [kind = 'chromium'] = process.argv.slice(2)
/** In milliseconds: a file may be missing for so long, and nothing here takes longer than that. */
const [ARRIVES, LONGEST] = [90_000, 140_000]

console.log(process.version, kind)
const { first, second, both } = await builds()
const browser = await open(kind)
let bad = 0
const start = performance.now()
const seconds = () => ((performance.now() - start) / 1000).toFixed(0)

/** One page at one host. The script says what has to be true. */
async function run(
  name: string,
  site: Site,
  script: (
    page: Page,
    check: (good: boolean, what: string) => void,
    says: string[]
  ) => Promise<void>,
  address = ''
) {
  const context = await browser.newContext({ viewport: { width: 640, height: 480 } })
  const page = await context.newPage()
  page.setDefaultTimeout(LONGEST)
  let loads = 0
  page.on('framenavigated', () => loads++)
  page.on('pageerror', error => check(false, `an error: ${error.message}`))
  /** All that stood on the page, and what the console complained about. */
  const says: string[] = []
  page.on('console', message => message.type() === 'error' && says.push(message.text()))
  await page.exposeFunction('told', (text: string) => says.push(text))
  await page.addInitScript(() =>
    setInterval(() => {
      const text = ['message', 'card']
        .map(id => document.getElementById(id)?.textContent)
        .find(Boolean)
      if (!text || text === Reflect.get(globalThis, 'before')) return
      Reflect.set(globalThis, 'before', text)
      Reflect.get(globalThis, 'told')(text)
    }, 100)
  )
  const check = (good: boolean, what: string) => {
    if (!good) bad++
    console.log(
      `${good ? '    ' : 'BAD '}${seconds()} s ${name}: ${what} (${loads} loads, ${site.missing.length} missing)`
    )
  }
  try {
    await page.goto(site.address + address, { waitUntil: 'commit' })
    await script(page, check, says)
    // Nobody but the player loads a page that has begun
    if (loads > 1 && name !== 'servers in turn' && name !== 'no program yet')
      check(false, 'it was loaded again')
  } catch (error) {
    check(false, String(error))
    console.log(says)
  }
  await context.close()
}
const begins = (page: Page) => page.waitForFunction('globalThis.drawn && flow.ready')
const errors = (says: string[]) =>
  says.filter(text => !/New version|Failed to load resource/.test(text))
const options = (page: Page) =>
  page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
const ARRIVING = /just arriving/

/** From the first one on for so long. */
const during = (time: number) => {
  let begin: number | undefined
  return () => performance.now() - (begin ??= performance.now()) < time
}
const [mixes, stands, turns] = [during(25_000), during(15_000), during(25_000)]
let turn = 0

await Promise.all([
  run(
    'no program yet',
    await host(path => (path !== 'index.html' && mixes() ? first : second)),
    async (page, check, says) => {
      await begins(page)
      check(
        errors(says).every(text => /connection is gone/.test(text)),
        `a new page at old servers goes on, says ${JSON.stringify(errors(says))}`
      )
    }
  ),
  run(
    'servers in turn',
    await host(() => (turns() && turn++ % 2 ? first : second)),
    async (page, check) => {
      await begins(page)
      await page.waitForFunction(menu => game.globals.menu === menu, TITLE_PAGE)
      await options(page)
      await page.waitForSelector('.pop-window')
      check(true, 'the game and a window')
    }
  ),
  (async () => {
    const site = await host(path => (/^(engine|packs)/.test(path) && stands() ? first : second))
    await run('another engine', site, async (page, check, says) => {
      await begins(page)
      check(
        says.some(text => ARRIVING.test(text)),
        'it says that something arrives'
      )
      const engines = site.given.filter(path => path.endsWith('.wasm'))
      check(String(engines) === 'engine/engine.second.wasm', `its own engine: ${engines}`)
    })
  })(),
  (async () => {
    const site = await host(() => first)
    await run('one release later', site, async (page, check, says) => {
      await begins(page)
      site.pick = () => both
      await page.evaluate(() => {
        settings.set('2d-hd', 'high')
        settings.set('smooth edges', 'smaa')
      })
      await page.waitForFunction(menu => game.globals.menu === menu, TITLE_PAGE)
      await options(page)
      await page.waitForSelector('.pop-window')
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.state.turn > 5)
      check(
        !site.missing.length && !errors(says).length,
        `an old page finds all: ${site.missing} ${errors(says)}`
      )
      const given = ['page', 'hd', 'SMAANode', 'finer-worker', 'details-worker']
      const absent = given.filter(file => !site.given.some(path => path.includes(`/${file}-`)))
      check(!absent.length, `all kinds of files were asked for, but ${absent}`)
    })
  })(),
  (async () => {
    const site = await host(() => first)
    await run('many releases later', site, async (page, check, says) => {
      await begins(page)
      await page.evaluate(() => play(1))
      site.pick = () => second
      const before = performance.now()
      await page.evaluate(() => settings.set('2d-hd', 'high'))
      await page.waitForFunction(
        from => game.state.turn > from + 20,
        await page.evaluate(() => game.state.turn)
      )
      await page.screenshot({ path: `${ROOT}/${kind}-waits.png` })
      check(!errors(says).length, 'an old page wants another look, and the game goes on meanwhile')
      while (!errors(says).length && performance.now() - before < LONGEST)
        await page.waitForTimeout(500)
      check(
        /\/hd-|^page: Error/.test(errors(says)[0]!) && performance.now() - before > ARRIVES,
        `after a while it gives up: ${errors(says)}`
      )
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.globals.level_number === 2 && game.state.turn > 5)
      check(true, 'the next mission, in the old look')
    })
  })(),
  (async () => {
    // The page of the settings is one of these
    const site = await host(path => (path.startsWith('assets/page-') ? 'nowhere' : second))
    await run('no settings', site, async (page, check, says) => {
      await begins(page)
      await page.waitForFunction(menu => game.globals.menu === menu, TITLE_PAGE)
      await options(page)
      await page.waitForFunction(() =>
        /A file is missing/.test(document.getElementById('card')?.textContent ?? '')
      )
      check(true, `after a while it says so: ${errors(says).at(-1)}`)
    })
  })(),
  (async () => {
    await run('no line', await host(() => second), async (page, check) => {
      let works = false
      await page.route(/assets\/page-/, async route => {
        if (!works) return route.abort()
        await page.waitForTimeout(1500)
        return route.continue()
      })
      await begins(page)
      await page.waitForFunction(menu => game.globals.menu === menu, TITLE_PAGE)
      await options(page)
      await page.waitForFunction(() =>
        document.getElementById('message')!.textContent!.startsWith('The settings do not come')
      )
      works = true
      await options(page)
      const flags = () =>
        page.evaluate(() => `${game.globals.level_flags} ${game.globals.level_flags_2}`)
      const before = await flags()
      for (const key of ['ArrowDown', 'Enter', 'ArrowDown', 'Enter'])
        await page.keyboard.press(key, { delay: 40 })
      const shown = await page.locator('.pop-window').count()
      check(
        !shown && before === (await flags()),
        'the keys change nothing before the settings are there'
      )
      await page.waitForSelector('.pop-window')
      check(true, 'with a line they come')
    })
  })(),
  run(
    'no engine',
    await host(path => (path.startsWith('engine/') ? 'nowhere' : second)),
    async (page, check, says) => {
      await page.waitForFunction(() =>
        /A file is missing/.test(document.getElementById('card')?.textContent ?? '')
      )
      check(
        ARRIVING.test(says.find(text => !/Failed to load/.test(text))!) &&
          Number(seconds()) > ARRIVES / 1000,
        'it waits, and says so at the end'
      )
    }
  ),
])
await browser.close()
console.log(bad ? `BAD ${bad} times` : 'Files are never missing for long')
process.exit(bad ? 1 : 0)
