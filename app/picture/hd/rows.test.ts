// Other threads paint a whole new land of 2D-HD exactly as the painter of the page does it cell by cell.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FINE, Painter } from '../bake.ts'
import type { Colours } from '../colours.ts'
import { allSizes, halve } from '../copies.ts'
import { MAP } from '../ground.ts'
import { Making, PARTS } from './making.ts'
import { paintRows, type Row } from './rows.ts'

/** Hills, cliffs, lava and a shore, with colours by chance. */
function landOf(): Painter {
  let state = 5
  const chance = (most: number) => ((state = Math.imul(state, 1103515245) + 12345) >>> 16) % most
  const files: Record<string, Uint8Array> = {
    bigf0: Uint8Array.from({ length: 1152 * 256 }, (_, i) => (i >> 8 < 110 ? 1 : 2 + chance(120))),
    cliff0: Uint8Array.from({ length: 64 * 128 }, (_, i) => (i & 127) + 64 * Number(i >> 7 > 9)),
    fade0: Uint8Array.from({ length: 64 * 256 }, (_, i) => i & 255),
    disp0: Uint8Array.from({ length: 256 * 256 }, () => chance(256)),
  }
  const pixels = Uint32Array.from({ length: 256 }, () => chance(1 << 16) * 256 + chance(256))
  const painter = new Painter()
  painter.isFlat = true
  painter.load({ file: (name: string) => files[name]!, pixels, bank: 'l' } as unknown as Colours)
  painter.rows.forEach((_, i) => {
    const hill = Math.sin((i % MAP) / 9) * Math.cos(Math.floor(i / MAP) / 11)
    painter.rows[i] = 75 + Math.max(Math.round(400 * hill), 0)
    painter.darkness[i] = 90 + chance(80)
    painter.cliffs[i] = chance(9) ? 0 : chance(250)
  })
  painter['seen'].fill(32)
  painter.away = Float32Array.from({ length: 4 * MAP * MAP }, (_, i) => Math.sin(i / 700) * 8)
  return painter
}

test('threads paint the same land as the page', () => {
  const painter = landOf()
  const making = new Making()
  making.load(painter)
  const rows: Row[] = []
  // What goes to another thread is a copy
  const order = structuredClone({
    painter: painter.given,
    table: making.table,
    levels: 1,
    each: 40,
  })
  paintRows({ ...order, first: 2 }, row => rows.push(row))
  paintRows({ ...order, first: 33 }, row => rows.push(row))
  assert.deepEqual(
    rows.map(({ row }) => row),
    [2, 42, 82, 122, 33, 73, 113]
  )
  let [lands, kinds] = [0, 0]
  for (const { row, land, colour, made, plants, mean } of rows) {
    const width = MAP * FINE
    const pixels = new Uint32Array(land.buffer)
    for (const column of [0, 31, 64, 127]) {
      const cell = row * MAP + column
      const own = new Uint32Array(FINE * FINE)
      painter.paint(cell, own, 0, FINE)
      const same = own.every(
        (one, i) => one === pixels[Math.floor(i / FINE) * width + column * FINE + (i % FINE)]
      )
      assert.ok(same, `cell ${cell}`)
      lands += Number(new Set(own).size > 1)
      making.paint(painter, cell, 0, PARTS)
      making.bytes.forEach((bytes, which) => {
        const all = [colour, made][which]!
        for (let i = 0; i < 4 * PARTS * PARTS; i++) {
          const y = Math.floor(i / (4 * PARTS))
          const at = y * 4 * PARTS * MAP + column * 4 * PARTS + (i % (4 * PARTS))
          assert.equal(all[at], bytes[i])
        }
        kinds += Number(new Set(bytes.subarray(0, 4 * PARTS * PARTS)).size > 4)
      })
      assert.equal(plants[column], making.plants[cell])
      assert.deepEqual(
        mean.slice(3 * column, 3 * column + 3),
        making.mean.slice(3 * cell, 3 * cell + 3)
      )
    }
  }
  assert.ok(lands > 15 && kinds > 15, `there is something to see: ${lands}, ${kinds}`)
})

test('a picture with all its sizes has the same bytes as one that is halved again and again', () => {
  const picture = Uint8Array.from({ length: 16 * 8 * 4 }, (_, i) => (i * 37) % 251)
  const all = allSizes(picture, 16, 8, 4, 4)
  assert.equal(all.length, 4 * (16 * 8 + 8 * 4 + 4 * 2 + 2 * 1))
  let at = 0
  const own = picture.slice()
  for (let level = 0; level < 4; level++) {
    const size = (16 >> level) * (8 >> level) * 4
    assert.deepEqual(all.slice(at, at + size), own.slice(0, size))
    halve(own, 16 >> level, 8 >> level, 4)
    at += size
  }
})
