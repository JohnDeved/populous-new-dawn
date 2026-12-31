// What a match tells the sound. Turns are played again and again there, and a player must hear what a game on one
// computer tells him: each sound once, soon, and none that never was.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import { Heard } from '../bridge/match-heard.ts'
import type { Match } from '../bridge/match.ts'
import { again, booted, type Plan, playMatch, skip, stage } from './match-play.ts'
import { play, record, table, type Table } from './match-table.ts'

/** Commands: choose only this one, stop and go on. */
const [CHOOSE, PAUSE] = [0x2a, 0x1d]
/** Cues: a single Brave answers, and some that nothing else plays here. */
const [ANSWERS, ONE, OTHER] = [0x58, 0xd9, 0xda]
/** Voices for an attack group near its goal. */
const [MARCHES, LARGE_MARCH] = [0x2d, 0x30]

/** The cues that the page is told from now on. */
function hears(game: Game): number[] {
  const all: number[] = []
  game.events.on('play_sound', (_, cue) => all.push(cue))
  return all
}
/** Something happens at the start of each turn that a match plays, in whichever game. */
function inTurns({ game, match }: Table, does: (plays: Match['plays'], turn: number) => void) {
  const mod = game.mod('test')
  mod.hook('process_tribes', { before: () => does(match['plays'], match['turnNow']) })
  return mod
}
const tell = ({ game }: Table, cue: number) =>
  game.events.tell('play_sound', game.tribe(0).shaman, cue, 0)
const at = (id: number, x = 0) => ({ id, x, y: 0 })

test('what a turn makes is the same with another number, and only near its place', () => {
  const heard = new Heard()
  const [guess, better] = [{}, {}]
  assert.ok(heard.isNew('a shot', 100, guess, at(1500)))
  assert.ok(!heard.isNew('a shot', 101, better, at(1600, 0xfd00)))
  assert.ok(!heard.isNew('a shot', 101, undefined, at(1700, 0x300)))
  assert.ok(heard.isNew('a shot', 101, undefined, at(1700, 0x300)))
  assert.ok(heard.isNew('a shot', 102, guess, at(1500)))
  assert.ok(heard.isNew('a shot', 102, better, at(1600, 0x900)))
  // Only the number says that somebody far away is the same
  assert.ok(!heard.isNew('a shot', 102, undefined, at(1500, 0x4000)))
})

test('what sounds in every turn does not take the time of the next turn', () => {
  const heard = new Heard()
  const guess = {}
  for (let turn = 100; turn < 120; turn++)
    assert.ok(heard.isNew('a fire', turn, guess, at(turn < 103 ? 1500 : 1600)))
  // It had another number in the first turns
  for (let turn = 100; turn < 120; turn++)
    assert.ok(!heard.isNew('a fire', turn, undefined, at(1600)))
})

test('whom he chooses answers at once, and once', { skip }, async t => {
  const it = await table(t)
  const { game, match, order, orders, server, turn } = it
  play(it, 60)
  // The way is longer than the match knew, so the order has to wait
  match.trip = 500
  const cues = hears(game)
  const { id } = it.braves()[0]!
  turn(() => order(CHOOSE, 0, id))
  const count = () => cues.filter(cue => cue === ANSWERS).length
  assert.equal(count(), 1)
  const packet = orders().at(-1)!
  const own = new DataView(packet.buffer).getUint32(0, true)
  assert.ok(own > match.turn + 1, 'it does not wait')
  for (let i = 0; i < 20; i++) {
    turn()
    if (match.turn > own + 2) server(match.turn - 2, record(own, 0, packet))
    if (i % 5 === 0) it.goBack()
  }
  assert.ok(match.certainTurn > own)
  assert.equal(count(), 1)
})

test('a better guess that never comes on the screen says nothing', { skip }, async t => {
  const it = await table(t)
  const { game, match } = it
  play(it, 20)
  const cues = hears(game)
  let cue = ONE
  const mod = inTurns(it, plays => plays === 'redone' && tell(it, cue))
  const worksOn = (now: boolean) => {
    const from = cues.length
    match.work(1000, now)
    return cues.slice(from)
  }
  match['shown'].wrong = true
  assert.deepEqual(worksOn(false), [])
  match['redone']!.wrong = true
  cue = OTHER
  const heard = worksOn(true)
  assert.ok(heard.length > 0)
  assert.ok(heard.every(one => one === OTHER))
  mod.remove()
})

test(
  'after a hole only the last second is heard, and nothing from a hidden page',
  { skip },
  async t => {
    const it = await table(t)
    const { game, match, server, turn } = it
    play(it, 20)
    const before = match.certainTurn
    for (let i = 0; i < 17; i++) turn()
    const cues = hears(game)
    const mod = inTurns(it, plays => plays === 'certain' && tell(it, ONE))
    server(match.turn)
    match.work(1000)
    assert.equal(match.certainTurn, match.turn)
    assert.ok(match.certainTurn - before > 16)
    assert.equal(cues.filter(cue => cue === ONE).length, 13)
    // The page is hidden: the certain game goes on, and the picture stands still
    cues.length = 0
    server(match.turn + 40)
    match.work(1000)
    assert.equal(match.certainTurn, match.turn + 40)
    assert.ok(!cues.includes(ONE))
    mod.remove()
  }
)

test('the sound goes on when a pause was lost, and when the match ends', { skip }, async t => {
  for (const ends of [false, true]) {
    const it = await table(t)
    const { game, match, order, turn, wait } = it
    play(it, 20)
    const said: string[] = []
    game.events.on('pause_sounds', () => said.push('rests'))
    game.events.on('resume_sounds', () => said.push('goes on'))
    turn()
    turn(() => order(PAUSE, 0, 0))
    assert.deepEqual(said, ['rests'])
    it.goBack()
    assert.deepEqual(said, ['rests'])
    if (ends) match.end()
    else {
      wait(5000)
      match.work(1000, true)
    }
    assert.deepEqual(said, ['rests', 'goes on'])
    match.end()
  }
})

/** How often each cue comes from somebody or something in the turns. The ticks tell of attack groups. */
function countOf(game: Game, match: Match): Map<number, number> {
  const all = new Map<number, number>()
  game.events.on('play_sound', (object, cue) => {
    const isCounted = match['plays'] || (cue >= MARCHES && cue <= LARGE_MARCH)
    if (object && isCounted) all.set(cue, (all.get(cue) ?? 0) + 1)
  })
  return all
}

test('over a bad line a battle sounds as it does without one', { skip }, async () => {
  const plan: Plan = {
    name: 'sounds',
    map: 84,
    players: 2,
    seconds: 60,
    delay: [150, 75],
    jitter: 10,
    people: 40,
  }
  const pages: { match: Match; heard: Map<number, number> }[] = []
  await playMatch(plan, match => {
    pages.push({ match, heard: countOf(match['game'], match) })
  })
  for (const { match, heard } of pages) {
    const game = await booted(plan.map)
    const orders = [...match.orders].flatMap(([turn, all]) =>
      all.map(({ seat, packet }) => [turn, seat, ...packet])
    )
    let plain!: Map<number, number>
    again(game, { plan: match.plan, turns: match.certainTurn, orders } as never, one => {
      stage(game, plan)
      plain = countOf(game, one)
      const next = one['playCertain'].bind(one)
      one['playCertain'] = () => {
        // Each turn is on its screen
        one.closed = one['shown'].turn = one.certainTurn + 1
        next()
      }
    })
    let [all, more, less] = [0, 0, 0]
    for (const [cue, times] of plain) {
      const wrong = (heard.get(cue) ?? 0) - times
      all += times
      more += Math.max(0, wrong)
      less += Math.max(0, -wrong)
    }
    const what = `${all} sounds, ${more} more and ${less} fewer`
    // A guess can tell what never happens, and that stays heard
    assert.ok(all > 1000 && more < all / 150 && less < all / 500, what)
  }
})
