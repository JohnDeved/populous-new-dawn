import { chromium } from 'playwright-core'

/** Both drawn by the processor. */
const SOFTWARE = [
  '--use-angle=swiftshader',
  '--use-webgpu-adapter=swiftshader',
  // Without Vulkan what WebGPU draws stays black
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
]
const CARD = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-features=Vulkan']

/**
 * Chromium with WebGPU and WebGL2, both drawn in software: the same on every machine, good for
 * pictures and useless for speed. `card`: by the graphics card, for many pictures.
 */
export const openBrowser = (card = false) =>
  chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
    args: [
      '--no-sandbox',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-webgpu',
      ...(card ? CARD : SOFTWARE),
    ],
  })
