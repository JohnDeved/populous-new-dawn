/**
 * Plays the speed test of the game in Chromium without a window, prints the table, and saves the
 * numbers and a picture.
 *
 *     node tools/speed.ts https://address/ work/speed.json [--webgl] [--free] [--software] [--size=1920x1080]
 *
 * --free       draws as often as it can, without waiting for a screen. The pictures come in
 *              bursts then, so only "per s" counts
 * --software   the processor draws, if there is no graphics card. It proves that everything runs,
 *              and says nothing about speed. Without this it stops when there is no card.
 */
import { existsSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const { values: wants, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    webgl: { type: 'boolean' },
    free: { type: 'boolean' },
    software: { type: 'boolean' },
    size: { type: 'string', default: '1920x1080' },
  },
})
const [address = 'http://localhost:5173/', out = 'work/speed.json'] = positionals
const [width, height] = wants.size.split('x').map(Number) as [number, number]
/** Milliseconds. The test takes 40 seconds on a fast machine. */
const LONGEST = wants.software ? 90 * 60_000 : 10 * 60_000

const CARD = ['--use-angle=vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist']
const SOFTWARE = [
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
    '--enable-features=Vulkan',
    ...(wants.software ? SOFTWARE : CARD),
    ...(wants.free ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
  ],
})

async function stop(problem: string): Promise<never> {
  console.error(`STOPPED: ${problem}`)
  await browser.close()
  process.exit(1)
}

const page = await browser.newPage({ viewport: { width, height } })
page.on('pageerror', error => void stop(`the page has an error: ${error.message}`))
page.on('console', message => {
  if (message.type() === 'error') console.log(message.text())
})

// A small file of the same place, because WebGPU is only there on a real page
const small = await page.goto(new URL('favicon.ico', address).href)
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
test.searchParams.set('speedtest', '')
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
const result = await page.evaluate('({ ...speedtest, text: speedtestText })')
const { text, ...numbers } = result as { text: string; software: boolean }
console.log(`\n${text}`)
writeFileSync(out, JSON.stringify(numbers, null, 2))
await page.screenshot({ path: out.replace(/(\.json)?$/, '.png'), timeout: LONGEST })
await browser.close()
console.log(`\nSaved: ${out}`)
if (numbers.software && !wants.software) {
  console.error('STOPPED: the game was drawn without the graphics card')
  process.exit(1)
}
