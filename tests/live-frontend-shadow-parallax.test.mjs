import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import art from '../app/original-frontend.json' with { type: 'json' }
import { frontendBackground } from '../app/frontend-composition.ts'

const raw = new Uint8Array(
  readFileSync(new URL('../public/original/frontend/composition.bin', import.meta.url))
)
const width = 640,
  height = 480
const palette = width * height,
  fade = palette + 1024
// Native menu0 descriptors in initial English order. No port layout, width,
// shadow, glyph selector, fade or color helper is called by this reference.
const labels = [
  'New Game',
  'Tutorial',
  'Load Game',
  'Multiplayer',
  'Options',
  'Rolling Demo',
  'Credits',
  'Coming Soon',
  'Quit',
]
const lowerHalf = x => Math.floor(x / 2)
const sar5 = n => Math.floor(n / 32)

function reference(pointer, { rounding = sar5, glyphAdvance = true, text = true } = {}) {
  const dst = raw.slice(0, palette)
  function blit(mask, left, top) {
    for (let k = 0; k < mask.w * mask.h; k++) {
      const row = Math.floor(k / mask.w),
        x = left + (k % mask.w),
        y = top + row
      if (x < 0 || x >= width || y < 0 || y >= height) continue
      const shade = raw[mask.offset + k]
      if (shade < 64) {
        const pos = y * width + x
        dst[pos] = raw[fade + shade * 256 + dst[pos]]
      }
    }
  }
  if (text)
    labels.forEach((s, row) => {
      const ids = [...s].map(ch => ch.codePointAt(0) - 0x20)
      const advance = ids.reduce((n, i) => n + art.banks.feft33we.rects[i].w, 0)
      let x = 320 - lowerHalf(advance)
      const y = 139 + 30 * row
      for (const id of ids) {
        const mask = art.masks.fesd33we[id]
        blit(
          mask,
          x - rounding(pointer.x - lowerHalf(mask.w) - x),
          y - rounding(pointer.y - lowerHalf(mask.h) - y)
        )
        if (glyphAdvance) x += mask.w
      }
    })
  blit(art.masks.felgsden[0], 173 - sar5(pointer.x - 320), 5 - sar5(pointer.y - 60))
  const rgba = Buffer.alloc(palette * 4)
  dst.forEach((value, i) => {
    const src = palette + 4 * value,
      dest = 4 * i
    rgba.set(raw.subarray(src, src + 3), dest)
    rgba[dest + 3] = 255
  })
  return rgba
}
const digest = data => createHash('sha256').update(data).digest('hex')

test('ordinary English main-menu bitmap matches independently positioned shadow-bank glyphs across signed pointer edges', () => {
  for (const [x, y] of [
    [0, 0],
    [319, 239],
    [320, 240],
    [351, 271],
    [352, 272],
    [639, 479],
  ]) {
    const pointer = { x, y }
    // Same production function and 640×480 route as OriginalMainMenu.draw;
    // keyboard-pointer mode removes glow, not the glyph or logo shadows.
    const actual = Buffer.from(frontendBackground(raw, pointer, true))
    const expected = reference(pointer)
    assert.equal(digest(actual), digest(expected), 'full RGBA buffer at ' + [x, y])
  }
  const pointer = { x: 0, y: 0 }
  const baseline = digest(reference(pointer))
  assert.notEqual(digest(reference(pointer, { rounding: n => Math.trunc(n / 32) })), baseline)
  assert.notEqual(digest(reference(pointer, { glyphAdvance: false })), baseline)
  assert.notEqual(digest(reference(pointer, { text: false })), baseline)
})
