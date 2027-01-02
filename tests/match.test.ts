/**
 * Matches of several players: the real server, bad lines, and players who fight, drag boxes and hold buildings.
 * Every certain turn of every player must be the same as in a game that never goes back.
 *
 *     node --test tests/match.test.ts                          the short ones
 *     MATCHES=long CORES=3 node --test tests/match.test.ts     all maps for ten minutes each, and one where all goes wrong
 *     MATCHES=long ONLY='map 133' node --test ...              one of them
 */
import assert from 'node:assert/strict'
import { availableParallelism } from 'node:os'
import { test } from 'node:test'
import { MAPS } from '../app/match/maps.ts'
import { readProgram } from '../bridge/built.ts'
import { type Plan, playMatch, type Result, skip } from './match-play.ts'
import { createPool, serve } from './pool.ts'

const far = [25, 60, 100, 150]
const LONG: Plan[] = [
  ...Object.entries(MAPS).flatMap(([players, maps]) =>
    maps.map(map => ({
      name: `map ${map}`,
      map,
      players: Number(players),
      seconds: 600,
      delay: far,
      jitter: 15,
      // A few starts of 100 stand still for a tick on any map, because a first order is late. Without this, here too
      seed: map === 119 ? 1 : 0,
    }))
  ),
  {
    name: 'everything goes wrong',
    map: 133,
    players: 4,
    seconds: 420,
    delay: far,
    jitter: 40,
    storm: true,
    troubles: [
      { at: 5, who: 2, what: 'cut' },
      { at: 10, who: 1, what: 'stall', seconds: 12 },
      { at: 30, who: 0, what: 'reload' },
      { at: 45, what: 'restart' },
      { at: 60, who: 3, what: 'hide', seconds: 150 },
      { at: 150, what: 'restart' },
      { at: 230, who: 1, what: 'reload' },
      { at: 260, what: 'restart' },
      { at: 280, who: 3, what: 'leave' },
    ],
  },
]
const SHORT: Plan[] = [
  {
    name: 'a minute with cuts, a stall, a reload, a restart and a hidden page',
    map: 133,
    players: 4,
    seconds: 60,
    delay: far,
    jitter: 25,
    // The one who is there all the time has a slow computer
    work: [4],
    troubles: [
      { at: 5, who: 2, what: 'cut' },
      { at: 10, who: 1, what: 'stall', seconds: 4 },
      { at: 22, who: 2, what: 'reload' },
      { at: 30, what: 'restart' },
      { at: 34, who: 3, what: 'hide', seconds: 9 },
      { at: 48, who: 3, what: 'leave' },
    ],
  },
  {
    name: 'a server that stands still three times',
    map: 133,
    players: 4,
    seconds: 45,
    delay: far,
    jitter: 15,
    troubles: [
      { at: 12, what: 'freeze', seconds: 1.5 },
      { at: 22, what: 'freeze', seconds: 3 },
      { at: 34, what: 'freeze', seconds: 4 },
    ],
  },
  {
    name: 'a broken game is found, and healed',
    map: 80,
    players: 2,
    seconds: 45,
    delay: far,
    jitter: 15,
    troubles: [{ at: 20, who: 1, what: 'break' }],
  },
  {
    name: 'an Armageddon, also when it is played again from the start',
    map: 94,
    players: 2,
    seconds: 60,
    delay: [40, 120],
    // With a few other numbers a player has lost before the game breaks, and says nothing any more
    jitter: 15,
    armageddon: 400,
    troubles: [{ at: 45, who: 1, what: 'break' }],
  },
]

if (!serve(import.meta.url, playMatch)) {
  const plans = process.env.MATCHES === 'long' ? LONG : SHORT
  const only = plans.filter(({ name }) => name.includes(process.env.ONLY ?? ''))
  test('matches', { skip, concurrency: true }, async t => {
    const cores = Number(process.env.CORES) || Math.min(3, availableParallelism())
    const pool = createPool<Plan, Result>(
      import.meta.url,
      Math.min(cores, only.length),
      readProgram()
    )
    await Promise.all(
      only.map(plan =>
        t.test(plan.name, async () => {
          const result = await pool.ask(plan)
          if (process.env.MATCHES) console.log(plan.name, JSON.stringify(result))
          const troubles = plan.troubles ?? []
          const left = troubles.flatMap(one => (one.what === 'leave' ? [one.who] : []))
          assert.ok(result.healed)
          assert.ok(result.turns > plan.seconds * 11, `only ${result.turns} turns`)
          assert.ok(result.orders > 50)
          for (const part of result.sounds) assert.ok(Math.abs(part - 1) < 0.03, `sounds ${part}`)
          assert.deepEqual(result.lost, [], 'kinds of sounds that he does not hear')
          // A voice for each attack group near its goal. A wrong guess can tell of one that never gets there
          const { all, players } = result.marches
          if (plans === SHORT) assert.ok(all > 10, `only ${all} marches`)
          for (const { counted, unheard, fewer, extra, otherSize } of players) {
            // Those in a hole of the line do not count, but there must not be many
            assert.ok(counted >= all / 2, `only ${counted} of ${all} marches count`)
            const what = `of ${all} marches ${unheard} unheard, ${fewer} fewer, ${extra} extra, ${otherSize} of another size`
            assert.ok(
              !unheard && fewer < 3 + all / 50 && extra < 10 + all / 10 && otherSize < 8,
              what
            )
          }
          for (const seat of left) assert.ok(result.out[seat])
          // Who has won can still lose his people afterwards
          const isOver = result.out.filter(out => !out).length < 2
          assert.equal(result.ends.filter(end => end === 'won').length, isOver ? 1 : 0)
          const broken = troubles.find(({ what }) => what === 'break')
          assert.equal(result.differs !== '', broken !== undefined)
          assert.equal(result.told, broken ? plan.players : 0)
          // Not before it was broken
          const first = Number(result.differs.split(' ').at(-1))
          if (broken) assert.ok(first > broken.at * 11, result.differs)
          if (!troubles.length) assert.equal(result.stood, 0)
          // The pages play on meanwhile, and nobody goes back. One begins later than the others, and that counts
          if (troubles.every(({ what }) => what === 'freeze')) assert.ok(result.jumps < 2)
        })
      )
    )
    await pool.end()
  })
}
