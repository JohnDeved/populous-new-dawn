/**
 * The card for a new version, with two releases of the page: it only shows in a menu, a game goes on where it was, and
 * the page never loads itself again.
 *
 *     node tests/page/update.ts [--browser chromium | firefox | webkit] [--pictures FOLDER] [name ...]
 *
 * It needs the engine and the packs, and makes the builds of releases.ts. The page looks at the site every second
 * here. Names choose some of the runs. With a folder it makes pictures of each state in three sizes.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { BrowserContext, Page } from 'playwright-core'
import type { Flow } from '../../app/flow.ts'
import type { Saves, Settings } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import {
  LOAD_MENU,
  MAIN_MENU,
  MENU_OPEN,
  OPTIONS,
  STAR_MAP,
  TITLE_PAGE,
} from '../../bridge/situation.ts'
import { builds, host, open, type Site } from './releases.ts'

declare const [game, settings]: [Game, Settings]
declare const [flow, saves]: [Flow, Saves]
declare const mods: { running: string[] }
declare const reports: { open(): void }

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { browser: { type: 'string', default: 'chromium' }, pictures: { type: 'string' } },
})
const LONGEST = 140_000
/** So long nothing may happen by itself after something went wrong. */
const STAYS = 12_000
const SIZES = { small: [1280, 720], phone: [390, 844], large: [1920, 1080] } as const
const { pictures } = values
if (pictures) mkdirSync(pictures, { recursive: true })

const { first, second, both } = await builds()
const browser = await open(values.browser)
let bad = 0

class Tab {
  readonly page: Page
  readonly site: Site
  readonly name: string
  loads = 0
  constructor(page: Page, site: Site, name: string) {
    this.page = page
    this.site = site
    this.name = name
    page.setDefaultTimeout(LONGEST)
    page.on('request', request => request.isNavigationRequest() && this.loads++)
    page.on('pageerror', ({ message }) => {
      // WebKit says this at every new load, because the old page still packs its last save
      if (!message.endsWith('due to access control checks.'))
        this.check(false, `an error: ${message}`)
    })
  }
  check(good: boolean, what: string) {
    if (!good) bad++
    console.log(`${good ? '    ' : 'BAD '}${this.name}: ${what}`)
  }
  async go(address = '') {
    await this.page.goto(this.site.address + address, { waitUntil: 'commit' })
    await this.begins()
  }
  begins = () => this.page.waitForFunction('globalThis.drawn && flow.ready')
  /** The words of the card, once they have these in them. */
  async card(words: RegExp): Promise<string> {
    await this.page
      .waitForFunction(
        source => new RegExp(source).test(document.getElementById('card')?.textContent ?? ''),
        words.source
      )
      .catch(async () => this.check(false, `no card with ${words}: ${await this.words()}`))
    return this.words()
  }
  words = () => this.page.evaluate(() => document.getElementById('card')?.textContent ?? '')
  async press(button: string) {
    // It takes no click that was meant for something else
    await this.page.waitForTimeout(600)
    await this.page.click(`#card button:text-is("${button}")`)
  }
  async menu(menu: number) {
    await this.page.evaluate(one => flow.title(one), menu)
    await this.begins()
  }
  async pause() {
    await this.page.evaluate(() => void game.engine.call('open_pause_menu'))
    await this.page.waitForTimeout(500)
  }
  async photo(state: string) {
    if (!pictures) return
    const before = this.page.viewportSize()!
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      await this.page.setViewportSize({ width, height })
      await this.page.waitForTimeout(700)
      await this.page.screenshot({ path: join(pictures, `${state}-${name}.png`) })
    }
    await this.page.setViewportSize(before)
  }
  /** Nothing loads for a while, after so many loads. */
  async stays(loads: number, what: string) {
    await this.page.waitForTimeout(STAYS)
    this.check(this.loads === loads, `${what}: ${this.loads} loads`)
  }
}

async function tab(site: Site, name: string, context?: BrowserContext): Promise<Tab> {
  const [width, height] = SIZES.small
  const own = context ?? (await browser.newContext({ viewport: { width, height } }))
  const page = await own.newPage()
  await page.addInitScript(() => {
    const wait = setTimeout
    const fast = (then: () => void, time = 0) =>
      wait(then, time === 30_000 || time === 300_000 ? 1000 : time)
    Object.assign(globalThis, { setTimeout: fast })
  })
  return new Tab(page, site, name)
}

const ARRIVES = /just arriving/
const NEW = /^New version.*LaterUpdate$/
const OLD = /old version is gone.*Update$/
/** The game as the player left it. */
const place = (page: Page) =>
  page.evaluate(() => {
    const { globals, state, player } = game
    const { level_number, interface_state } = globals
    const { camera_x, camera_y, camera_angle } = player
    return `mission ${level_number}, screen ${interface_state}, turn ${state.turn}, camera ${camera_x} ${camera_y} ${camera_angle}`
  })
const isPaused = (page: Page) =>
  page.evaluate(bit => (game.globals.level_flags_1 & bit) !== 0, MENU_OPEN)
/** The page of the second release, by its own engine. */
const isSecond = (page: Page) =>
  page.evaluate(() =>
    performance.getEntriesByType('resource').some(({ name }) => name.includes('engine.second'))
  )
/** A page of the old release, at a site that has the new one by now. */
async function old(name: string, address = '', context?: BrowserContext) {
  const site = await host(() => first)
  const one = await tab(site, name, context)
  await one.go(address)
  return { site, one, page: one.page }
}
const inMission = async (name: string, address = '?mission=2') => {
  const all = await old(name, address)
  await all.page.waitForFunction(() => game.state.turn > 12)
  return all
}

const runs: Record<string, () => Promise<void>> = {
  async menu() {
    const { site, one, page } = await old('menu')
    await one.menu(MAIN_MENU)
    let whole = false
    site.pick = path => (whole || path === 'release.json' ? both : first)
    await page.waitForTimeout(5000)
    one.check(!(await one.words()), 'nothing while a file of the new version is missing')
    whole = true
    await one.card(NEW)
    await one.photo('1-menu')
    // The keys and clicks beside it are the menu's
    await page.keyboard.press('ArrowDown', { delay: 80 })
    await page.mouse.move(640, 320)
    await page.waitForTimeout(200)
    await page.mouse.click(640, 320, { delay: 80 })
    await page.waitForFunction(menu => game.globals.menu === menu, LOAD_MENU)
    one.check(NEW.test(await one.words()), 'the menu below it goes on')
    await one.menu(MAIN_MENU)
    await one.press('Later')
    await page.waitForFunction(() => document.querySelector('#card.tag'))
    await one.photo('2-later')
    await one.press('New version')
    await one.card(NEW)
    // By key, and Esc gives them back
    await page.keyboard.press('Shift+Tab')
    await page.waitForTimeout(500)
    const at = () => page.evaluate(() => (document.activeElement as HTMLButtonElement).innerText)
    const reached = await at()
    await page.keyboard.press('Escape')
    one.check(reached === 'Later' && (await at()) !== 'Later', `Shift+Tab leads to ${reached}`)
    await page.evaluate(() => void settings.set('music', 0.5))
    const kept = await page.evaluate(() => JSON.stringify(localStorage))
    await page.focus('#card button:last-child')
    await page.waitForTimeout(500)
    await page.keyboard.press('Enter')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    const now = await page.evaluate(() => game.globals.menu)
    one.check((await isSecond(page)) && now === MAIN_MENU, 'the new version, in the main menu')
    one.check(kept === (await page.evaluate(() => JSON.stringify(localStorage))), 'settings stay')
    await one.stays(2, `nothing more happens, the card says "${await one.words()}"`)
    one.check(!(await one.words()), 'and it is gone')
    await page.reload()
    await one.begins()
    await page.waitForFunction(menu => game.globals.menu === menu, TITLE_PAGE)
    one.check(true, 'loaded once more it begins with the title')
  },

  async mission() {
    const { site, one, page } = await inMission('mission')
    await page.evaluate(() => saves.save(1, 'Mine'))
    site.pick = () => both
    await page.waitForTimeout(6000)
    one.check(!(await one.words()), 'nothing while he plays')
    await one.pause()
    await one.card(/goes on right here/)
    await one.photo('3-pause')
    const before = await place(page)
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    await page.waitForTimeout(500)
    const after = await place(page)
    one.check(before === after && (await isSecond(page)), `${before}, and then ${after}`)
    one.check(await isPaused(page), 'it waits in its menu')
    const own = await page.evaluate(() => saves.list().filter(({ slot }) => slot < 9))
    one.check(own.length === 1 && own[0]!.name === 'Mine', 'his own places are as they were')
    await one.photo('3-pause-after')
    await one.stays(2, 'nothing more happens')
    await page.keyboard.press('Escape', { delay: 80 })
    await page.waitForFunction(bit => !(game.globals.level_flags_1 & bit), MENU_OPEN)
    await page.reload()
    await one.begins()
    const turn = await page.evaluate(() => game.state.turn)
    one.check(turn < 20, 'loaded once more the address counts again')
  },

  async map() {
    const { site, one, page } = await old('star map', '?mission=3&campaign')
    site.pick = () => both
    await one.card(/goes on right here/)
    await one.photo('4-map')
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    const [screen, won] = await page.evaluate(() => [
      game.globals.interface_state,
      saves.newest()?.mission,
    ])
    one.check(screen === STAR_MAP && won === 0 && (await isSecond(page)), 'the star map again')
  },

  async tutorial() {
    const { site, one, page } = await old('tutorial')
    await page.evaluate(() => flow.play(79, 'tutorial'))
    site.pick = () => both
    await page.waitForTimeout(6000)
    await one.pause()
    await page.waitForTimeout(3000)
    one.check((await isPaused(page)) && !(await one.words()), 'it cannot be saved, so no card')
    await one.menu(MAIN_MENU)
    await one.card(NEW)
  },

  async mods() {
    const { site, one, page } = await inMission('mods', '?mission=2&mods=example')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    const before = await place(page)
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    const running = await page.evaluate(() => mods.running.join())
    const after = await place(page)
    one.check(before === after && running === 'Feast Day', `${after} with ${running}`)
  },

  async tabs() {
    const [width, height] = SIZES.small
    const context = await browser.newContext({ viewport: { width, height } })
    const site = await host(() => first)
    const all = [await tab(site, 'tab 1', context), await tab(site, 'tab 2', context)]
    for (const [i, one] of all.entries()) await one.go(`?mission=${i + 2}`)
    site.pick = () => both
    const before: string[] = []
    for (const one of all) {
      await one.page.bringToFront()
      await one.pause()
      await one.card(NEW)
      before.push(await place(one.page))
    }
    await Promise.all(all.map(one => one.press('Update')))
    for (const [i, one] of all.entries()) {
      await one.page.waitForFunction('performance.now() < 9000 && globalThis.drawn && flow.ready')
      const after = await place(one.page)
      one.check(before[i] === after && (await isSecond(one.page)), after)
    }
  },

  async still() {
    const { site, one, page } = await inMission('still the old one')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    // The question gets the new page, and then a server comes that has the old one
    let isBehind = false
    site.pick = (_, loads) => {
      isBehind ||= loads
      return isBehind ? first : both
    }
    const before = await place(page)
    await one.press('Update')
    await one.card(/still the old one/)
    one.check(before === (await place(page)) && (await isPaused(page)), 'the game is there again')
    await one.photo('5-still')
    await one.stays(2, 'it says so, and nothing loads by itself')
    await one.press('Try again')
    await one.stays(2, `the same old server does not even get a new load: ${await one.words()}`)
    site.pick = () => both
    await one.card(NEW)
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    one.check(before === (await place(page)) && (await isSecond(page)), 'and then the new one')
  },

  async line() {
    const { site, one, page } = await inMission('no line')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    await page.context().setOffline(true)
    await one.press('Update')
    await one.card(/^No connection/)
    await one.photo('6-no-line')
    await one.stays(1, 'without a line nothing loads')
    await page.context().setOffline(false)
    await one.press('Try again')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    one.check(await isSecond(page), 'then it does')
  },

  async room() {
    const { site, one, page } = await inMission('no room')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    await page.evaluate(() => {
      const full = new DOMException('The browser has no room', 'QuotaExceededError')
      IDBTransaction.prototype.commit = IDBTransaction.prototype.abort
      Object.defineProperty(IDBTransaction.prototype, 'error', { get: () => full })
    })
    await one.press('Update')
    await one.card(/cannot keep your game/)
    await one.photo('7-no-room')
    await one.stays(1, 'nothing loads before he knows')
    await one.press('Update anyway')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    const menu = await page.evaluate(() => game.globals.menu)
    one.check(menu === MAIN_MENU && (await isSecond(page)), 'he wants it all the same')
  },

  async arrives() {
    const site = await host(path => (path.startsWith('assets/page-') ? 'nowhere' : second))
    const one = await tab(site, 'arrives')
    const { page } = one
    await one.go()
    await one.menu(MAIN_MENU)
    await page.waitForTimeout(3000)
    one.check(!(await one.words()), 'nothing while nobody waits')
    await one.menu(OPTIONS)
    await one.card(ARRIVES)
    await one.photo('8-arrives')
    site.pick = () => second
    await page.waitForSelector('.pop-window')
    await page.waitForTimeout(500)
    one.check(!(await one.words()), 'the settings have come by themselves')
    await one.stays(1, 'without a load')
  },

  async picture() {
    const { site, one, page } = await inMission('2D-HD', '?mission=2')
    site.pick = path => (path.includes('/hd-') ? 'nowhere' : first)
    await one.pause()
    await page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
    await page.waitForSelector('.pop-window')
    await page.evaluate(() => settings.set('2d-hd', 'high'))
    await one.card(ARRIVES)
    await one.photo('9-look-arrives')
    await page.evaluate(() => void game.engine.call('leave_pause_menu'))
    await page.waitForTimeout(4000)
    one.check(!(await one.words()), 'nothing while he plays on in the old look')
    await page.waitForTimeout(90_000)
    one.check(!(await one.words()), 'also not when it has not come')
    await one.pause()
    await one.card(/^A file is missing.*LaterTry again$/)
    await one.photo('9-look-missing')
    await one.press('Later')
    await page.waitForTimeout(500)
    one.check(!(await one.words()), 'Later takes it away')
  },

  async gone() {
    const { site, one, page } = await old('a tab of last week', '?mission=2')
    await page.waitForFunction(() => game.state.turn > 5)
    site.pick = () => second
    await one.pause()
    await one.card(NEW)
    await page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
    await page.waitForTimeout(3000)
    // They have come ahead with the menu, before the new version
    if (await page.$('.pop-window')) one.check(true, 'the settings were there already')
    else {
      await one.card(OLD)
      await one.photo('10-old')
      await one.press('Update')
      await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
      one.check(await isSecond(page), 'the new version')
    }
  },

  async engine() {
    const site = await host(path => (path.startsWith('engine/') ? 'nowhere' : second))
    const one = await tab(site, 'no engine')
    const { page } = one
    await page.goto(site.address, { waitUntil: 'commit' })
    await one.card(ARRIVES)
    await one.photo('11-engine-arrives')
    await one.card(/^A file is missing.*Try again$/)
    await one.photo('11-engine-missing')
    await one.press('Try again')
    await page.waitForTimeout(1000)
    await one.card(/^A file is missing.*Try again$/)
    site.pick = () => second
    await one.press('Try again')
    await one.begins()
    await page.waitForTimeout(300)
    one.check(!(await one.words()) && one.loads === 1, 'it goes on without a load')
  },

  async land() {
    const site = await host(() => second)
    const one = await tab(site, 'no land')
    const { page } = one
    await one.go()
    await one.menu(MAIN_MENU)
    site.pick = path => (/packs\/(land|models)/.test(path) ? 'nowhere' : second)
    await page.evaluate(() => void flow.play(9))
    await one.card(ARRIVES)
    await one.photo('12-mission-arrives')
    await one.card(/^A file is missing.*Try again$/)
    await one.photo('12-mission-missing')
    site.pick = () => second
    await one.press('Try again')
    await page.waitForFunction(() => game.globals.level_number === 9 && game.state.turn > 2)
    await page.waitForTimeout(300)
    one.check(!(await one.words()) && one.loads === 1, 'the mission begins without a load')
  },

  async report() {
    const site = await host(path => (path.startsWith('assets/page-') ? 'nowhere' : second))
    const one = await tab(site, 'report')
    const { page } = one
    await one.go('?mission=2')
    await one.pause()
    await page.evaluate(() => reports.open())
    await one.card(ARRIVES)
    await one.photo('13-report')
    await page.waitForFunction(() => /Save the report/.test(document.body.textContent))
    one.check(true, 'after 5 seconds the plain window')
  },

  /** All servers forget everything after the click, but for the page and the main program. */
  async worst() {
    const { site, one, page } = await inMission('worst')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    site.pick = path => (/^(index.html|assets\/index-)/.test(path) ? both : 'nowhere')
    await one.press('Update')
    await one.card(ARRIVES)
    await one.card(/^A file is missing.*Try again$/)
    await one.stays(2, 'two minutes later')
    site.pick = () => both
    await one.press('Try again')
    await one.begins()
    await page.waitForTimeout(500)
    one.check(one.loads === 2 && (await isPaused(page)), `it goes on: ${await place(page)}`)
  },
}

// Those that wait for 90 seconds do it at the same time
const LONG = ['picture', 'engine', 'land', 'worst']
async function start(name: string) {
  try {
    await runs[name]!()
  } catch (error) {
    bad++
    console.log(`BAD ${name}:`, error)
  }
}
const names = positionals.length ? positionals : Object.keys(runs)
for (const name of names) if (!LONG.includes(name)) await start(name)
await Promise.all(names.filter(name => LONG.includes(name)).map(start))
await browser.close()
console.log(bad ? `BAD ${bad} times` : 'The page goes on after a new version')
process.exit(bad ? 1 : 0)
