/**
 * Several real pages with one storage: nobody loses anything to another tab.
 *
 *     node tests/page/tabs.ts
 *
 * PAGE is the address of a running page; without it this starts its own.
 */
import assert from 'node:assert/strict'
import type { Page } from 'playwright-core'
import { createServer } from 'vite'
import type { Flow } from '../../app/flow.ts'
import type { Saves } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { LOAD_MENU } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const saves: Saves

const server = process.env.PAGE
  ? undefined
  : await (
      await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' })
    ).listen()
const root = process.env.PAGE ?? server!.resolvedUrls!.local[0]!
const browser = await openBrowser()
const newStorage = () => browser.newContext({ viewport: { width: 480, height: 360 } })
const context = await newStorage()

async function open(where = context): Promise<Page> {
  const page = await where.newPage()
  page.on('pageerror', error => console.log('ERROR', error.message))
  await page.goto(`${root}?missions`)
  await page.waitForFunction(() => 'saves' in globalThis, undefined, { timeout: 60_000 })
  await page.evaluate(() => saves.opened)
  return page
}
/** A campaign with so many won missions, in its first mission, and its automatic save. */
const campaign = (page: Page, won: number) =>
  page.evaluate(async count => {
    if (!flow.ready) await flow.play(1)
    game.engine.call('start_campaign')
    await flow.play(1, 'campaign')
    const record = game.engine.address('campaign_record')
    for (let i = 0; i < count; i++) game.engine.bytes[record + 0x60 + i * 0xa4]! |= 1
    await saves.auto()
  }, won)
const quiet = (page: Page) => page.waitForTimeout(700)
const slots = (page: Page) => page.evaluate(() => saves.list().map(({ slot }) => slot))
/** So many missions are won in a save. */
async function wins(page: Page, slot: number): Promise<number> {
  return page.evaluate(async place => {
    const loaded = new Promise<void>(done => game.events.on('mission', done))
    if (!saves.load(place)) return -1
    await loaded
    const record = game.engine.address('campaign_record')
    return Array.from(
      { length: 25 },
      (_, i) => game.engine.bytes[record + 0x60 + i * 0xa4]! & 1
    ).filter(Boolean).length
  }, slot)
}

/** The won missions of all saves, by place. */
async function kept(page: Page) {
  const found: Record<number, number> = {}
  for (const slot of await slots(page)) found[slot] = await wins(page, slot)
  return found
}

// Two campaigns, and the pages are closed. One page goes on with the second, then with a new one
const other = await newStorage()
for (const [page, won] of [
  [await open(other), 2],
  [await open(other), 5],
] as const) {
  await campaign(page, won)
  await quiet(page)
}
for (const page of other.pages()) await page.close()
const alone = await open(other)
assert.equal(await wins(alone, 11), 5)
await alone.waitForFunction(() => flow.ready)
await alone.evaluate(() => saves.auto())
await quiet(alone)
await campaign(alone, 3)
await quiet(alone)
const apart = await kept(alone)
console.log('campaigns after each other, won missions by place:', JSON.stringify(apart))
assert.deepEqual(apart, { 10: 2, 11: 5, 13: 3 })
await other.close()

const [one, two] = [await open(), await open()]
await campaign(two, 5)
await campaign(one, 1)
await quiet(one)
for (let i = 0; i < 3; i++)
  for (const page of [one, two]) await page.evaluate(() => saves.auto(true))
await quiet(one)
assert.deepEqual([await slots(one), await slots(two)], [await slots(two), await slots(one)])
const third = await open()
const both = await kept(third)
console.log('two tabs, won missions by place:', JSON.stringify(both))
assert.deepEqual(both, { 10: 5, 11: 1 })

// Both go on from the same save and save by hand in the same place at the same moment
for (const page of [one, two]) await page.evaluate(() => saves.load(10))
await one.waitForFunction(() => flow.ready)
await two.waitForFunction(() => flow.ready)
await Promise.all([
  one.evaluate(() => saves.save(1, 'One')),
  two.evaluate(() => saves.save(1, 'Two')),
])
await quiet(one)
const names = (page: Page) =>
  page.evaluate(() =>
    saves
      .list()
      .filter(({ slot }) => slot < 9)
      .map(({ name }) => name)
  )
for (const page of [one, two, third])
  assert.deepEqual((await names(page)).toSorted(), ['One', 'Two'])
console.log('the same place at the same moment: both are there')

// The list on the screen follows
await third.evaluate(menu => {
  game.engine.call('open_pause_menu')
  game.engine.call('open_menu', menu)
}, LOAD_MENU)
const rows = () =>
  third.evaluate(menu => {
    const { rows: first } = game.list('menus', 'menu')[menu]!
    return game.view('menu_list', game.view('menu_row', first + 8).item).count
  }, LOAD_MENU)
await third.waitForTimeout(300)
const before = await rows()
await one.evaluate(() => saves.save(5, 'New'))
await quiet(one)
assert.equal(await rows(), before + 1)
await two.evaluate(() => saves.remove(5))
await quiet(one)
assert.equal(await rows(), before)
console.log('the open list follows the other tabs')

// A closed tab gives its places back, and its save is there
await two.close()
await quiet(one)
const next = await open()
assert.deepEqual(await slots(next), await slots(one))
console.log(`after closing: ${await slots(next)}`)

// A newer version of the page takes the storage over: the old one says so
await next.evaluate(() => {
  // A page of ours with another number
  const opening = indexedDB.open('stonehead', 99)
  return new Promise<void>((done, failed) => {
    opening.addEventListener('success', () => done(opening.result.close()))
    opening.addEventListener('error', () => failed(opening.error))
  })
})
await quiet(one)
const says = await one.evaluate(() => document.getElementById('message')!.textContent)
assert.match(says, /newer version/)
console.log(`a newer version: ${says}`)
await browser.close()
await server?.close()
console.log('Nothing is lost')
