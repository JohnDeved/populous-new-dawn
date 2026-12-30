import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../bridge/game.ts'
import { wrap } from './fonts.ts'
import { above, area, type Item, partsOf } from './items.ts'
import { kept } from './kept.ts'
import { paint } from './paint.ts'
import { edition, forgetOldFiles, pictureOf, readPicturesFrom } from './pictures.ts'

/** A picture file with pictures of one colour each. */
function pictureFile(sizes: [width: number, height: number, value: number][]): Uint8Array {
  const rows = sizes.map(([width, height, value]) =>
    Array.from({ length: height }, () =>
      width ? [width, ...Array(width).fill(value), 0] : [0]
    ).flat()
  )
  const file = new DataView(new ArrayBuffer(8 + 8 * sizes.length + rows.flat().length))
  file.setUint32(4, sizes.length, true)
  let at = 8 + 8 * sizes.length
  sizes.forEach(([width, height], i) => {
    file.setUint16(8 + 8 * i, width, true)
    file.setUint16(10 + 8 * i, height, true)
    file.setUint32(12 + 8 * i, at, true)
    for (const byte of rows[i]!) file.setUint8(at++, byte)
  })
  return new Uint8Array(file.buffer)
}

/** Letters 10 wide, the space 8, as in the font of the message box. */
const font = pictureFile(
  Array.from({ length: 96 }, (_, i) => [i ? 10 : 8, 19, 1] as [number, number, number])
)
const frames = pictureFile([
  [0, 0, 0],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [4, 4, n] as [number, number, number]),
])
let other: Uint8Array | undefined
readPicturesFrom(path => (path.includes('f00t') ? font : path.includes('other') ? other : frames))

/** Colour n of the palette is n, n, n. */
const game = {
  engine: { bytes: Uint8Array.from({ length: 1024 }, (_, i) => i >> 2) },
  globals: { pal0_mem: 0, al0_mem: 0 },
} as unknown as Game

test('a word fits only if the space behind it begins inside the limit', () => {
  assert.deepEqual(wrap('f00t3-0', 'aaa bbb ccc', 69), ['aaa bbb', 'ccc'])
  assert.deepEqual(wrap('f00t3-0', 'aaa bbb ccc', 68), ['aaa', 'bbb ccc'])
})

test('a line ends behind a comma without a space, and in the middle of a long word', () => {
  assert.deepEqual(wrap('f00t3-0', 'aaa,bbbbb', 50), ['aaa,', 'bbbbb'])
  assert.deepEqual(wrap('f00t3-0', 'aaaaaaa', 31), ['aaaa', 'aaa'])
  assert.deepEqual(wrap('f00t3-0', '', 30), [''])
})

const row = (items: Item[], y: number, width: number) => {
  const { pixels } = paint(game, items, { x: 0, y, width, height: 1 })
  return Array.from({ length: width }, (_, x) => [pixels[4 * x], pixels[4 * x + 3]])
}

test('a frame repeats its sides between the corners', () => {
  const pictures = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  const items: Item[] = [
    { kind: 'window', file: 'hfx0-0', pictures, x: 0, y: 0, width: 14, height: 12 },
  ]
  const values = (y: number) =>
    row(items, y, 14)
      .map(([value]) => value)
      .join('')
  assert.equal(values(0), '11112222223333')
  assert.equal(values(5), '44445555556666')
  assert.equal(values(11), '77778888889999')
})

test('each item is glass of its own', () => {
  const half = { opacity: 0.5, x: 0, y: 0, width: 2, height: 1, kind: 'area' as const }
  const items: Item[] = [
    { ...half, colour: '#c8c8c8', opacity: 1, width: 1 },
    { ...half, colour: '#646464' },
    { ...half, colour: '#000000' },
  ]
  assert.deepEqual(row(items, 0, 3), [
    [75, 255],
    [33, 192],
    [0, 0],
  ])
})

test('what lies over a gliding part gets a sheet behind it', () => {
  const box = { x: 0, y: 0, width: 1, height: 1 }
  const items = [
    area('red', box),
    area('green', box, { glide: 'tab' }),
    area('lime', box, { glide: 'tab' }),
    area('blue', box),
  ]
  const parts = [...partsOf(items)]
  assert.deepEqual(
    parts.map(([, part]) => part.length),
    [1, 2, 1]
  )
  assert.equal(new Set(parts.map(([key]) => key)).size, 3)
})

test('a sheet keeps its name while its object walks', () => {
  const box = { x: 0, y: 0, width: 1, height: 1 }
  const person = { id: 7, y: 0, height: 0, velocity_x: 9, velocity_y: 0, velocity_height: 0 }
  const keys = [100, 109].map(x => {
    const at = above({ ...person, x, flags3: 0x100 }, 5)
    assert.equal(at.height, 5)
    return [...partsOf([area('red', box, { at })])][0]![0]
  })
  assert.equal(keys[0], keys[1])
  assert.equal(above({ ...person, x: 100, flags3: 0 }).x, 91)
  // Beside his place, on his way there
  const aside = { x: -45, y: 0, height: 2, way: { x: 15, y: 0, height: 0 } }
  const { x, height, way } = above({ ...person, x: 100, flags3: 0x100 }, 5, aside)
  assert.deepEqual([x, height, way!.x], [55, 7, 24])
  const [low, high] = [0, 100].map(distance =>
    area('red', box, { at: above({ ...person, x: 100, flags3: 0 }, distance) })
  )
  assert.equal([...partsOf([low!, high!])].length, 2)
})

test('a file that comes later or is replaced is read again', () => {
  assert.equal(pictureOf('other', 1).width, 0)
  const sizeOf = kept((number: number) => ({ width: pictureOf('other', number).width }))
  const [nothing, same] = [sizeOf(1), sizeOf(1)]
  assert.equal(nothing, same)
  const before = edition
  other = frames
  // New windows ask without a tick before, which forgets old files
  assert.equal(pictureOf('other', 1).pixels[0], 1)
  assert.equal(edition, before + 1)
  assert.notEqual(sizeOf(1).width, nothing.width)
  assert.equal(sizeOf(99).width, 0)
  forgetOldFiles()
  assert.equal(edition, before + 1)
  other = frames.slice()
  forgetOldFiles()
  assert.equal(edition, before + 2)
})
