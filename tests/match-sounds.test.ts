// What a match tells the sound. Turns are played again and again there, and a player must hear what a game on one
// computer tells him: each sound once, soon, and none that never was.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Output, Voices } from '../app/sound/voices.ts'
import type { Game } from '../bridge/game.ts'
import { Heard } from '../bridge/match-heard.ts'
import { Match } from '../bridge/match.ts'
import { NEAR_GROUND } from '../bridge/situation.ts'
import { again, booted, type Plan, playMatch, skip, stage } from './match-play.ts'
import { play, record, table, type Table, TURN } from './match-table.ts'

/** Commands: choose only this one, stop and go on. */
const [CHOOSE, PAUSE] = [0x2a, 0x1d]
/** Cues: a single Brave answers, and some that nothing else plays here. */
const [ANSWERS, ONE, OTHER] = [0x58, 0xd9, 0xda]
/** Voices for an attack group near its goal. */
const [MARCHES, LARGE_MARCH] = [0x2d, 0x30]
/** A prayer sounds until the bow is over. That animation moves with the picture, and the plain game here has none. */
const PRAYS = 0x52

/** The cues that the page is told from now on. */
function hears(game: Game): number[] {
  const all: number[] = []
  game.events.on('play_sound', (_, cue) => all.push(cue))
  return all
}
/** The voices of the page. They tell which cues really begin, wherever the listener stands. */
function voicesOf(game: Game) {
  const begun: number[] = []
  const output: Output = {
    now: 0,
    ready: true,
    start: ({ cue }) => begun.push(cue) > 0,
    move() {},
    fade() {},
    stop() {},
    finish() {},
    pause() {},
    resume() {},
  }
  const voices = new Voices(
    game,
    output,
    () => 1,
    () => 0
  )
  voices['distance'] = () => 0
  game.mod('test').on('play_sound', (object, cue, flags) => void voices.play(cue, object, flags))
  Object.assign(game.globals, { sound_on: 1, draw_mode: NEAR_GROUND, world_view_step: 0 })
  return { voices, begun }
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

test('a sound begins, though the picture has nobody there any more', { skip }, async t => {
  // A better guess tells it, or the certain game when the picture comes without him. He dies some turns later
  for (const teller of ['redone', 'certain'] as const)
    for (const turns of [2, 0]) {
      const it = await table(t)
      const { game, match, server, turn } = it
      play(it, 60)
      const [he, other] = it.braves()
      const { address, x } = he!
      for (let i = 0; i < 6; i++) turn()
      const { voices, begun } = voicesOf(game)
      const places: number[] = []
      game.mod('test').on('play_sound', (_, cue) => void (cue === ONE && places.push(he!.x)))
      const from = match.certainTurn + 1
      const mod = inTurns(it, (plays, now) => {
        if (plays === teller && now === from) {
          game.events.tell('play_sound', address, ONE, 0)
          game.events.tell('play_sound', other!.address, OTHER, 0)
        }
        if (now !== from + turns) return
        game.engine.call('delete_object', address)
        // As something new in his place
        he!.x = x + 5000
      })
      if (teller === 'certain') server(from + 2)
      match['shown'].wrong = true
      match.work(1000, true)
      assert.equal(he!.class, 0)
      assert.deepEqual(places, [x])
      assert.equal(he!.x, (x + 5000) & 0xffff)
      voices.update()
      // Who is gone in the same turn is silent, as in a game on one computer
      assert.deepEqual(begun.toSorted(), turns ? [ONE, OTHER] : [OTHER])
      mod.remove()
      match.end()
    }
})

test('two attack groups side by side have a voice each', { skip }, async t => {
  const it = await table(t)
  const { game, match } = it
  play(it, 20)
  const [one, other] = it.braves()
  Object.assign(other!, { x: one!.x, y: one!.y })
  const cues = hears(game)
  const mod = game.mod('test')
  const from = match.turn - 1
  const told = new Set<object | undefined>()
  mod.hook('announce_combat_marches', {
    before() {
      const redone = match['redone']
      // Each guess once, and not in each tick
      if (match['plays'] !== 'redone' || match['turnNow'] !== from || told.has(redone)) return
      // The first one has only one of them
      const [who, cue] = told.size ? ([other, LARGE_MARCH] as const) : ([one, MARCHES] as const)
      told.add(redone)
      game.events.tell('play_sound', who!.address, cue, 0)
    },
  })
  for (let i = 0; i < 2; i++) it.goBack()
  assert.equal(told.size, 2)
  assert.deepEqual(cues, [MARCHES, LARGE_MARCH])
  mod.remove()
})

test(
  'after a hole only the last second is heard, and nothing from a hidden page',
  { skip },
  async t => {
    // After the longer one the picture has to jump, and stands still until the certain game is there
    for (const hole of [17, 74]) {
      const it = await table(t)
      const { game, match, server, turn, wait } = it
      play(it, 20)
      const before = match.certainTurn
      for (let i = 0; i < hole; i++) turn()
      const cues = hears(game)
      const mod = inTurns(it, plays => plays === 'certain' && tell(it, ONE))
      const from = match.turn
      const closed = Math.max(from, before + hole)
      server(closed)
      while (match.certainTurn < closed) match.work(0)
      assert.equal(match.turn, from)
      const heard = cues.filter(cue => cue === ONE).length
      assert.ok(heard > 8 && heard < 14, `${heard} after ${hole} turns`)
      turn()
      // The page is hidden: the certain game goes on, and the picture stands still
      cues.length = 0
      wait(3000)
      server(match.turn + 36)
      match.work(1000)
      assert.equal(match.certainTurn, match.turn + 36)
      assert.ok(!cues.includes(ONE))
      mod.remove()
      match.end()
    }
  }
)

test('who watches hears each turn that he sees, also far behind the server', { skip }, async t => {
  const it = await table(t)
  const { game } = it
  it.match.end()
  let now = 1000
  const match = new Match(game, { map: 80, seat: -1 }, { send() {}, now: () => now })
  t.after(() => match.end())
  match.slice = Infinity
  const mod = inTurns({ ...it, match }, plays => plays === 'shown' && tell(it, ONE))
  const cues = hears(game)
  let closed = 0
  const behind: number[] = []
  // The line has a hole of a second and a half
  for (let i = 0; i < 80; i++) {
    now += TURN
    closed++
    if (i < 40 || i >= 58) match.hear(new Uint8Array(Uint32Array.of(closed).buffer))
    cues.length = 0
    const { turn } = match
    game.tick({ turn: true })
    const heard = cues.filter(cue => cue === ONE).length
    assert.equal(heard, match.turn - turn, `turn ${match.turn}`)
    behind.push(match.behind)
  }
  assert.ok(match.turn > 40 && Math.max(...behind) > 16)
  mod.remove()
})

test(
  'on a slow line the orders of the others are heard, though they come late',
  { skip },
  async t => {
    const it = await table(t)
    const { game, match, server, turn } = it
    play(it, 20)
    match.trip = 1000
    for (let i = 0; i < 15; i++) turn()
    const cues = hears(game)
    const from = match.certainTurn + 1
    const mod = inTurns(it, (plays, now) => plays === 'certain' && now === from && tell(it, ONE))
    server(from)
    match.work(1000)
    assert.ok(match.turn - from > 12 && match.turn - from < 18)
    assert.deepEqual(cues, [ONE])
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
    if (object && isCounted && cue !== PRAYS) all.set(cue, (all.get(cue) ?? 0) + 1)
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
    // However busy this computer is
    match.slice = Infinity
    pages.push({ match, heard: countOf(match['game'], match) })
  })
  let [all, more, less] = [0, 0, 0]
  for (const { match, heard } of pages) {
    const game = await booted(plan.map)
    const orders = [...match.orders].flatMap(([turn, given]) =>
      given.map(({ seat, packet }) => [turn, seat, ...packet])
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
    for (const [cue, times] of plain) {
      const wrong = (heard.get(cue) ?? 0) - times
      all += times
      more += Math.max(0, wrong)
      less += Math.max(0, -wrong)
    }
  }
  const what = `${all} sounds, ${more} more and ${less} fewer`
  // A guess can tell what never happens, and that stays heard
  assert.ok(all > 2000 && more < all / 150 && less < all / 500, what)
})
