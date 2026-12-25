/**
 * Opens the running page (`pnpm run dev`) in Chromium and takes a picture.
 *
 *     node tools/page.ts '?scene=box' work/box.png [milliseconds] [width height] [script]
 *
 * The script runs in the page; `game` and `picture` are there. Its answer is printed.
 * Chromium draws in software here: good for pictures, useless for speed.
 */
import { chromium } from 'playwright-core'

const [address = '', out = 'work/page.png', wait = '1500', width = '640', height = '480', script] =
  process.argv.slice(2)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: [
    '--no-sandbox',
    '--use-angle=swiftshader',
    // Without Vulkan what WebGPU draws stays black
    '--enable-unsafe-webgpu',
    '--enable-features=Vulkan',
    '--use-vulkan=swiftshader',
    '--use-webgpu-adapter=swiftshader',
  ],
})
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
page.on('console', message => {
  if (message.type() !== 'debug') console.log(message.type(), message.text())
})
page.on('pageerror', error => console.log('error', error.message))
await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}${address}`)
await page.waitForTimeout(Number(wait))
if (script) console.log(await page.evaluate(script))
await page.screenshot({ path: out })
await browser.close()
