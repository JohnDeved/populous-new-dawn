/**
 * What a duel over a line has to be like (bridge/README.md): orders in time, nobody dead who then lives, no jumps.
 * And whether the simulator is right: each count finds its case, a game without any way shows nothing wrong, and
 * the same seed gives the same duels.
 *
 *     MATCHES=long node --test tests/duel.test.ts     two more that take their time
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BLAST,
  CASTS,
  castsOf,
  count,
  type Counts,
  DIES,
  DROWNS,
  type Given,
  hitsOf,
  isDead,
  LIGHTNING,
  type Look,
  looksDead,
  type Man,
  nothing,
  part,
  type Place,
  type Spell,
  STRUCK,
  TURN,
  type View,
} from './duel-count.ts'
import { Copy } from '../bridge/copy.ts'
import type { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import { leftOf } from '../bridge/match-glide.ts'
import { Chooser } from './duel-hands.ts'
import { type DuelPlan, playDuels, skip } from './duel-play.ts'
import { dice } from './match-bot.ts'
import { booted } from './match-play.ts'

/** The sound of the own Shaman when she casts. */
const OWN_CAST = 0x76
/** Class of a boat, and class and model of a Swamp that is cast. */
const [VEHICLE, SPELL, SWAMP] = [4, 11, 11]
/** Class of people and model of a Shaman, and class of effects. */
const [PERSON, SHAMAN, EFFECT] = [1, 7, 7]
/** Bits of a person: nothing takes him out of his state, and he is a ghost. */
const [STAYS, GHOST] = [0x100000, 0x800]
/** State of somebody who dies in a Swamp, and `substate` of a Shaman who stands still after Lightning. */
const [SINKS, STANDS] = [0x1b, 0x80]
const isLong = process.env.MATCHES === 'long'

/**
 * Two Shamans, 40 turns. Tribe 1 casts a Blast in turn 10, which hits tribe 0 in turn 19. `changes` says what is
 * different, in the pictures or in truth.
 */
type Change = (look: Look, turn: number) => void
const [CAST_AT, HIT_AT] = [10, 19]
function duel(...changes: Change[]): Map<number, Look> {
  const looks = new Map<number, Look>()
  for (let turn = 1; turn <= 40; turn++) {
    const flies = turn >= HIT_AT && turn < HIT_AT + 14
    const stands = {
      there: true,
      height: 128,
      pushX: 0,
      pushY: 0,
      state: 19,
      life: 1900,
      air: false,
    }
    const victim: Man = {
      ...stands,
      seat: 0,
      x: 1000 + Math.max(0, turn - HIT_AT + 1) * 200,
      y: 1000,
      life: turn >= HIT_AT ? 1700 : 1900,
      ...(flies && { air: true, pushX: 200 }),
    }
    const caster: Man = { ...stands, seat: 1, x: 3000, y: 1000 }
    if (turn >= CAST_AT && turn < CAST_AT + 9) caster.state = CASTS
    const look = {
      turn,
      time: turn * TURN,
      round: 1,
      over: false,
      men: [victim, caster],
      spells: [],
    }
    if (turn >= CAST_AT && turn < CAST_AT + 8) spell(look, 'cast', caster)
    if (turn >= CAST_AT + 8 && turn < CAST_AT + 11) spell(look, 'wave', { x: 1000, y: 1000 })
    for (const change of changes) change(look, turn)
    looks.set(turn, look)
  }
  return looks
}
const spell = (look: Look, kind: Spell['part'], at: Place, seat = 1, which = BLAST) =>
  void look.spells.push({ id: 500 + seat, seat, spell: which, part: kind, at })
const later = (looks: Map<number, Look>): Map<number, Look> =>
  new Map([...looks].map(([turn, look]) => [turn, { ...look, time: look.time + 100 }]))
function counted(
  seat: number,
  shown: Map<number, Look>,
  truth: Map<number, Look> = duel(),
  given: Given[] = []
): Counts {
  const teams = [0, 1]
  const jumps: View['jumps'] = []
  return count({
    seat,
    teams,
    shown: [...shown.values()],
    truth: later(truth),
    given,
    jumps,
    heard: [],
    holes: [],
  }).counts
}
/** What is wrong, without the times. */
const wrong = (counts: Counts): Partial<Counts> => {
  const { takenBack, otherWay, hitLate, unseen, sudden, cancelled, moved, revived, softened } =
    counts
  return { takenBack, otherWay, hitLate, unseen, sudden, cancelled, moved, revived, softened }
}
const fine = wrong(nothing())
/** Nothing has happened to her. */
const unharmed: Change = ({ men }) =>
  void Object.assign(men[0]!, { x: 1000, life: 1900, air: false, pushX: 0 })
const noCast: Change = look => {
  look.spells = []
  look.men[1]!.state = 19
}

const dies: Change = ({ men }, turn) => void (turn >= 25 && turn < 28 && (men[0]!.state = DIES))
const early: Change = ({ men }, turn) => void (turn === 24 && (men[0]!.state = DIES))
const isStruck: Change = ({ men }, turn) => void (turn === 30 && (men[0]!.state = STRUCK))
const turned: Change = ({ men: [she] }) => {
  if (she!.air) Object.assign(she!, { pushX: 0, pushY: 200 })
}
const lands: Change = ({ men }, turn) =>
  void (turn >= 33 && turn < 36 && Object.assign(men[0]!, { life: 1000 }))

test('a picture that is true has nothing wrong', () => {
  for (const seat of [0, 1]) assert.deepEqual(wrong(counted(seat, duel())), fine)
  const { struck, enemy, warned } = counted(0, duel())
  assert.deepEqual([struck, enemy, warned.map(Math.round)], [1, 1, [750]])
})

test('1: shown dead, and then alive', () => {
  assert.deepEqual(wrong(counted(1, duel(dies))), { ...fine, revived: 1 })
  assert.equal(counted(0, duel(dies)).revivedSelf, 1)
  // She really dies: then it is no mistake
  assert.deepEqual(wrong(counted(1, duel(dies), duel(dies))), fine)
  assert.deepEqual(wrong(counted(1, duel(dies, early), duel(dies))), fine)
  assert.equal(counted(1, duel(isStruck)).revived, 1)
})

test('2: his hit is shown and taken back, flies another way, or comes too late', () => {
  assert.deepEqual(wrong(counted(1, duel(), duel(unharmed))), { ...fine, takenBack: 1 })
  assert.deepEqual(wrong(counted(1, duel(turned))), { ...fine, otherWay: 1 })
  const late: Change = (look, turn) => void (turn === HIT_AT && unharmed(look, turn))
  assert.deepEqual(wrong(counted(1, duel(late))), { ...fine, hitLate: 1 })
})

test('2: only the first picture of the flight goes another way', () => {
  const first: Change = (look, turn) => void (turn === HIT_AT && turned(look, turn))
  assert.deepEqual(wrong(counted(1, duel(first))), { ...fine, otherWay: 1 })
})

test('2: a hard landing is shown and taken back', () => {
  assert.deepEqual(wrong(counted(1, duel(lands))), { ...fine, softened: 1 })
  assert.equal(counted(0, duel(lands), duel(lands)).falls, 1)
})

test('Lightning at somebody who flies is a hit and no hard landing', () => {
  const strikes: Change = (look, turn) => {
    if (turn < 30) return
    Object.assign(look.men[0]!, { life: 0, state: STRUCK })
    if (turn < 33) spell(look, 'wave', look.men[0]!, 1, LIGHTNING)
  }
  const { struck, falls } = counted(0, duel(strikes), duel(strikes))
  assert.deepEqual([struck, falls], [2, 0])
})

test('3: he is hit, though his screen had shown her somewhere else', () => {
  const safe: Change = (look, turn) => {
    if (turn > HIT_AT + 1) return
    unharmed(look, turn)
    look.men[0]!.x = 1000 - 400
  }
  const counts = counted(0, duel(safe))
  assert.deepEqual(wrong(counts), { ...fine, unseen: 1 })
  // The truth has moved her by one step of the flight
  assert.deepEqual(counts.unseenFar, [600])
})

test('4: a hit without time to see the cast', () => {
  const sudden: Change = (look, turn) => void (turn < HIT_AT - 1 && noCast(look, turn))
  const counts = counted(0, duel(sudden))
  assert.deepEqual(wrong(counts), { ...fine, sudden: 1 })
  assert.deepEqual(counts.warned.map(Math.round), [83])
})

test('6 and 7: his cast is shown and never was, was moved, and how long it took', () => {
  const given: Given = { click: 10 * TURN - 50, spell: BLAST, shown: 10, got: 10 }
  assert.deepEqual(wrong(counted(1, duel(), duel(noCast, unharmed), [])), {
    ...fine,
    cancelled: 1,
    takenBack: 1,
  })
  assert.equal(counted(1, duel(), duel(), [{ ...given, shown: 9 }]).moved, 1)
  const { toCast, toHit, castSure, hitSure, moved } = counted(1, duel(), duel(), [given])
  assert.equal(moved, 0)
  // 50 ms until the turn, and 20 ms of the screen. The hit is 9 turns later, and all is certain 100 ms later
  assert.deepEqual(
    [toCast, toHit, castSure, hitSure].map(all => all.map(Math.round)),
    [[70], [820], [170], [920]]
  )
})

/** Cells of the flat field that are no land for the engine. */
function wetCells({ engine: { data }, state }: Game): string[] {
  const wet: string[] = []
  for (let y = 42; y < 86; y++)
    for (let x = 18; x < 62; x++)
      if (data.getUint8(state.cells + 16 * ((y << 7) | x) + 12) & 15) wet.push(`${x} ${y}`)
  return wet
}

/** Now and then a Swamp near one of the Shamans, the same in all games. */
function dropSwamps(game: Game): void {
  const { engine, state } = game
  game.mod('swamps').hook('process_tribes', {
    before() {
      const turn = state.order_turn - 1
      if (turn < 60 || turn % 40) return
      const random = dice(turn * 31 + 7)
      const { shaman } = game.tribe(random(2))
      if (!shaman) return
      const she = game.view('person', shaman)
      const [x, y] = [she.x, she.y].map(at => (at + random(3000) - 1500) & 0xffff) as [
        number,
        number,
      ]
      engine.borrow(8, at => {
        const place = [x, y, engine.call('calc_point_height', x, y)]
        place.forEach((value, i) => engine.data.setUint16(at + 2 * i, value, true))
        engine.call('create_object', SPELL, SWAMP, random(2), at)
      })
    },
  })
}

const plan: DuelPlan = {
  name: 'test',
  scene: 'water',
  mode: 'match',
  pings: [100, 100],
  skills: ['top'],
  seconds: 40,
  seed: 5,
}
test('real games', { skip }, async t => {
  await t.test('without any way nothing is wrong, and everything is equal', async () => {
    const result = await playDuels({ ...plan, mode: 'none', scene: 'army', seed: 4 })
    assert.ok(result.same > 900 && result.differ === 0)
    for (const counts of result.counts) {
      assert.ok(counts.casts > 5 && counts.struck > 5, 'they fight')
      assert.deepEqual({ ...wrong(counts), jumps: counts.jumps }, { ...fine, jumps: [] })
    }
  })
  await t.test(
    'nobody drowns on dry land, or casts while he flies',
    { skip: !isLong },
    async () => {
      const views: View[] = []
      await playDuels(
        { ...plan, scene: 'field', seconds: 120 },
        ({ seat, match }) => {
          const play = match['playCertain'].bind(match)
          match['playCertain'] = () => {
            play()
            if (!seat && match.certainTurn === 40) assert.deepEqual(wetCells(match['game']), [])
          }
        },
        seen => void views.push(...seen)
      )
      const truth = views[0]!.truth
      const looks = [...truth.values()]
      assert.ok(looks.every(({ men }) => men.every(({ state }) => state !== DROWNS)))
      let answers = 0
      const { hits } = hitsOf(looks, [0, 1])
      for (const { seat, given } of views)
        for (const { spell: which, shown, got } of given) {
          if (!which || shown !== got) continue
          // A cast that waits for the push can count one turn after it
          const { air, height } = truth.get(got - 2)!.men[seat]!
          assert.ok(!air || height === 128, `turn ${got}`)
          if (
            hits.some(({ victim, turn }) => victim === seat && (turn === got || turn === got - 1))
          )
            answers++
        }
      assert.ok(answers > 5, `only ${answers} casts around the push`)
    }
  )
  await t.test('with only closed turns the picture can be late, but not wrong', async () => {
    const lines = { jitter: 5, spikes: 0.02, holes: 6 }
    const result = await playDuels({ ...plan, ...lines, mode: 'lockstep', seconds: 60 })
    assert.equal(result.differ, 0)
    for (const counts of result.counts)
      assert.deepEqual({ ...wrong(counts), sudden: 0, hitLate: 0 }, fine)
  })
  await t.test('the same seed gives the same duels, also over a bad line', async () => {
    const bad = { ...plan, jitter: 8, spikes: 0.02, holes: 3, seconds: 15 }
    const [first, again, other] = [
      await playDuels(bad),
      await playDuels(bad),
      await playDuels({ ...bad, seed: 6 }),
    ]
    assert.deepEqual({ ...again, seconds: 0 }, { ...first, seconds: 0 })
    assert.notEqual(other.mark, first.mark)
    assert.equal(first.differ, 0)
    assert.ok(first.counts.some(({ jumps }) => jumps.length > 0))
  })
  await t.test('casts that the server never gets are shown, and taken back', async () => {
    let lost = 0
    const { counts } = await playDuels({ ...plan, seconds: 20 }, ({ seat, match }) => {
      const send = match['tells'].send
      match['tells'].send = bytes => {
        // Those of the first player
        if (!seat && bytes.length === 15 && bytes[12] === 0x51) lost++
        else send(bytes)
      }
    })
    const [first, second] = counts as [Counts, Counts]
    assert.ok(lost > 0 && first.casts === 0 && first.cancelled > 0)
    assert.ok(second.casts > 0 && second.cancelled === 0)
  })
  await t.test('5: a Shaman who is somewhere else in the next picture has jumped', async () => {
    const { counts } = await playDuels({ ...plan, seconds: 5 }, ({ seat, match }) => {
      const play = match['playNext'].bind(match)
      match['playNext'] = () => {
        const game = match['game']
        // In the first duel, before anybody has walked
        const she = game.view('person', game.tribe(0).shaman)
        if (seat && match.turn === 31) she.x += 700
        play()
      }
    })
    const [first, second] = counts.map(({ jumps }) => jumps)
    // There at once. When the page has seen that this was wrong, she glides back
    const [there, ...back] = second!
    assert.deepEqual(there, { self: false, far: 700, during: 'foot' })
    assert.ok(back.length > 3 && [...first!, ...back].every(({ far }) => far < 200))
  })
  // Blast and water, and Lightning: the ways to die
  for (const scene of ['water', 'light'] as const)
    await t.test(`a duel over a short and a long line is as it should be: ${scene}`, async () => {
      const views: View[] = []
      const { counts, differ, late, orders } = await playDuels(
        // With seed 5 nobody dies by Lightning. The limits below hold for most seeds, not for all
        { ...plan, scene, pings: [60, 250], seconds: 70, seed: 4 },
        undefined,
        seen => void views.push(...seen)
      )
      assert.ok(orders > 300)
      assert.deepEqual({ differ, late }, { differ: 0, late: 0 }, 'orders come in time')
      let dead = 0
      for (const { shown, truth, seat } of views) {
        const certain = [...truth.values()]
        for (const { men, time, turn } of shown) {
          const known = certain.findLast(look => look.time <= time)
          men.forEach((man, who) => {
            if (!looksDead(man)) return
            dead++
            assert.ok(isDead(known!.men[who]!), `player ${seat} saw ${who} dead in turn ${turn}`)
          })
        }
      }
      assert.ok(dead > 20, `only ${dead} pictures of dead ones`)
      for (const one of counts) {
        const { revived, revivedSelf, moved, cancelled, takenBack, hitLate, jumps, toCast } = one
        const wrongs = [revived, revivedSelf, moved, cancelled, takenBack, hitLate]
        assert.deepEqual(wrongs, [0, 0, 0, 0, 0, 0])
        const far = jumps.filter(jump => jump.far >= 256)
        assert.deepEqual(far, [], 'nobody jumps')
        const middle = part(toCast, 0.5)
        assert.ok(middle < 110, `an own cast took ${middle} ms`)
        const last = Math.max(...one.deadLate)
        assert.ok(last < 450, `a death took ${last} ms`)
      }
    })
  await t.test('a Shaman who has left the Swamp in time is never shown dead', async () => {
    const swamps: DuelPlan = { ...plan, scene: 'field', pings: [150, 150], seconds: 60, seed: 7 }
    let caught = 0
    const { counts, differ } = await playDuels(swamps, ({ seat, match }) => {
      dropSwamps(match['game'])
      // On dry land only a Swamp does this
      match['game'].mod('swamps').hook('init_deadly_water_state', {
        before: () => void (seat || match['plays'] !== 'certain' || caught++),
      })
    })
    assert.equal(differ, 0)
    assert.deepEqual(
      counts.map(({ revived }) => revived),
      [0, 0]
    )
    assert.ok(caught > 2, `only ${caught} in a Swamp`)
  })
  await t.test('after a correction a boat glides together with its crew', async () => {
    const game = await booted(80)
    const match = new Match(game, { map: 80, seat: 0 }, { send() {} })
    const { engine } = game
    const { shaman } = game.tribe(0)
    const { x, y } = game.view('person', shaman)
    const boat = engine.borrow(8, at => {
      engine.data.setUint32(at, (x | (y << 16)) >>> 0, true)
      return engine.call('create_object', VEHICLE, 1, 0, at)
    })
    const old = new Copy(game)
    old.take()
    const both = [game.view('object', boat), game.view('object', shaman)]
    for (const one of both) one.x += 300
    // On this way a sixth of it goes in a turn
    const [GUESSED, TRIP] = [5, 180]
    const glide = match['glide']
    const asides = game.asides!
    glide.correct(old.image[0]!.content, GUESSED)
    for (const { id } of both) assert.deepEqual([asides.get(id)!.x, asides.get(id)!.y], [-300, 0])
    glide.turn(TRIP)
    for (const { id } of both) {
      const { x: aside, way } = asides.get(id)!
      assert.deepEqual([aside, way.x], [-250, 50])
    }
    for (let i = 0; i < 20; i++) glide.turn(TRIP)
    assert.equal(asides.size, 0)
    // The number of somebody who is gone, and now of one of another tribe
    both[1]!.tribe = 1
    glide.correct(old.image[0]!.content, GUESSED)
    assert.deepEqual([...asides.keys()], [both[0]!.id])
    // He is gone in the next turn, and an effect gets his number
    both[0]!.class = EFFECT
    glide.turn(TRIP)
    assert.equal(asides.size, 0)
    both[0]!.class = VEHICLE
    // Nobody glides across the land
    both[0]!.x += 3700
    glide.correct(old.image[0]!.content, GUESSED)
    assert.equal(asides.size, 0)
    // But after a hole in the line he can have walked so far, and nobody glides faster than most of a cell in a turn
    glide.correct(old.image[0]!.content, 30)
    const { id } = both[0]!
    for (let last = 4000, far = last; far > 400; last = far) {
      glide.turn(TRIP)
      far = -asides.get(id)!.x
      assert.ok(last - far > 0 && last - far <= 401, `${last} ${far}`)
    }
    match.end()
    assert.equal(game.asides, undefined)
  })
  await t.test('on a longer way to the server people glide for longer', () => {
    const turns = [0, 40, 180, 300, 450, 2000].map(trip => Math.round(1 / (1 - leftOf(trip))))
    assert.deepEqual(turns, [6, 6, 6, 9, 10, 10])
  })
  await t.test(
    'a guess holds the Shaman, also when the tribe takes her ghost for her',
    async () => {
      const game = await booted(80)
      const { engine } = game
      // Lightning, then Swamp
      for (const [effectModel, step, end] of [
        [0x11, 'strike_lightning', STRUCK],
        [0x12, 'step_swamp', SINKS],
      ] as const) {
        const match = new Match(game, { map: 80, seat: 0 }, { send() {} })
        const she = game.view('person', game.tribe(0).shaman)
        const create = (kind: number, which: number, seat: number) =>
          engine.borrow(8, at => {
            engine.data.setUint32(at, (she.x | (she.y << 16)) >>> 0, true)
            return engine.call('create_object', kind, which, seat, at)
          })
        const ghost = game.view('person', create(PERSON, SHAMAN, 0))
        ghost.flags4 |= GHOST
        assert.equal(game.tribe(0).shaman, ghost.address)
        const effect = game.view('object', create(EFFECT, effectModel, 1))
        // Where Lightning strikes, and the turn in which Swamp takes people
        Object.assign(effect, { turn_to_x: she.x, turn_to_y: she.y, counter: 0 })
        const { state } = she
        match['plays'] = 'shown'
        engine.call(step, effect.address)
        if (end === SINKS) {
          assert.deepEqual([she.state, she.flags2 & STAYS], [state, 0])
          assert.equal(ghost.class, 0, 'the ghost is gone')
        } else assert.equal(she.substate, STANDS)
        match['plays'] = 'certain'
        engine.call(step, effect.address)
        assert.equal(she.state, end)
        match.end()
      }
    }
  )
  await t.test(
    'a quick click sends whom the last one has chosen, over a long line too',
    async () => {
      const hands: Chooser[] = []
      const far: DuelPlan = { ...plan, scene: 'army', pings: [250, 250], seconds: 30 }
      await playDuels(far, ({ match, eyes }) => {
        hands.push(new Chooser(match, eyes, 60))
        return hands.at(-1)
      })
      const tries = hands.flatMap(hand => hand.tries)
      const went = tries.filter(one => one.went).length
      assert.ok(tries.length > 10 && tries.every(({ sent }) => sent))
      // Some fight, and go later
      assert.ok(went > tries.length * 0.8, `${went} of ${tries.length}`)
    }
  )
  await t.test('three quick clicks for a spell, and she calls out at once and once', async () => {
    const [clicks, calls]: number[][] = [[], []]
    let view: View | undefined
    await playDuels(
      { ...plan, scene: 'field', pings: [30, 250], seconds: 40 },
      ({ seat, match, eyes }) => {
        if (!seat) return { play: () => undefined }
        match['game'].mod('hears').on('play_sound', (_, sound) => {
          if (sound === OWN_CAST) calls!.push(Date.now())
        })
        return {
          play(time) {
            const me = eyes.at(time)?.men[1]
            const since = time - (clicks!.at(-1) ?? 0)
            if (!me?.there || (since > 150 && since < 2500)) return
            if (since >= 2500) clicks!.push(time)
            else if (since < 50) return
            const place = { x: (Math.round(me.x) + 1500) & 0xffff, y: Math.round(me.y) }
            return { time, deed: { spell: BLAST, at: place } }
          },
        }
      },
      views => (view = views[1])
    )
    const casts = castsOf([...view!.truth.values()]).filter(({ seat }) => seat === 1)
    assert.ok(casts.length > 5)
    assert.equal(calls!.length, casts.length)
    for (const call of calls!) {
      const waited = call - clicks!.findLast(click => click <= call)!
      assert.ok(waited < 50, `${waited} ms`)
    }
  })
  await t.test(
    'in the first second after a hole in the line clicks are as quick as before',
    { skip: !isLong },
    async () => {
      const holes: DuelPlan = { ...plan, scene: 'field', pings: [60, 60], holes: 6, seconds: 100 }
      const { counts } = await playDuels(holes)
      const after = counts.flatMap(({ afterHole }) => afterHole)
      assert.ok(after.length > 50)
      const most = part(after, 0.95)
      assert.ok(most < 180, `${most} ms`)
    }
  )
  await t.test('a changed game is found', async () => {
    const { differ } = await playDuels({ ...plan, seconds: 10 }, ({ seat, match }) => {
      const play = match['playCertain'].bind(match)
      match['playCertain'] = () => {
        play()
        if (seat && match.certainTurn === 50) match['game'].state.random++
      }
    })
    assert.ok(differ > 0)
  })
})
