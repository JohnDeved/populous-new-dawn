/**
 * The full screen in a real browser: a desktop with F and the mouse, from the first film to the end of
 * the program's screens, a phone with fingers, and an iPhone, which cannot do it.
 *
 *     node judge/full-screen.ts
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/full-screen/.
 */
import { mkdirSync } from 'node:fs'
import type { BrowserContextOptions } from 'playwright-core'
import type { Flow } from '../app/flow.ts'
import type { Interface } from '../app/parts.ts'
import type { Game } from '../game/game.ts'
import { CREDITS, MENUS, PLAYING, STAR_MAP } from '../game/situation.ts'
import { openBrowser } from '../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const interfaces: Interface

const FOLDER = 'work/full-screen'
/** Numbers of menus. */
const [MAIN, OPTIONS, TITLE] = [0, 13, 20]
/** The row Full Screen of the options. */
const ROW = 22
/** CSS pixels from the corners of the button to its words. */
const TO_WORDS = 100
/** `window_is_open` */
const ENCYCLOPAEDIA = 2

mkdirSync(FOLDER, { recursive: true })
const browser = await openBrowser()
let bad = 0
function report(good: boolean, what: string, value: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '     ' : 'WRONG'} ${what} ${JSON.stringify(value)}`)
}

async function open(name: string, options: BrowserContextOptions, before?: () => void) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.on('pageerror', error => report(false, `${name}: error`, error.message))
  page.on('console', one => one.type() === 'error' && report(false, `${name}: ${one.text()}`))
  if (before) await page.addInitScript(before)
  await page.goto(process.env.PAGE ?? 'http://localhost:5173/')

  const say = (good: boolean, what: string, value?: unknown) =>
    report(good, `${name}: ${what}`, value)
  const state = () =>
    page.evaluate(film => {
      const { interface_state, interface_state_3, menu, level_flags_1 } = game.globals
      return {
        ready: flow.ready && interface_state_3 === 3,
        screen: interface_state,
        menu,
        over: level_flags_1 >>> 31 === 1,
        film: document.querySelector(film) !== null,
        full: document.fullscreenElement !== null,
      }
    }, 'body > div[style*="z-index: 100"]')
  type State = Awaited<ReturnType<typeof state>>
  async function until(what: string, right: (now: State) => boolean) {
    let now: State | undefined
    for (const end = Date.now() + 100_000; Date.now() < end; await page.waitForTimeout(200)) {
      if (!(await page.evaluate(() => 'flow' in globalThis))) continue
      now = await state()
      if (right(now)) return say(true, what)
    }
    say(false, what, now)
    throw new Error(what)
  }
  /** The middle of the button, in CSS pixels. */
  const button = () =>
    page.evaluate(() => {
      const unit = 1 / Math.min(innerWidth / 640, innerHeight / 480)
      const found = []
      for (let x = 2; x < innerWidth; x += 4)
        for (let y = 2; y < innerHeight; y += 4)
          if (interfaces.at(x * unit, y * unit) === 'touch.full') found.push({ x, y })
      return found[found.length >> 1]
    })
  /** The row of the options, and the page that has it. */
  const row = () =>
    page.evaluate(
      ([menu, wanted]) => {
        const { rows } = game.list('menus', 'menu')[menu!]!
        const { item } = game.view('menu_row', rows + wanted! * game.sizeOf('menu_row'))
        const { value, flags } = game.view('menu_item', item)
        return { value, shows: (flags & 3) === 0 }
      },
      [OPTIONS, ROW]
    )
  const showOptions = () =>
    page.evaluate(number => {
      game.rules.call('open_menu', number)
      game.rules.call('show_direct3d_options')
    }, OPTIONS)
  /** The picture can take its time. */
  async function isGone() {
    for (let i = 0; i < 50 && (await button()); i++) await page.waitForTimeout(200)
    return !(await button())
  }
  const photo = (what: string) => page.screenshot({ path: `${FOLDER}/${name}-${what}.png` })
  /** As Esc, F11 or a gesture of the phone do it. */
  const leave = () => page.evaluate(() => document.exitFullscreen())
  return { page, say, state, until, button, isGone, row, showOptions, photo, leave }
}
const isMenu = (number: number) => (now: { ready: boolean; screen: number; menu: number }) =>
  now.ready && now.screen === MENUS && now.menu === number

await desktop()
await phone()
await iPhone()
await browser.close()
console.log(bad ? `${bad} problems` : 'The full screen is there for everybody')
process.exitCode = bad ? 1 : 0

/** Counts what plays the sound. */
function count() {
  Object.assign(globalThis, { players: 0 })
  globalThis.AudioContext = class extends AudioContext {
    constructor(options?: AudioContextOptions) {
      super(options)
      Reflect.set(globalThis, 'players', Reflect.get(globalThis, 'players') + 1)
    }
  }
}

async function desktop() {
  const { page, say, state, until, button, isGone, row, showOptions, photo, leave } = await open(
    'desktop',
    { viewport: { width: 1280, height: 720 } },
    count
  )
  /** In and out, and nothing else has happened. */
  async function toggles(where: string) {
    const before = await state()
    for (const full of [!before.full, before.full]) {
      await page.keyboard.press('KeyF')
      await until(`${where}: F, ${full ? 'in' : 'out'}`, now => now.full === full)
    }
    await page.waitForTimeout(300)
    const after = await state()
    say(JSON.stringify(after) === JSON.stringify(before), `${where}: goes on`, after)
  }

  await until('a film', now => now.film)
  await toggles('film')
  const players = await page.evaluate(() => Reflect.get(globalThis, 'players'))
  say(players > 0, 'the sound has begun with F, the first key of the visit', players)
  while ((await state()).film) {
    await page.keyboard.press('KeyX')
    await page.waitForTimeout(500)
  }
  await until('title page', isMenu(TITLE))
  await page.mouse.move(500, 600)
  await toggles('title page')
  await photo('title')
  const at = (await button())!
  await page.mouse.move(at.x, at.y)
  await page.waitForTimeout(500)
  await photo('lit')
  await page.mouse.click(at.x, at.y)
  await until('the button fills the screen', now => now.full)
  await page.waitForTimeout(500)
  say(isMenu(TITLE)(await state()), 'and the title page stays')
  say(await isGone(), 'the button is gone')
  await page.keyboard.press('Control+KeyF')
  say((await state()).full, 'Ctrl+F is not ours')
  await leave()
  await page.waitForTimeout(500)
  say((await button()) !== undefined, 'left without us, the button is back')

  await page.keyboard.press('KeyX')
  await until('main menu', isMenu(MAIN))
  await toggles('main menu')
  await page.waitForTimeout(500)
  await photo('main')
  for (const other of ['right', 'middle'] as const) {
    await page.mouse.click(at.x, at.y, { button: other })
    await page.waitForTimeout(500)
    say(!(await state()).full, `the ${other} mouse button does not press it`)
  }
  const words = { x: at.x - TO_WORDS, y: at.y }
  await page.mouse.move(words.x, words.y)
  await page.waitForTimeout(500)
  await photo('lit-words')
  await page.mouse.click(words.x, words.y)
  await until('its words, once lit, are part of the button', now => now.full)
  say(isMenu(MAIN)(await state()), 'and the main menu stays')
  await leave()
  await page.waitForTimeout(500)
  await showOptions()
  await until('options', isMenu(OPTIONS))
  for (const full of [1, 0]) {
    await page.keyboard.press('KeyF')
    await page.waitForTimeout(700)
    const shown = (await row()).value
    say(shown === full, 'the row of the options agrees', shown)
  }

  for (const [where, number] of [
    ['credits', CREDITS],
    ['star map', STAR_MAP],
  ] as const) {
    await page.evaluate(one => {
      void flow.change(() => void game.rules.call('set_interface_state', one, one, 1, 0))
    }, number)
    await until(where, now => now.ready && now.screen === number)
    await toggles(where)
  }

  await page.evaluate(() => void flow.play(1))
  await until('mission', now => now.ready && now.screen === PLAYING)
  await toggles('mission, while the input is locked')
  say((await button()) === undefined, 'no button lies over a mission')
  await page.keyboard.press('KeyF')
  await until('full', now => now.full)
  await page.evaluate(() => {
    while (game.globals.message_box_state || game.globals.level_flags_1 & 0x10000000) {
      if (game.globals.message_box_state === 2) {
        game.key(0x1c, true)
        game.key(0x1c, false)
      }
      game.tick({ turn: true })
    }
  })
  await page.keyboard.press('Escape')
  await until('Esc opens the menu', now => now.over)
  say((await state()).full, 'and the page stays full')
  await toggles('menu over the game')
  await page.keyboard.press('Escape')
  await until('the menu is closed', now => !now.over)
  await page.keyboard.press('F1')
  await page.waitForFunction(book => game.rules.call('window_is_open', book) !== 0, ENCYCLOPAEDIA)
  await toggles('encyclopaedia')
  const isOpen = await page.evaluate(book => game.rules.call('window_is_open', book), ENCYCLOPAEDIA)
  say(isOpen !== 0, 'the encyclopaedia stays open')
  await page.context().close()
}

/** What the browser is asked for besides. */
function listen() {
  Object.assign(globalThis, { turned: [] })
  ScreenOrientation.prototype.lock = async (to: string) =>
    void Reflect.get(globalThis, 'turned').push(to)
}

async function phone() {
  const { page, say, state, until, button, isGone, photo, leave } = await open(
    'phone',
    {
      viewport: { width: 844, height: 340 },
      screen: { width: 844, height: 390 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    },
    listen
  )
  const corner = [6, 330] as const
  await until('a film', now => now.film)
  while ((await state()).film) {
    await page.touchscreen.tap(...corner)
    await page.waitForTimeout(500)
  }
  await until('title page', isMenu(TITLE))
  say(!(await state()).full, 'a tap that ends a film does not fill the screen')
  await photo('title')
  await page.touchscreen.tap(...corner)
  await until('the first tap goes to the main menu', isMenu(MAIN))
  await until('and fills the screen', now => now.full)
  const turned = await page.evaluate(() => Reflect.get(globalThis, 'turned'))
  say(turned[0] === 'landscape', 'the phone lies on its side', turned)
  await leave()
  await page.waitForTimeout(700)
  await photo('main')

  await page.evaluate(() => {
    game.globals.startup_page_seen = 0
    void flow.title()
  })
  await until('title page again', now => now.ready || now.film)
  while ((await state()).film) {
    await page.touchscreen.tap(...corner)
    await page.waitForTimeout(500)
  }
  await page.touchscreen.tap(...corner)
  await page.waitForTimeout(700)
  say(!(await state()).full, 'who has left it stays outside')
  const at = (await button())!
  await page.touchscreen.tap(at.x, at.y)
  await until('the button fills it again', now => now.full)
  await leave()

  await page.evaluate(() => void flow.play(1))
  await until('mission', now => now.ready && now.screen === PLAYING)
  await page.waitForFunction(() => game.globals.message_box_state === 0)
  await page.waitForTimeout(700)
  await photo('mission')
  const there = await button()
  say(there !== undefined, 'the button is there too', there)
  if (there) await page.touchscreen.tap(there.x, there.y)
  await until('and works', now => now.full)
  say(await isGone(), 'then it is gone')
  await page.context().close()
}

/** Without a full screen. */
function forget() {
  Reflect.deleteProperty(Document.prototype, 'fullscreenEnabled')
  Reflect.deleteProperty(Element.prototype, 'requestFullscreen')
  Object.assign(navigator, { standalone: false })
}

async function iPhone() {
  const { page, say, state, until, button, isGone, row, showOptions, photo } = await open(
    'iphone',
    {
      viewport: { width: 667, height: 331 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    },
    forget
  )
  await until('a film', now => now.film)
  while ((await state()).film) {
    await page.touchscreen.tap(6, 320)
    await page.waitForTimeout(500)
  }
  await until('title page', isMenu(TITLE))
  const at = (await button())!
  await page.touchscreen.tap(at.x, at.y)
  await page.waitForTimeout(700)
  await photo('advice')
  say(isMenu(TITLE)(await state()), 'the button tells how to get there, and the title page stays')
  await page.touchscreen.tap(6, 320)
  await until('the next tap goes on', isMenu(MAIN))
  await page.waitForTimeout(700)
  await photo('main')
  await showOptions()
  await until('options', isMenu(OPTIONS))
  await page.waitForTimeout(500)
  await photo('options')
  say(!(await row()).shows, 'the options have no row that could do nothing')
  await page.evaluate(() => Object.assign(navigator, { standalone: true }))
  say(await isGone(), 'from the home screen there is no button')
  await page.context().close()
}
