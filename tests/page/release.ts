/**
 * A new release while pages are open. For about a minute some servers of Cloudflare still have the last one, and
 * later nobody has its files. The page must wait for what is missing, go on by itself, and never mix two releases.
 *
 *     node tests/page/release.ts [chromium | firefox | webkit]
 *
 * While a file of a look is slow or missing, the game goes on in the old one. The page is only covered once the files
 * are there and the look is made, and the picture is never black.
 *
 * It needs the engine and the packs, and makes two builds in work/release/. All pages are open at the same time, for
 * two minutes. What it says at the end of a line: how often the page was loaded, and how many files were missing.
 */
import type { Page } from 'playwright-core'
import type { Game } from '../../bridge/game.ts'
import { OPTIONS, TITLE_PAGE } from '../../bridge/situation.ts'
import type { Picture, Settings } from '../../app/parts.ts'
import { PRESETS } from '../../app/picture/settings.ts'
import type { Stage } from '../../app/picture/stage.ts'
import { BROKEN, builds, host, open, ROOT, type Site } from './releases.ts'

declare const [game, settings, picture]: [Game, Settings, Picture]
declare const flow: { ready: boolean }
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
const NOTHING_COMES = /The files of the game do not come/
/** The page says it where the player sees it. */
const saysNothingComes = (page: Page) => page.locator('#message', { hasText: NOTHING_COMES })

// What one sees while a look comes --------------------------------------------------------------

/** Files that are only needed for a look. */
const [HD, SMAA] = [/\/hd-/, /\/SMAANode-/]
/** So long a slow one takes, and so long the page may be covered while it is still on its way, in milliseconds. */
const [SLOW, SHORT] = [8000, 100]

declare const seen: { covered: number; black: number }
/** Counts from now on for how many milliseconds the page is covered, and black without a word. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const isNew = !('seen' in globalThis)
    const now = Object.assign(globalThis, { seen: { covered: 0, black: 0 } })
    if (!isNew) return
    let last = performance.now()
    setInterval(() => {
      const time = performance.now() - last
      last += time
      if (document.getElementById('loader')!.className !== 'late') now.seen.covered += time
      else if (!picture.works) now.seen.black += time
    }, 10)
  })
/** With the ticks of the game. Its turns would wait while a message box is open. */
const seenOn = (page: Page) => page.evaluate(() => ({ ...seen, tick: game.globals.frame_counter }))
/** A whole look at once, as `setPreset` does it. */
const chooseLook = (page: Page, name: string) =>
  page.evaluate(values => {
    for (const one of settings.all) if (one.name in values) settings.set(one.name, values[one.name])
  }, PRESETS[name]!)
const levelOf = (page: Page) =>
  page.evaluate(() => (picture.inside()?.stage as Stage | undefined)?.hd?.level)
const isHd = (page: Page) =>
  page.waitForFunction(
    () => (picture.inside()?.stage as Stage | undefined)?.hd && picture.isSettled
  )
/** In the page: the squares of the land. True if it has another style than before, a moment later and without a cover. */
async function changesLand(page: Page): Promise<boolean> {
  const before = await page.evaluate(() => {
    const now = picture.looks.landPixels
    settings.set('land style', !settings.get('land style'))
    return now
  })
  await page.waitForTimeout(1000)
  return before !== (await page.evaluate(() => picture.looks.landPixels))
}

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
      const given = ['page', 'hd', 'SMAANode', 'finer-worker', 'pictures-worker', 'rows-worker']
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
      await watch(page)
      const before = performance.now()
      await chooseLook(page, '2D-HD')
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
      await page.waitForFunction(() => picture.isSettled)
      check(await changesLand(page), 'another setting still counts')
      const { covered, black } = await seenOn(page)
      check(
        covered + black < SHORT,
        `covered for ${covered.toFixed()} ms and black for ${black.toFixed()} ms`
      )
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.globals.level_number === 2 && game.state.turn > 5)
      check(!(await levelOf(page)), 'the next mission, in the old look')
      site.pick = () => both
      await page.evaluate(() => play(3))
      await isHd(page)
      check(true, 'the files are back, and the mission after it has the new look')
    })
  })(),
  (async () => {
    const site = await host(() => second)
    site.wait = path => (HD.test(path) || SMAA.test(path) ? SLOW : 0)
    await run('a slow look', site, async (page, check, says) => {
      await begins(page)
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.state.turn > 5)
      await page.evaluate(() => void game.engine.call('open_pause_menu'))
      await page.waitForTimeout(500)
      await options(page)
      await page.locator('.pop-tabs button', { hasText: 'Graphics' }).click()
      const look = page.locator('.pop-row', { has: page.getByText('Look', { exact: true }) })
      await look.locator('.pop-dropdown > button').click()
      await watch(page)
      await look.locator('.pop-options button', { hasText: '2D-HD' }).click()
      const comes = page.waitForResponse(response => HD.test(response.url()))
      let isHere = false
      void comes.then(() => (isHere = true))
      await page.waitForTimeout(1000)
      const view = page.locator('.pop-row', { has: page.getByText('View', { exact: true }) })
      await view.locator('input').press('ArrowRight', { timeout: SLOW / 4 })
      await page.waitForFunction(() => picture.looks.seen > 1)
      check(!isHere, 'the window can be used while the look comes, and what he changes counts')
      await page.evaluate(() => void game.engine.call('leave_pause_menu'))
      const from = await seenOn(page)
      await page.waitForTimeout(SLOW / 4)
      const to = await seenOn(page)
      check(!isHere && to.tick > from.tick + 10, `it plays on: tick ${from.tick} to ${to.tick}`)
      check(
        to.covered + to.black < SHORT,
        `covered ${to.covered.toFixed()} ms, black ${to.black.toFixed()} ms`
      )
      await isHd(page)
      const there = await seenOn(page)
      check(there.covered > SHORT && !there.black, `then covered for ${there.covered.toFixed()} ms`)

      await watch(page)
      const before = await seenOn(page)
      await page.evaluate(() => settings.set('smooth edges', 'smaa'))
      await page.waitForTimeout(SLOW / 2)
      const now = await seenOn(page)
      check(
        now.tick > before.tick + 20 && now.covered + now.black < SHORT,
        `a slow SMAA: tick ${before.tick} to ${now.tick}, covered ${now.covered.toFixed()} ms`
      )
      await page.waitForFunction(() => picture.smooth === 'smaa' && picture.isSettled)
      check(!errors(says).length, `both are there: ${errors(says)}`)
    })
  })(),
  (async () => {
    const site = await host(() => second)
    site.wait = path => (HD.test(path) ? SLOW : 0)
    await run('a slow look in the queue', site, async (page, check) => {
      await begins(page)
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.state.turn > 5)
      await watch(page)
      const { tick: from } = await seenOn(page)
      await page.evaluate(async () => {
        for (const [name, value] of [
          ['model detail', 'ultra'],
          ['land style', true],
          ['2d-hd', 'high'],
        ] as const) {
          settings.set(name, value)
          await new Promise(done => setTimeout(done, 30))
        }
      })
      await page.waitForTimeout(SLOW / 2)
      const { tick: to, covered, black } = await seenOn(page)
      await page.screenshot({ path: `${ROOT}/${kind}-queue.png` })
      check(
        to > from + 20 && covered + black < SHORT,
        `tick ${from} to ${to}, covered ${covered.toFixed()} ms, black ${black.toFixed()} ms`
      )
      // He does not want it any more, and wants it again
      await page.evaluate(() => settings.set('2d-hd', 'off'))
      await page.waitForFunction(() => picture.isSettled)
      check(!(await levelOf(page)), 'nobody waits for what he does not want any more')
      await page.evaluate(() => settings.set('2d-hd', 'high'))
      await isHd(page)
      check(!(await seenOn(page)).black, 'and then it comes')
    })
  })(),
  (async () => {
    const site = await host(() => second)
    // Longer than the page waits for an answer
    site.wait = path => (HD.test(path) ? 60_000 : 0)
    await run('a line that stalls', site, async (page, check, says) => {
      await begins(page)
      await page.evaluate(() => play(2))
      await watch(page)
      await chooseLook(page, '2D-HD')
      await saysNothingComes(page).waitFor()
      check(await changesLand(page), `another setting counts after ${errors(says)}`)
      const { tick: from } = await seenOn(page)
      await page.waitForTimeout(3000)
      const { tick: to, covered, black } = await seenOn(page)
      check(
        to > from + 15 && covered + black < SHORT,
        `tick ${from} to ${to}, covered ${covered.toFixed()} ms, black ${black.toFixed()} ms`
      )
    })
  })(),
  (async () => {
    const site = await host(() => second)
    await run('a host that fails', site, async (page, check) => {
      await begins(page)
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.state.turn > 5)
      await watch(page)
      site.pick = () => BROKEN
      await chooseLook(page, '2D-HD')
      await saysNothingComes(page).waitFor()
      await page.screenshot({ path: `${ROOT}/${kind}-fails.png` })
      const { tick: from } = await seenOn(page)
      check(await changesLand(page), 'it says so, and another setting counts')
      const { tick: to, covered, black } = await seenOn(page)
      check(
        to > from + 5 && covered + black < SHORT,
        `tick ${from} to ${to}, covered ${covered.toFixed()} ms, black ${black.toFixed()} ms`
      )
      // A mission does not come either, and that counts more than a look
      await page.evaluate(() => void play(3))
      const tries = page.locator('#message', { hasText: 'A key or a click tries again' })
      await tries.waitFor()
      await page.evaluate(() => settings.set('smooth edges', 'smaa'))
      await page.waitForFunction(() => picture.isSettled)
      check((await tries.count()) === 1, 'the page still says that it tries again')
      site.pick = () => second
      await page.waitForFunction(() => game.globals.level_number === 3 && flow.ready)
      await isHd(page)
      check(
        (await page.evaluate(() => picture.smooth)) === 'smaa',
        'the mission comes by itself, in the new look'
      )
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
