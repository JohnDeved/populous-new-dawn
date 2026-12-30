/**
 * Compares the world as we draw it with the original's picture of the same memory.
 *
 *     node tests/original/look.ts                        all scenes in .tools/reference, both backends
 *     node tests/original/look.ts m1 'spell-*'           these scenes
 *     node tests/original/look.ts m1 --webgl             one backend. Also --webgpu
 *     node tests/original/look.ts --from work/new        scenes of another folder
 *     node tests/original/look.ts m1 --look '' --look 'tile=16'     other looks than `exact`, not judged
 *
 * Every scene gives a picture in work/look: ours, theirs and the difference, four times as strong.
 * The words of a look are the options of the address, see app/docs/picture.md, chapter 16. It starts
 * the page itself; PAGE=http://localhost:5202/ uses one that runs.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import type { Browser } from 'playwright-core'
import { createServer } from 'vite'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'
import { NEAR_GROUND } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { readPng, writePng, type Pixels } from '../png.ts'
import { turnPartOf } from './scene.ts'
import { scenesIn } from './scenes.ts'

const OUT = 'work/look'
/** Width of the control panel. The world begins there. */
const PANEL = 100
const [WIDTH, HEIGHT] = [640, 480]
/** Land's end, hills and buildings rise above the horizon. These rows are measured on their own. */
const EDGE = 45
/** Average difference of 255, and share of the pixels that are off by more than 32. */
const LIMITS = {
  land: { mean: 2, far: 0.005 },
  edge: { mean: 3, far: 0.01 },
  sky: { mean: 2, far: 0.005 },
  map: { mean: 1, far: 0.005 },
  panel: { mean: 2, far: 0.02 },
  space: { mean: 1, far: 0.005 },
}
/** Scenes of the star map. All of their picture counts, with the panel. */
const STAR_MAP = 'star-map'
/** The sun burns by chance. There only the average of each colour is judged, up to its glow. */
const [SUN, GLOW] = [3, 1.2]
/** Size of the pointer, which the page leaves to the browser. */
const POINTER = 27
/** Rows of the round map in the control panel, down to its buttons. */
const MAP_ROWS = 84
/** People carry their info panel in steps in the original, and smoothly in ours. */
const WALKS = new Set(['order-planned', 'panel-orders', 'panel-site', 'panel-site-behind'])
/** They follow the pointer, which the page does not have here. */
const AT_POINTER = new Set(['draw_tooltip_window', 'draw_pointer_cursor'])
/** Share of the land that may be off between WebGPU and WebGL2. */
const BACKENDS = 0.001
/** Pictures to take until two are equal. Only `exact` has to stand still: else the clouds move. */
const TRIES = 6

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    look: { type: 'string', multiple: true, default: ['exact'] },
    webgl: { type: 'boolean' },
    webgpu: { type: 'boolean' },
    from: { type: 'string', default: '.tools/reference' },
  },
})
const backends = (['webgpu', 'webgl'] as const).filter(
  name => values[name] || values.webgl === values.webgpu
)

interface Score {
  mean: number
  far: number
}

/** Left, top, right and bottom. */
type Box = [left: number, top: number, right: number, bottom: number]
const holds = ([left, top, right, bottom]: Box, x: number, y: number) =>
  x >= left && x < right && y >= top && y < bottom

/** Difference of two pictures in the rows from `top` to `bottom`, right of the control panel. */
function score(
  ours: Pixels,
  theirs: Pixels,
  top: number,
  bottom: number,
  left = PANEL,
  right = WIDTH,
  without: Box[] = []
): Score {
  let [sum, far] = [0, 0]
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (without.some(box => holds(box, x, y))) continue
      const off = worst(ours, theirs, (y * WIDTH + x) * 3)
      sum += off
      if (off > 32) far++
    }
  }
  const all = Math.max((bottom - top) * (right - left), 1)
  return { mean: sum / all, far: far / all }
}

const worst = ({ data: a }: Pixels, { data: b }: Pixels, at: number) =>
  Math.max(
    Math.abs(a[at]! - b[at]!),
    Math.abs(a[at + 1]! - b[at + 1]!),
    Math.abs(a[at + 2]! - b[at + 2]!)
  )

function sideBySide(ours: Pixels, theirs: Pixels): Pixels {
  const width = WIDTH - PANEL
  const out = { width: width * 3, height: HEIGHT, data: new Uint8Array(width * 3 * HEIGHT * 3) }
  for (let y = 0; y < HEIGHT; y++) {
    const [from, to] = [(y * WIDTH + PANEL) * 3, y * width * 3 * 3]
    out.data.set(ours.data.subarray(from, from + width * 3), to)
    out.data.set(theirs.data.subarray(from, from + width * 3), to + width * 3)
    for (let x = 0; x < width; x++) {
      out.data.fill(
        Math.min(255, 4 * worst(ours, theirs, from + x * 3)),
        to + (width * 2 + x) * 3,
        to + (width * 2 + x + 1) * 3
      )
    }
  }
  return out
}

/**
 * Opens a scene and takes its picture as soon as it stands still, without and with the interface.
 * The original moves sparkles while it draws them, so after the memory was written.
 */
async function photograph(browser: Browser, address: string, mustStand: boolean, sparkles = false) {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
  page.on('pageerror', error => console.log(`  ${address}: ${error.message}`))
  try {
    await page.route('**/reference/*.memory', route =>
      route.fulfill({ path: `${values.from}/${basename(route.request().url())}` })
    )
    await page.goto(address)
    await page.waitForFunction('globalThis.drawn', undefined, { timeout: 60_000 })
    await page.evaluate('[globalThis.over, picture.over] = [picture.over, undefined]')
    let [last, now] = ['', '']
    for (let i = 0; i < TRIES && (!now || now !== last); i++) {
      last = now
      now = (await page.screenshot()).toString('base64')
    }
    if (mustStand && now !== last) throw new Error('does not stand still')
    await page.evaluate('void (picture.over = over)')
    if (sparkles) {
      await page.evaluate("game.engine.call('step_reward_flights', 0)")
      // Another size and back, so the interface reads the memory again
      await page.setViewportSize({ width: 2 * WIDTH, height: HEIGHT })
      await page.waitForTimeout(500)
      await page.setViewportSize({ width: WIDTH, height: HEIGHT })
    }
    await page.waitForTimeout(500)
    return { world: readPng(Buffer.from(now, 'base64')), all: readPng(await page.screenshot()) }
  } finally {
    await page.close()
  }
}

const program = readProgram()
/** The view preset in use. */
const VIEW = 0x88f004
/**
 * The original's picture, its row of the horizon: 0 in the world view, where all is land. How far
 * people were on the way of the last turn, and whether sparkles fly.
 */
function readScene(scene: string) {
  const file = `${values.from}/${scene}`
  const theirs = readPng(readFileSync(`${file}.world.png`))
  const whole = readPng(readFileSync(`${file}.png`))
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${file}.memory`))).image)
  const nearGround = game.globals.draw_mode === NEAR_GROUND
  const { speed_x, speed_y } = game.view('tex_struct_1', game.engine.address('globe_tex_struct'))
  /** Then the original's round map is one picture behind, and cannot be compared. */
  const turns = !nearGround && (game.globals.globe_recentre_left || speed_x || speed_y)
  return {
    theirs,
    whole: turns ? undefined : whole,
    horizon: nearGround ? game.view('view_settings', VIEW).horizon_row : 0,
    part: turnPartOf(game),
    sparkles: game.view('mana_flight', game.engine.address('reward_sparkles')).active !== 0,
  }
}

/** What the original has drawn, with the places on the screen. */
interface List {
  draws: ({ by: string } & Partial<Record<'x' | 'y' | 'width' | 'height', number>>)[]
  pointer: { x: number; y: number } | null
}
/** Where the info panels stand, all in one box, and what lies over them there. */
function panelsIn(scene: string): { box: Box; over: Box[] } | undefined {
  if (WALKS.has(scene)) return undefined
  const { draws, pointer } = JSON.parse(
    readFileSync(`${values.from}/${scene}.json`, 'utf8')
  ) as List
  const boxes = (is: (by: string) => boolean) =>
    draws.flatMap(({ by, x, y, width, height }) =>
      is(by) && width !== undefined ? [[x!, y!, x! + width, y! + height!] satisfies Box] : []
    )
  const panels = boxes(by => by === 'draw_info_panel')
  if (!panels.length) return undefined
  const edge = (i: number) => panels.map(box => box[i]!)
  const over = boxes(by => AT_POINTER.has(by))
  if (pointer) over.push([pointer.x, pointer.y, pointer.x + POINTER, pointer.y + POINTER])
  return {
    box: [
      Math.max(Math.min(...edge(0)), PANEL),
      Math.max(Math.min(...edge(1)), 0),
      Math.min(Math.max(...edge(2)), WIDTH),
      Math.min(Math.max(...edge(3)), HEIGHT),
    ],
    over,
  }
}

const ofSpace = (name: string) => name.startsWith(STAR_MAP)
const chosen = (ending: string, names: string[]) =>
  names.length || !positionals.length ? scenesIn(values.from, ending, names) : []
const scenes = chosen(
  '.world.png',
  positionals.filter(name => !ofSpace(name))
)
const spaces = chosen('.memory', positionals.filter(ofSpace)).filter(ofSpace)
const server = process.env.PAGE
  ? undefined
  : await (await createServer({ server: { port: 0 }, logLevel: 'error' })).listen()
const root = process.env.PAGE ?? server!.resolvedUrls!.local[0]!
const browser = await openBrowser()
mkdirSync(OUT, { recursive: true })
let [compared, bad] = [0, 0]
const skipped: string[] = []
const report = (wrong: boolean, text: string) => {
  if (wrong) bad++
  console.log(`${wrong ? 'BAD ' : '    '}${text}`)
}

/** Average of red, green and blue in a box. */
function average({ data }: Pixels, [left, top, right, bottom]: Box): number[] {
  const sum = [0, 0, 0]
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++)
      for (let i = 0; i < 3; i++) sum[i]! += data[(y * WIDTH + x) * 3 + i]!
  return sum.map(value => value / (bottom - top) / (right - left))
}

async function lookAtSpace(scene: string) {
  const file = `${values.from}/${scene}`
  const theirs = readPng(readFileSync(`${file}.png`))
  const { draws, pointer } = JSON.parse(readFileSync(`${file}.json`, 'utf8')) as {
    draws: {
      by: string
      x: number
      y: number
      radius: number
      width: number
      height: number
      opacity?: number
    }[]
    pointer: { x: number; y: number } | null
  }
  // The original draws the sun first
  const { x, y, radius } = draws[0]!
  const sun = [x - radius * GLOW, y - radius * GLOW, x + radius * GLOW, y + radius * GLOW].map(
    Math.round
  ) as Box
  const without = [sun]
  // Near orbits stick out of the glass behind a list. Ours lies over all. The page has no pointer
  // on the panel, so no tooltip
  for (const { by, x: left, y: top, width, height, opacity } of draws)
    if (opacity !== undefined || by === 'draw_star_map_tooltip')
      without.push([left, top, left + width, top + height] satisfies Box)
  if (pointer)
    without.push([pointer.x, pointer.y, pointer.x + POINTER, pointer.y + POINTER] satisfies Box)
  for (const backend of backends) {
    const name = `${scene}.${backend}`
    const address = `${root}?scene=${scene}&exact${backend === 'webgl' ? '&webgl' : ''}`
    const { all: ours } = await photograph(browser, address, false)
    compared++
    writeFileSync(`${OUT}/${name}.png`, writePng(sideBySide(ours, theirs)))
    const { mean, far } = score(ours, theirs, 0, HEIGHT, 0, WIDTH, without)
    const burns = average(theirs, sun)
    const off = Math.max(...average(ours, sun).map((value, i) => Math.abs(value - burns[i]!)))
    report(
      mean > LIMITS.space.mean || far > LIMITS.space.far || off > SUN,
      `${name}: space ${mean.toFixed(2)} (${(far * 100).toFixed(2)} %), sun ${off.toFixed(1)}`
    )
  }
}

console.log('Average difference of 255, and share of pixels off by more than 32')
for (const scene of spaces) await lookAtSpace(scene)
for (const scene of scenes) {
  let original: ReturnType<typeof readScene>
  try {
    original = readScene(scene)
  } catch (error) {
    report(true, `${scene}: ${(error as Error).message}`)
    continue
  }
  const { theirs, whole, horizon, part, sparkles } = original
  if (theirs.width !== WIDTH) {
    skipped.push(scene)
    continue
  }
  const panels = panelsIn(scene)
  const edge = Math.max(horizon - EDGE, 0)
  const areas = { land: [horizon, HEIGHT], edge: [edge, horizon], sky: [0, edge] } as const
  for (const options of values.look) {
    const exact = options === 'exact'
    const look = scene.endsWith('-16') ? `${options}&tile=16` : options
    const pictures: Pixels[] = []
    for (const backend of backends) {
      const name = [
        scene,
        ...(exact ? [] : [options.replaceAll(/\W+/g, '-') || 'normal']),
        backend,
      ].join('.')
      const address = `${root}?scene=${scene}&part=${part}&${look}${backend === 'webgl' ? '&webgl' : ''}`
      try {
        const { world: ours, all } = await photograph(browser, address, exact, sparkles)
        pictures.push(ours)
        compared++
        writeFileSync(`${OUT}/${name}.png`, writePng(sideBySide(ours, theirs)))
        let wrong = false
        const judged = (area: keyof typeof LIMITS, { mean, far }: Score) => {
          wrong ||= exact && (mean > LIMITS[area].mean || far > LIMITS[area].far)
          return `${area} ${mean.toFixed(2)} (${(far * 100).toFixed(2)} %)`
        }
        const parts = Object.entries(areas).map(([area, [top, bottom]]) =>
          judged(area as keyof typeof areas, score(ours, theirs, top, bottom))
        )
        if (whole) parts.push(judged('map', score(all, whole, 0, MAP_ROWS, 0, PANEL)))
        if (whole && panels) {
          const [left, top, right, bottom] = panels.box
          parts.push(judged('panel', score(all, whole, top, bottom, left, right, panels.over)))
        }
        report(wrong, `${name}: ${parts.join(', ')}`)
      } catch (error) {
        report(true, `${name}: ${(error as Error).message}`)
      }
    }
    const [one, two] = pictures
    if (!one || !two) continue
    const { far } = score(one, two, horizon, HEIGHT)
    if (far > BACKENDS)
      report(true, `${scene}: WebGPU and WebGL2 differ in ${(far * 100).toFixed(2)} % of the land`)
  }
}
await browser.close()
await server?.close()
if (skipped.length) console.log(`Skipped, not ${WIDTH} x ${HEIGHT}: ${skipped.join(' ')}`)
console.log(`${compared} pictures compared, BAD ${bad} times`)
process.exitCode = bad || !compared ? 1 : 0
