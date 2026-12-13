import { test } from 'node:test'
import assert from 'node:assert/strict'
import { terrainCopiesSource } from '../scripts/terrain-copies-baseline.mjs'

const update = `  update(
    camera: THREE.Camera,
  ) {
    this.cells = visibleTerrainCells(camera)
    return this.cells.length
  }
`
const visibility = `  updateTerrainVisibility(object: THREE.Object3D) {
    object.visible = this.cells.has(object.name)
  }
`
const source = `import { LegacyTerrainBuilder } from './legacy-terrain-builder.ts'

export class RenderView {
  constructor() {
    this.builder = new LegacyTerrainBuilder()
  }
${update}  relative(p: { x: number; z: number }, height: number, unwrapped = false) {
    return p
  }
${visibility}  prepare(scene: THREE.Scene) {
    scene.clear()
  }
}
`
const count = (text, part) => text.split(part).length - 1
const boundaryError = name => error =>
  error instanceof Error &&
  /terrain baseline/.test(error.message) &&
  error.message.includes(`"${name}"`)

test('keeps both historical selector bodies exactly once without the retired import', () => {
  const out = terrainCopiesSource(source)
  assert.equal(count(out, update), 1)
  assert.equal(count(out, visibility), 1)
  assert.doesNotMatch(out, /LegacyTerrainBuilder|legacy-terrain-builder/)
})

test('rejects missing, repeated or badly bounded selectors', () => {
  const visibilityName = 'updateTerrainVisibility(object: THREE.Object3D) {'
  const cases = [
    [source.replace(update, ''), 'update('],
    [source + update, 'update('],
    [source.replace('  prepare(scene: THREE.Scene) {', '  prepare() {'), visibilityName],
    [source.replace(visibility, visibility.replace('  }\n', '')), visibilityName],
  ]
  for (const [input, name] of cases)
    assert.throws(() => terrainCopiesSource(input), boundaryError(name))
})
