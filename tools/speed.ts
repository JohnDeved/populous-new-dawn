/**
 * Plays the speed test of the game in Chromium without a window, prints the table, and saves the
 * numbers, a picture, and the report as a zip file.
 *
 *     node tools/speed.ts https://address/ work/speed.json [--only="HD day,HD night"] [--webgl] [--free]
 *         [--software] [--size=1920x1080] [--fine=2]
 *
 * --only       these scenes, see app/developer/stations.ts, or a look such as 2D-HD
 * --fine       pixels of the screen for one of the page
 * --free       draws as often as it can, without waiting for a screen. The pictures come in
 *              bursts then, so only "per s" counts
 * --software   the processor draws, if there is no graphics card. It proves that everything runs,
 *              and says nothing about speed. Without this it stops when there is no card.
 *
 * Times mean nothing if nothing was drawn. So at the end it reads back a picture of the world: what the
 * card has drawn, what the page finds on its canvas, and what a screenshot shows. The first must not be
 * empty. The others can be, where a browser without a window cannot show what WebGPU draws.
 *
 * speed.ipynb fetches this file alone, so it needs nothing but playwright-core.
 */
import { existsSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import type { Picture } from '../app/parts.ts'

const { values: wants, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    webgl: { type: 'boolean' },
    free: { type: 'boolean' },
    software: { type: 'boolean' },
    size: { type: 'string', default: '1920x1080' },
    only: { type: 'string', default: '' },
    fine: { type: 'string', default: '1' },
  },
})
const [address = 'http://localhost:5173/', out = 'work/speed.json'] = positionals
const [width, height] = wants.size.split('x').map(Number) as [number, number]
/** Milliseconds. The test takes three to four minutes on a fast machine. */
const LONGEST = wants.software ? 180 * 60_000 : 20 * 60_000
/** Milliseconds until the browser has closed. */
const CLOSES = 5000

/** Apple's cards have a way of their own. */
const CARD =
  process.platform === 'darwin'
    ? ['--use-angle=metal', '--ignore-gpu-blocklist']
    : [
        '--use-angle=vulkan',
        '--disable-vulkan-surface',
        '--ignore-gpu-blocklist',
        '--enable-features=Vulkan',
      ]
const SOFTWARE = [
  '--enable-features=Vulkan',
  '--use-angle=swiftshader',
  '--use-vulkan=swiftshader',
  '--use-webgpu-adapter=swiftshader',
]
const own = process.env.CHROMIUM ?? '/opt/pw-browsers/chromium'
const browser = await chromium.launch({
  ...(existsSync(own) ? { executablePath: own } : { channel: 'chromium' }),
  args: [
    '--no-sandbox',
    '--enable-unsafe-webgpu',
    ...(wants.software ? SOFTWARE : CARD),
    ...(wants.free ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
  ],
})

async function stop(problem: string): Promise<never> {
  console.error(`STOPPED: ${problem}`)
  await browser.close()
  process.exit(1)
}

const page = await browser.newPage({
  viewport: { width, height },
  deviceScaleFactor: Number(wants.fine),
})
page.on('pageerror', error => void stop(`the page has an error: ${error.message}`))
page.on('console', message => {
  if (message.type() === 'error') console.log(message.text())
})

// A small file of the same place, because WebGPU is only there on a real page
const small = await page.goto(new URL('packs/index.json', address).href)
if (!small) await stop(`${address} does not answer`)
const cards = await page.evaluate(async () => {
  const gl = document.createElement('canvas').getContext('webgl2')
  const names = gl?.getExtension('WEBGL_debug_renderer_info')
  const info = (await navigator.gpu?.requestAdapter())?.info
  return {
    webgl: names ? String(gl!.getParameter(names.UNMASKED_RENDERER_WEBGL)) : 'none',
    webgpu: info ? [info.vendor, info.architecture, info.description].join(' ').trim() : 'none',
  }
})
console.log(`Cards: WebGL ${cards.webgl}; WebGPU ${cards.webgpu}`)
const used = wants.webgl ? cards.webgl : cards.webgpu
if (used === 'none') await stop(`this browser has no ${wants.webgl ? 'WebGL 2' : 'WebGPU'} here`)
if (!wants.software && /swiftshader|llvmpipe/i.test(used)) {
  await stop('the browser has not found the graphics card, the processor would draw')
}

const test = new URL(address)
test.searchParams.set('speedtest', wants.only)
if (wants.webgl) test.searchParams.set('webgl', '')
if (wants.free) test.searchParams.set('free', '')
await page.goto(test.href)
const start = performance.now()
for (let shown = ''; !(await page.evaluate('Boolean(globalThis.speedtest)'));) {
  if (performance.now() - start > LONGEST) await stop('the speed test does not end')
  const says = await page.evaluate('document.querySelector(".box pre")?.textContent ?? ""')
  if (says !== shown) console.log((shown = String(says)))
  await page.waitForTimeout(1000)
}

/** Colours that a picture of the world has at least. */
const COLOURS = 100
const world = await readWorld()
console.log(
  `\nColours in the world: ${world.card} on the card, ${world.page} on the page, ${world.screen} in a screenshot`
)
if (world.card < COLOURS) {
  await stop('the card has drawn an empty picture, so its times mean nothing')
}
if (Math.min(world.page, world.screen) < COLOURS) {
  console.log('The world was drawn, but this browser without a window cannot show it.')
}

const result = await page.evaluate('({ ...speedtest, text: speedtestText })')
const { text, ...numbers } = result as { text: string; software: boolean }
console.log(`\n${text}`)
writeFileSync(out, JSON.stringify({ ...numbers, colours: world }, null, 2))
await page.screenshot({ path: out.replace(/(\.json)?$/, '.png'), timeout: LONGEST })
const report = await page.evaluate<string>(`speedtestFile.bytes().then(bytes => bytes.toBase64())`)
const zip = out.replace(/(\.json)?$/, '.zip')
writeFileSync(zip, Buffer.from(report, 'base64'))
console.log(`\nSaved: ${out} and ${zip}`)
const isWrong = numbers.software && !wants.software
if (isWrong) console.error('STOPPED: the game was drawn without the graphics card')
// With WebGL Chrome sometimes never closes. At the end of this process Playwright stops it anyway
await Promise.race([browser.close(), new Promise(done => setTimeout(done, CLOSES))])
process.exit(isWrong ? 1 : 0)

/** How many colours the right half of the next picture has. The control panel has nothing behind it. */
async function readWorld(): Promise<{ card: number; page: number; screen: number }> {
  const read = await page.evaluate(copyNextPicture)
  const hidden = await page.addStyleTag({ content: '#interface, .box { visibility: hidden }' })
  const clip = { x: width / 2, y: 0, width: width / 2, height }
  const shot = await page.screenshot({ clip, timeout: LONGEST })
  await hidden.evaluate(style => (style as HTMLElement).remove())
  const screen = await page.evaluate(async encoded => {
    const picture = new Image()
    picture.src = `data:image/png;base64,${encoded}`
    await picture.decode()
    const pen = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
    pen.drawImage(picture, 0, 0)
    const { data } = pen.getImageData(0, 0, picture.width, picture.height)
    return new Set(new Uint32Array(data.buffer)).size
  }, shot.toString('base64'))
  return { ...read, screen }
}

/** Runs in the page. A canvas can be read only in the moment in which it is drawn. */
function copyNextPicture(): Promise<{ card: number; page: number }> {
  const { picture } = globalThis as unknown as { picture: Picture }
  const canvas = picture.inside()!.renderer.domElement
  const { device } = picture.inside()!.renderer.backend as { device?: GPUDevice }
  const [wide, high] = [canvas.width >> 1, canvas.height]
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- the page knows only this function
  const count = (bytes: ArrayBufferLike) => new Set(new Uint32Array(bytes)).size

  async function fromCard(): Promise<number> {
    if (!device) {
      const gl = canvas.getContext('webgl2')!
      const pixels = new Uint8Array(4 * wide * high)
      gl.readPixels(wide, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return count(pixels.buffer)
    }
    const [READ, COPY] = [1, 8]
    const bytesPerRow = Math.ceil(wide / 64) * 256
    const buffer = device.createBuffer({ size: bytesPerRow * high, usage: READ | COPY })
    const commands = device.createCommandEncoder()
    const texture = (canvas.getContext('webgpu') as GPUCanvasContext).getCurrentTexture()
    const size = { width: wide, height: high }
    commands.copyTextureToBuffer({ texture, origin: [wide, 0] }, { buffer, bytesPerRow }, size)
    device.queue.submit([commands.finish()])
    await buffer.mapAsync(READ)
    return count(buffer.getMappedRange())
  }
  function fromPage(): number {
    const pen = new OffscreenCanvas(wide, high).getContext('2d')!
    pen.drawImage(canvas, -wide, 0)
    return count(pen.getImageData(0, 0, wide, high).data.buffer)
  }

  const { draw } = picture
  return new Promise((done, fail) => {
    picture.draw = moment => {
      picture.draw = draw!
      draw!.call(picture, moment)
      const card = fromCard()
      const inPage = fromPage()
      card.then(colours => done({ card: colours, page: inPage }), fail)
    }
  })
}
