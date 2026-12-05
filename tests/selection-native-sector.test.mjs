import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('actual updateDrag sector matches each half-open interval of the native masked angle domain', () => {
  // Extract the production expression instead of retesting a port reimplementation.
  const source = readFileSync(new URL('../app/scene-input-runtime.ts', import.meta.url), 'utf8')
  const body = source.split('export function updateDrag(')[1].split('export function pointerUp(')[0]
  const expression = body.match(/scene\.selectionOverlay\.update\(\s*corners,\s*scene\.view\.angle,\s*([^,]+),/)
  assert.ok(expression)
  const sector = new Function('angle', 'scene', 'return ' + expression[1])
  for (let view = 0; view < 2048; view++) {
    const scene = { view: { angle: view } }
    for (let index = 0; index < 4; index++) {
      const start = (view + 512 * index) % 2048
      for (let offset = 0; offset < 512; offset++)
        assert.equal(sector((start + offset) % 2048, scene), index)
    }
  }
})
