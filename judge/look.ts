/**
 * Compares the world as we draw it with the original's picture of the same memory.
 *
 *     node judge/look.ts                        all scenes in .tools/reference, both backends
 *     node judge/look.ts m1 'spell-*'           these scenes
 *     node judge/look.ts m1 --webgl             one backend. Also --webgpu
 *     node judge/look.ts --from work/new        scenes of another folder
 *     node judge/look.ts m1 --look '' --look 'tile=16'     other looks than `exact`, not judged
 *
 * Every scene gives a picture in work/look: ours, theirs and the difference, four times as strong.
 * The words of a look are the options of the address, see app/docs/picture.md, chapter 16. It starts
 * the page itself; PAGE=http://localhost:5202/ uses one that runs.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { chromium, type Browser } from 'playwright-core'
import { createServer } from 'vite'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { readPng, writePng, type Pixels } from './png.ts'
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
}
/** Rows of the round map in the control panel, down to its buttons. */
const MAP_ROWS = 84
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

/** Difference of two pictures in the rows from `top` to `bottom`, right of the control panel. */
function score(
  ours: Pixels,
  theirs: Pixels,
  top: number,
  bottom: number,
  left = PANEL,
  right = WIDTH
): Score {
  let [sum, far] = [0, 0]
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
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

/** Opens a scene and takes its picture as soon as it stands still, without and with the interface. */
async function photograph(browser: Browser, address: string, mustStand: boolean) {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
  page.on('pageerror', error => console.log(`  ${address}: ${error.message}`))
  try {
    await page.route('**/reference/*.memory', route =>
      route.fulfill({ path: `${values.from}/${basename(route.request().url())}` })
    )
    await page.goto(address)
    await page.waitForFunction('globalThis.drawn', undefined, { timeout: 60_000 })
    const hidden = await page.addStyleTag({ content: '#interface { display: none }' })
    let [last, now] = ['', '']
    for (let i = 0; i < TRIES && (!now || now !== last); i++) {
      last = now
      now = (await page.screenshot()).toString('base64')
    }
    if (mustStand && now !== last) throw new Error('does not stand still')
    await hidden.evaluate(style => (style as HTMLElement).remove())
    return { world: readPng(Buffer.from(now, 'base64')), all: readPng(await page.screenshot()) }
  } finally {
    await page.close()
  }
}

const program = readProgram()
/** The view preset in use. */
const VIEW = 0x88f004
/** The original's picture, and its row of the horizon: 0 in the world view, where all is land. */
function readScene(scene: string) {
  const file = `${values.from}/${scene}`
  const theirs = readPng(readFileSync(`${file}.world.png`))
  const whole = readPng(readFileSync(`${file}.png`))
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${file}.memory`))).image)
  const nearGround = game.globals.draw_mode === 0
  const { speed_x, speed_y } = game.view('tex_struct_1', game.rules.address('globe_tex_struct'))
  /** Then the original's round map is one picture behind, and cannot be compared. */
  const turns = !nearGround && (game.globals.globe_recentre_left || speed_x || speed_y)
  return {
    theirs,
    whole: turns ? undefined : whole,
    horizon: nearGround ? game.view('vconfig_struct', VIEW).horizon_row : 0,
  }
}

const scenes = scenesIn(values.from, '.world.png', positionals)
const server = process.env.PAGE
  ? undefined
  : await (await createServer({ server: { port: 0 }, logLevel: 'error' })).listen()
const root = process.env.PAGE ?? server!.resolvedUrls!.local[0]!
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  // Drawn in software, so the same on every machine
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
mkdirSync(OUT, { recursive: true })
let [compared, bad] = [0, 0]
const skipped: string[] = []
const report = (wrong: boolean, text: string) => {
  if (wrong) bad++
  console.log(`${wrong ? 'BAD ' : '    '}${text}`)
}

console.log('Average difference of 255, and share of pixels off by more than 32')
for (const scene of scenes) {
  let original: ReturnType<typeof readScene>
  try {
    original = readScene(scene)
  } catch (error) {
    report(true, `${scene}: ${(error as Error).message}`)
    continue
  }
  const { theirs, whole, horizon } = original
  if (theirs.width !== WIDTH) {
    skipped.push(scene)
    continue
  }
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
      const address = `${root}?scene=${scene}&${look}${backend === 'webgl' ? '&webgl' : ''}`
      try {
        const { world: ours, all } = await photograph(browser, address, exact)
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
