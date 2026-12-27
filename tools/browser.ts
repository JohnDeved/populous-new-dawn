import { chromium } from 'playwright-core'

/**
 * Chromium with WebGPU and WebGL2, both drawn in software: the same on every machine, good for
 * pictures and useless for speed.
 */
export const openBrowser = () =>
  chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
    args: [
      '--no-sandbox',
      '--ignore-gpu-blocklist',
      '--use-angle=swiftshader',
      '--enable-unsafe-webgpu',
      '--use-webgpu-adapter=swiftshader',
      // Without Vulkan what WebGPU draws stays black
      '--enable-features=Vulkan',
      '--use-vulkan=swiftshader',
    ],
  })
