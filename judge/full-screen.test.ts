// The button for the full screen covers nothing that the original draws on its pages.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFiles } from '../app/files/files.ts'
import { isPacked, readPack } from '../game/built.ts'
import type { Game } from '../game/game.ts'
import { MENUS } from '../game/situation.ts'
import type { Screen } from '../app/parts.ts'
import { cornerOf, screenOf } from '../app/screen.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import type { Box } from '../app/interface/items.ts'
import { allLayouts } from '../app/interface/layouts.ts'
import { screensOf } from '../app/interface/zoom.ts'
import { touchButtonAt } from '../app/interface/touch/touch.ts'

/** Ends of the title with its shadow, and the first row of a menu, on a page of 640 x 480. */
const [TITLE, ROWS] = [476, 125]
const SIZES = [
  [640, 480],
  [1280, 720],
  [2560, 720],
  [3440, 968],
  [757, 248],
  [667, 375],
  [480, 320],
  [400, 300],
  [390, 844],
  [320, 568],
  [820, 1180],
] as const

test('it stands beside the title, at every size', { skip: !isPacked() }, async () => {
  const files = createFiles(async name => new Response(readPack(name)))
  await files.load('core', 'menu')
  readPicturesFrom(files.read)
  const rules = { bytes: [], address: () => 0 }
  const game = { globals: { interface_state: MENUS }, state: {}, rules } as unknown as Game
  const layout = allLayouts(assert.fail).get('touch')!
  for (const [width, height] of SIZES)
    for (const fingers of [false, true]) {
      const plain = screenOf({ width, height, ratio: 1, fingers, full: 'button' }, { panel: 0 })
      const { large, page } = screensOf(game, plain, 0)
      const { left, top } = cornerOf(page)
      const words = `${width} x ${height}${fingers ? ' with fingers' : ''}`
      let found = 0
      for (let x = 0; x < large.width; x += 2)
        for (let y = 0; y < large.height; y += 2) {
          if (touchButtonAt(game, large, x, y) !== 'touch.full') continue
          found++
          const isBeside = x - left > TITLE || y < top
          assert.ok(isBeside && y - top < ROWS, `${words}: ${x} ${y}`)
        }
      // At least 43 CSS pixels for a finger, and for a mouse as many units as the rows are high
      const side = fingers ? 43 / large.scale : 30
      assert.ok(found * 4 >= side ** 2, words)
      // Also with the words that a mouse on it brings, which are part of it
      const lit: Screen = { ...large, full: fingers ? 'button' : 'lit' }
      for (const item of layout(game, lit)) {
        const box = item as Box
        assert.ok(touchButtonAt(game, lit, box.x, box.y), words)
        const isArrow = box.y - top > ROWS
        assert.ok(isArrow || box.x - left > TITLE || box.y < top, `${words}: ${box.x} ${box.y}`)
        assert.ok(box.x >= 0 && box.x + box.width <= large.width, words)
      }
      const none = { ...large, full: undefined }
      assert.equal(touchButtonAt(game, none, large.width - 20, 20), undefined)
    }
})
