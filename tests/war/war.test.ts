// The arena of whole matches: that it plays the same match each time, and that nothing is wrong over a bad line.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { skip } from '../match-play.ts'
import { MINUTE, replay } from './file.ts'
import { type Seat, sit } from './hand.ts'
import { find } from './judge.ts'
import { playLine } from './line.ts'
import { playTable } from './table.ts'
import { load } from './wall.ts'

const mind = find('champion')

test('a match on the table is the same again', { skip }, async () => {
  const play = async (minutes: number) => {
    const sides = [0, 1, 2, 3].map(async seat => {
      const champion = await load(mind, seat)
      return { name: champion.name, sit: (at: Seat) => sit(champion, at, 'top') }
    })
    return playTable({ map: 133, seed: 7, minutes, sides: await Promise.all(sides) })
  }
  const first = await play(1.2)
  assert.equal(first.turns, 1.2 * MINUTE)
  for (const did of first.hands) assert.ok(did!.deeds > 10, `only ${did!.deeds} deeds`)
  assert.deepEqual(await play(1.2), first)
  // In an engine of its own, and through the eyes of another player
  assert.equal(await replay(first, undefined, 2), first.sum)
})

test('a match over a bad line has no faults', { skip }, async () => {
  const result = await playLine({
    name: 'test',
    map: 84,
    seed: 3,
    minutes: 1.2,
    minds: [mind, find('defender')],
    body: 'top',
    delay: [40, 120, 75],
    jitter: 25,
    watchers: [30],
    troubles: [
      { at: 20, who: 0, what: 'cut' },
      { at: 50, who: 1, what: 'reload' },
    ],
  })
  assert.deepEqual(result.faults, [])
  assert.ok(result.turns > 800, `only ${result.turns} turns`)
  for (const { hands, orders } of result.felt) assert.ok(hands!.deeds > 5 && orders > 20)
})
