import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLEAR } from './mist.ts'
import { APPEARS, DEEP, Unseen } from './unseen.ts'

const SIDE = 128
/** A small memory of the engine, and who looks at it. */
const world = () => {
  const cells = new Uint8Array(16 * SIDE * SIDE)
  const unseen = new Unseen()
  const see = (x: number, y: number, radius: number) => {
    for (let b = -radius; b <= radius; b++) {
      for (let a = -radius; a <= radius; a++) {
        if (Math.hypot(a, b) <= radius) cells[16 * (((y + b) & 127) * SIDE + ((x + a) & 127))]! |= 8
      }
    }
  }
  const depth = (x: number, y: number) => unseen.depth[(y & 127) * SIDE + (x & 127)]!
  /** As the card reads it between the middles of four cells. */
  const between = (x: number, y: number) => {
    const [column, row] = [Math.floor(x - 0.5), Math.floor(y - 0.5)]
    const [u, v] = [x - 0.5 - column, y - 0.5 - row]
    const upper = depth(column, row) * (1 - u) + depth(column + 1, row) * u
    return upper * (1 - v) + (depth(column, row + 1) * (1 - u) + depth(column + 1, row + 1) * u) * v
  }
  return { cells, unseen, see, depth, between }
}

test('no more than a wisp of mist lies over anything that has been seen', () => {
  const { cells, unseen, see, between } = world()
  see(20, 20, 5)
  see(26, 24, 4)
  see(0, 90, 6)
  see(60, 60, 0)
  see(61, 61, 0)
  unseen.turn(cells, 0)
  for (let y = 0; y < SIDE; y += 0.125) {
    for (let x = 0; x < SIDE; x += 0.125) {
      if (!(cells[16 * (Math.floor(y) * SIDE + Math.floor(x))]! & 8)) continue
      assert.ok(between(x, y) <= CLEAR, `${x}, ${y}: ${between(x, y)}`)
    }
  }
})

test('the mist opens from the known land into the new, within two seconds, and never jumps', () => {
  const { cells, unseen, see, depth } = world()
  // Across the edge of the map
  see(122, 40, 5)
  unseen.turn(cells, 0)
  assert.equal(unseen.look(0), true)
  assert.equal(unseen.look(0), false)
  assert.equal(depth(64, 100), DEEP - 1)
  assert.equal(depth(0, 40), 0)
  see(126, 40, 5)
  unseen.turn(cells, 0)
  const opened: number[] = []
  let before = unseen.depth.slice()
  for (let time = 0.02; time < 3; time += 0.02) {
    if (!unseen.look(0.02)) break
    unseen.depth.forEach((now, i) => assert.ok(Math.abs(now - before[i]!) < 0.13))
    before = unseen.depth.slice()
    if (time > APPEARS + 0.02) assert.ok(unseen.fresh.every(one => one === 0))
    for (const x of [0, 1, 2, 3]) if (depth(x, 40) < -0.7) opened[x] ??= time
  }
  assert.ok(opened[0]! < opened[1]! && opened[1]! < opened[2]! && opened[2]! < opened[3]!)
  assert.ok(opened[3]! > 0.8 && opened[3]! < 2, `${opened}`)
  // It rests again, and closes in the same way
  assert.equal(unseen.look(0.02), false)
  cells.fill(0)
  unseen.turn(cells, 0)
  assert.ok(unseen.look(0.02) && depth(126, 40) < 0)
})
