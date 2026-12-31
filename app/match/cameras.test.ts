import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Look } from '../parts.ts'
import { Cameras, CameraTeller } from './cameras.ts'

const REST: Look = { x: 100, y: 65_500, angle: 2040, zoom: 0, tilt: 0, view: 1 }
/** Turns that who watches is behind the player, and those of a picture. */
const [BEHIND, PICTURE] = [6, 0.2]

/** `late`: turns that each message of this time is late. They come in their order. */
function watch(
  lookAt: (turn: number) => Look,
  {
    from = 100,
    to = 160,
    late = () => 0,
    lost = () => false,
  }: { from?: number; to?: number; late?(turn: number): number; lost?(turn: number): boolean } = {}
) {
  const [teller, cameras] = [new CameraTeller(), new Cameras()]
  const messages: { at: number; bytes: Uint8Array }[] = []
  const seen: { turn: number; look: Look | undefined }[] = []
  let many = 0
  for (let now = from; now < to; now += PICTURE) {
    teller.look(now, lookAt(now), bytes => {
      many++
      const at = Math.max(now + late(now), messages.at(-1)?.at ?? 0)
      if (!lost(now)) messages.push({ at, bytes })
    })
    while (messages[0] && messages[0].at <= now) cameras.hear(2, messages.shift()!.bytes)
    seen.push({ turn: now - BEHIND, look: cameras.of(2, now - BEHIND) })
  }
  return { seen, many, cameras }
}
const way = (from: number, to: number, around: number) =>
  Math.abs(to - from - around * Math.round((to - from) / around))
/** The most that a picture was away from the player. */
function most(
  seen: ReturnType<typeof watch>['seen'],
  lookAt: (turn: number) => Look,
  from: number
) {
  const all = seen.filter(({ turn }) => turn >= from)
  return {
    place: Math.max(...all.map(({ turn, look }) => way(look!.x, lookAt(turn).x, 0x10000))),
    angle: Math.max(...all.map(({ turn, look }) => way(look!.angle, lookAt(turn).angle, 0x800))),
    zoom: Math.max(...all.map(({ turn, look }) => Math.abs(look!.zoom - lookAt(turn).zoom))),
    tilt: Math.max(...all.map(({ turn, look }) => Math.abs(look!.tilt - lookAt(turn).tilt))),
  }
}

test('a way over the edge of the map, of the compass and through all places of the zoom', () => {
  const lookAt = (turn: number): Look => ({
    ...REST,
    x: (65_000 + 400 * (turn - 100)) & 0xffff,
    angle: (2040 + 10 * (turn - 100)) % 2048,
    zoom: 0.5 + 1.5 * Math.sin(turn / 10),
    tilt: 20 * Math.sin(turn / 7),
  })
  const { seen, many } = watch(lookAt)
  // Nothing before his first message is known
  assert.equal(seen[0]!.look, undefined)
  const { place, angle, zoom, tilt } = most(seen, lookAt, 101)
  assert.ok(place < 2 && angle < 0.1 && zoom < 0.005 && tilt < 0.05, `${place} ${angle} ${zoom}`)
  // One in 3 turns, and that is 4 in a second
  assert.ok(many <= 20)
})

test('nothing is said of a camera that rests, but once for somebody who has just come', () => {
  const { many, seen, cameras } = watch(() => REST)
  assert.equal(many, 1)
  const { place, angle } = most(seen, () => REST, 101)
  assert.ok(place < 1 && angle < 0.1)
  // Long after it he still looks there, and nobody else is known
  assert.equal(cameras.of(2, 5000)!.view, 1)
  assert.equal(cameras.of(1, 5000), undefined)

  const teller = new CameraTeller()
  let said = 0
  const rest = (from: number) => {
    for (let turn = from; turn < from + 10; turn += PICTURE) teller.look(turn, REST, () => said++)
  }
  rest(0)
  rest(10)
  assert.equal(said, 1)
  teller.again()
  rest(20)
  assert.equal(said, 2)
  // The match stands: no time, no word
  for (let i = 0; i < 100; i++) teller.look(29.9, { ...REST, x: i * 100 }, () => said++)
  assert.equal(said, 2)
})

test('a rest and then a move: he does not begin to move before the player does', () => {
  const lookAt = (turn: number) => ({ ...REST, x: 1000 + 500 * Math.max(turn - 130, 0) })
  const { seen } = watch(lookAt)
  assert.ok(most(seen, lookAt, 101).place < 60)
  assert.ok(seen.every(({ turn, look }) => turn >= 129 || !look || look.x < 1001))
})

test('a jump is one here too, and is not a flight over the whole map', () => {
  const lookAt = (turn: number) => ({ ...REST, x: turn < 130.1 ? 1000 : 30_000 })
  const { seen } = watch(lookAt)
  const places = new Set(seen.slice(40).map(({ look }) => Math.round(look!.x)))
  assert.deepEqual([...places], [1000, 30_000])
  const at = seen.find(({ look }) => look && look.x > 2000)!.turn
  assert.ok(Math.abs(at - 130.1) < 0.8, `${at}`)
})

test('late messages: he stands, goes on faster without a jump, and is in time again', () => {
  const lookAt = (turn: number) => ({ ...REST, x: 1000 + 200 * (turn - 100) })
  const { seen } = watch(lookAt, { late: turn => (turn > 125 && turn < 131 ? 134 - turn : 0) })
  const steps = seen
    .slice(41)
    .map(({ look }, i) => (look!.x - seen[i + 40]!.look!.x) / (200 * PICTURE))
  assert.ok(Math.min(...steps) > -0.05 && Math.min(...steps) < 0.05, `${Math.min(...steps)}`)
  assert.ok(Math.max(...steps) > 2 && Math.max(...steps) < 3.1, `${Math.max(...steps)}`)
  assert.ok(most(seen, lookAt, 140).place < 2)
})

test('lost ones harm nothing, nor does a page that is loaded again or a message that is none', () => {
  const lookAt = (turn: number) => ({ ...REST, x: 1000 + 200 * (turn - 100) })
  const { seen, cameras } = watch(lookAt, { lost: turn => turn > 120 && turn < 128 })
  assert.ok(most(seen, lookAt, 131).place < 2)
  const before = cameras.of(2, 150)
  cameras.hear(2, new Uint8Array(75))
  cameras.hear(7, new Uint8Array(76))
  assert.deepEqual(cameras.of(2, 150), before)
  // His match begins anew, or he comes back and is somewhere else in it
  const teller = new CameraTeller()
  for (let turn = 140; turn < 150; turn += PICTURE)
    teller.look(turn, { ...REST, x: 5 }, bytes => cameras.hear(2, bytes))
  assert.equal(Math.round(cameras.of(2, 148)!.x), 5)
  assert.ok(way(cameras.of(2, 138)!.x, lookAt(138).x, 0x10000) < 2)
})

test('at the beginning nobody is shown who would stand again and again', () => {
  const lookAt = (turn: number) => ({ ...REST, x: 1000 + 200 * turn })
  const [teller, cameras] = [new CameraTeller(), new Cameras()]
  const seen: number[] = []
  // Who watches falls behind only little by little
  for (let turn = 0; turn < 60; turn += PICTURE) {
    teller.look(turn, lookAt(turn), bytes => cameras.hear(0, bytes))
    const own = turn - Math.min(BEHIND, turn / 4)
    const look = cameras.of(0, own)
    if (look) seen.push(look.x - lookAt(own).x)
  }
  assert.ok(seen.length > 100 && seen.every(one => Math.abs(one) < 2), `${seen.length}`)
})
