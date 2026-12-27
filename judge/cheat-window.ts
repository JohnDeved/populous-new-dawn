/**
 * Tries the window of ?cheats in the running page: its key and its folding, that time and weather never
 * reach the rules, and that its other buttons are the keys of the original's cheats.
 *
 *     node judge/cheat-window.ts
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import type { Game } from '../game/game.ts'
import type { Picture } from '../app/parts.ts'
import { openBrowser } from '../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const picture: Picture

const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
let bad = 0
function report(good: boolean, what: string, value: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '     ' : 'WRONG'} ${what} ${JSON.stringify(value)}`)
}
page.on('pageerror', error => report(false, 'an error', error.message))

const address = `${process.env.PAGE ?? 'http://localhost:5173/'}?scene=m10&run&webgl`
const WINDOW = '.pop-cheats'
await page.goto(address)
await page.waitForFunction('globalThis.drawn', undefined, { timeout: 0 })
await page.keyboard.press('Shift+Backquote')
await page.waitForTimeout(1000)
report((await page.locator(WINDOW).count()) === 0, 'without ?cheats there is no window')

await page.goto(`${address}&cheats`)
await page.waitForSelector(`${WINDOW} button`, { timeout: 0 })
/** What reaches the rules. */
await page.evaluate(() => {
  const got: string[] = []
  Object.assign(globalThis, { got })
  for (const name of ['key', 'mouse', 'order', 'action'] as const) {
    const own = Reflect.get(game, name) as (...given: unknown[]) => unknown
    Reflect.set(game, name, (...given: unknown[]) => {
      got.push(`${name} ${given.join(' ')}`.trim())
      return own.apply(game, given)
    })
  }
})
const got = async () => {
  await page.waitForTimeout(1500)
  return page.evaluate(() => (Reflect.get(globalThis, 'got') as string[]).splice(0))
}
const button = (name: string) => page.locator(WINDOW).getByRole('button', { name, exact: true })
const row = (label: string) =>
  page.locator(`${WINDOW} .pop-row`).filter({ hasText: label }).getByRole('button')
const hour = () => page.evaluate(() => picture.sky.hour)
const runs = () => page.evaluate(() => picture.sky.runs)

await button('Dusk').click()
report((await hour()) === 17.5, 'the hour after Dusk:', await hour())
await page.locator(`${WINDOW} input`).first().fill('3')
report((await hour()) === 3, 'the hour after the slider:', await hour())
await row('Time runs').click()
report((await runs()) && (await hour()) === 3, 'the time runs from there')
await row('As in the mission').click()
report(!(await runs()) && (await hour()) === undefined, 'no hour, as in the mission')
const heard = await got()
report(heard.length === 0, 'the rules hear nothing of that', heard)

const tap = (code: number, digit: number) => [
  `key ${code} true`,
  `key ${digit} true`,
  `key ${digit} false`,
  `key ${code} false`,
]
report(await button('All spells').isDisabled(), 'the cheats are grey at first')
const same = (keys: string[], wanted: string[]) =>
  keys.length === wanted.length && wanted.every((one, i) => keys[i]!.startsWith(one))
await row('Switched on').click()
const on = await got()
report(same(on, tap(0x0f, 0x57)), 'Tab with F11 switches them on', on)
await button('Free spells').click()
const free = await got()
report(same(free, tap(0x0f, 0x3c)), 'Tab with F2 for free spells', free)
report(await button('Free spells').isDisabled(), 'they are free')

await page.keyboard.press('Shift+Backquote')
await page.waitForTimeout(300)
report((await page.locator(`${WINDOW} button`).count()) === 0, 'Shift with the key folds it')
const box = (await page.locator(`${WINDOW} header`).boundingBox())!
await page.mouse.move(box.x + 5, box.y + 5)
await page.mouse.down()
await page.mouse.move(box.x - 195, box.y + 105)
await page.mouse.up()
const moved = (await page.locator(`${WINDOW} header`).boundingBox())!
report(
  Math.abs(moved.x - box.x + 200) < 2 && Math.abs(moved.y - box.y - 100) < 2,
  'the title drags it',
  moved
)
await page.locator(`${WINDOW} header`).click()
report((await page.locator(`${WINDOW} button`).count()) > 0, 'a click on it opens it')
const keys = (await got()).filter(one => !/ (42|54) /.test(one))
report(keys.length === 0, 'the rules hear nothing of that', keys)
await browser.close()
process.exitCode = Number(bad > 0)
