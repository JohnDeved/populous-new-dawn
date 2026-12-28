import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Models } from '../banks.ts'
import { cornersOf } from './corners.ts'
import { reliefsOf, SIDE } from './reliefs.ts'

/** One model of these triangles: three places each. */
function modelOf(faces: number[][][], tiles: number[] = []): Models {
  const triangles = new Float32Array(16 * faces.length)
  tiles.forEach((tile, i) => (triangles[16 * i + 3] = tile))
  faces.forEach((_, i) => triangles.set([3 * i, 3 * i + 1, 3 * i + 2], 16 * i))
  const points = Float32Array.from(faces.flat().flatMap(place => [...place, 0]))
  const [first, count, firstPoint] = [[0], [faces.length], [0]]
  return { triangles, points, first, count, firstPoint } as unknown as Models
}
/** Both halves of a square, seen from the side to which its corners run around. */
const square = (a: number[], b: number[], c: number[], d: number[]) => [
  [a, b, c],
  [a, c, d],
]
/** A place on a round tower, by angle and height. */
const onTower = (angle: number, height: number) => {
  const turn = (angle * Math.PI) / 180
  return [Math.round(600 * Math.cos(turn)), height, Math.round(600 * Math.sin(turn))]
}
/** Its wall between two angles. */
const wall = (from: number, to: number) =>
  square(onTower(from, 300), onTower(to, 300), onTower(to, 900), onTower(from, 900))
const normalOf = (corners: Uint8Array, i: number) =>
  [0, 1, 2].map(axis => (corners[4 * i + axis]! - 128) / 127)
/** Degrees between this normal and a direction around the tower. */
const off = ([x, , z]: number[], angle: number) => {
  const turn = (Math.atan2(z!, x!) * 180) / Math.PI - angle
  return Math.abs(turn - 180 * Math.round(turn / 180))
}

test('light runs around a tower, also with four walls, and the edge of a board stays', () => {
  const tower = cornersOf(modelOf([...wall(-45, 0), ...wall(0, 45), ...wall(45, 90)]))
  assert.ok(off(normalOf(tower, 6), 0) < 4 && off(normalOf(tower, 7), 45) < 4)
  const four = cornersOf(modelOf([...wall(0, 90), ...wall(90, 180)]))
  assert.ok(off(normalOf(four, 1), 90) < 4)
  // The second face is much narrower
  const front = square([0, 0, 0], [0, 600, 0], [500, 600, 0], [500, 0, 0])
  const side = square([500, 0, 0], [500, 600, 0], [500, 600, 60], [500, 0, 60])
  const board = cornersOf(modelOf([...front, ...side]))
  assert.ok(off(normalOf(board, 2), 90) < 12)
})

test('straw on a wall keeps its edge, but not where both are of one kind', () => {
  const lower = square([0, 0, 0], [0, 300, 0], [400, 300, 0], [400, 0, 0])
  const upper = square([0, 300, 0], [0, 500, 150], [400, 500, 150], [400, 300, 0])
  const up = (tiles: number[]) => normalOf(cornersOf(modelOf([...lower, ...upper], tiles)), 1)[1]!
  assert.ok(Math.abs(up([9, 9, 24, 24])) < 0.6 * Math.abs(up([9, 9, 9, 9])))
})

/** Two walls, one over the other. */
const [LOW, HIGH] = [0, 300].map(y =>
  square([0, y, 0], [0, y + 300, 0], [200, y + 300, 0], [200, y, 0])
) as [number[][][], number[][][]]
const ROOF = square([-300, 620, -300], [500, 620, -300], [500, 620, 300], [-300, 620, 300])
const freeAt = (faces: number[][][], corner: number) => cornersOf(modelOf(faces))[4 * corner + 3]!

test('a wall is darker under a roof and on the ground than in its middle', () => {
  const [ground, middle, above] = [0, 1, 7].map(i => freeAt([...LOW, ...HIGH, ...ROOF], i))
  assert.ok(middle === 255 && ground! < 200 && above! < 200, `${ground} ${middle} ${above}`)
  assert.equal(freeAt([...LOW, ...HIGH], 7), 255)
})

/** A tile from a colour for each texel. */
const tileOf = (colour: (x: number, y: number) => number[]) =>
  Uint8Array.from(
    Array.from({ length: SIDE * SIDE }, (_, i) => [
      ...colour(i % SIDE, Math.floor(i / SIDE)),
      255,
    ]).flat()
  )

const texel = (relief: Uint8Array, x: number, y: number) =>
  [...relief.subarray(4 * (y * SIDE + x), 4 * (y * SIDE + x) + 4)] as [number, number, number]
const onSign = (x: number, y: number) => Math.hypot(x - 16, y - 16) < 6

test('grooves between boards are deep, and a sign that is painted on is flat', () => {
  const boards = reliefsOf(tileOf(x => (x % 8 === 4 ? [40, 30, 20] : [120, 90, 60])))
  const [before, groove, behind, board] = [11, 12, 13, 16].map(x => texel(boards, x, 16))
  assert.ok(before![0] < 110 && behind![0] > 146, `${before} ${behind}`)
  assert.ok(groove![2] < 200 && board![2] > 240, `${groove} ${board}`)
  const sign = reliefsOf(tileOf((x, y) => (onSign(x, y) ? [40, 50, 220] : [120, 140, 130])))
  for (let i = 0; i < SIDE * SIDE; i++) assert.ok(Math.abs(sign[4 * i]! - 128) < 4)
})
