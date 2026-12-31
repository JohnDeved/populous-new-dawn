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

/** Half `h` has the pictures 10 * h + step, which one tells by their place. `b` and `B` are one blue. */
const file = (late: number): TurnsFile => ({
  colours: { a: 216, b: 220, B: 220, c: 140 },
  cloth: { a: [241, 168, 225], b: [244, 236, 228], B: [245, 238, 229] },
  animations: {
    0: { late, between: [0, 1, 2, 3].map(half => [0, 1, 2, 3].map(step => 4 * half + step)) },
  },
  frames: Array.from({ length: 16 }, (_, i) => ({
    x: 10 * (i >> 2) + (i & 3),
    y: -3,
    shadow: i < 4 ? null : [-9, 1],
    rows: ['ba', 'cB'],
  })),
})

/** Just before and behind each end of the first direction, which is so wide to each side. */
const beside = (directions: number, half: number) =>
  [0x400 - half - 1, 0x400 - half, 0x400 + half - 1, 0x400 + half].map(heading =>
    turnOf(heading, directions)
  )

test('new directions lie around those of the original', () => {
  for (const directions of [8, 16, 32]) {
    const each = directions / 8
    for (let heading = -3000; heading < 3000; heading++) {
      const turn = turnOf(heading, directions)
      const original = ((heading - 0x380) & 0x700) >> 8
      // One of the original's is within it, a new one can also be in the next
      const near = [Math.trunc(turn / each), Math.trunc((turn + each - 1) / each) & 7]
      assert.ok(near.includes(original), `${heading}: ${turn} of ${directions} and ${original}`)
    }
  }
  assert.deepEqual(beside(16, 64), [15, 0, 0, 1])
  assert.deepEqual(beside(32, 32), [31, 0, 0, 1])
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

test('with 12 new directions there are 32', () => {
  const made = banks()
  const { animations, ...rest } = file(2)
  const between = Array.from({ length: 12 }, (_, i) =>
    [0, 1, 2, 3].map(step => (4 * i + step) % 16)
  )
  addTurns({ ...rest, animations: { 0: { ...animations[0]!, between } } }, made)
  const { start, frames, mirrored, element, following, x, picture } = made.animations
  const first = made.turns!.first[0]!
  assert.equal(made.turns!.directions[0], 32)
  const step0 = (turn: number) => {
    const frame = frames[start[first + turn]!]!
    if (frame < 44) return frame
    const body = element[frame]!
    return 100 + x[picture[body] === 22 ? following[body]! : body]!
  }
  // To the right two steps later, and the other side is the same from behind
  assert.deepEqual([0, 1, 2, 3, 4, 8, 12, 16].map(step0), [0, 102, 112, 122, 12, 22, 32, 40])
  assert.deepEqual([31, 30, 29, 28, 24].map(step0), [100, 110, 120, 10, 20])
  assert.deepEqual(
    [...mirrored.subarray(first, first + 32)],
    Array.from({ length: 32 }, (_, turn) => Number(turn > 16))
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
        [220, 216],
        [140, 220],
      ],
      [
        [244, 241],
        [0, 245],
      ],
      [
        [236, 168],
        [0, 238],
      ],
      [
        [228, 225],
        [0, 229],
      ],
    ]
  )
})

test('the drawings of the Brave are whole', () => {
  const { animations, frames, colours, cloth } = brave
  const used = new Set<number>()
  for (const [name, { late, between }] of Object.entries(animations)) {
    assert.ok([4, 12].includes(between.length), name)
    for (const steps of between) {
      assert.equal(steps.length, between[0]!.length, name)
      assert.ok(late >= 0 && late < steps.length, name)
      for (const number of steps) used.add(number)
    }
  }
  // Every step has a drawing, and every drawing a step
  assert.deepEqual(
    [...used].toSorted((a, b) => a - b),
    [...frames.keys()]
  )
  const blue = (letter: string) => {
    const colour = colours[letter as keyof typeof colours]
    return colour >= 216 && colour <= 222
  }
  for (const letter of new Set(frames.flatMap(({ rows }) => [...rows.join('')]))) {
    assert.ok(letter === '.' || letter in colours, letter)
    assert.equal(letter in cloth, blue(letter), letter)
  }
})
