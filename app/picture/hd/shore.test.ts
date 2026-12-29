import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataUtils } from 'three/webgpu'
import { CLIFF_ROW, GROUND_ROW } from '../bake.ts'
import { MAP } from '../ground.ts'
import { DRIES, RUNS_OFF } from './floods.ts'
import { REACH, Shore } from './shore.ts'
import { GLITTER } from './water.ts'

const [SEA, LAND, SAND] = [GROUND_ROW, 128, CLIFF_ROW + 5]
/** The way from a corner in the sea to the shore, in cells. */
const FIRST = (LAND - SEA) / (SAND - SEA)
const DISTANCE = 1
const BEACH = 2
const OPEN = 3

/** A map of sea with land where `isLand` says so, `high` above the sea. */
function mapOf(isLand: (x: number, y: number) => boolean, high = 5): Int32Array {
  return Int32Array.from({ length: MAP * MAP }, (_, i) =>
    isLand(i % MAP, Math.floor(i / MAP)) ? CLIFF_ROW + high : SEA
  )
}
const look = (rows: Int32Array) => {
  const shore = new Shore()
  shore.look(rows, LAND)
  return (x: number, y: number, part: number) => shore.numbers[4 * (y * MAP + x) + part]!
}
const near = (one: number, two: number, off = 0.02) =>
  assert.ok(Math.abs(one - two) < off, `${one} is not ${two}`)

test('distances begin at the shore, and go around the world', () => {
  const at = look(mapOf(x => x < 20))
  for (let k = 1; k < REACH - 1; k++) near(at(20 + k, 64, DISTANCE), k + FIRST, k < 4 ? 0.02 : 0.3)
  for (let k = 1; k < REACH - 1; k++) near(at(127 - k, 64, DISTANCE), k + FIRST, k < 4 ? 0.02 : 0.3)
  near(at(17, 64, DISTANCE), FIRST - 3)
  assert.equal(at(70, 64, DISTANCE), REACH)
})

test('one wet corner reaches the cell across both map edges until it dries', () => {
  const shore = new Shore()
  const rows = mapOf(() => true)
  /** The four flags that the card reads at the centre of the last cell, including the repeated row. */
  const dry = () => {
    const data = shore.map.image.data as Uint16Array
    const flag = (x: number, y: number) =>
      DataUtils.fromHalfFloat(data[4 * ((MAP + 2 + 1 + y) * MAP + x) + 2]!)
    const last = MAP - 1
    return (flag(last, last) + flag(0, last) + flag(last, MAP) + flag(0, MAP)) / 4
  }
  shore.look(rows, LAND)
  assert.equal(dry(), 1)
  rows[0] = SEA
  shore.look(rows, LAND)
  assert.equal(dry(), 0.75)
  rows[0] = SAND
  shore.look(rows, LAND)
  assert.equal(dry(), 0.75)
  for (let i = 0; i < RUNS_OFF + DRIES + 5; i++) shore.look(rows, LAND)
  assert.equal(dry(), 1)
})

test('around an island the waves are round', () => {
  const at = look(mapOf((x, y) => Math.hypot(x - 64, y - 64) < 6))
  for (let i = 0; i < 32; i++) {
    const [x, y] = [64 + 10 * Math.cos(i / 5), 64 + 10 * Math.sin(i / 5)].map(Math.round) as [
      number,
      number,
    ]
    near(at(x, y, DISTANCE), Math.hypot(x - 64, y - 64) - 5.6, 0.7)
  }
})

test('beaches, cliffs, the open sea and pools are known', () => {
  const flat = look(mapOf(x => x < 40))
  const steep = look(mapOf(x => x < 40, 400))
  assert.equal(flat(42, 9, BEACH), 1)
  assert.equal(steep(42, 9, BEACH), 0)
  near(flat(40, 9, OPEN), 0.5, 0.05)
  const pool = look(mapOf((x, y) => Math.hypot(x - 64, y - 64) > 3))
  assert.ok(pool(64, 64, OPEN) < 0.15)
})

test('where land changes the map is the same as one made anew, and only that part is worked out', () => {
  const rows = mapOf((x, y) => Math.hypot(x - 30, y - 100) < 12 || (y > 122 && x < 50))
  const shore = new Shore()
  shore.look(rows, LAND)
  const all = shore.worked
  shore.look(rows, LAND)
  assert.equal(shore.worked, all)
  // Land rises at the edge of the map, sinks in its middle, and becomes steep
  for (const [x, y, row] of [
    [1, 60, SAND],
    [30, 100, SEA],
    [31, 100, SEA],
    [40, 102, CLIFF_ROW + 500],
    [127, 0, SAND],
  ] as const) {
    rows[y * MAP + x] = row
    const before = shore.worked
    shore.look(rows, LAND)
    assert.ok(shore.worked - before < 1000)
    const anew = new Shore()
    anew.look(rows, LAND)
    shore.numbers.forEach((value, i) => near(value, anew.numbers[i]!, 0.0001))
  }
})

test('water stands on land that comes out of the sea, runs off, and the land dries', () => {
  const rows = mapOf(x => x < 20)
  const shore = new Shore()
  shore.look(rows, LAND)
  const at = 4 * (64 * MAP + 25)
  const { numbers } = shore.floods
  assert.ok(numbers.every(value => value === 0))
  rows[64 * MAP + 25] = SAND
  shore.look(rows, LAND)
  assert.deepEqual([...numbers.subarray(at, at + 3)], [1, 0, 0])
  for (let i = 0; i <= RUNS_OFF; i++) shore.look(rows, LAND)
  assert.equal(numbers[at], 0)
  assert.ok(numbers[at + 1]! > 0.5)
  rows[64 * MAP + 25] = SEA
  shore.look(rows, LAND)
  assert.deepEqual([...numbers.subarray(at, at + 3)], [0, 0, 1])
  for (let i = 0; i <= DRIES; i++) shore.look(rows, LAND)
  assert.equal(shore.active, false)
  assert.ok(numbers.every(value => value === 0))
})

test('new land is never shown without the water on it, and its shore moves slowly', () => {
  const [column, row] = [40, 64]
  const rows = mapOf(x => x < 34)
  const shore = new Shore()
  shore.look(rows, LAND)
  /** The numbers of a corner in the picture. */
  const read = (part: number) => {
    const at = 4 * ((part * (MAP + 2) + 1 + row) * MAP + column)
    const data = shore.map.image.data as Uint16Array
    return Array.from(data.subarray(at, at + 4), value => DataUtils.fromHalfFloat(value))
  }
  const [, far] = read(0)
  const version = shore.map.version
  rows[row * MAP + column] = SAND
  shore.look(rows, LAND)
  assert.ok(shore.map.version > version)
  assert.equal(read(0)[0], SAND)
  assert.equal(read(0)[1], far)
  assert.deepEqual(read(1).slice(0, 3), [1, 0, 0])
  let before = far!
  for (let i = 0; i < RUNS_OFF + DRIES + 5; i++) {
    shore.look(rows, LAND)
    const now = read(0)[1]!
    assert.ok(now <= before && before - now < 0.6)
    before = now
  }
  assert.ok(Math.abs(before - shore.numbers[4 * (row * MAP + column) + 1]!) < 0.01)
  assert.deepEqual(read(1).slice(0, 3), [0, 0, 0])
})

test('where land rises the old shore is told that it is one no more', () => {
  const [wide, narrow] = [20, 32]
  const rows = mapOf(x => x < wide)
  const shore = new Shore()
  shore.look(rows, LAND)
  const told = new Set<number>()
  shore.moved = corner => void told.add(corner)
  const before = shore.numbers.slice()
  mapOf(x => x < narrow).forEach((row, i) => (rows[i] = row))
  shore.look(rows, LAND)
  for (let i = 0; i < MAP * MAP; i++) {
    const had = before[4 * i + DISTANCE]!
    if (had > -3 && had < 0 && shore.numbers[4 * i + DISTANCE]! < had - 1) assert.ok(told.has(i))
  }
  assert.ok(told.has(60 * MAP + wide - 1))
})

test('the glitter on the water stays as the owner likes it', () => {
  const { layers, places, many, rows, longer, short, beat, grains } = GLITTER
  assert.deepEqual(
    [layers, places, many, rows, longer, short, beat, grains],
    [5, 5, 0.42, 30, 5, 0.6, 7, 0.6]
  )
})

test('land that sinks is sea in the picture at once, though its shore comes slowly', () => {
  const shore = new Shore()
  const rows = mapOf((x, y) => x > 20 && x < 80 && y > 20 && y < 80)
  shore.look(rows, LAND)
  const at = 50 * MAP + 50
  rows[at] = SEA
  shore.look(rows, LAND)
  assert.ok(shore.shown[4 * at + DISTANCE]! < -1.2)
  assert.ok(shore.shown[4 * at]! < LAND)
})

test('another mission with the same row of the shore has its own shore at once', () => {
  const shore = new Shore()
  shore.look(
    mapOf(x => x < 60),
    LAND
  )
  shore.forget()
  shore.look(
    mapOf(x => x >= 60),
    LAND
  )
  assert.deepEqual(shore.shown, shore.numbers)
  assert.ok(shore.floods.numbers.every(one => one === 0))
})

test('land that rises has water on it at once', () => {
  const shore = new Shore()
  const rows = mapOf(x => x > 60)
  shore.look(rows, LAND)
  const at = 50 * MAP + 40
  rows[at] = LAND
  shore.look(rows, LAND)
  assert.deepEqual([...shore.floods.numbers.subarray(4 * at, 4 * at + 2)], [1, 0])
})
