import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as THREE from 'three'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

// Retain the live components and frame updater. Intercept texture loading and DOM sinks only.
await loadSceneFixture()
const hudURL = new URL('../app/hud.tsx', import.meta.url)
const hook = registerHooks({
  load(url, context, next) {
    if (url !== hudURL.href) return next(url, context)
    const source = ts.transpileModule(readFileSync(hudURL, 'utf8'), {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText
    return { format: 'module', source, shortCircuit: true }
  },
})
const { PopulationMeter } = await import('../app/hud.tsx')
hook.deregister()
const { updateHudFrame } = await import('../app/scene-hud-runtime.ts')

// Original PAL0-C entries 139 = ff 25 00 00, 228 = 2f ab 63 00.
// 004525d0 forces opacity; that unused fourth palette byte is NOT CSS alpha.
test('population fill resolves original palette colors into opaque CSS', () => {
  const under = renderToStaticMarkup(
    React.createElement(PopulationMeter, { population: 1, capacity: 2 })
  )
  assert.match(under, /<i style="height:9px;background-color:#2fab63"/)
  const full = renderToStaticMarkup(
    React.createElement(PopulationMeter, { population: 2, capacity: 2 })
  )
  assert.match(
    full,
    /<i style="height:18px;background-color:var\(--population-full-color, #ff2500\)"/
  )
})

test('normal HUD frame supplies both opaque population blink colors to the mounted shell', t => {
  t.mock.method(THREE.TextureLoader.prototype, 'load', () => new THREE.Texture({}))
  const writes = []
  const noop = () => {}
  const scene = {
    gameClock: { animationFrame: 0, modelFrame: 0 },
    world: { units: [] },
    unitMeshes: new Map(),
    container: {
      parentElement: {
        style: { setProperty: (...args) => writes.push(args) },
        querySelectorAll: () => [],
      },
    },
    portrait: { getContext: () => ({ clearRect: noop, fillRect: noop }) },
    objectPanels: { update: noop },
    worshipPresentation: { draw: noop },
    view: { config: {} },
    uiTimer: 0,
    drawPointer: noop,
    renderBuildingPanels: noop,
    drawMinimap: noop,
  }
  for (const [frame, color] of [
    [0, '#ff2500'],
    [0x120, '#ff2500'],
    [0x124, '#2fab63'],
    [0x125, '#2fab63'],
  ]) {
    scene.gameClock.modelFrame = frame
    updateHudFrame(scene, 0, 0)
    assert.deepEqual(writes.at(-1), ['--population-full-color', color])
  }
})
