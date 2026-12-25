/**
 * Compares the world as we draw it with the original's picture of the same memory.
 *
 *     node judge/look.ts                        all scenes in .tools/reference, both backends
 *     node judge/look.ts m1 'spell-*'           these scenes
 *     node judge/look.ts m1 --webgl             one backend. Also --webgpu
 *     node judge/look.ts m1 --look '' --look 'tile=16'     other looks than `exact`, without limits
 *
 * Every scene gives a picture in work/look: ours, theirs and the difference, four times as strong.
 * The words of a look are the options of the address, see app/docs/picture.md, chapter 16. It starts
 * the page itself; PAGE=http://localhost:5202/ uses one that runs.
 */
import { mkdirSync, globSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { chromium, type Browser } from 'playwright-core'
import { createServer } from 'vite'
import { readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { readPng, writePng, type Pixels } from './png.ts'

const OUT = 'work/look'
/** Width of the control panel. The world begins there. */
const PANEL = 100
const [WIDTH, HEIGHT] = [640, 480]
/** The world's edge and hills rise a little above the horizon. The sky is measured above them. */
const EDGE = 45
/** Average difference of 255, and share of the pixels that are off by more than 32. */
const LIMITS = { land: 2, far: 0.005, sky: 10, backends: 0.001 }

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
function score(ours: Pixels, theirs: Pixels, top: number, bottom: number): Score {
  let [sum, far] = [0, 0]
  for (let y = top; y < bottom; y++) {
    for (let x = PANEL; x < WIDTH; x++) {
      const off = worst(ours, theirs, (y * WIDTH + x) * 3)
      sum += off
      if (off > 32) far++
    }
  }
  const all = Math.max((bottom - top) * (WIDTH - PANEL), 1)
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

/** Opens a scene and waits until it stands still. */
async function photograph(browser: Browser, address: string): Promise<Pixels> {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
  page.on('pageerror', error => console.log(`  ${address}: ${error.message}`))
  await page.goto(address)
  await page.waitForFunction('globalThis.drawn', undefined, { timeout: 60_000 })
  await page.addStyleTag({ content: '#interface { display: none }' })
  let [last, now] = ['', '']
  do {
    last = now
    now = (await page.screenshot()).toString('base64')
  } while (now !== last)
  await page.close()
  return readPng(Buffer.from(now, 'base64'))
}

const program = readProgram()
/** The view preset in use. */
const VIEW = 0x88f004
/** Row of the horizon, or 0 in the world view, where all is land. */
function horizonOf(scene: string): number {
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${values.from}/${scene}.memory`))).image)
  return game.globals.draw_mode === 0 ? game.view('vconfig_struct', VIEW).horizon_row : 0
}

const pattern = positionals.length ? `{${positionals.join(',')},}` : '*'
const scenes = globSync(`${values.from}/${pattern}.world.png`)
  .map(path => basename(path, '.world.png'))
  .toSorted()
if (!scenes.length) throw new Error(`no scene ${positionals.join(' ')} in ${values.from}`)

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
const show = ({ mean, far }: Score) => `${mean.toFixed(2)} (${(far * 100).toFixed(2)} %)`
let bad = 0
console.log('Average difference of 255, and share of pixels off by more than 32')
for (const scene of scenes) {
  const theirs = readPng(readFileSync(`${values.from}/${scene}.world.png`))
  if (theirs.width !== WIDTH) continue // The original lays larger screens out differently, we do not
  const horizon = horizonOf(scene)
  for (const options of values.look) {
    const look = scene.endsWith('-16') ? `${options}&tile=16` : options
    const pictures: Pixels[] = []
    for (const backend of backends) {
      const ours = await photograph(
        browser,
        `${root}?scene=${scene}&${look}${backend === 'webgl' ? '&webgl' : ''}`
      )
      pictures.push(ours)
      const name = [
        scene,
        ...(options === 'exact' ? [] : [options.replaceAll(/\W+/g, '-')]),
        backend,
      ].join('.')
      writeFileSync(`${OUT}/${name}.png`, writePng(sideBySide(ours, theirs)))
      const land = score(ours, theirs, horizon, HEIGHT)
      const sky = score(ours, theirs, 0, Math.max(horizon - EDGE, 0))
      const wrong =
        options === 'exact' &&
        (land.mean > LIMITS.land || land.far > LIMITS.far || sky.mean > LIMITS.sky)
      if (wrong) bad++
      console.log(`${wrong ? 'BAD ' : '    '}${name}: land ${show(land)}, sky ${show(sky)}`)
    }
    const [one, two] = pictures
    if (!one || !two) continue
    const { far } = score(one, two, horizon, HEIGHT)
    if (far > LIMITS.backends) {
      bad++
      console.log(
        `BAD ${scene}: ${(far * 100).toFixed(2)} % of the land differ between WebGPU and WebGL2`
      )
    }
  }
}
await browser.close()
await server?.close()
console.log(bad ? `${bad} over the limits` : 'all within the limits')
process.exitCode = bad ? 1 : 0
