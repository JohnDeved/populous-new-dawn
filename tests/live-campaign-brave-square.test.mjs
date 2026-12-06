import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/world-initialization.ts'
import { campaignCommand } from '../app/campaign-command-runtime.ts'
import { nativePersonModel } from '../app/live-combat.ts'

test('campaign Brave scan follows the original wrapped square and model filter', () => {
  const world = createWorld(12)
  const brave = world.units.find(unit => nativePersonModel(unit) === 1)
  const other = world.units.find(unit => nativePersonModel(unit) !== 1)
  assert.ok(brave && other)
  for (const [x, y, radius] of [
    [0, 0, 1],
    [255, 255, 1],
    [6, 88, 14],
    [1, 1, 0],
    [254, 2, 2],
  ]) {
    // 004f1fe0 steps by two raw bytes on each axis before masking the cell.
    // The oracle deliberately enumerates the native square rather than calling
    // the port's distance predicate.
    const expectedCells = new Set()
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const col = ((x + 2 * dx) & 255) >>> 1
        const row = ((y + 2 * dy) & 255) >>> 1
        expectedCells.add(row * 128 + col)
      }
    }
    const edge = 2 * radius
    const points = [
      [x, y],
      [x + edge, y + edge],
      [x - edge, y - edge],
      [x + edge + 2, y],
      [x, y - edge - 2],
      [x + 1, y + 1],
      [254, 254],
      [0, 0],
      [250, 2],
      [8, 8],
    ]
    world.units = points.flatMap(([rawX, rawY]) =>
      [brave, other].map(unit => ({
        ...unit,
        x: (rawX & 255) - 8,
        z: -(rawY & 255) - 8,
        nativeFlags7f: 0x84,
      }))
    )
    campaignCommand(world, 1190, [0, 1, 2], {
      fields: [
        [0, x],
        [0, y],
        [0, radius],
      ],
      codes: [],
    })
    for (const [index, unit] of world.units.entries()) {
      const [rawX, rawY] = points[index >> 1]
      const cell = ((rawY & 255) >>> 1) * 128 + ((rawX & 255) >>> 1)
      const selected = index % 2 === 0 && expectedCells.has(cell)
      assert.equal(
        unit.nativeFlags7f,
        selected ? 0x86 : 0x84,
        `center (${x},${y}), r=${radius}, object (${rawX},${rawY}), model ${nativePersonModel(unit)}`
      )
    }
  }
})
