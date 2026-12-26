/**
 * Compares what flies to the control panel, and the models of the encyclopaedia, with the
 * original's picture, pixel by pixel. The graphics card draws it, so this needs the page.
 *
 *     node judge/flight.ts                all scenes with one of them, WebGPU and WebGL2
 *     node judge/flight.ts reward-lands   only these
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. REFERENCE names another folder
 * with scenes. Only the places count where the original has drawn something of the flight. A
 * picture of ours and theirs goes to work/.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { chromium } from 'playwright-core'
import { type Pixels, readPng, writePng } from './png.ts'
import { scenesIn } from './scenes.ts'

const FOLDER = process.env.REFERENCE ?? '.tools/reference'
const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
const [WIDTH, HEIGHT] = [640, 480]
/** Average difference of 255, and share of the pixels that are off by more than 32. */
const MOST = { mean: 3, far: 0.02 }
/** They draw a flight. The pulse on the button is the painter's. */
const FLIGHTS = new Set([
  'step_building_reward_flight',
  'step_mana_reward_flight',
  'draw_spell_reward',
  // The model on a page of the encyclopaedia
  'd3d_exec_create',
])
/** The map, signs over things, the tooltip and what hangs at the pointer have other judges. */
const OTHERS = new Set([
  'draw_minimap',
  'draw_info_panel',
  'draw_tooltip_window',
  'draw_pointer_cursor',
])

interface Drawn {
  by: string
  box?: [left: number, top: number, right: number, bottom: number]
  x?: number
  y?: number
  width?: number
  height?: number
  /** To the left around the middle, 2048 for all around. */
  turn?: number
}

/** Which pixels belong to the flight: the boxes of its pictures and triangles. */
function placesOf(scene: string): Uint8Array {
  const { draws } = JSON.parse(readFileSync(`${FOLDER}/${scene}.json`, 'utf8')) as {
    draws: Drawn[]
  }
  const places = new Uint8Array(WIDTH * HEIGHT)
  const mark = (item: Drawn, value: number) => {
    const { x = 0, y = 0, width = 0, height = 0, box, turn = 0 } = item
    const [left, top, right, bottom] = box ?? [x, y, x + width, y + height]
    const [middleX, middleY] = [(left + right) / 2, (top + bottom) / 2]
    const [halfX, halfY] = [(right - left) / 2, (bottom - top) / 2]
    const far = turn ? Math.hypot(halfX, halfY) : Math.max(halfX, halfY)
    const [sin, cos] = [Math.sin((turn * Math.PI) / 1024), Math.cos((turn * Math.PI) / 1024)]
    for (let row = 0; row < HEIGHT; row++) {
      if (Math.abs(row - middleY) > far) continue
      for (let column = 0; column < WIDTH; column++) {
        const [across, down] = [column - middleX, row - middleY]
        // Back to where it was before it turned
        const inside =
          Math.abs(across * cos - down * sin) <= halfX &&
          Math.abs(across * sin + down * cos) <= halfY
        if (inside) places[row * WIDTH + column] = value
      }
    }
  }
  for (const item of draws) if (FLIGHTS.has(item.by)) mark(item, 1)
  for (const item of draws) if (OTHERS.has(item.by)) mark(item, 0)
  return places
}

function compare(ours: Pixels, theirs: Pixels, places: Uint8Array) {
  let [all, sum, far] = [0, 0, 0]
  for (let i = 0; i < places.length; i++) {
    if (!places[i]) continue
    all++
    const off = Math.max(
      ...[0, 1, 2].map(k => Math.abs(ours.data[3 * i + k]! - theirs.data[3 * i + k]!))
    )
    sum += off
    if (off > 32) far++
  }
  return { all, mean: sum / all, far: far / all }
}

function sideBySide(ours: Pixels, theirs: Pixels): Pixels {
  const data = new Uint8Array(2 * WIDTH * HEIGHT * 3)
  for (let row = 0; row < HEIGHT; row++) {
    const [from, to] = [row * WIDTH * 3, (row + 1) * WIDTH * 3]
    data.set(ours.data.subarray(from, to), 2 * from)
    data.set(theirs.data.subarray(from, to), from + to)
  }
  return { width: 2 * WIDTH, height: HEIGHT, data }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: [
    '--no-sandbox',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-webgpu',
    '--use-webgpu-adapter=swiftshader',
    '--enable-features=Vulkan',
    '--use-vulkan=swiftshader',
    '--use-angle=swiftshader',
  ],
})
let bad = 0
const named = process.argv.slice(2)
for (const scene of scenesIn(
  FOLDER,
  '.json',
  named.length ? named : ['reward*', 'encyclopaedia-*']
)) {
  const theirs = readPng(readFileSync(`${FOLDER}/${scene}.png`))
  const places = placesOf(scene)
  for (const backend of ['webgpu', 'webgl']) {
    const page = await browser.newPage({ viewport: { width: 2 * WIDTH, height: HEIGHT } })
    page.on('pageerror', error => console.log(error.message))
    await page.route('**/reference/*.memory', route =>
      route.fulfill({ path: `${FOLDER}/${basename(route.request().url())}` })
    )
    await page.goto(`${PAGE}?scene=${scene}&exact&${backend}`)
    await page.waitForFunction('globalThis.drawn')
    // The original moves these while it draws them, so after the memory was written
    await page.evaluate("game.rules.call('step_reward_flights', 0)")
    // Another size, so the interface reads the memory again
    await page.setViewportSize({ width: WIDTH, height: HEIGHT })
    await page.waitForTimeout(1000)
    const ours = readPng(await page.screenshot())
    await page.close()
    const { all, mean, far } = compare(ours, theirs, places)
    const wrong = !(mean <= MOST.mean && far <= MOST.far)
    if (wrong) bad++
    writeFileSync(`work/flight-${scene}-${backend}.png`, writePng(sideBySide(ours, theirs)))
    const text = `${mean.toFixed(2)} on average, ${(100 * far).toFixed(2)} % far off`
    console.log(`${wrong ? 'BAD ' : '    '}${scene} ${backend}: ${all} pixels, ${text}`)
  }
}
await browser.close()
process.exitCode = bad ? 1 : 0
