import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import hud from '../app/original-hud.json' with { type: 'json' }

test('live worship body submits native crop and zero/spinning anchor geometry', async () => {
  // The scene is built by Vite, which supplies JSON modules without attributes.
  // Adapt just those imports for Node and replace the texture-loading boundary.
  // The actual presentation and controller source execute unchanged.
  const app = new URL('../app/', import.meta.url).href
  const hooks = registerHooks({
    load(url, context, next) {
      if (url === new URL('scene-assets.ts', app).href) {
        return {
          format: 'module',
          source:
            'export const texture = () => ({ image: { complete: true, naturalWidth: 1024 } })',
          shortCircuit: true,
        }
      }
      if (!url.startsWith(app) || !url.endsWith('.ts')) return next(url, context)
      const source = readFileSync(new URL(url), 'utf8').replace(
        /(from ['"][^'"]+\.json['"])(?! with)/g,
        "$1 with { type: 'json' }"
      )
      return { format: 'module-typescript', source, shortCircuit: true }
    },
  })
  let Presentation
  try {
    ;({ WorshipAcquisitionPresentation: Presentation } =
      await import('../app/scene-worship-acquisition.ts'))
  } finally {
    hooks.deregister()
  }
  const calls = []
  const context = Object.fromEntries(
    ['setTransform', 'clearRect', 'save', 'translate', 'rotate', 'drawImage', 'restore'].map(
      method => [method, (...args) => calls.push([method, args])]
    )
  )
  const documentBefore = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const ratioBefore = Object.getOwnPropertyDescriptor(globalThis, 'devicePixelRatio')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ getContext: () => context, setAttribute() {} }) },
  })
  Object.defineProperty(globalThis, 'devicePixelRatio', { configurable: true, value: 1 })
  try {
    const geometry = {
      viewport: { x: 0, y: 0, width: 400, height: 300 },
      target: { x: 100, y: 100 },
    }
    const current = { ...geometry, hudScale: 1 }
    const drawCommands = []
    const scene = {
      world: {
        paused: true,
        land: { landFlags: 0 },
        worshipAcquisition: {
          clock: {},
          controllers: { drawCommands },
          previousDrawCommands: [],
        },
      },
      container: {
        parentElement: { clientWidth: 400, clientHeight: 300, appendChild() {} },
      },
    }
    const view = new Presentation(scene, { measure: () => current })
    // Independent crop inputs recorded from original RLE runs (00476fa0).
    for (const [model, frame, cropX, cropY, width, height] of [
      [3, 1059, 8, 2, 13, 23],
      [4, 1060, 5, 2, 19, 21],
      [12, 1068, 2, 6, 25, 15],
    ]) {
      for (const radians of [0, 0.5, -1.2]) {
        for (const scale of [0.5, 1, 2]) {
          drawCommands[0] = {
            kind: 'body',
            family: 'spell',
            model,
            frame,
            x: 70,
            y: 50,
            geometry,
            giftId: 1,
            scale,
            radians,
          }
          calls.length = 0
          view.draw()
          const { x, y } = hud.rects[frame]
          const w = width * scale
          const h = height * scale
          assert.deepEqual(
            calls.slice(2).map(([method]) => method),
            ['save', 'translate', 'rotate', 'drawImage', 'restore']
          )
          assert.deepEqual(calls[3][1], [70 + cropX * scale, 50 + cropY * scale])
          assert.deepEqual(calls[4][1], [-radians])
          assert.deepEqual(calls[5][1].slice(1), [
            x + cropX,
            y + cropY,
            width,
            height,
            radians ? -w / 2 : 0,
            radians ? -h / 2 : 0,
            w,
            h,
          ])
        }
      }
    }
  } finally {
    if (documentBefore) Object.defineProperty(globalThis, 'document', documentBefore)
    else delete globalThis.document
    if (ratioBefore) Object.defineProperty(globalThis, 'devicePixelRatio', ratioBefore)
    else delete globalThis.devicePixelRatio
  }
})
