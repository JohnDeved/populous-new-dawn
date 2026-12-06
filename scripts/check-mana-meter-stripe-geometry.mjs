// Opt-in, controlled layout witness, not a gameplay or framebuffer test.
// Run: CHROMIUM_EXECUTABLE_PATH=/path/to/chrome-headless-shell node scripts/check-mana-meter-stripe-geometry.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { chromium } from '@playwright/test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { loadSceneFixture } from '../tests/support/bloodlust-scene.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const fixture = JSON.parse(read('../tests/fixtures/hud-mana.json'))
const colors = JSON.parse(read('../app/original-hud.json')).colors
const css = read('../app/globals.css')
const hud = new URL('../app/hud.tsx', import.meta.url)
await loadSceneFixture()
const hook = registerHooks({
  load(url, context, next) {
    if (url !== hud.href) return next(url, context)
    return {
      format: 'module',
      source: ts.transpileModule(readFileSync(hud, 'utf8'), {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      }).outputText,
      shortCircuit: true,
    }
  },
})
const { ManaMeter } = await import('../app/hud.tsx').finally(() => hook.deregister())
const cases = [
  ['full', fixture.cases.find(c => !c.override && c.colors.includes(130) && c.colors.includes(231) && !c.colors.includes(175))],
  ['mixed', fixture.cases.find(c => !c.override && c.colors.includes(175) && c.colors.includes(130))],
  ['charging-off', fixture.cases.find(c => !c.override && c.colors.length && c.colors.every(x => x === 139))],
  ['suppressed', fixture.cases.find(c => c.world.gameFlags === 32)],
]
const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH
const browser = await chromium.launch({ executablePath, chromiumSandbox: true, headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 })
  await page.route('**/*', request => request.abort())
  for (const [name, c] of cases) {
    assert.ok(c, name)
    const markup = renderToStaticMarkup(React.createElement(ManaMeter, { tribe: c.tribe, world: c.world }))
    await page.setContent('<style>' + css + '</style>' + markup)
    const stripes = await page.locator('.mana-meter i').evaluateAll(nodes => nodes.map(node => {
      const { left, top, right, bottom } = node.getBoundingClientRect()
      return { bounds: [left, top, right, bottom], color: getComputedStyle(node).backgroundColor }
    }))
    assert.equal(stripes.length, c.colors.length, name)
    assert.equal(stripes.length, name === 'suppressed' ? 0 : 44, name)
    for (const [i, stripe] of stripes.entries()) {
      // The pinned original HUD probe captures final quad vertices, not only the caller's line length.
      assert.deepEqual(stripe.bounds, [6 + 2 * i, 192, 7 + 2 * i, 202], name + ': stripe ' + i)
      const channels = colors[c.colors[i]].slice(1).match(/../g).map(pair => Number.parseInt(pair, 16))
      assert.equal(stripe.color, 'rgb(' + channels.join(', ') + ')', name + ': stripe ' + i)
    }
    console.log(name + ': ' + stripes.length + ' matching stripe rectangles')
  }
  console.log('PASS: controlled 640x480 DOM geometry in Chromium ' + browser.version() + '; no pixel or gameplay claim')
} finally {
  await browser.close()
}
