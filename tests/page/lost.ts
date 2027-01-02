/**
 * Takes the graphics card away, or changes the smoothing, while missions, the menus and the star map
 * load and while they run. Each time the game must go on and its picture must come back. And in 2D-HD nothing
 * may go wrong if another level is chosen just before a mission, or the window changes its size while one loads.
 *
 *     node tests/page/lost.ts [webgpu|webgl]
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/lost/.
 */
import { mkdirSync } from 'node:fs'
import type { Flow } from '../../app/flow.ts'
import type { Picture } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { MENUS, PLAYING, STAR_MAP } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { readPng } from '../png.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const picture: Picture
declare const flow: Flow

const FOLDER = 'work/lost'
/** When it happens, in milliseconds after the start. The last one is long after the loading. */
const MOMENTS = [0, 50, 100, 200, 400, 700, 4000]
/** So long it must go on. */
const TICKS = 40
/** A picture of each screen has more colours. That of the land begins right of the control panel. */
const COLOURS: Record<number, number> = { [PLAYING]: 1000, [MENUS]: 200, [STAR_MAP]: 1000 }
const WORLD = 100
const LONGEST = 60_000

/** In the page. Destroying the device is not reported, because the program may do it itself. */
function lose() {
  const { renderer } = picture.inside()!
  const { device, gl } = renderer.backend as unknown as {
    device?: { destroy(): void }
    gl: WebGL2RenderingContext
  }
  if (!device) return gl.getExtension('WEBGL_lose_context')!.loseContext()
  device.destroy()
  renderer.onDeviceLost({ api: 'WebGPU', message: 'lost', reason: 'unknown', originalEvent: {} })
}
const DEEDS: Record<string, () => void> = {
  'the card goes': lose,
  'the smoothing changes': () =>
    picture.change({ smooth: picture.smooth === 'off' ? 'msaa4' : 'off' }),
}

mkdirSync(FOLDER, { recursive: true })
const browser = await openBrowser()
let bad = 0
for (const card of process.argv.length > 2 ? process.argv.slice(2) : ['webgpu', 'webgl']) {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
  page.on('pageerror', error => console.log('ERROR', error.message))
  let errors = 0
  page.on('console', message => {
    if (message.type() !== 'error') return
    errors++
    console.log('ERROR', message.text())
  })
  await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?missions&${card}`)
  await page.waitForFunction(() => 'play' in globalThis)
  for (const [number, hd] of [
    [3, 'low'],
    [1, 'medium'],
    [4, 'low'],
  ] as const) {
    const change = { isDone: false }
    const started = page
      .evaluate(
        ([one, level]) => {
          picture.change({ hd: level })
          return flow.play(one)
        },
        [number, hd] as const
      )
      .finally(() => (change.isDone = true))
    for (let i = 0; !change.isDone; i++) {
      await page.setViewportSize({ width: 640 + 8 * (i % 5), height: 480 })
      await page.waitForTimeout(50)
    }
    await started
    await page.evaluate(() => picture.settled)
  }
  if (errors) bad++
  console.log(`${errors ? 'BAD ' : '    '}${card}, missions in 2D-HD: ${errors} errors`)
  await page.setViewportSize({ width: 640, height: 480 })
  await page.evaluate(() => (picture.change({ hd: 'off' }), picture.settled))
  errors = 0

  let mission = 1
  for (const [name, deed] of Object.entries(DEEDS))
    for (const moment of MOMENTS)
      for (const screen of [PLAYING, MENUS, STAR_MAP]) {
        const number = screen === PLAYING ? (mission++ % 25) + 1 : 0
        // It ends when the parts have taken the screen over
        const started = page.evaluate(
          ([on, one]) =>
            one
              ? flow.play(one)
              : flow.change(async () => {
                  await flow.boot()
                  game.engine.call('set_interface_state', on!, on!, 1, 0)
                }),
          [screen, number]
        )
        await page.waitForTimeout(moment)
        const before = await page.evaluateHandle(() => picture.inside()!.renderer)
        await page.evaluate(deed)
        await started
        const problem = await page
          .waitForFunction(old => picture.inside()!.renderer !== old, before, { timeout: LONGEST })
          .then(async () => {
            const ticks = await page.evaluate(() => game.globals.frame_counter)
            // Turns would not do: they wait while a message box is open
            await page.waitForFunction(
              ([on, one, until]) =>
                game.globals.interface_state === on &&
                (!one || game.globals.level_number === one) &&
                game.globals.frame_counter >= until!,
              [screen, number, ticks + TICKS],
              { timeout: LONGEST }
            )
          })
          .then(
            () => page.evaluate(() => document.getElementById('message')!.textContent),
            (error: Error) => error.message
          )
        const what = number ? `mission ${number}` : `screen ${screen}`
        const path = `${FOLDER}/${card}-${name}-${moment}-${what}.png`.replaceAll(' ', '-')
        const { data, width } = readPng(await page.screenshot({ path }))
        const seen = new Set<number>()
        for (let i = 0; i < data.length; i += 3)
          if (!number || (i / 3) % width >= WORLD)
            seen.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!)
        const good = !problem && seen.size > COLOURS[screen]!
        if (!good) bad++
        console.log(
          `${good ? '    ' : 'BAD '}${card}, ${what}: ${name} after ${moment} ms; ${seen.size} colours ${problem}`
        )
      }
  if (errors) bad++
  console.log(`${errors ? 'BAD ' : '    '}${card}: ${errors} errors after that`)
  await page.close()
}
await browser.close()
console.log(bad ? `BAD ${bad} times` : 'All went on')
process.exitCode = bad ? 1 : 0
