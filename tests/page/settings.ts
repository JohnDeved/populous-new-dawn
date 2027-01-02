/**
 * Our settings in the running page, with real hands: at five sizes with the mouse, with fingers and with
 * the keys, before a game and in a mission. Every setting must change what it is for, at once and after
 * the page was loaded again.
 *
 *     node tests/page/settings.ts [sizes | values | keys | front ...]      without words: all of it
 *     node tests/page/settings.ts sizes phone                                     only this size
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/settings-*.png.
 */
import { mkdirSync } from 'node:fs'
import type { Page } from 'playwright-core'
import type { Settings } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import type { Globals } from '../../bridge/names.ts'
import {
  AUTOCAST,
  FIRST_TIME,
  FLIPPED,
  GAME_MENU,
  GOOD_SOUND,
  IMPROVED,
  LETS_GO,
  LOCKED,
  MAIN_MENU,
  MENU_OPEN,
  MENUS,
  NO_FOOTSTEPS,
  NO_HINTS,
  OPTIONS,
  PAUSED,
  PLAYING,
  ROTATES,
  SCROLLS,
  SKY,
} from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { shows } from './screens.ts'

declare const game: Game
declare const settings: Settings

const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
const wanted = process.argv.slice(2)
const runs = (name: string) => !wanted.length || wanted.includes(name)
/** The row that opens the options, by the menu. */
const ROW_OF: Record<number, number> = { [MAIN_MENU]: 6, [GAME_MENU]: 4 }
const PAGES = ['Game', 'Controls', 'Graphics', 'Sound', 'Mods']
/** Least height of what a finger presses, in CSS pixels. */
const FINGER = 36

mkdirSync('work', { recursive: true })
const browser = await openBrowser()
let bad = 0
function say(good: boolean, text: string, more: unknown = '') {
  if (!good) bad++
  console.log(`${good ? 'good' : 'BAD '} ${text} ${more === '' ? '' : JSON.stringify(more)}`)
}

const state = (page: Page) => page.evaluate(() => [game.globals.interface_state, game.globals.menu])
const until = (page: Page, menu: number) =>
  page.waitForFunction(number => game.globals.menu === number, menu, { timeout: 30_000 })

async function open(size: [width: number, height: number], fingers: boolean) {
  const [width, height] = size
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: fingers,
    isMobile: fingers,
  })
  const page = await context.newPage()
  page.on('pageerror', error => say(false, error.message))
  page.on('console', message => message.type() === 'error' && say(false, message.text()))
  return page
}
async function load(page: Page, mission?: number) {
  await page.goto(`${PAGE}?webgl${mission ? `&mission=${mission}` : ''}`)
  await page.waitForFunction('globalThis.drawn', undefined, { timeout: 90_000 })
  if (mission) return
  // Past the first film and the title page
  await shows(page, MENUS)
  await page.keyboard.press('Enter')
  await shows(page, MENUS, MAIN_MENU)
}
/** The menu over the game, once the flight and the first box are over. */
async function pause(page: Page) {
  while (await page.evaluate(bit => game.globals.level_flags_1 & bit, LOCKED)) {
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
  }
  await page.keyboard.press('Escape')
  await until(page, GAME_MENU)
}

/** Clicks the row Options where the original has it. */
async function openOptions(page: Page, fingers: boolean) {
  const [, menu] = await state(page)
  const { x, y } = await page.evaluate(
    ([number, row]) => {
      const { rows } = game.list('menus', 'menu')[number!]!
      const item = game.view('menu_item', game.view('menu_row', rows + 8 * row!).item)
      return { x: 320, y: ((item.y * 480) >> 16) + 12 }
    },
    [menu!, ROW_OF[menu!]!]
  )
  const { width, height } = page.viewportSize()!
  const fit = Math.min(width / 640, height / 480)
  const unit = fingers && fit < 0.7 ? Math.min(1, width / 640) : fit
  // A page that is larger than the window begins at its top before a game, and else in the middle
  const inMission = (await state(page))[0] !== MENUS
  const high = 480 * unit > height && !inMission ? 0 : (height - 480 * unit) / 2
  const [atX, atY] = [width / 2 + (x - 320) * unit, high + y * unit]
  if (fingers) await page.touchscreen.tap(atX, atY)
  else {
    await page.mouse.move(atX, atY)
    await page.waitForTimeout(150)
    await page.mouse.click(atX, atY, { delay: 60 })
  }
  await page.waitForSelector('.pop-window', { timeout: 30_000 })
}
const press = async (page: Page, what: string, text: string, fingers: boolean) => {
  const at = page.locator(what, { hasText: text }).first()
  await (fingers ? at.tap() : at.click())
}

/** What is wrong with the page that is open: things beside the window or over each other, or too small. */
const faults = (page: Page, finger: number) =>
  page.evaluate(least => {
    const found: string[] = []
    const frame = document.querySelector('.pop-window')!.getBoundingClientRect()
    const list = document.querySelector('.pop-list > div')!
    if (list.scrollWidth > list.clientWidth + 1) found.push('the list is too wide')
    if (frame.right > innerWidth + 1 || frame.bottom > innerHeight + 1 || frame.top < -1)
      found.push('the window is larger than the screen')
    if (list.clientHeight < 2.5 * 36) found.push(`the list has only ${list.clientHeight} pixels`)
    const last = document.querySelector('.pop-tabs button:last-child')!.getBoundingClientRect()
    if (last.right > frame.right) found.push(`the tabs end at ${last.right}, not ${frame.right}`)
    for (const row of document.querySelectorAll('.pop-row')) {
      const [label, part] = [...row.children].map(one => one.getBoundingClientRect())
      const name = row.children[0]!.textContent
      if (part!.right > frame.right) found.push(`${name} leaves the window`)
      const text = document.createRange()
      text.selectNodeContents(row.children[0]!)
      if (text.getBoundingClientRect().right > part!.left + 1)
        found.push(`${name} lies under its part`)
      if (label!.width < 40) found.push(`${name} has no room`)
    }
    for (const button of document.querySelectorAll('.pop-window button')) {
      const { height } = button.getBoundingClientRect()
      if (height < least) found.push(`${button.textContent} is ${height} high`)
    }
    return found
  }, finger)

/** To the end of the list in the way of the hands. */
async function scrollDown(page: Page, fingers: boolean, inside = '.pop-window'): Promise<boolean> {
  const list = page.locator(`${inside} > .pop-list > div`)
  const { x, y, width, height } = (await list.boundingBox())!
  const left = () =>
    list.evaluate(at => Math.round(at.scrollHeight - at.clientHeight - at.scrollTop))
  let before = await left()
  if (before <= 1) return true
  const hand = fingers ? await page.context().newCDPSession(page) : undefined
  for (let i = 0; i < 60 && before > 1; i++) {
    if (hand) {
      const at = (way: number) => [{ x: x + width / 4, y: y + height * way }]
      await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.9) })
      for (const way of [0.7, 0.4, 0.1])
        await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(way) })
      await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.mouse.move(x + width / 4, y + height / 2)
      await page.mouse.wheel(0, height)
    }
    await page.waitForTimeout(80)
    before = await left()
  }
  return before <= 1
}

// Five sizes ----------------------------------------------------------------------------------

const SIZES: [name: string, size: [number, number], fingers: boolean][] = [
  ['small', [640, 480], false],
  ['wide', [1280, 720], false],
  ['large', [3840, 2160], false],
  ['phone', [757, 248], true],
  ['upright', [390, 844], true],
]
const some = SIZES.filter(([name]) => wanted.includes(name))
if (runs('sizes'))
  for (const [name, size, fingers] of some.length ? some : SIZES) {
    const page = await open(size, fingers)
    for (const mission of [undefined, 1]) {
      const where = `${name} ${mission ? 'mission' : 'front'}`
      await load(page, mission)
      if (mission) await pause(page)
      await openOptions(page, fingers)
      for (const tab of PAGES) {
        await press(page, '.pop-tabs button', tab, fingers)
        await page.waitForTimeout(300)
        const file = `work/settings-${where.replace(' ', '-')}-${tab.toLowerCase()}.png`
        await page.screenshot({ path: file })
        const found = await faults(page, fingers ? FINGER : 0)
        say(!found.length, `${where}: ${tab}`, found.length ? found : '')
        if (tab === 'Graphics') {
          const menu = '.pop-options'
          await press(
            page,
            '.pop-row:has-text("World resolution") .pop-dropdown > button',
            '',
            fingers
          )
          await page.locator(`${menu} .pop-current`).waitFor()
          const { x, y, width, height } = (await page.locator(menu).boundingBox())!
          say(
            x >= 0 && y >= 0 && x + width <= size[0] + 1 && y + height <= size[1] + 1,
            `${where}: the list of resolutions fits`
          )
          say(await scrollDown(page, fingers, menu), `${where}: all resolutions are in reach`)
          if (!fingers) {
            say(
              (await page.locator(`${menu} button:focus:hover`).count()) === 1,
              `${where}: the row under the mouse has the keys after scrolling`
            )
            await page.keyboard.press('Home')
            await page.waitForTimeout(80)
            say(
              (await page.locator(`${menu} button:first-child:focus`).count()) === 1,
              `${where}: Home keeps the first row focused while the mouse is still`
            )
          }
          const percent = mission ? 80 : 90
          await press(page, `${menu} button`, `${percent} %`, fingers)
          say(
            (await page.evaluate(() => settings.get('world resolution'))) === percent / 100,
            `${where}: pick a resolution`
          )
        }
        say(await scrollDown(page, fingers), `${where}: ${tab} scrolls to its end`)
      }
      if (mission && size[0] > size[1]) {
        const { width } = (await page.locator('.pop-window').boundingBox())!
        say(width < 0.56 * size[0], `${where}: the world is free on`, 1 - width / size[0])
      }
      // The sound of a click, and the engine hears nothing of all this
      say((await state(page))[1] === OPTIONS, `${where}: the engine still waits`)
      await press(page, 'footer button', 'Back', fingers)
      await until(page, mission ? GAME_MENU : MAIN_MENU)
      await page.waitForFunction(() => !document.querySelector('.pop-window'))
      say(true, `${where}: Back`)
    }
    await page.context().close()
  }

// Every value ---------------------------------------------------------------------------------

/** The settings that others carry out, and how one sees it. All others are bits and numbers of the engine. */
const SHOWS: Record<string, string> = {
  'original keys': 'settings.get("original keys")',
  'edge scrolling': 'settings.get("edge scrolling")',
  'game speed': 'game.globals.extra_turns',
  'world seen': 'picture.looks.seen',
  'land detail': 'picture.looks.land',
  'land style': 'picture.looks.landPixels',
  'water style': 'picture.looks.waterPixels',
  'model detail': 'picture.looks.models',
  'model style': 'picture.looks.modelPixels',
  'people style': 'picture.looks.spritePixels',
  'sky style': 'picture.looks.skyPixels',
  'smooth edges': 'picture.looks.smooth',
  'world resolution': 'picture.looks.sharpness',
  'frame limit': 'settings.get("frame limit")',
  tube: 'picture.looks.tube.kind',
  'tube lines': 'picture.looks.tube.lines',
  'tube mask': 'picture.looks.tube.mask',
  'tube glow': 'picture.looks.tube.glow',
  'tube curve': 'picture.looks.tube.curve',
  performance: 'Boolean(document.querySelector(".box canvas"))',
  'full screen': 'Boolean(document.fullscreenElement)',
  'old screen': 'settings.get("old screen")',
  'sound behind': 'settings.get("sound behind")',
}
const RULES: Record<string, [name: keyof Globals, bits: number]> = {
  'stay selected': ['level_flags', LETS_GO],
  autocast: ['level_flags', AUTOCAST],
  'scrolling tooltips': ['level_flags', SCROLLS],
  improved: ['session_flags_2', IMPROVED],
  hints: ['session_flags_2', NO_HINTS],
  'rotation with ctrl': ['level_flags', ROTATES],
  'flip rotation': ['level_flags', FLIPPED],
  sky: ['level_flags_2', SKY],
  footprints: ['level_flags_2', NO_FOOTSTEPS],
  'sound on': ['sound_on', 255],
  'sound volume': ['sound_volume', 255],
  'music on': ['music_mode', 255],
  'music volume': ['music_volume', 255],
  'good sound': ['level_flags', GOOD_SOUND],
}
const valueOf = (page: Page, name: string) => {
  const [global, bits] = RULES[name] ?? []
  return page.evaluate(
    global ? `(game.globals.${global} & ${bits}) >>> 0` : (SHOWS[name] ?? `settings.get('${name}')`)
  )
}
const chosen = (page: Page, name: string): Promise<unknown> =>
  page.evaluate(one => settings.get(one), name)
const shownOn = (page: Page, tab: string) =>
  page.evaluate(
    on =>
      settings.all
        .filter(one => one.page === on && (!one.shown || one.shown(settings.get)))
        .map(({ name, label, group, missing }) => ({ name, label, group, gone: missing?.() })),
    tab
  )
const partOf = (page: Page, group: string | undefined, label: string) =>
  page
    .locator('.pop-list section', { has: page.locator('.pop-heading', { hasText: group ?? '' }) })
    .locator('.pop-row', { has: page.getByText(label, { exact: true }) })
    .locator('> :nth-child(2)')
    .first()

/** Changes one with the mouse: another choice, the other side of a switch, a fifth of a slider. */
async function change(page: Page, group: string | undefined, label: string) {
  const part = partOf(page, group, label)
  await part.scrollIntoViewIfNeeded()
  const bar = part.locator('input')
  if (!(await bar.count())) {
    if (!(await part.locator('> button').count())) return part.click()
    await part.locator('> button').click()
    return part.locator('.pop-options button:not(.pop-current)').first().click()
  }
  const { x, y, width, height } = (await bar.boundingBox())!
  await page.mouse.move(x + width * 0.2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width * 0.55, y + height / 2, { steps: 4 })
  await page.mouse.up()
}

if (runs('values')) {
  const page = await open([1280, 960], false)
  await load(page, 1)
  await pause(page)
  await openOptions(page, false)
  await page.evaluate(() => {
    const cues: number[] = []
    Object.assign(globalThis, { cues })
    const { sound } = globalThis as unknown as { sound: { play(cue: number): void } }
    const { play } = sound
    sound.play = (...given) => {
      cues.push(given[0])
      play(...given)
    }
  })
  const left: [name: string, value: unknown][] = []
  for (const tab of PAGES) {
    await press(page, '.pop-tabs button', tab, false)
    for (const { name, label, group, gone } of await shownOn(page, tab)) {
      if (gone) {
        const part = partOf(page, group, label)
        // A switch is the part itself, a list and a slider are in it
        const grey = (await part.isDisabled()) ? 1 : await part.locator(':disabled').count()
        say(grey > 0, `${name} is grey:`, gone)
        continue
      }
      const before = [await valueOf(page, name), await chosen(page, name)]
      await change(page, group, label)
      // The picture is built anew
      await page.waitForTimeout(name === 'smooth edges' ? 2500 : 300)
      const after = [await valueOf(page, name), await chosen(page, name)]
      const late = name === 'game speed'
      const good = before[1] !== after[1] && (late || before[0] !== after[0])
      say(good, `${name}: ${before.join(' ')} -> ${after.join(' ')}`)
      if (name !== 'full screen') left.push([name, after[1]])
      if (name === 'full screen') await change(page, group, label)
      if (name === 'performance') await page.keyboard.press('F3')
      if (name === 'performance') left.pop()
    }
  }
  const cues = await page.evaluate(() => (globalThis as unknown as { cues: number[] }).cues)
  say(cues.length > 20 && cues.every(cue => cue === 0x6a), 'each click has the sound of a button')
  await page.keyboard.press('Escape')
  await until(page, GAME_MENU)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => game.globals.extra_turns > 0, undefined, { timeout: 60_000 })
  say(true, 'the game runs faster', await valueOf(page, 'game speed'))

  await load(page, 1)
  const kept: string[] = []
  for (const [name, value] of left) if ((await chosen(page, name)) !== value) kept.push(name)
  say(!kept.length, `${left.length} values are the same after a reload`, kept)
  const memory = await page.evaluate(
    names =>
      names.filter(
        ([name, global, bits]) =>
          Boolean(game.globals[global as keyof Globals] & Number(bits)) !==
          Boolean(settings.get(String(name)))
      ),
    Object.entries(RULES).map(([name, [global, bits]]) => [name, global, bits])
  )
  // For these a bit means that it is off
  const off = memory.map(([name]) => name).toSorted()
  say(off.join() === 'footprints,hints,stay selected', 'the engine has them too', off)

  await pause(page)
  await openOptions(page, false)
  await press(page, '.pop-tabs button', 'Game', false)
  await press(page, '.pop-buttons button', 'Reset page', false)
  const standards = (tab?: string) =>
    page.evaluate(
      on =>
        settings.all
          .filter(one => (!on || one.page === on) && settings.get(one.name) !== one.standard)
          .map(({ name }) => name),
      tab
    )
  say(!(await standards('Game')).length, 'Reset page', await standards('Game'))
  say((await standards('Sound')).length > 0, 'and only that page')
  await press(page, '.pop-buttons button', 'Reset all', false)
  say((await standards()).length > 0, 'Reset all asks')
  await press(page, '.pop-buttons button', 'Sure?', false)
  say(!(await standards()).length, 'Reset all', await standards())

  // What Auto comes to stands there at once, also while the picture is still made. This window has more pixels than
  // 2D-HD draws
  await page.setViewportSize({ width: 2600, height: 1500 })
  await press(page, '.pop-tabs button', 'Graphics', false)
  for (const [label, choice, share, edges] of [
    ['Look', '2D-HD', '97', 'MSAA 4x'],
    ['Modern light', 'Low', '97', 'Off'],
    ['Look', 'Original', '100', 'MSAA 4x'],
  ] as const) {
    await page.waitForFunction('document.querySelector("canvas").width === 2600')
    const list = page
      .locator('.pop-row', { has: page.getByText(label, { exact: true }) })
      .locator('.pop-dropdown')
    await list.locator('> button').click()
    await list.locator('.pop-options button', { hasText: choice }).click()
    const words = await Promise.all(
      [
        ['Speed and sharpness', 'World resolution'] as const,
        ['Edges', 'Smooth edges'] as const,
      ].map(([where, name]) => partOf(page, where, name).textContent())
    )
    const wants = [`Auto (${share}\u00a0%)`, `Auto (${edges})`]
    say(String(words) === String(wants), `${label} ${choice}: ${words}`)
    await page.evaluate('picture.settled')
    // The resolution can be a bit less than that while the card has too much to do
    const about = String(await page.evaluate('picture.about()'))
    say(about.includes(`edges ${edges}, resolution auto`), 'and so it is', about)
  }
  await page.context().close()
}

// The keys ------------------------------------------------------------------------------------

if (runs('keys')) {
  const page = await open([1280, 720], false)
  await load(page, 1)
  await pause(page)
  // Down to Options, as in every menu
  for (let i = 0; i < 12 && (await state(page))[1] !== OPTIONS; i++) {
    const now = await page.evaluate(number => game.list('menus', 'menu')[number]!.chosen, GAME_MENU)
    await page.keyboard.press(now === ROW_OF[GAME_MENU] ? 'Enter' : 'ArrowDown')
    await page.waitForTimeout(250)
  }
  await page.waitForSelector('.pop-window')
  await page.waitForTimeout(300)
  const lit = () => page.evaluate(() => document.activeElement!.textContent)
  /** Name of the row that has the keys. */
  const row = () =>
    page.evaluate(() => {
      const at = document.activeElement!
      return at.closest('.pop-row')?.firstElementChild!.textContent ?? at.textContent
    })
  await page.keyboard.press('ArrowDown')
  say((await lit()) === 'Game', 'the first key goes to the tabs', await lit())
  await page.keyboard.press('ArrowRight')
  say((await lit()) === 'Controls', 'right opens the next page', await lit())
  await page.keyboard.press('ArrowLeft')
  // Over the row "Gameplay", which is a list
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  say((await row()) === 'Stay selected', 'down goes from row to row', await row())
  await page.keyboard.press('ArrowLeft')
  say(!(await page.evaluate(() => settings.get('stay selected'))), 'left switches off')
  await page.keyboard.press('Enter')
  say(await page.evaluate(() => settings.get('stay selected')), 'Enter switches on again')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  say((await page.evaluate(() => settings.get('game speed'))) === 3, 'right moves a slider')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.screenshot({ path: 'work/settings-by-keys.png' })
  for (let i = 0; i < 40 && (await lit()) !== 'Back'; i++) await page.keyboard.press('ArrowDown')
  say((await lit()) === 'Back', 'down goes on to the end')
  await page.keyboard.press('f')
  await page.waitForFunction(() => settings.get('full screen'))
  say(true, 'F is the full screen here too, and the page knows')
  await page.keyboard.press('f')
  await page.waitForFunction(() => !settings.get('full screen'))

  // The mouse and the keys together
  await press(page, '.pop-tabs button', 'Controls', false)
  const edge = page.locator('.pop-row', { hasText: 'Edge scrolling' })
  const pick = edge.locator('.pop-dropdown > button')
  const scrolling = () => page.evaluate(() => settings.get('edge scrolling'))
  await pick.click()
  await page.mouse.click(1000, 400)
  say(
    !(await page.locator('.pop-options').count()) && (await scrolling()) === 'on',
    'a click outside closes the list without choosing'
  )
  await pick.click()
  await edge.getByText('Never', { exact: true }).click()
  say((await scrolling()) === 'off', 'pick the last entry directly')
  await page.keyboard.press('ArrowRight')
  say((await scrolling()) === 'on', 'right still steps to the next value')
  await page.keyboard.press('Enter')
  const list = edge.locator('.pop-options')
  const highlighted = () =>
    list.locator('button').evaluateAll(all =>
      all
        .filter(one => getComputedStyle(one).borderImageSource !== 'none')
        .map(one => one.textContent)
        .join()
    )
  await list.getByText('Always').hover()
  await page.keyboard.press('ArrowDown')
  say((await lit()) === 'Full screen' && (await scrolling()) === 'on', 'move without choosing')
  say((await highlighted()) === 'Full screen', 'the keys move the highlight past a still mouse')
  await list.getByText('Never').hover()
  say((await lit()) === 'Never' && (await highlighted()) === 'Never', 'the mouse takes over again')
  await page.keyboard.press('Escape')
  say(
    (await pick.evaluate(one => one === document.activeElement)) && (await scrolling()) === 'on',
    'Esc closes only the list'
  )
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  say((await scrolling()) === 'full', 'Enter takes the chosen value')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  say((await row()) === 'Flip rotation', 'and up to the row before', await row())
  await edge.locator('div').first().click()
  await page.keyboard.press('Tab')
  say((await row()) === 'Edge scrolling', 'after a click on a name to its part', await row())
  await page.locator('.pop-row', { hasText: 'Size of buttons' }).locator('input').click({
    force: true,
  })
  await page.keyboard.press('ArrowUp')
  say(
    (await row()) === 'Zoom with the mouse wheel',
    'from a grey one to the row before',
    await row()
  )

  // The scroll bar
  const top = () => page.evaluate(() => document.querySelector('.pop-list > div')!.scrollTop)
  const handle = (await page.locator('.pop-list aside > div').boundingBox())!
  const middle = handle.x + handle.width / 2
  // The row that has the keys now may lie further down
  for (let i = 0; i < 2; i++) await page.keyboard.press('PageUp')
  const tops = [await top()]
  await page.keyboard.press('PageDown')
  tops.push(await top())
  // Let the handle move down, then click straight after Page Up, before the next frame.
  await page.waitForFunction(
    () => document.querySelector<HTMLElement>('.pop-list aside > div')!.offsetTop > 0
  )
  await page.keyboard.press('PageUp')
  tops.push(await top())
  await page.mouse.click(middle, handle.y + handle.height + 20)
  tops.push(await top())
  await page.keyboard.press('PageUp')
  await page.mouse.move(middle, handle.y + handle.height - 6)
  await page.mouse.down()
  await page.waitForTimeout(200)
  tops.push(await top())
  await page.mouse.up()
  await page.waitForTimeout(100)
  const rests = await top()
  await page.waitForTimeout(200)
  const good = tops[1]! > 50 && !tops[2] && tops[3]! > 50 && tops[4]! > 20
  say(good && rests === (await top()), 'pages, and an arrow scrolls while it is held', tops)
  await page.keyboard.press('PageUp')

  // All habits at once, and back
  const habit = page.locator('.pop-row', { has: page.getByText('Play as in', { exact: true }) })
  const hands = () =>
    page.evaluate(() => [settings.get('original camera'), settings.get('original keys')].join())
  /** Whether it zooms, and what the page says about that. */
  const wheel = async () => {
    const said = page.getByText(/^The wheel (no longer zooms|zooms again)\./)
    const words = (await said.count()) ? (await said.textContent())!.split('.')[0]! : ''
    return `${await page.evaluate(() => settings.get('wheel zoom'))}, ${words}`
  }
  const [RESTS, AGAIN] = ['false, The wheel no longer zooms', 'true, The wheel zooms again']
  const turnWheel = () => partOf(page, 'Mouse', 'Zoom with the mouse wheel').click()
  const choose = async (name: string) => {
    await habit.locator('.pop-dropdown button').first().click()
    await page.getByRole('button', { name, exact: true }).last().click({ timeout: 4000 })
  }
  say((await habit.textContent())!.includes('Stonehead'), 'he plays as at first')
  await choose('Version 1.5')
  say((await hands()) === 'true,true', 'one choice brings the camera and the keys of 1.5')
  say((await habit.textContent())!.includes('Version 1.5'), 'and the row says so')
  say((await wheel()) === RESTS, 'the wheel no longer zooms, and it says so', await wheel())
  await page.screenshot({ path: 'work/settings-habit.png' })
  await turnWheel()
  say((await wheel()) === 'true, ', 'nor does it say so when that is no longer true', await wheel())
  say((await habit.textContent())!.includes('Own'), 'with the wheel it is his own way')
  await choose('Version 1.5')
  say((await wheel()) === RESTS, 'so he can choose 1.5 again', await wheel())
  await choose('Stonehead')
  say((await hands()) === 'false,false', 'and back')
  say((await wheel()) === AGAIN, 'with the wheel', await wheel())
  // Own keys: Pause gets U, and keeps it
  const field = (name: string) =>
    page.locator('.pop-row', { has: page.getByText(name, { exact: true }) }).locator('.pop-key')
  await field('Pause').click()
  say((await field('Pause').textContent()) === 'Key or', 'a key field waits')
  await page.keyboard.press('ArrowUp')
  say((await field('Pause').textContent()) === 'Taken', 'the camera keeps its keys')
  await page.keyboard.press('o')
  say((await field('Pause').textContent()) === 'Taken', 'O shows a place to the team')
  say(await page.getByText('This key is for: Show your team a place').isVisible(), 'and it says so')
  await field('Show your team a place').click()
  await press(page, '.pop-keys .pop-button', 'None', false)
  await field('Pause').click()
  await page.keyboard.press('o')
  say((await field('Pause').textContent()) === 'O', 'then O can be had')
  say((await habit.textContent())!.includes('Own'), 'that is his own way')
  await choose('Version 1.5')
  say((await field('Pause').textContent()) === 'P', 'a set takes it')
  say(await page.getByText('150 % is 1280 x 720').isVisible(), 'and it says where the view is')
  await choose('Own')
  say((await field('Pause').textContent()) === 'O', 'and Own brings it back')
  say((await wheel()) === AGAIN, 'with the wheel as he had it', await wheel())
  say((await hands()) === 'false,false', 'with the camera')
  // Reset takes all of it, whatever was chosen last, and keeps it
  await choose('Version 1.5')
  await press(page, '.pop-window button', 'Reset page', false)
  say((await hands()).endsWith('false'), 'Reset goes back to W A S D')
  say((await habit.textContent())!.includes('Stonehead'), 'with all keys')
  say((await wheel()) === 'true, ', 'and with the wheel', await wheel())
  await choose('Own')
  say((await field('Pause').textContent()) === 'O', 'and even then his own are there')
  await page.screenshot({ path: 'work/settings-own-keys.png' })
  await field('Pause').click()
  await page.keyboard.press('Escape')
  say((await field('Pause').textContent()) === 'O', 'Esc gives up, and the page stays')
  // B goes from Call To Arms to the hut. The first time with the mouse, then with the keys
  await field('Hut').click()
  await page.keyboard.press('b')
  say((await field('Hut').textContent()) === 'Taken', 'B is not free')
  const height = async () =>
    (await page
      .locator('.pop-row', { has: page.getByText('Call to arms', { exact: true }) })
      .boundingBox())!.height
  const before = await height()
  await field('Call to arms').click()
  await page.screenshot({ path: 'work/settings-no-key.png' })
  say((await height()) === before, 'the row stays as high while its field waits')
  await field('Command tracking').click()
  say((await field('Command tracking').textContent()) === 'Key or', 'the next field waits at once')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  say((await field('Command tracking').textContent()) === '#', 'Esc on None gives up too')
  await field('Call to arms').click()
  await press(page, '.pop-keys .pop-button', 'None', false)
  say((await field('Call to arms').textContent()) === '', 'None takes the key away')
  await field('Hut').click()
  await page.keyboard.press('b')
  say((await field('Hut').textContent()) === 'B', 'B is free then')
  await page.screenshot({ path: 'work/settings-panel-keys.png' })
  await field('Hut').click()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  say((await field('Hut').textContent()) === '', 'Tab and Enter do the same')
  /** Does the key begin and end the pause? A busy machine needs a while to hear it. */
  const pauses = async (key: string) => {
    const becomes = (now: boolean) =>
      page
        .waitForFunction(
          ([bit, to]) => ((game.globals.session_flags & bit) !== 0) === to,
          [PAUSED, now] as const,
          { timeout: 3000 }
        )
        .then(
          () => true,
          () => false
        )
    await page.keyboard.press(key, { delay: 60 })
    if (!(await becomes(true))) return false
    await page.keyboard.press(key, { delay: 60 })
    return becomes(false)
  }
  /** Out of the settings and of the menu over the game. */
  const close = async () => {
    await page.keyboard.press('Escape')
    await page.waitForSelector('.pop-window', { state: 'detached' })
    await page.waitForTimeout(400)
    await page.keyboard.press('Escape')
    await page.waitForFunction(bit => !(game.globals.level_flags_1 & bit), MENU_OPEN)
    await page.waitForTimeout(400)
  }
  await close()
  say((await pauses('o')) && !(await pauses('p')), 'Pause is on O')
  await load(page, 1)
  await pause(page)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  say(await pauses('o'), 'Pause is on O after a reload')
  await pause(page)
  await openOptions(page, false)
  await press(page, '.pop-tabs button', 'Controls', false)
  await press(page, '.pop-buttons button', 'Reset page', false)
  say((await field('Pause').textContent()) === 'P', 'Reset gives it back')
  say((await field('Call to arms').textContent()) === 'B', 'and what had none')
  await close()
  say((await pauses('p')) && !(await pauses('o')), 'Pause is on P')
  await page.context().close()
}

// Before a game -------------------------------------------------------------------------------

if (runs('front')) {
  const page = await open([1280, 960], false)
  await load(page)
  const choose = async (row: number) => {
    const at = await page.evaluate(number => {
      const { menu } = game.globals
      const { rows } = game.list('menus', 'menu')[menu]!
      const item = game.view('menu_item', game.view('menu_row', rows + 8 * number).item)
      return ((item.y * 960) >> 16) + 24
    }, row)
    await page.mouse.move(640, at)
    await page.waitForTimeout(200)
    await page.mouse.click(640, at, { delay: 60 })
    await page.waitForTimeout(400)
  }
  const [NEW_GAME, TUTORIAL] = [1, 3]
  await choose(NEW_GAME)
  say((await state(page))[1] === FIRST_TIME, 'New Game asks for the tutorial')
  await load(page)
  await choose(TUTORIAL)
  await shows(page, PLAYING)
  await page.waitForFunction(() => settings.get('tutorial seen'))
  await load(page)
  await choose(NEW_GAME)
  say((await state(page))[1] !== FIRST_TIME, 'and not again once it was started')
  await page.context().close()
}

await browser.close()
console.log(bad ? `${bad} BAD` : 'all good')
process.exitCode = bad ? 1 : 0
