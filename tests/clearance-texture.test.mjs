import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markerAtlas } from '../app/clearance-art.ts'
import { makeClearanceTexture } from '../app/clearance-texture.ts'

test('independent markers and rejected local selection preserve the fallback', async () => {
  const atlas = markerAtlas()
  assert.equal(atlas.length, 64 * 32 * 4)
  assert.deepEqual(markerAtlas(), atlas)
  const pixel = (x, y) => [...atlas.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4)]
  assert.deepEqual(pixel(0, 0), [0, 0, 0, 0])
  assert.deepEqual(pixel(8, 6), [195, 113, 51, 255])
  assert.deepEqual(pixel(40, 6), [58, 146, 172, 255])

  const provider = makeClearanceTexture()
  const { texture } = provider
  const fallback = texture.image.data
  assert.deepEqual(fallback, new Uint8Array(atlas))
  assert.equal(await provider.select(new Blob(['bad length'])), false)
  assert.equal(await provider.select(new Blob([new Uint8Array(910)])), false)
  assert.equal(await provider.select(new Blob([new Uint8Array(8292)])), false)
  assert.equal(texture.image.data, fallback)
  provider.reset()
  assert.equal(texture.image.data, fallback)
  let disposed = 0
  texture.addEventListener('dispose', () => disposed++)
  provider.dispose()
  provider.dispose()
  assert.equal(disposed, 1)
  assert.equal(await provider.select(new Blob([new Uint8Array(910)])), false)
})
