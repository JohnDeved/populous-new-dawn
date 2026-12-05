import test from 'node:test'
import assert from 'node:assert/strict'
import { selectionMesh } from '../app/selection-mesh.ts'

function occurrences(lo, hi, x, y) {
  const mesh = selectionMesh([{ x: lo, y: lo }, { x: hi, y: lo },
    { x: hi, y: hi }, { x: lo, y: hi }], 0, 0)
  return mesh.flat().filter(p => (p.x & 65535) === x && (p.y & 65535) === y)
}

test('live mesh shares grid records and accumulates boundary flags, but does not share mixed grid offsets', () => {
  const corner = occurrences(512, 1536, 1024, 512)
  assert.ok(corner.length > 1)
  assert.equal(new Set(corner).size, 1)
  assert.equal(corner[0].flags, 0x0200)

  const center = occurrences(512, 1280, 1280, 1280)
  assert.ok(center.length > 1)
  assert.equal(new Set(center).size, 1)
  assert.equal(center[0].flags, 0x4c00)

  const mixed = occurrences(512, 1280, 512, 1280)
  assert.equal(new Set(mixed).size, 2)
  assert.deepEqual([...new Set(mixed.map(p => p.flags))].sort((a,b) => a-b), [0x0800, 0x8900])
})
