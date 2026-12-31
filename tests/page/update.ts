/**
 * The card for a new version, with two releases of the page: it only shows in a menu, a game goes on where it was, and
 * the page never loads itself again.
 *
 *     node tests/page/update.ts [--browser chromium | firefox | webkit] [--pictures FOLDER] [name ...]
 *
 * It needs the engine and the packs, and makes the builds of releases.ts. The page looks at the site every second
 * here. Names choose some of the runs. With a folder it makes pictures of each state in three sizes.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mock } from 'node:test'
import { parseArgs } from 'node:util'
import type { BrowserContext, Page } from 'playwright-core'
import type { Flow } from '../../app/flow.ts'
import type { Interface, Room, Saves, Settings } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import {
  LOAD_MENU,
  MAIN_MENU,
  MENU_OPEN,
  MULTIPLAYER,
  OPTIONS,
  STAR_MAP,
  STAR_MAP_MENU,
  TITLE_PAGE,
} from '../../bridge/situation.ts'
import { readPng } from '../png.ts'
import { builds, host, HOTEL, open, ROOT, sameGame, type Site } from './releases.ts'

declare const [game, settings]: [Game, Settings]
declare const [flow, saves]: [Flow, Saves]
declare const interfaces: Interface
declare const mods: { running: string[] }
declare const room: Room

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
  /** A finger touches a place, and nothing of the card lies there. */
  async tap(x: number, y: number, what: string) {
    const free = await this.page.evaluate(
      ([left, top]) => !document.elementFromPoint(left!, top!)?.closest('#card'),
      [x, y]
    )
    this.check(free, `the card leaves ${what} free`)
    await this.page.touchscreen.tap(x, y)
    await this.page.waitForTimeout(500)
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
const inMission = async (name: string, address = '?mission=2', context?: BrowserContext) => {
  const all = await old(name, address, context)
  await all.page.waitForFunction(() => game.state.turn > 12)
  return all
}

/** The real match server without a network, for all pages that are opened by `enter`. */
async function matchServer() {
  const { Place, answers } = await import('../../server/place.ts')
  // Its clock is for tests that turn it
  mock.timers.reset()
  const places = new Map<string, InstanceType<typeof Place>>()
  return async function enter(name: string, code = 'new') {
    const [width, height] = SIZES.small
    const context = await browser.newContext({ viewport: { width, height } })
    await context.routeWebSocket(/match\.stonehead\.app/, route => {
      const { pathname, searchParams } = new URL(route.url())
      const own = places.get(pathname) ?? new Place()
      places.set(pathname, own)
      const player = own.join('', Object.fromEntries(searchParams))
      const { socket } = player
      const bring = (data: unknown) =>
        route.send(data instanceof Uint8Array ? Buffer.from(data) : (data as string))
      for (const news of socket.got.splice(0))
        bring(news instanceof Uint8Array ? news : JSON.stringify(news))
      socket.heard = bring
      socket.closed = () => void route.close()
      route.onMessage(data => {
        if (typeof data !== 'string') return player.bytes(new Uint8Array(data).buffer)
        const answer = answers.get(data)
        if (answer) route.send(answer)
        else player.say(data)
      })
      route.onClose(() => {
        delete socket.closed
        player.gone()
      })
    })
    const site = await host(() => first)
    const one = await tab(site, name, context)
    await one.go(`?match=${code}`)
    await one.page.waitForFunction(() => room.state !== 'enters')
    await one.page.evaluate(own => room.name(own), name)
    return { site, one, page: one.page }
  }
}

/** What he reads at the bottom, and his main button. */
const foot = (page: Page) =>
  page.evaluate(() => {
    const [words, main] = ['p', '.pop-main'].map(one =>
      document.querySelector<HTMLElement>(`.pop-match footer ${one}`)!
    )
    const button = main!.querySelector('button')
    const name = button ? `${button.textContent}${button.disabled ? ' (off)' : ''}` : 'nothing'
    return `${[...words!.childNodes].map(one => one.textContent).join(' | ')} -> ${name}`
  })
/** Place, team, host, map and chat, as he sees them. */
const seen = (page: Page) =>
  page.evaluate(() => {
    const { you, host: leads, options, seats, watchers, talk } = room
    const places = seats.map(one => one && `${one.name} ${one.team}`)
    const lines = talk.map(({ text, from }) => `${from ?? ''} ${text}`)
    return JSON.stringify([you, leads, options, places, watchers.map(one => one.name), lines])
  })
const press = async ({ page }: { page: Page }, name: string) => {
  await page.waitForTimeout(500)
  await page.click(`.pop-main button:text-is("${name}")`)
}
/** The colour that the letters in this place have on the screen. */
async function colourOf(page: Page, where: string) {
  const { data } = readPng(await page.locator(where).first().screenshot())
  let sums = [0, 0, 0]
  for (let i = 0; i < data.length; i += 3) {
    const pixel = [...data.subarray(i, i + 3)]
    // Behind them it is dark
    if (Math.max(...pixel) > 150) sums = sums.map((sum, part) => sum + pixel[part]!)
  }
  const [red, green, blue] = sums as [number, number, number]
  if (blue > red) return 'blue'
  if (green > 0.8 * red) return 'cream'
  return blue < 0.3 * red ? 'gold' : 'red'
}
const comesBack = ({ page }: { page: Page }) =>
  page.waitForFunction(
    'performance.now() < 8000 && globalThis.drawn && flow.ready && room.state === "waits"'
  )

const byFinger = (width: number, height: number) =>
  browser.newContext({ viewport: { width, height }, hasTouch: true })
/** The middle of a button for fingers in a corner, from both sides. */
const CORNER = 28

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

  /** He asks for the update, and plays on before it comes. */
  async back() {
    const { site, one, page } = await inMission('back to the game')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    await page.evaluate(() => void (document.body.dataset.old = 'yes'))
    const plays = async (what: string) => {
      await page.keyboard.press('Escape', { delay: 80 })
      await page.waitForFunction(bit => !(game.globals.level_flags_1 & bit), MENU_OPEN)
      await page.waitForTimeout(500)
      one.check(!(await one.words()), `${what}: no card while he plays`)
      await page.waitForTimeout(6000)
      const stays = (await page.$('[data-old]')) && !(await isPaused(page))
      one.check(Boolean(stays) && !(await one.words()), `${what}: the page and the game go on`)
      await one.pause()
      await one.card(NEW)
    }
    const saved = () => page.evaluate(() => saves.newest()?.date)
    const last = await saved()
    // The question whether there is a new page takes long
    site.wait = path => (path === 'index.html' ? 4000 : 0)
    await one.press('Update')
    await one.card(/It takes a few seconds/)
    await plays('a slow answer')
    one.check(one.loads === 1, `${one.loads} loads`)
    one.check(last === (await saved()), 'nothing is saved for an update that he took back')
    // The page itself does. In WebKit all stands still meanwhile, so nobody can play on
    if (values.browser !== 'webkit') {
      site.wait = (_, loads) => (loads ? 4000 : 0)
      await one.press('Update')
      while (one.loads < 2) await page.waitForTimeout(50)
      await plays('a slow page')
    }
    site.wait = () => 0
    const before = await place(page)
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    one.check(before === (await place(page)) && (await isSecond(page)), 'and then he wants it')
  },

  /** The answers to a click that he took back and to the next one come at the same moment. */
  async twice() {
    const { site, one, page } = await inMission('two answers at once')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    const at = Date.now() + 6000
    site.wait = path => (path === 'index.html' ? Math.max(0, at - Date.now()) : 0)
    await one.press('Update')
    await one.card(/It takes a few seconds/)
    await page.keyboard.press('Escape', { delay: 80 })
    await page.waitForFunction(() => !document.getElementById('card'))
    await one.pause()
    await one.card(NEW)
    const then = await place(page)
    await one.press('Update')
    one.check(Date.now() < at, 'both wait')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    const isSame = then === (await place(page)) && (await isSecond(page))
    one.check(isSame && one.loads === 2, `the second one counts, ${one.loads} loads`)
  },

  async full() {
    const { site, one, page } = await inMission('full screen')
    const isFull = () => page.evaluate(() => Boolean(document.fullscreenElement))
    await page.keyboard.press('f', { delay: 80 })
    await page.waitForTimeout(1000)
    if (!(await isFull())) return console.log('     no full screen in this browser')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    await page.mouse.click(900, 60, { delay: 80 })
    await page.waitForTimeout(1000)
    one.check(await isFull(), 'the first click brings it back')
    await page.keyboard.press('f', { delay: 80 })
    await page.waitForTimeout(1000)
    await page.mouse.click(900, 60, { delay: 80 })
    await page.waitForTimeout(1000)
    one.check(!(await isFull()), 'and he can leave it as always')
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

    // The way out of a campaign. The colours of the star map are still in the engine then
    const out = await old('main menu after the star map', '?mission=3&campaign')
    out.site.pick = () => both
    await out.one.card(NEW)
    const dress = () =>
      out.page.evaluate(() => document.documentElement.style.getPropertyValue('--button'))
    const right = await dress()
    // Quit Game is the last row of its menu, and Yes the first of the next one
    for (const key of ['Escape', 'ArrowUp', 'Enter', 'Enter']) {
      await out.page.keyboard.press(key, { delay: 80 })
      await out.page.waitForTimeout(700)
    }
    await out.page.waitForFunction(menu => game.globals.menu === menu && flow.ready, MAIN_MENU)
    await out.one.card(/It takes a few seconds.*LaterUpdate$/)
    out.one.check(right !== '' && right === (await dress()), 'the card has the same colours there')
    await out.one.photo('19-menu-after-map')
    await out.one.menu(OPTIONS)
    await out.page.waitForSelector('.pop-window')
    out.one.check(right === (await dress()), 'and the options too')
    await out.one.photo('19-options-after-map')
  },

  async fingers() {
    for (const [width, height] of [
      [844, 390],
      [390, 844],
    ] as const) {
      const context = await byFinger(width, height)
      const name = `star map ${width}x${height}`
      const { site, one, page } = await old(name, '?mission=3&campaign', context)
      site.pick = () => both
      await one.card(NEW)
      await page.touchscreen.tap(5, height / 2)
      await page.waitForTimeout(500)
      if (pictures) await page.screenshot({ path: join(pictures, `15-map-fingers-${width}.png`) })
      for (const what of ['the card', 'the tag']) {
        await one.tap(width - CORNER, CORNER, `${what} and the button Menu`)
        const flags = await page.evaluate(() => game.globals.star_map_flags)
        one.check((flags & STAR_MAP_MENU) !== 0, 'its menu opens')
        if (flags & STAR_MAP_MENU) await page.keyboard.press('Escape', { delay: 80 })
        if (what === 'the card') await one.press('Later')
        await page.waitForTimeout(500)
      }
    }
    // Here a menu is larger than the window, and has an arrow for the rest
    for (const [width, height] of [
      [667, 331],
      [568, 320],
    ] as const) {
      const context = await byFinger(width, height)
      const { site, one, page } = await inMission(`low ${width}x${height}`, '?mission=2', context)
      await page.touchscreen.tap(width / 2, height / 2)
      const [x, y] = [width - CORNER, height - CORNER]
      const arrow = () =>
        page.evaluate(
          ([left, top, unit]) => interfaces.at(left! / unit!, top! / unit!) === 'touch.down',
          [x, y, Math.min(width / 640, height / 480)]
        )
      site.pick = () => both
      await one.pause()
      await one.card(NEW)
      for (const what of ['the card', 'the tag']) {
        if (pictures)
          await page.screenshot({ path: join(pictures, `16-low-${width}-${what.slice(4)}.png`) })
        // It is gone once the rest is there
        const isThere = await arrow()
        for (let taps = 0; taps < 4 && (await arrow()); taps++)
          await one.tap(x, y, `${what} and the arrow`)
        one.check(isThere && !(await arrow()), 'the arrow leads to the end of the menu')
        await page.evaluate(() => interfaces.movePage(-1000))
        if (what === 'the card') await one.press('Later')
        await page.waitForTimeout(500)
      }
      one.check(one.loads === 1, `${one.loads} loads`)
    }
  },

  /** The next page does not find the game that was kept. */
  async unkept() {
    const { site, one, page } = await inMission('the game does not come back')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    await page.addInitScript(() => {
      const { state } = history
      if (state?.update?.kept) state.update.kept.campaign = 'another'
      history.replaceState(state, '')
    })
    await one.press('Update')
    await one.card(/did not come back by itself/)
    const menu = await page.evaluate(() => game.globals.menu)
    one.check(menu === MAIN_MENU && (await isSecond(page)), 'the main menu, and the card says why')
    await one.photo('20-not-back')
    await one.stays(2, `it stays: ${await one.words()}`)
    await one.press('Good')
    await page.waitForTimeout(500)
    one.check(!(await one.words()), 'until he has read it')
  },

  /** A file that has come, but its own first line fails. */
  async inside() {
    const broken = join(ROOT, 'broken')
    mkdirSync(join(broken, 'assets'), { recursive: true })
    for (const file of readdirSync(join(first, 'assets')))
      if (/^page-.*js$/.test(file))
        writeFileSync(join(broken, 'assets', file), "throw new TypeError('Its own words')")
    const { site, one, page } = await old('an error inside a file')
    site.pick = path => (/^assets\/page-.*js$/.test(path) ? broken : first)
    await one.menu(OPTIONS)
    await page.waitForFunction(() =>
      document.getElementById('message')!.textContent!.includes('Its own words')
    )
    one.check(!(await one.words()) && one.loads === 1, 'it says them, and no file is missing')
  },

  /** On a phone there is no Esc. */
  async options() {
    const site = await host(path => (path.startsWith('assets/page-') ? 'nowhere' : first))
    const one = await tab(site, 'options', await byFinger(390, 844))
    const { page } = one
    await one.go('?mission=2')
    await page.touchscreen.tap(195, 500)
    await one.pause()
    for (const words of [ARRIVES, OLD]) {
      if (words === OLD) {
        site.pick = () => second
        await one.card(NEW)
      }
      await page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
      await one.card(words)
      if (pictures)
        await page.screenshot({
          path: join(pictures, `17-options-${words.source.slice(0, 3)}.png`),
        })
      await one.press('Back')
      await page.waitForTimeout(500)
      const menu = await page.evaluate(() => game.globals.menu)
      const isBack = menu !== OPTIONS && (await isPaused(page))
      one.check(isBack && !words.test(await one.words()), `Back leads to menu ${menu}`)
    }
  },

  /** The next question comes to a server that has the file. */
  async blink() {
    const site = await host(() => first)
    const one = await tab(site, 'one server lags behind')
    const { page } = one
    let misses = 1
    site.pick = path => (path.startsWith('assets/page-') && misses-- > 0 ? 'nowhere' : first)
    await one.go()
    await page.evaluate(() => {
      new MutationObserver(() => {
        if (document.getElementById('card')) document.body.dataset.seen = 'yes'
      }).observe(document.body, { childList: true })
    })
    await one.menu(OPTIONS)
    await page.waitForSelector('.pop-window')
    one.check(!(await page.$('[data-seen]')) && misses < 0, 'no card for a moment')
  },

  /** A page that is not ours, in place of the game and of the settings. */
  async hotel() {
    const { site, one } = await inMission('hotel')
    site.pick = () => both
    await one.pause()
    await one.card(NEW)
    site.pick = () => HOTEL
    await one.press('Update')
    await one.card(/^No connection/)
    await one.stays(1, 'it is not taken for the game')
    const other = await tab(await host(() => first), 'hotel, settings')
    other.site.pick = path => (path.startsWith('assets/page-') ? HOTEL : first)
    await other.go()
    await other.menu(OPTIONS)
    await other.page.waitForFunction(() =>
      document.getElementById('message')!.textContent!.startsWith('The settings do not come')
    )
    other.site.pick = () => first
    await other.menu(OPTIONS)
    await other.page.waitForSelector('.pop-window', { timeout: 20_000 })
    other.check(true, 'later they come')
  },

  /** A browser that keeps no files asks for them once more, and remembers for good that one was missing then. */
  async forgets() {
    const { site, one, page } = await inMission('a server in turn')
    const asked = new Map<string, number>()
    site.pick = path => {
      const times = (asked.get(path) ?? 0) + 1
      asked.set(path, times)
      return path.startsWith('assets/') && times % 2 ? 'nowhere' : first
    }
    // A style may come as late as it likes
    let times = 0
    const inTurn = (path: string) => path.endsWith('.css') && times++ % 2 === 0
    const styles = await tab(
      await host(path => (inTurn(path) ? 'nowhere' : first)),
      'a style in turn'
    )
    await styles.go('?mission=2&cheats')
    await styles.page.waitForSelector('.pop-cheats')
    styles.check(times > 1, `the window for cheats is there, after ${times} questions`)

    await one.pause()
    await page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
    await page.waitForFunction(
      () => document.querySelector('.pop-window') || document.querySelector('#card button')
    )
    if (await page.$('.pop-window')) return one.check(true, 'the settings are there')
    const before = await place(page)
    one.check(true, await one.words())
    site.pick = () => first
    await one.press('Try again')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    await page.waitForFunction(bit => game.globals.level_flags_1 & bit, MENU_OPEN)
    one.check(before === (await place(page)), 'the page has loaded, and the game goes on')
    await page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
    await page.waitForSelector('.pop-window')
    one.check(true, 'and the settings are there')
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

  /** No line leads to the match server here. A room exists all the same. */
  async match() {
    const { site, one, page } = await old('match', '?mods=example')
    await page.context().routeWebSocket(/./, route => route.close())
    await page.waitForFunction(() => mods.running.length > 0)
    await one.menu(MULTIPLAYER)
    const create = page.getByRole('button', { name: /^create/i })
    await page.context().setOffline(true)
    await create.click()
    await page.getByText('could not be loaded again').first().waitFor()
    one.check(one.loads === 1, 'without a line the page stays, and says that it needs a new load')
    await page.context().setOffline(false)
    await create.click()
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    await page.waitForFunction(() => room.state === 'enters' && !mods.running.length)
    one.check(one.loads === 2, 'with one it comes back in the room, without mods')
    site.pick = () => both
    await page.waitForTimeout(6000)
    one.check(!(await one.words()), 'no card in a room')
    await page.keyboard.press('Escape', { delay: 80 })
    await create.waitFor()
    await page.keyboard.press('Escape', { delay: 80 })
    await one.card(NEW)
    await one.press('Update')
    await page.waitForFunction('performance.now() < 5000 && globalThis.drawn && flow.ready')
    const [menu, state] = await page.evaluate(() => [game.globals.menu, room.state] as const)
    const isIn = menu === MAIN_MENU && state === 'none'
    one.check(isIn && (await isSecond(page)), 'out of it he updates, and is in the main menu')
  },

  /** People wait in a room, and a new version comes that plays another match. */
  async lobby() {
    const enter = await matchServer()
    const ann = await enter('Ann')
    await ann.page.waitForFunction(() => room.state === 'waits' && room.options.map > 0)
    await ann.page.evaluate(() => room.choose({ map: 133 }))
    const code = await ann.page.evaluate(() => new URL(room.link).searchParams.get('match')!)
    const [bob, cat, dan] = [
      await enter('Bob', code),
      await enter('Cat', code),
      await enter('Dan', code),
    ]
    const all = [ann, bob, cat, dan]
    await dan.page.evaluate(() => room.move({ watch: true }))
    await cat.page.evaluate(() => room.move({ team: room.seats[1]!.team }))
    await cat.page.evaluate(() => room.say('Shall we begin?'))
    await bob.page.evaluate(() => room.say('Yes'))
    async function reads({ one, page }: typeof ann, words: string) {
      const end = Date.now() + 20_000
      while ((await foot(page)) !== words && Date.now() < end) await page.waitForTimeout(100)
      const now = await foot(page)
      one.check(now === words, now === words ? words : `"${now}" and not "${words}"`)
    }
    const [YOU, STILL, NO_LINE] = [
      'New version | You keep your place, the room stays open -> Update',
      'New version | It has not come yet. This is still the old one. -> Try again',
      'No connection | The new version does not come now. Nothing is lost. -> Try again',
    ]
    const ready = async (of: typeof ann) => {
      await of.page.waitForFunction(() => room.loaded)
      await press(of, 'Ready')
    }

    // Only the looks of the page are new
    const same = sameGame(both)
    for (const { site } of all) site.pick = () => same
    await cat.page.waitForTimeout(6000)
    await reads(cat, 'Waiting for you -> Ready')
    await ready(cat)
    await ready(bob)
    await reads(ann, 'All are ready -> Start')
    ann.one.check(!(await ann.one.words()), 'no card')

    // The style of a build is another one than while we work on it
    const tinted = await Promise.all(
      ['.pop-gold', '.pop-blue', '.pop-red', '.pop-match h1'].map(one => colourOf(ann.page, one))
    )
    ann.one.check(String(tinted) === 'gold,blue,red,cream', `letters in ${tinted}`)

    // The first one hears of the new version from the site, the others from him
    cat.site.pick = () => both
    await reads(cat, YOU)
    await cat.one.photo('1-new-version')
    await reads(ann, 'All are ready -> Start')
    const before = await seen(cat.page)
    await cat.page.fill('.pop-chat input', 'half a li')
    // The new page takes too long, and later it does come
    cat.site.wait = (_, loads) => (loads ? 25_000 : 0)
    await press(cat, 'Update')
    await reads(cat, NO_LINE)
    await cat.one.photo('8-new-version-does-not-come')
    await ann.page.getByText('Updating...').waitFor({ state: 'detached' })
    // Nobody can ask the page anything while it loads
    cat.site.wait = (path, loads) => (loads ? 5000 : path === 'index.html' ? 1000 : 0)
    await press(cat, 'Try again')
    await reads(cat, 'New version | It takes a few seconds. -> Update (off)')
    await reads(ann, 'Waiting for Cat to update -> Start (off)')
    await ann.page.getByText('Updating...').waitFor()
    await ann.one.photo('2-somebody-updates')
    await comesBack(cat)
    cat.one.check(before === (await seen(cat.page)), `all as before: ${await seen(cat.page)}`)
    cat.one.check(await isSecond(cat.page), 'with the new version')
    const typed = await cat.page.inputValue('.pop-chat input')
    cat.one.check(typed === 'half a li', `in the field of the chat stands "${typed}"`)
    await reads(cat, 'Waiting for Ann, Bob and Dan to update | You have the new version -> Ready')
    await cat.one.photo('3-others-are-old')

    // The site still has the old page for the host
    ann.site.pick = () => first
    await reads(ann, YOU)
    await ann.one.photo('4-host-new-version')
    await press(ann, 'Update')
    await reads(ann, STILL)
    await ann.one.stays(1, 'the page stays')
    // And then one server has the new one, and the next one not
    ann.site.pick = (_, loads) => (loads ? first : both)
    const leads = await seen(ann.page)
    await press(ann, 'Try again')
    await comesBack(ann)
    ann.site.pick = () => first
    await reads(ann, STILL)
    ann.one.check(leads === (await seen(ann.page)), 'still the host, and all as before')
    await ann.one.photo('5-still-old')
    await ann.one.stays(2, 'no load by itself')
    ann.site.pick = () => HOTEL
    await press(ann, 'Try again')
    await reads(ann, NO_LINE)
    for (const { site } of all) site.pick = () => both
    for (const one of [ann, bob]) {
      if (one === bob) await reads(one, YOU)
      const was = await seen(one.page)
      await press(one, one === bob ? 'Update' : 'Try again')
      await comesBack(one)
      one.one.check(was === (await seen(one.page)), 'updated, and all as before')
    }
    await reads(ann, 'Waiting for Dan to update | You have the new version -> Start (off)')
    await ann.one.photo('6-host-waits')
    // Somebody whose tab is days old comes last
    const eve = await enter('Eve', code)
    await reads(eve, YOU)
    // He is taken out while his new page comes
    eve.site.pick = () => both
    eve.site.wait = (_, loads) => (loads ? 3000 : 0)
    await press(eve, 'Update')
    await ann.page.getByText('Updating...').waitFor()
    await ann.page.evaluate(() => {
      const { who } = room.watchers.find(({ name }) => name === 'Eve') ?? { who: -1 }
      room.kick(who < 0 ? room.seats.findIndex(one => one?.name === 'Eve') : who)
    })
    await eve.page.waitForTimeout(8000)
    const why = eve.page.getByText('The host has taken you out')
    eve.one.check((await why.count()) > 0, `he reads why he is out, after ${eve.one.loads} loads`)
    await reads(dan, YOU)
    await dan.one.photo('7-watching')
    await press(dan, 'Update')
    await comesBack(dan)
    await ready(cat)
    await ready(bob)
    await reads(ann, 'All are ready -> Start')
    await press(ann, 'Start')
    for (const { page } of all) await page.waitForFunction(() => room.state === 'plays')
    ann.one.check(true, 'the match begins')
    const late = await enter('Fay', code)
    await late.page.getByText('Not all have the same version').first().waitFor()
    late.one.check(true, 'a match that runs takes no other version')
    for (const { page } of [...all, eve, late]) await page.context().close()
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
      await one.page.evaluate(() => void (document.body.dataset.old = 'yes'))
    }
    await Promise.all(all.map(one => one.press('Update')))
    for (const [i, one] of all.entries()) {
      await one.page.waitForFunction(
        '!document.body?.dataset.old && globalThis.drawn && flow.ready'
      )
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
