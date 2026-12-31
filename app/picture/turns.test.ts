import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Animations, type Banks, STORE } from './banks.ts'
import { addTurns, turnOf, type TurnsFile } from './turns.ts'
import brave from './turns/brave.json' with { type: 'json' }

const zeros = (length: number) => new Uint16Array(length)

/** One picture, and one animation of 4 steps from sprite 0 on. Frame 10 * direction + step, 5 to 7 mirrored. */
function banks() {
  const start = [0, 1, 2, 3, 4, 3, 2, 1].map(direction => 4 * direction)
  const frames = [0, 1, 2, 3, 4].flatMap(direction =>
    [0, 1, 2, 3].map(step => 10 * direction + step)
  )
  const animations: Animations = {
    start: Uint32Array.from(start),
    mirrored: Uint16Array.from([0, 0, 0, 0, 0, 1, 1, 1]),
    frames: Uint16Array.from(frames),
    width: Uint8Array.from({ length: 44 }, (_, i) => i),
    height: Uint8Array.from({ length: 44 }, (_, i) => 100 + i),
    element: zeros(44),
    picture: new Int16Array(1),
    x: new Int16Array(1),
    y: new Int16Array(1),
    bits: zeros(1),
    following: zeros(1),
  }
  const names = ['width', 'height', 'left', 'top', 'storeHeight', 'storeWidth']
  const cuts = ['cutLeft', 'cutTop', 'cutWidth', 'cutHeight']
  const pictures = Object.fromEntries([...names, ...cuts].map(name => [name, zeros(1)]))
  const store = { image: { data: new Uint8Array(STORE * STORE * 2) } }
  return { pictures: [pictures], animations, store, turns: undefined } as unknown as Banks
}

/** Half `h` has the pictures 10 * h + step, which one tells by their place. */
const file = (late: number): TurnsFile => ({
  colours: { a: 216, b: 222, c: 140 },
  animations: {
    0: {
      late,
      halves: [0, 1, 2, 3].map(half => ({
        steps: [0, 1, 2, 3],
        frames: [0, 1, 2, 3].map(step => ({
          x: 10 * half + step,
          y: -3,
          shadow: half ? [-9, 1] : null,
          rows: ['.a', 'cb.'],
        })),
      })),
    },
  },
})

test('the 16 directions lie around those of the original', () => {
  for (let heading = -3000; heading < 3000; heading++) {
    const turn = turnOf(heading)
    const original = ((heading - 0x380) & 0x700) >> 8
    // An even one is within one of the original, an odd one half in one and half in the next
    const near = turn % 2 ? [turn >> 1, ((turn + 1) >> 1) & 7] : [turn >> 1]
    assert.ok(near.includes(original), `${heading}: ${turn} and ${original}`)
  }
  assert.deepEqual([0x400 - 65, 0x400 - 64, 0x400 + 63, 0x400 + 64].map(turnOf), [15, 0, 0, 1])
})

test('drawn directions stand between those of the original, and walk in step with them', () => {
  const made = banks()
  addTurns(file(2), made)
  const { animations, turns } = made
  const { start, frames, mirrored, picture, x, element, following } = animations
  const row = (turn: number) => {
    const from = start[turns!.first[0]! + turn]!
    return [...frames.subarray(from, from + 4)].map(frame => {
      if (frame < 44) return frame
      // Behind the shadow, if there is one, comes the body
      const first = element[frame]!
      return 100 + x[picture[first] === 22 ? following[first]! : first]!
    })
  }
  assert.equal(turns!.steps[0], 4)
  assert.deepEqual(
    Array.from({ length: 16 }, (_, turn) => row(turn)),
    [
      [0, 1, 2, 3],
      [102, 103, 100, 101],
      [12, 13, 10, 11],
      [112, 113, 110, 111],
      [22, 23, 20, 21],
      [122, 123, 120, 121],
      [32, 33, 30, 31],
      [132, 133, 130, 131],
      [40, 41, 42, 43],
      [130, 131, 132, 133],
      [30, 31, 32, 33],
      [120, 121, 122, 123],
      [20, 21, 22, 23],
      [110, 111, 112, 113],
      [10, 11, 12, 13],
      [100, 101, 102, 103],
    ]
  )
  const first = turns!.first[0]!
  assert.deepEqual(
    [...mirrored.subarray(first, first + 16)],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1]
  )
})

test('a frame has a shadow, a body and the cloth of the other tribes', () => {
  const made = banks()
  addTurns(file(0), made)
  const { animations, turns, store } = made
  const { picture, bits, following, element, width, height, frames, start } = animations
  const pictures = made.pictures[0]!
  const texels = store.image.data as Uint8Array
  const rows = (number: number) =>
    [0, 1].map(y =>
      [0, 1].map(x => {
        const at = 2 * ((pictures.top[number]! + y) * STORE + pictures.left[number]! + x)
        return texels[at + 1] ? texels[at] : 0
      })
    )
  const frame = frames[start[turns!.first[0]! + 3]!]!
  // The box is that of a direction beside it
  assert.deepEqual([width[frame], height[frame]], [20, 120])
  const chain: number[] = []
  for (let one = element[frame]!; one; one = following[one]!) chain.push(one)
  assert.deepEqual(
    chain.map(one => bits[one]),
    [0x204, 0, 0x210, 0x410, 0x610]
  )
  assert.equal(picture[chain[0]!], 22)
  assert.deepEqual(
    chain.slice(1).map(one => rows(picture[one]!)),
    [
      [
        [0, 216],
        [140, 222],
      ],
      [
        [0, 241],
        [0, 246],
      ],
      [
        [0, 168],
        [0, 238],
      ],
      [
        [0, 225],
        [0, 230],
      ],
    ]
  )
})

test('the drawings of the Brave are whole', () => {
  for (const [name, { late, halves }] of Object.entries(brave.animations)) {
    assert.equal(halves.length, 4, name)
    for (const { steps, frames } of halves) {
      assert.equal(steps.length, halves[0]!.steps.length, name)
      assert.ok(late >= 0 && late < steps.length, name)
      // Every step has a frame, and every frame a step
      assert.deepEqual(
        [...new Set(steps)].toSorted((a, b) => a - b),
        [...frames.keys()],
        name
      )
      const letters = new Set(frames.flatMap(({ rows }) => [...rows.join('')]))
      for (const letter of letters) assert.ok(letter === '.' || letter in brave.colours, letter)
    }
  }
})
