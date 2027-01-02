// In a match each object has random numbers of its own in each turn. So an order of another player that comes late
// changes those whom it is about, and all others stay as they were seen.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { skip } from './match-play.ts'
import { BRAVE, PERSON, play, table } from './match-table.ts'

/** Commands: choose only this one, one more, and send. The first walks to a place. */
const [PICK, PICK_MORE, SEND, WALK] = [0x7b, 0x2a, 0x57, 3]
const WARRIOR = 3
/** In this turn so many people of each kind and tribe come, some to fight and the others to walk around. */
const [BEGINS, GROUP] = [12, 20]
/** The order comes so many turns after its own: as many as a page is ahead at a ping of 275 ms. */
const LATE = 6
/** Each of them draws random numbers. */
const STEPS = ['step_marching_formation', 'step_person', 'step_fight'] as const
/** Somebody whom he meets. */
const FEW = 2

test('a late order changes only whom it is about', { skip }, async t => {
  const one = await table(t)
  const { game, match, create, other, server, turn } = one
  const mod = game.mod('people')
  t.after(() => mod.remove())
  // In each of the games that the match plays
  mod.hook('process_tribes', {
    before() {
      if (game.state.order_turn - 1 !== BEGINS) return
      for (let i = 0; i < GROUP; i++)
        for (const seat of [0, 1])
          for (const [model, down] of [
            [BRAVE, 3000],
            [WARRIOR, -3000],
          ] as const)
            // All of them where tribe 0 has begun
            create(PERSON, model, 0, (i % 5) * 300, down + Math.floor(i / 5) * 300).tribe = seat
    },
  })
  play(one, 30)
  // Some of both walk for so long that they march in groups
  for (const seat of [0, 1]) {
    const { start_x, start_y } = game.tribe(1 - seat)
    const far = ((start_x >> 8) & 0xfe) | (start_y & 0xfe00)
    const group = one.braves(seat).slice(0, 8)
    const at = match.turn + 1
    server(
      match.closed,
      ...group.map(({ id }, i) => other(at, seat, i ? PICK_MORE : PICK, 0, id)),
      other(at, seat, SEND, WALK, far)
    )
  }
  play(one, 50)
  server(match.turn)
  turn()
  const first = match.turn
  for (let i = 1; i < LATE; i++) turn()

  const people = () => {
    const all = new Map<number, string>()
    game.each(({ id, x, y, angle, sprite, state }) => {
      all.set(id, [x, y, angle, sprite, state].join())
    }, PERSON)
    return all
  }
  const seen = people()
  assert.ok(seen.size > 3 * GROUP, `only ${seen.size} people`)
  const { id } = one.braves(1).at(-1)!
  const count = () =>
    [...people()].filter(([who, was]) => seen.get(who) !== was && who !== id).length

  // Whatever one of them draws, the next one begins with the same number
  let more = 0
  const began = new Map<string, number[]>()
  for (const name of STEPS) {
    mod.hook(name, {
      before: () => void began.get(name)!.push(game.state.random),
      after: () => void (game.state.random ^= more),
    })
  }
  const numbers = (draws: number) => {
    more = draws
    for (const name of STEPS) began.set(name, [])
    one.goBack()
    return structuredClone(began)
  }
  const usual = numbers(0)
  for (const [name, all] of usual) assert.ok(new Set(all).size > LATE, `${all.length} ${name}`)
  assert.deepEqual(numbers(0x5555), usual)
  assert.equal(count(), 0, `${count()} of ${seen.size} people are different after other draws`)
  more = 0

  // And the order itself
  const { start_x, start_y } = game.tribe(1)
  const to = ((start_x >> 8) & 0xfe) | (start_y & 0xfe00)
  const was = people().get(id)
  server(first - 1, other(first, 1, PICK, 0, id), other(first, 1, SEND, WALK, to))
  match.work(1000, true)
  assert.notEqual(people().get(id), was, 'he goes')
  assert.ok(count() <= FEW, `${count()} of ${seen.size} others are different after his order`)
})
