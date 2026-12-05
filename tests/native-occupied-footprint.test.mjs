import test from 'node:test'
import assert from 'node:assert/strict'
import { buildingFootprintTiles } from '../app/building-shapes.ts'
import data from '../app/original-shapes.json' with { type: 'json' }

test('ordered occupied-footprint tiles follow native bit-1 enumeration', () => {
  const shapeIds = new Set()
  let cases = 0, records = 0
  for (const [object, rotations] of data.objects.entries()) {
    for (const [q, id] of rotations.entries()) {
      const shape = data.shapes[id]
      if (!shape) continue
      shapeIds.add(id)
      for (const [anchorX, anchorY] of [[0, 0], [65535, 65535], [65280, 256], [256, 65280], [32513, 33150]]) {
        const x = (((anchorX >>> 8) & 254) - shape.x) & 255
        let y = (((anchorY >>> 8) & 254) - shape.y) & 255
        const occupied = []
        for (let row = 0; row < shape.height; row++, y = (y + 2) & 255) {
          let currentX = x
          for (let col = 0; col < shape.width; col++, currentX = (currentX + 2) & 255) {
            const mask = data.cells[shape.offset + row * shape.width + col]
            if (!(mask & 1)) continue
            const packed = currentX | (y << 8)
            const pointerOffset = 4 * (((packed & 254) * 2) | (packed & 0xfe00))
            occupied.push({ index: pointerOffset / 16, mask })
          }
        }
        assert.deepEqual(buildingFootprintTiles({ object, angle: q * 512, anchorX, anchorY }), occupied)
        cases++
        records += occupied.length
      }
    }
  }
  assert.deepEqual([shapeIds.size, cases, records], [45, 3160, 13260])
})
