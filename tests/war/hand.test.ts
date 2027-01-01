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
import { housesOf, peopleOf as everybody } from './file.ts'
import { BODIES, type Hand, type Seat, sit } from './hand.ts'
import { apart, CELL, heightAt, nearest } from './mind.ts'
import type { Deed, House, Known, Me, Mind, Place, Who, World } from './mind.ts'
import { playTable } from './table.ts'
import { tally, type Tally } from './tally.ts'

const [PERSON, BRAVE, WARRIOR, PREACHER, FIREWARRIOR] = [1, 2, 3, 4, 6]
/** On map 133, for the first seat: a strip of the shore from where nobody finds the way home, and the sea beside it. */
const [TRAP, SEA] = [
  { x: 114.5 * CELL, y: 35.5 * CELL },
  { x: 118.5 * CELL, y: 35.5 * CELL },
]
/** Bits of `person.selection_flags`: chosen, and in the first group. */
const [CHOSEN, FIRST] = [0x80, 2]
/** `person.order_state`: he builds. Commands of orders: he fetches wood, he builds, he attacks one target. */
const [BUILDS, WOOD, PLAN, ATTACK] = [6, 7, 6, 28]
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

/** Water for so many cells around. */
function farOut(world: World, cells = 6): Place {
  const steps = Array.from({ length: 2 * cells + 1 }, (_, i) => i - cells)
  for (let i = 0; i < 128 * 128; i++) {
    const place = { x: (i % 128) * CELL, y: (i >> 7) * CELL }
    if (steps.every(x => steps.every(y => !heightAt(world, aside(place, x, y))))) return place
  }
  throw new Error('No sea')
}
/** People of the first seat, or of another one. */
function peopleOf(game: Game, seat = 0) {
  const all: ReturnType<typeof game.view<'person'>>[] = []
  game.each(one => {
    if (one.tribe === seat) all.push(game.view('person', one.address))
  }, PERSON)
  return all
}
/** What he has been told to do, one after the other. */
const commandsOf = (game: Game, { orders }: { orders: number }) =>
  [0, 1, 2, 3]
    .map(i => game.engine.data.getUint16(orders + 2 * i, true))
    .filter(Boolean)
    .map(id => game.view('order', game.state.orders + id * game.sizeOf('order')).command)
const cells = (all: Place[]) => new Set(all.map(({ x, y }) => `${x >> 9} ${y >> 9}`)).size
/** Somebody new, out of nothing. */
function create({ engine }: Game, model: number, { x, y }: Place, seat = 0): void {
  engine.borrow(8, at => {
    for (const [i, value] of [x, y, engine.call('calc_point_height', x, y)].entries())
      engine.data.setUint16(at + 2 * i, value, true)
    engine.call('create_object', PERSON, model, seat, at)
  })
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

test('A Tower where he wants it and who is in it, Firewarriors apart from each other, and one target', async () => {
  let isDone = false
  const hand = await play(5, (me, game) => {
    const { home } = me.world
    const own = (model: number) => peopleOf(game).filter(one => one.model === model)
    const { sides, look } = tally(game, 2, () => true)
    const count = () => look(everybody(game), housesOf(game))
    return {
      *live() {
        yield* me.wait(5000)
        const there = aside(home, -6, -6)
        // There is no place in the middle of the sea, and that says nothing about the next one
        assert.equal(yield* me.build('tower', farOut(me.world)), false)
        yield* works('build', me.build('tower', there, { kind: 'brave', count: 5 }))
        const tower = () => [...me.seen.things.values()].find(one => one.house === 'tower')
        while (tower()?.state !== 'whole') {
          yield* me.look(there)
          yield* me.wait(1000)
        }
        assert.ok(apart(tower()!, there) < 5 * CELL)
        assert.equal(tower()!.guard, undefined)

        for (let i = 0; i < 2; i++) create(game, PREACHER, home)
        for (let i = 0; i < 6; i++) create(game, FIREWARRIOR, home)
        yield* me.wait(1000)
        const guard = { kind: 'preacher', count: 1 } as const
        yield* works('into it', me.send(guard, tower()!))
        count()
        while (!tower()!.guard) {
          yield* me.wait(1000)
          yield* me.look(there)
        }
        count()
        yield* me.look('idle')
        assert.deepEqual(me.seen.panel.idle.soldiers, { preacher: 1, firewarrior: 6 })
        const { id, model } = tower()!.guard!
        assert.equal(model, 'preacher')
        assert.equal(me.seen.people.get(id)!.does, 'stands')

        const camp = aside(home, -6, 2)
        const shooters = { kind: 'firewarrior', count: 'all' } as const
        yield* works('store', me.store([shooters, { ...guard, from: 'idle' }], 1))
        assert.equal(peopleOf(game).filter(one => one.selection_flags & FIRST).length, 7)
        yield* works('all to one place', me.send({ group: 1 }, camp))
        yield* me.wait(12_000)
        const before = cells(own(FIREWARRIOR))
        count()
        yield* works('scatter', me.scatter(shooters))
        yield* me.wait(3000)
        assert.ok(before < 4 && cells(own(FIREWARRIOR)) > before)
        yield* me.look(there)
        assert.equal(tower()!.guard?.id, id, 'the guard has left his Tower')

        // Not the nearest one. They stand too far away to begin a fight
        for (const far of [6, 8]) create(game, WARRIOR, aside(camp, 0, far), 1)
        yield* me.look(camp)
        const enemies = () => [...me.seen.people.values()].filter(one => one.tribe === 1)
        while (enemies().length < 2) yield* me.wait(100)
        const target = nearest(enemies(), camp)[1]!
        yield* works('at him', me.send(shooters, target))
        yield* me.wait(500)
        for (const one of own(FIREWARRIOR)) assert.ok(commandsOf(game, one).includes(ATTACK))
        // And the signs of `why` count all this
        const [{ towers, stood, manned, trained, shot, ground, crowded }, theirs] = sides as [
          Tally,
          Tally,
        ]
        while (peopleOf(game, 1).some(({ id: other }) => other === target.id)) yield* me.wait(1000)
        assert.deepEqual([towers, stood, manned, trained], [1, 3, 2, 6])
        assert.ok(shot['Warriors'] && theirs.dead)
        assert.ok(crowded > 2 && ground >= 6)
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
      for (const one of chosen()) assert.deepEqual(commandsOf(game, one), [WOOD, PLAN])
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

test('He sees who finds no way', async () => {
  let isDone = false
  await play(1, (me, game) => {
    const { home, leadsHome } = me.world
    return {
      *live() {
        yield* me.wait(5000)
        assert.ok(leadsHome(home) && !leadsHome(TRAP) && !leadsHome(SEA))
        create(game, BRAVE, TRAP)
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
      all => all.store([{ group: 1 }, crew], 1),
      all => all.scatter(crew),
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
