/**
 * The room of a match and its chat, with a mouse and on phones: links that are wrong or old, the questions before
 * somebody leaves or is thrown out, letters that a keyboard puts together, a look whose file is late, and the button of
 * the chat in a match.
 *
 *     node tests/page/room.ts [--pictures FOLDER]
 *
 * It needs the engine and the packs, and starts its own page.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Page } from 'playwright-core'
import { createServer } from 'vite'
import type { Flow } from '../../app/flow.ts'
import type { Interface, Room, Settings } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { PAUSED } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { matchServer } from './match-server.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const settings: Settings
declare const flow: Flow
declare const interfaces: Interface
declare const room: Room

const { values } = parseArgs({ options: { pictures: { type: 'string' } } })
const { pictures } = values
if (pictures) mkdirSync(pictures, { recursive: true })
const DESKTOP = [1280, 720] as const
const PHONES = [
  [390, 844],
  [844, 390],
  [320, 568],
] as const
/** Longer than the second click of a double click may take. */
const LATER = 700
/** Side of a button for fingers in CSS pixels, without its last pixels. */
const SIDE = 40
/** What the key of the chat does. */
const CHAT = 0x5f

let bad = 0
function report(good: boolean, what: string, value: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '    ' : 'BAD '}${what} ${value === '' ? '' : JSON.stringify(value)}`)
}
// Without watching, or a change of a file would load the page again
const vite = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' })
await vite.listen()
const root = vite.resolvedUrls!.local[0]!
const browser = await openBrowser(true)
const serve = await matchServer()

/** Each has a browser window with its own storage. */
async function open(name: string, address: string, [width, height]: readonly number[] = DESKTOP) {
  const isPhone = width !== DESKTOP[0]
  const context = await browser.newContext({
    viewport: { width: width!, height: height! },
    ...(isPhone && { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
  })
  await serve(context)
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  page.on('pageerror', error => report(false, `${name}: ${error.message}`))
  page.on('console', one => one.type() === 'error' && report(false, `${name}: ${one.text()}`))
  await go(page, address)
  return page
}
async function go(page: Page, address: string) {
  await page.goto(root + address)
  await page.waitForFunction('globalThis.drawn && flow.ready')
}
async function enter(name: string, code: string, size?: readonly number[]) {
  const page = await open(name, `?match=${code}`, size)
  await waits(page)
  await page.evaluate(own => room.name(own), name)
  return page
}
const waits = (page: Page) => page.waitForFunction(() => room.state === 'waits' && room.loaded)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const photo = async (page: Page, name: string) =>
  pictures && void (await page.screenshot({ path: join(pictures, `${name}.png`) }))
const chat = (page: Page) => page.evaluate(() => room.talk.map(({ text }) => text))

// A code that is none says so, and creating a room goes on from there
const ann = await open('Ann', '?match=abc')
await ann.getByText('This is no link and no code of a game.').waitFor()
report(true, 'a wrong address says that it is wrong')
await button(ann, 'Create').click()
await ann.waitForFunction(() => room.state === 'waits' && room.options.map > 0)
await ann.evaluate(() => (room.name('Ann'), room.choose({ map: 133 })))
const code = await ann.evaluate(() => new URL(room.link).searchParams.get('match')!)
const [bob, cat, dan] = [
  await enter('Bob', code, PHONES[0]),
  await enter('Cat', code, PHONES[0]),
  await enter('Dan', code),
]

// The Enter that takes a word out of the list of the keyboard sends nothing
{
  const field = ann.locator('.pop-chat input')
  const keys = await ann.context().newCDPSession(ann)
  const enters = (number: number) =>
    keys.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: number,
    })
  await field.click()
  const text = 'にほ'
  await keys.send('Input.imeSetComposition', { text, selectionStart: 2, selectionEnd: 2 })
  await enters(13)
  // Safari has ended the word by then, and says it with this number
  await keys.send('Input.insertText', { text })
  await enters(229)
  await ann.waitForTimeout(300)
  const early = (await chat(ann)).filter(one => one.startsWith(text))
  await field.press('Enter')
  await ann.waitForFunction(words => room.talk.some(one => one.text === words), text)
  report(!early.length, 'only the Enter after the word sends it', early)
}

// "Sure?" comes to the same place, so the second click of a double click must not be the yes
{
  const leave = dan.locator('.pop-match footer button').first()
  await leave.dblclick()
  report((await leave.textContent()) === 'Sure?', 'a double click on Leave asks')
  report((await dan.evaluate(() => room.state)) === 'waits', '  and does not leave')
  await dan.waitForTimeout(LATER)
  await leave.click()
  await dan.waitForFunction(() => room.state === 'none')
  report(true, '  a click later does')
  await go(dan, `?match=${code}`)
  await waits(dan)
}

// The same at Kick, and the menu stays where it is
{
  const deeds = ann.locator('.pop-options')
  const kick = deeds.locator('button').last()
  const press = async () => {
    await ann
      .locator('.pop-card', { hasText: 'Dan' })
      .locator('.pop-choices > button')
      .last()
      .click()
    await deeds.waitFor()
  }
  // A place that has just come takes no click, see app/windows/match/calm.tsx
  await ann.waitForTimeout(LATER)
  await press()
  const before = await kick.boundingBox()
  await kick.dblclick()
  report((await kick.textContent()) === 'Sure?', 'a double click on Kick asks')
  const after = await kick.boundingBox()
  report(JSON.stringify(before) === JSON.stringify(after), '  at the same place', after)
  report(await dan.evaluate(() => room.state === 'waits'), '  and he is still there')
  await photo(ann, 'kick-sure')
  // Another look at the menu begins anew
  await ann.keyboard.press('Escape')
  await press()
  report((await kick.textContent()) === 'Kick', '  the next time it begins anew')
  await kick.click()
  await ann.waitForTimeout(LATER)
  await kick.click()
  await dan.getByText('The host has taken you out of the game.').waitFor()
  report(!(await deeds.count()), '  a click later does it')
  await dan.context().close()
}

// While the file of a look has not come, a match would begin without him. Who takes the old look back waits no more
for (const [what, value, before, file] of [
  ['2d-hd', 'high', 'off', /\/hd\/hd\.ts/],
  ['smooth edges', 'smaa', 'off', /SMAANode/],
] as const) {
  const page = await open('Eve', `?match=${code}`)
  await waits(page)
  const [asked, comes] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  await page.route(file, async route => {
    asked.resolve()
    await comes.promise
    await route.continue()
  })
  const choose = (one: string) =>
    page.evaluate(([name, to]) => settings.set(name!, to!), [what, one])
  const ready = page.locator('.pop-match footer button', { hasText: 'Ready' })
  await choose(value)
  await asked.promise
  await page.waitForTimeout(LATER)
  report(await ready.isDisabled(), `${what}: no Ready before its file is here`)
  await choose(before)
  await waits(page)
  await page.waitForTimeout(LATER)
  report(await ready.isEnabled(), '  the old look back, and he can be ready at once')
  await choose(value)
  await page.waitForFunction(() => !room.loaded)
  comes.resolve()
  await waits(page)
  await page.waitForTimeout(LATER)
  report(await ready.isEnabled(), '  and once it has come')
  // Or the server keeps her place for a while
  await page.evaluate(() => room.leave())
  await page.context().close()
}

// The old link of a match leads on. The server is not asked here, only the page
{
  const page = await open('Old link', '?scene=m1&parts')
  await button(page, 'Match').click()
  await page.locator('.pop-row', { hasText: 'Over, and goes on' }).getByRole('button').click()
  await page.getByText('This game is over.').waitFor()
  await photo(page, 'next-one')
  await button(page, 'Go to the next one').click()
  await page.locator('.pop-match').waitFor()
  report(true, 'an old link leads to the next room')
  await page.context().close()
}

// A phone in a match writes, and one that watches only reads
await cat.evaluate(() => room.move({ watch: true }))
await cat.waitForFunction(() => room.you > 3)
await bob.evaluate(() => room.ready(true))
await ann.waitForFunction(() => room.loaded && !room.missing)
await ann.evaluate(() => room.start())
for (const page of [ann, bob, cat])
  await page.waitForFunction(() => room.state === 'plays' && flow.ready && game.state.turn > 12)

/** The buttons for fingers, in CSS pixels, and what of our text lies on them. */
const buttons = (page: Page) =>
  page.evaluate(() => {
    // Units of the engine's page, as the controls count them
    const unit = 1 / Math.min(innerWidth / 640, innerHeight / 480)
    const found = new Map<string, number[]>()
    for (let x = 1; x < innerWidth; x += 2)
      for (let y = 1; y < innerHeight; y += 2) {
        const name = interfaces.at(x * unit, y * unit)
        if (!name?.startsWith('touch.')) continue
        const [left = x, top = y, right = x, bottom = y] = found.get(name) ?? []
        found.set(name, [
          Math.min(left, x),
          Math.min(top, y),
          Math.max(right, x),
          Math.max(bottom, y),
        ])
      }
    const words = [...document.querySelectorAll('.pop-talk p, .pop-talk nav')].map(one =>
      one.getBoundingClientRect()
    )
    const covered = [...found].filter(([, [left, top, right, bottom]]) =>
      words.some(
        one => one.left < right! && one.right > left! && one.top < bottom! && one.bottom > top!
      )
    )
    return { found: Object.fromEntries(found), covered: covered.map(([name]) => name) }
  })
const middle = ([left, top, right, bottom]: number[]) =>
  [(left! + right!) / 2, (top! + bottom!) / 2] as const

await ann.evaluate(() => room.say('do you hear me?'))
await bob.getByText('do you hear me?').waitFor()
for (const [width, height] of PHONES) {
  const size = `${width}x${height}`
  for (const page of [bob, cat]) await page.setViewportSize({ width, height })
  await ann.keyboard.press('p')
  await bob.waitForFunction(bit => game.globals.session_flags & bit, PAUSED)
  await ann.evaluate(words => room.say(words), `Shall we meet at the river, ${size}?`)
  await bob.waitForTimeout(700)
  const [his, hers] = [await buttons(bob), await buttons(cat)]
  const own = his.found['touch.chat']
  report(Boolean(own) && own![2]! - own![0]! > SIDE, `${size}: a button of the chat`, own)
  report(!his.covered.length, '  no words lie on a button', his.covered)
  report(!hers.found['touch.chat'], '  who watches has none')
  report(!hers.covered.length, '  and nothing lies on the row of names', hers.covered)
  await photo(bob, `phone-match-${size}`)
  await photo(cat, `phone-watch-${size}`)
  if (!own) continue
  await bob.touchscreen.tap(...middle(own))
  const field = bob.locator('.pop-talk input:focus')
  await field.waitFor()
  await bob.getByRole('button', { name: 'Mute' }).first().waitFor()
  await photo(bob, `phone-chat-${size}`)
  await field.fill(`yes, ${size}`)
  await field.press('Enter')
  await ann.waitForFunction(words => room.talk.some(one => one.text === words), `yes, ${size}`)
  report(!(await bob.locator('.pop-talk input').count()), '  it opens the chat, and he writes')
  const taps: [string, x: number, y: number][] = [
    ['its button', ...middle(own)],
    ['a tap on the land', width * 0.8, height * 0.7],
  ]
  for (const [what, x, y] of taps) {
    await bob.touchscreen.tap(...middle(own))
    await field.waitFor()
    await bob.touchscreen.tap(x, y)
    await bob.waitForTimeout(200)
    report(!(await bob.locator('.pop-talk input').count()), `  ${what} shuts it`)
  }
  await ann.keyboard.press('p')
  await bob.waitForFunction(bit => !(game.globals.session_flags & bit), PAUSED)
}

// Four players and long lines: the names, their "Mute" and the field stay in the window, below the buttons
for (const [width, height] of PHONES) {
  const page = await open('Long lines', '?scene=m1&parts', [width, height])
  await button(page, 'Match').tap()
  await page.locator('.pop-row', { hasText: 'In a match, long lines' }).getByRole('button').tap()
  await page.locator('.pop-chat').waitFor()
  await page.evaluate(what => game.action(what), CHAT)
  await page.locator('.pop-types input:focus').waitFor()
  const { found } = await buttons(page)
  const lowest = Math.max(...Object.values(found).map(([, , , bottom]) => bottom!))
  const seen = await page.evaluate(least => {
    const box = document.querySelector('.pop-types')!.getBoundingClientRect()
    const all = [...document.querySelectorAll('.pop-types :is(td, .pop-watchers, input)')]
    const isIn = all.map(one => {
      const { top, bottom } = one.getBoundingClientRect()
      return top >= box.top && bottom <= box.bottom
    })
    const lines = document.querySelector('.pop-types > div')!
    const last = lines.querySelector('p:last-child')!.getBoundingClientRect()
    return {
      top: box.top >= least && box.bottom <= innerHeight,
      all: isIn.length === 14 && isIn.every(Boolean),
      last: last.bottom <= lines.getBoundingClientRect().bottom + 1,
      height: lines.clientHeight,
    }
  }, lowest)
  const good =
    Object.keys(found).length > 1 && seen.top && seen.all && seen.last && seen.height > 15
  report(good, `${width}x${height}: long lines push out no name and no Mute`, seen)
  // Safari says only with this number that the Esc is for the words of a keyboard
  const escapes = (keyCode: number) =>
    page
      .locator('.pop-types input')
      .evaluate(
        (field, number) =>
          void field.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', keyCode: number, bubbles: true })
          ),
        keyCode
      )
  await photo(page, `phone-long-${width}x${height}`)
  await escapes(229)
  await page.waitForTimeout(100)
  report((await page.locator('.pop-types').count()) === 1, '  Esc for the words shuts nothing')
  await escapes(27)
  await page.locator('.pop-types').waitFor({ state: 'detached' })
  await page.context().close()
}
await browser.close()
await vite.close()
console.log(bad ? `BAD ${bad} times` : 'All good')
process.exit(bad ? 1 : 0)
