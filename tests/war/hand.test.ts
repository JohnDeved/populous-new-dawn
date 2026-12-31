/** The hands do what a mind asks for, see it, and hold nothing after a cut. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../bridge/game.ts'
import {
  BUILDING_IN_HAND,
  DRAGS_BOX,
  GLOBE,
  isMenuOpen,
  SPELL_IN_HAND,
} from '../../bridge/situation.ts'
import { BODIES, type Hand, type Seat, sit } from './hand.ts'
import { apart, CELL, nearest } from './mind.ts'
import type { Deed, House, Known, Me, Mind, Place, Who } from './mind.ts'
import { playTable } from './table.ts'

const [PERSON, BRAVE, WARRIOR] = [1, 2, 3]
/** On map 133, for the first seat: a strip of the shore from where nobody finds the way home, and the sea beside it. */
const [TRAP, SEA] = [
  { x: 114.5 * CELL, y: 35.5 * CELL },
  { x: 118.5 * CELL, y: 35.5 * CELL },
]
/** Bits of `person.selection_flags`: chosen, and in the first group. */
const [CHOSEN, FIRST] = [0x80, 2]
/** `person.order_state`: he builds. Commands of orders: he fetches wood, he builds. */
const [BUILDS, WOOD, PLAN] = [6, 7, 6]
/** Bit of `person.flags2`: he is in a house. */
const INSIDE = 0x800000
/** Bits of `held_input_flags`: Shift and Alt. */
const KEYS = 0x400 | 0x800

/** Seat 0 has these hands and this mind, and seat 1 does nothing. Whatever is wrong in the mind comes out here. */
async function play(minutes: number, mind: (hand: Hand, game: Game) => Mind): Promise<Hand> {
  let hand!: Hand
  await playTable({
    map: 133,
    seed: 1,
    minutes,
    sides: [
      {
        name: 'test',
        sit(seat) {
          const { engine } = seat.game
          const before = engine.bytes.slice()
          hand = sit({ numbers: {}, mind: () => ({ *live() {} }) }, seat)
          assert.ok(Buffer.from(before).equals(engine.bytes), 'the search for ways leaves a trace')
          hand.play({ numbers: {}, mind: () => mind(hand, seat.game) })
          return hand
        },
      },
      { name: 'idle' },
    ],
  })
  return hand
}
const aside = ({ x, y }: Place, right: number, down: number): Place => ({
  x: (x + right * CELL) & 0xffff,
  y: (y + down * CELL) & 0xffff,
})

/** People of the first seat, or of another one. */
function peopleOf(game: Game, seat = 0) {
  const all: ReturnType<typeof game.view<'person'>>[] = []
  game.each(one => {
    if (one.tribe === seat) all.push(game.view('person', one.address))
  }, PERSON)
  return all
}
const isInside = ({ flags2 }: { flags2: number }) => (flags2 & INSIDE) !== 0

function* works(what: string, deed: Deed): Deed<void> {
  assert.ok(yield* deed, what)
}

test('Groups, guard, patrol, a crew, a Tower and a spell that does not charge', async () => {
  let isDone = false
  const hand = await play(6, (me, game) => {
    const { home } = me.world
    const own = () => peopleOf(game)
    const group = () => own().filter(one => one.selection_flags & FIRST)
    const inTower = () =>
      own().filter(one => game.engine.call('person_in_completed_tower', one.address)).length
    return {
      *live() {
        yield* me.wait(5000)
        yield* works('store', me.store({ kind: 'brave', count: 2 }, 1))
        assert.equal(group().length, 2)
        yield* works('store the Shaman', me.store('shaman', 2))
        const there = aside(home, 5, 3)
        yield* works('guard', me.send({ group: 1 }, there, 'guard'))
        const patrol = aside(home, -2, 5)
        yield* works('patrol', me.send({ group: 2 }, there, { patrol }))

        yield* works('build', me.build('tower', home, { kind: 'brave', count: 5 }))
        const crew = own().filter(one => one.selection_flags & CHOSEN)
        assert.ok(crew.length > 1 && crew.every(one => one.model === BRAVE))
        yield* me.wait(1000)
        assert.ok(crew.some(one => one.order_state === BUILDS))

        const her = game.view('person', game.player.shaman)
        // To the one end, to the other one, and back
        const ends: boolean[] = []
        while (ends.length < 3) {
          yield* me.wait(500)
          const isBack = apart(her, patrol) < apart(her, there)
          if (isBack !== ends.at(-1)) ends.push(isBack)
        }
        while (!group().every(one => apart(one, there) < 3 * CELL)) yield* me.wait(1000)
        yield* works('look at them', me.look({ group: 1 }))
        assert.ok(apart(me.seen.camera, there) < 3 * CELL)

        for (const isPaused of [true, false])
          yield* works(`pause ${isPaused}`, me.pause('blast', isPaused))

        let tower: Known | undefined
        while (!tower) {
          yield* me.look(home)
          yield* me.wait(1000)
          tower = [...me.seen.things.values()].find(
            one => one.house === 'tower' && one.state === 'whole'
          )
        }
        yield* works('into it', me.send({ kind: 'brave', count: 1 }, tower))
        while (!inTower()) yield* me.wait(1000)
        yield* works('out', me.leave(tower))
        yield* me.wait(3000)
        assert.equal(inTower(), 0)
        isDone = true
      },
    }
  })
  assert.ok(isDone, `He got no further than ${JSON.stringify(hand.count.did)}`)
  assert.deepEqual(hand.count.surprises, {})
})

test('A tree and then a plan, who sits in a house, and a school and then a place', async () => {
  let isDone = false
  const hand = await play(6, (me, game) => {
    const { home } = me.world
    const chosen = () => peopleOf(game).filter(one => one.selection_flags & CHOSEN)
    const commands = ({ orders }: { orders: number }) =>
      [0, 1, 2, 3]
        .map(i => game.engine.data.getUint16(orders + 2 * i, true))
        .filter(Boolean)
        .map(id => game.view('order', game.state.orders + id * game.sizeOf('order')).command)
    const mine = (what: 'plan' | 'house', house: House) =>
      [...me.seen.things.values()].find(
        one =>
          one.what === what &&
          one.house === house &&
          !one.tribe &&
          (one.state ?? 'whole') === 'whole'
      )
    /** From the tree over there to the plan, until the house stands. */
    function* raise(house: House, count: 2 | 5): Deed<Known> {
      yield* works(`build ${house}`, me.build(house, home))
      const plan = mine('plan', house)!
      const [tree] = nearest(
        [...me.seen.things.values()].filter(({ what }) => what === 'tree'),
        plan
      )
      yield* works('tree and plan', me.send({ kind: 'brave', count, from: 'idle' }, [tree!, plan]))
      assert.equal(chosen().length, count)
      for (const one of chosen()) assert.deepEqual(commands(one), [WOOD, PLAN])
      for (;;) {
        yield* me.look(plan)
        yield* me.wait(1000)
        const whole = mine('house', house)
        if (whole) return whole
      }
    }
    return {
      *live() {
        yield* me.wait(5000)
        yield* raise('hut', 2)
        while (!me.seen.panel.idle.housed) {
          yield* me.wait(2000)
          yield* me.look('idle')
        }
        const inside = peopleOf(game).filter(one => one.model === BRAVE && isInside(one)).length
        assert.equal(me.seen.panel.idle.housed, inside)
        const there = aside(home, 5, 3)
        yield* works('out of a house', me.send({ kind: 'brave', count: 1, from: 'housed' }, there))
        const [resident, ...others] = chosen()
        assert.equal(others.length, 0)
        while (apart(resident!, there) > 3 * CELL) yield* me.wait(1000)

        const school = yield* raise('warriorHut', 5)
        // From a hut, for those beside the school are inside before the second order comes, and then it sends them away
        const recruit = { kind: 'brave', count: 1, from: 'housed' } as const
        yield* works('train and gather', me.send(recruit, [school, there]))
        const soldier = () => peopleOf(game).find(({ model }) => model === WARRIOR)
        while (!soldier() || apart(soldier()!, there) > 3 * CELL) yield* me.wait(1000)
        isDone = true
      },
    }
  })
  assert.ok(isDone, `He got no further than ${JSON.stringify(hand.count.did)}`)
  assert.deepEqual(hand.count.surprises, {})
})

test('Two groups to two places, and he knows who is in which', async () => {
  let isDone = false
  await play(2, me => {
    const { home } = me.world
    const inGroup = (group: number) =>
      [...me.seen.people.values()].filter(one => one.groups?.includes(group))
    return {
      *live() {
        yield* me.wait(5000)
        yield* works('store', me.store({ kind: 'brave', count: 2 }, 1))
        yield* works('store', me.store('shaman', 2))
        yield* me.look(home)
        const [left, right] = [aside(home, -4, 2), aside(home, 4, 2)]
        const { now } = me.seen
        yield* works('the first', me.send({ group: 1 }, left))
        yield* works('the second', me.send({ group: 2 }, right))
        assert.ok(me.seen.now - now < 2500, `it took ${me.seen.now - now} ms`)
        yield* me.wait(8000)
        for (const [group, place] of [
          [1, left],
          [2, right],
        ] as const) {
          yield* works('look at them', me.look({ group }))
          assert.equal(inGroup(group).length, 3 - group)
          for (const one of inGroup(group)) assert.ok(apart(one, place) < 3 * CELL)
        }
        isDone = true
      },
    }
  })
  assert.ok(isDone)
})

test('He learns of the death of a Shaman as the page tells it, and sees who finds no way', async () => {
  let isDone = false
  await play(4, (me, game) => {
    const { home, others, leadsHome } = me.world
    const theirs = others[0]!
    /** `by`: who has killed her. Says whether he has learned of it. */
    function* kill(seat: number, by: number): Deed {
      const her = () => game.tribe(seat).shaman
      while (!her()) yield* me.wait(1000)
      yield* me.wait(500)
      const { now } = me.seen
      Object.assign(game.view('person', her()), { life: 0, damage_attacker: by })
      yield* me.wait(3000)
      assert.equal(her(), 0)
      return (me.seen.deaths.get(seat) ?? -1) >= now
    }
    return {
      *live() {
        yield* me.wait(5000)
        // Far away, and nobody has killed her
        assert.equal(yield* kill(1, -1), false)
        yield* works('mana on the panel', kill(1, 0))
        yield* me.look(theirs.home)
        yield* works('he sees and hears it', kill(1, -1))
        yield* works('his own', kill(0, -1))

        const { engine } = game
        assert.ok(leadsHome(home) && !leadsHome(TRAP) && !leadsHome(SEA))
        engine.borrow(8, at => {
          const { x, y } = TRAP
          const place = [x, y, engine.call('calc_point_height', x, y)]
          for (const [i, value] of place.entries()) engine.data.setUint16(at + 2 * i, value, true)
          engine.call('create_object', PERSON, BRAVE, 0, at)
        })
        yield* me.look(TRAP)
        const lost = () => nearest(me.seen.people.values(), TRAP)[0]!
        yield* works('send him home', me.send({ ids: [lost().id] }, home))
        yield* me.wait(3000)
        yield* me.look(TRAP)
        assert.equal(lost().does, 'stuck')
        isDone = true
      },
    }
  })
  assert.ok(isDone)
})

test('A mind gets no way into the game, no picture before he can react to it, and no quicker hand', async () => {
  const { reacts, look } = BODIES.top
  let looks = 0
  const mind = (me: Me): Mind => {
    for (const name of ['game', 'eye', 'eyes', 'page']) assert.ok(!(name in me), name)
    assert.throws(() => Object.assign(me.world, { me: 1 }))
    return {
      *live() {
        const last = () => Math.max(...[...me.seen.people.values()].map(({ at }) => at))
        for (; looks < 300; looks++) {
          yield* me.wait(1)
          assert.ok(me.seen.now - last() >= reacts)
        }
        // The shots show in their tab, and the last look at them stays
        yield* me.look('idle')
        const { shotsAt } = me.seen.panel
        yield* me.wait(2000)
        assert.equal(me.seen.panel.shotsAt, shotsAt)
        yield* me.look('spells')
        assert.ok(me.seen.panel.shotsAt > shotsAt && me.seen.now - me.seen.panel.shotsAt >= look)
        assert.ok(me.seen.now - last() >= look)
        // Neither without its waits, nor two at once
        const steps = () => [...me.look('idle')]
        assert.throws(steps, /too early/)
        const first = me.look('idle')
        first.next()
        assert.throws(steps, /in the middle/)
        first.return(false)
        assert.ok(yield* me.look('idle'))
        looks++
      },
    }
  }
  const side = { name: 'test', sit: (seat: Seat) => sit({ numbers: {}, mind }, seat) }
  await playTable({ map: 84, seed: 1, minutes: 0.4, sides: [side, { name: 'idle' }] })
  assert.equal(looks, 301)
})

test('After a cut he holds nothing, and he goes on', async () => {
  const WANTED = 90
  let [cuts, next, goesOn] = [0, 0, false]
  const during = new Set<number>()
  await play(5, (me, game) => {
    const { globals } = game
    const { chance, home } = me.world
    const place = () => aside(home, chance() * 16 - 8, chance() * 16 - 8)
    const crew = { kind: 'brave', count: 2 } as const satisfies Who
    const deeds: ((all: Me) => Deed)[] = [
      all => all.build('hut', home, crew),
      all => all.send(crew, [place(), place(), place()]),
      all => all.send({ ...crew, from: 'idle' }, [place(), place()], 'guard'),
      all => all.cast('blast', place()),
      all => all.send(crew, place()),
      all => all.send('shaman', place(), { patrol: place() }),
      all => all.store(crew, 1),
      all => all.look(place()),
      all => all.look({ group: 1 }),
      all => all.pause('convert', chance() < 0.5),
    ]
    return {
      alarm() {
        if (me.seen.now < next || cuts >= WANTED) return undefined
        next = me.seen.now + 300 + 2500 * chance()
        cuts++
        during.add(globals.pointer_tool)
        return 'a cut'
      },
      *live() {
        const { pointer_tool: tool, held_input_flags, draw_mode } = globals
        assert.ok(![BUILDING_IN_HAND, DRAGS_BOX, SPELL_IN_HAND].includes(tool), `holds ${tool}`)
        assert.equal(held_input_flags & KEYS, 0, 'a key is down')
        assert.ok(!isMenuOpen(game) && draw_mode !== GLOBE)
        assert.equal(game.player.staged_count, 0)
        assert.equal(me['chosen'], false)
        const isOver = () => cuts >= WANTED
        while (!isOver()) yield* deeds[Math.floor(chance() * deeds.length)]!(me)
        // One place can be in the water
        for (let i = 0; i < 5 && !goesOn; i++) goesOn = yield* me.send(crew, place())
        yield* me.wait(1e9)
      },
    }
  })
  assert.equal(cuts, WANTED)
  assert.ok(goesOn)
  for (const tool of [BUILDING_IN_HAND, SPELL_IN_HAND]) assert.ok(during.has(tool), `never ${tool}`)
})
