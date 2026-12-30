/**
 * Tries new windows (app/windows) in the running page: React comes with the first one, a window is
 * drawn anew only when its value changes, its keys and clicks stay in it, and its errors too.
 *
 *     node tests/page/windows.ts
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import type { Game } from '../../bridge/game.ts'
import type { Windows } from '../../app/parts.ts'
import { openBrowser } from '../../tools/browser.ts'

/** What main.tsx puts into the page, and what the window below counts. */
declare const game: Game
declare const windows: Windows
declare const seen: { drawn: number; ticks: number; clicks: number; remove(): void }

const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width: 1280, height: 960 } })
let bad = 0
function report(good: boolean, what: string, value: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '     ' : 'WRONG'} ${what} ${JSON.stringify(value)}`)
}
const asked: string[] = []
page.on('request', request => asked.push(request.url()))
const complaints: string[] = []
page.on('console', message => message.type() === 'error' && complaints.push(message.text()))

await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?scene=m10&run&webgl`)
await page.waitForFunction('globalThis.drawn')
const react = () => asked.filter(url => /react/.test(url) && !/refresh|jsx-dev/.test(url)).length
report(react() === 0, 'files of React before the first window:', react())

await page.evaluate(async () => {
  const { createElement, useGame } = await windows.react()
  const count = { drawn: 0, ticks: 0, clicks: 0, remove: () => {} }
  Object.assign(globalThis, { seen: count })
  game.events.on('tick', () => count.ticks++)
  const style = { position: 'absolute', left: 600, top: 300, width: 200, height: 100 } as const
  count.remove = windows.add('mine', () => {
    count.drawn++
    const [turn] = useGame(({ state }) => [state.turn >> 4])
    const input = createElement('input', { id: 'text' })
    const button = createElement('button', { id: 'button' }, 'Press')
    const choice = createElement('input', { id: 'choice', type: 'checkbox' })
    const more = { id: 'mine', style, onClick: () => count.clicks++ }
    return createElement('div', more, turn, input, button, choice)
  })
  windows.add('broken', () => {
    throw new Error('A window breaks')
  })
})
await page.waitForSelector('#mine')
report(react() > 0, 'files of React with it:', react())

const start = await page.evaluate(() => [seen.drawn, seen.ticks, game.state.turn >> 4] as const)
await page.waitForFunction(from => seen.ticks > from + 100, start[1], { timeout: 60_000 })
const end = await page.evaluate(() => [seen.drawn, seen.ticks, game.state.turn >> 4] as const)
const [drawn, ticks, values] = end.map((value, i) => value - start[i]!)
report(drawn === values, 'drawn, ticks and other values:', [drawn, ticks, values])

/** What reaches the engine. */
await page.evaluate(() => {
  const got: string[] = []
  Object.assign(globalThis, { got })
  for (const name of ['key', 'mouse'] as const) {
    const own = Reflect.get(game, name) as (...given: unknown[]) => unknown
    Reflect.set(game, name, (...given: unknown[]) => {
      got.push(`${name} ${given.join(' ')}`)
      return own.apply(game, given)
    })
  }
})
const got = async () => {
  await page.waitForTimeout(500)
  return page.evaluate(() => (Reflect.get(globalThis, 'got') as string[]).splice(0))
}
await page.mouse.click(700, 380)
await page.click('#text')
await page.keyboard.type('hs')
await page.mouse.wheel(0, 200)
report((await got()).length === 0, 'the engine hears of what happens inside')
const text = await page.inputValue('#text')
report(text === 'hs', 'the window has the keys', text)
report((await page.evaluate(() => seen.clicks)) === 2, 'the window has the clicks')
await page.mouse.click(900, 500)
await page.keyboard.press('h')
const outside = await got()
report(outside.length >= 4, 'the engine hears of what happens beside it', outside)
for (const name of ['button', 'choice', 'button after typing']) {
  if (name.includes('typing')) await page.click('#text')
  await page.click(`#${name.split(' ')[0]}`)
  await page.keyboard.press(' ')
  const keys = await got()
  const clicks = await page.evaluate(() => seen.clicks)
  report(
    keys.length === 2 && clicks === (name.includes('typing') ? 4 : 3),
    `the engine has the keys again after the ${name}`,
    keys
  )
  await page.evaluate(() => (seen.clicks = 2))
}

report(
  complaints.some(line => line.includes('A window breaks')),
  'the error of the other window is told'
)
const turn = await page.evaluate(() => game.state.turn)
await page.waitForFunction(from => game.state.turn > from, turn)
await page.evaluate(() => seen.remove())
await page.waitForFunction(() => !document.getElementById('mine'))
report(true, 'the game goes on, and the window is gone')
await browser.close()
process.exitCode = bad ? 1 : 0
