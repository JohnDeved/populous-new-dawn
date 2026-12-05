import test from 'node:test'
import assert from 'node:assert/strict'
import { overviewShortcut, quickCameraAction } from '../app/quick-camera-shortcuts.ts'

// Verified default native records at 005d5f68..8b, 005d622c and 005d63a0,
// collapsed to key identity, exact modifier mask, and action dword.
const rows = [
  ['Enter', 'Enter', 0, 0x15],
  ['Enter', 'Enter', 1, 0xc5],
  ['Enter', 'Enter', 2, 0xc5],
  ['Period', '.', 0, 0x5d],
  ['KeyH', 'h', 0, 0x96],
]

test('default camera helpers match the original press and modifier records', () => {
  for (const [code, key] of [
    ['Enter', 'Enter'],
    ['Period', '.'],
    ['KeyH', 'h'],
    ['KeyZ', 'z'],
  ])
    for (let modifiers = 0; modifiers < 8; modifiers++)
      for (const repeat of [false, true]) {
        const input = {
          code,
          key,
          repeat,
          shiftKey: !!(modifiers & 1),
          ctrlKey: !!(modifiers & 2),
          altKey: !!(modifiers & 4),
        }
        const original = repeat
          ? null
          : (rows.find(row => row[0] === code && row[1] === key && row[2] === modifiers)?.[3] ??
            null)
        const camera = quickCameraAction(input)
        const overview = overviewShortcut(input)
        assert.equal(
          camera ?? (overview ? (overview.instant ? 0xc5 : 0x15) : null),
          original,
          JSON.stringify(input)
        )
        assert.ok(!(camera && overview))
      }
})
