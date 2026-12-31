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
import { apart, CELL } from './mind.ts'
import type { Deed, Known, Me, Mind, Place, Who } from './mind.ts'
import { playTable } from './table.ts'

const [PERSON, BRAVE] = [1, 2]
/** Bits of `person.selection_flags`: chosen, and in the first group. */
const [CHOSEN, FIRST] = [0x80, 2]
/** `person.order_state`: he builds. */
const BUILDS = 6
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
          hand = sit({ numbers: {}, mind: () => ({ *live() {} }) }, seat)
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

function* works(what: string, deed: Deed): Deed<void> {
  assert.ok(yield* deed, what)
}

test('Groups, guard, patrol, a crew, a Tower and a spell that does not charge', async () => {
  let isDone = false
  const hand = await play(6, (me, game) => {
    const { home } = me.world
    const own = () => {
      const all: ReturnType<typeof game.view<'person'>>[] = []
      game.each(one => {
        if (!one.tribe) all.push(game.view('person', one.address))
      }, PERSON)
      return all
    }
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

test('A mind gets no way into the game, and no picture before he can react to it', async () => {
  let looks = 0
  const mind = (me: Me): Mind => {
    for (const name of ['game', 'eye', 'eyes', 'page']) assert.ok(!(name in me), name)
    return {
      *live() {
        const last = () => Math.max(...[...me.seen.people.values()].map(({ at }) => at))
        for (; looks < 300; looks++) {
          yield* me.wait(1)
          assert.ok(me.seen.now - last() >= BODIES.top.reacts)
        }
        // The shots show in their tab, and the last look at them stays
        yield* me.look('idle')
        const { shotsAt } = me.seen.panel
        yield* me.wait(2000)
        assert.equal(me.seen.panel.shotsAt, shotsAt)
        yield* me.look('spells')
        assert.equal(me.seen.panel.shotsAt, me.seen.now)
        looks++
      },
    }
  }
  const side = { name: 'test', sit: (seat: Seat) => sit({ numbers: {}, mind }, seat) }
  await playTable({ map: 84, seed: 1, minutes: 0.4, sides: [side, { name: 'idle' }] })
  assert.equal(looks, 301)
})

test('After a cut he holds nothing, and he goes on', async () => {
  const WANTED = 50
  let [cuts, next, goesOn] = [0, 0, false]
  const during = new Set<number>()
  await play(5, (me, game) => {
    const { globals } = game
    const { chance, home } = me.world
    const place = () => aside(home, chance() * 16 - 8, chance() * 16 - 8)
    const crew: Who = { kind: 'brave', count: 2 }
    const deeds: ((all: Me) => Deed)[] = [
      all => all.build('hut', home, crew),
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
