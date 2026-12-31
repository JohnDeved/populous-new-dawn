// The ticks between the turns change a little of the match too, and the original does some of that while it draws. A
// match that goes back must not begin it anew. The attack groups that the ticks tell of are in match-play.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import { Heard } from '../bridge/match-heard.ts'
import { Match } from '../bridge/match.ts'
import type { Records } from '../bridge/names.ts'
import { booted, playMatch, skip, stateOf } from './match-play.ts'

/** Class of scenery, a model of it, the first model that is no tree, and a class and models of effects. */
const [SCENERY, STONE_HEAD, NO_TREE, EFFECT, DUST, SPLASH] = [5, 9, 7, 7, 0x33, 0x41]
/** Bits of `render_flags`: its shape stands still, or goes on to a certain one. Of `flags3`: dust, or splashes. */
const [HELD, RUNS_ON, RAISES_DUST, SPLASHES] = [0x400, 0x800, 0x400000, 0x200000]
/** The sound of a splash. */
const SPLASHES_LOUD = 0x2c
/** Voices for an attack group of one, and of more than three. */
const [ONE_MARCHES, MANY_MARCH] = [0x2d, 0x30]
/** Length of a cell. */
const CELL = 512
/** The shape in which a Stone Head stops once the Shaman has prayed. */
const LAST_SHAPE = 49
/** The turn in which it all begins, and the one in which the dust ends. */
const [BEGIN, END] = [60, 240]
const SHORT_LIVED = 1840
/** Order to a person: attack this object. The one of a player that sends the chosen ones, and the bit of those. */
const [ATTACK, SEND, CHOSEN] = [0x1c, 0x57, 0x80]
/** Place in an order: next to the number of its target. */
const SECOND_HALF = 8

type Thing = Records['object']
const apart = (a: number, b: number) => Math.abs(((a - b) << 16) >> 16)

/** A Stone Head, the three trees that are next to it, and one that is far away. */
function choose(game: Game): [head: Thing, shaken: Thing, dusty: Thing, wet: Thing, unseen: Thing] {
  const all: Thing[] = []
  game.each(thing => all.push(thing), SCENERY)
  const head = all.find(one => one.model === STONE_HEAD && one.render_flags & HELD)!
  const far = ({ x, y }: Thing) => Math.max(apart(x, head.x), apart(y, head.y))
  const trees = all.filter(({ model }) => model < NO_TREE).toSorted((a, b) => far(a) - far(b))
  return [head, trees[0]!, trees[1]!, trees[2]!, trees.at(-1)!]
}

/** Puts a thing on the water that is next to a place. */
function toWater({ engine }: Game, thing: Thing, { x, y }: Thing) {
  const isWater = (at: number) => !engine.call('terrain_supports_person', at)
  engine.borrow(8, at => {
    for (let far = 1; far < 20; far++)
      for (let i = 0; i <= 2 * far; i++)
        for (const [right, away] of [
          [i - far, -far],
          [i - far, far],
          [-far, i - far],
          [far, i - far],
        ]) {
          const place = [x + right! * CELL, y + away! * CELL, 0]
          place.forEach((value, k) => engine.data.setUint16(at + 2 * k, value, true))
          if (isWater(at)) return engine.call('move_object', thing.address, at)
        }
    assert.fail('no water')
  })
}

test('the picture begins nothing anew when a match goes back', { skip }, async () => {
  const [shakes, stops]: [number[], number[]] = [[], []]
  const effects = new Map([DUST, SPLASH].map(model => [model, 0]))
  let back = 0
  const watch = (match: Match) => {
    const game = match['game']
    const [head, shaken, dusty, wet, unseen] = choose(game)
    game.mod('things').hook('process_tribes', {
      before() {
        const turn = game.state.order_turn - 1
        if (turn === BEGIN) {
          shaken.recovery_counter = unseen.recovery_counter = 1
          game.engine.call('run_animation_to', head.address, LAST_SHAPE)
          toWater(game, wet, head)
          dusty.flags3 |= RAISES_DUST
          wet.flags3 |= SPLASHES
        }
        if (turn === END) {
          dusty.flags3 &= ~RAISES_DUST
          wet.flags3 &= ~SPLASHES
        }
      },
    })
    if (match['seat']) return
    // Another guess can count more people in an attack group. It is the same one
    const march = (cue: number) => match['signOf']('play_sound', [head.address, cue, 0])
    assert.deepEqual(march(ONE_MARCHES), march(MANY_MARCH))
    const seen = () => {
      const all: string[] = []
      game.each(({ id, model, x, y, frame_time }) => {
        if (id >= SHORT_LIVED && effects.has(model)) all.push([model, x, y, frame_time].join())
      }, EFFECT)
      return [shaken.recovery_counter, ...all.toSorted()]
    }
    const tick = game.tick.bind(game)
    game.tick = given => {
      Object.assign(game.player, { camera_x: head.x, camera_y: head.y })
      const [shook, ran] = [shaken.recovery_counter, head.render_flags & RUNS_ON]
      tick(given)
      if (shaken.recovery_counter === 2 && shook !== 2) shakes.push(match.turn)
      if (ran && !(head.render_flags & RUNS_ON)) stops.push(match.turn)
    }
    const replace = match['replace'].bind(match)
    let heard = 0
    game.events.on('play_sound', (_, cue) => void (cue === SPLASHES_LOUD && heard++))
    match['replace'] = isBare => {
      // The state with what the player has seen
      match['copies'].redone.take()
      match['copies'].shown.put()
      const [before, heardBefore] = [seen(), heard]
      match['copies'].redone.put()
      replace(isBare)
      assert.deepEqual(seen(), before)
      assert.equal(heard, heardBefore, 'a splash is heard again')
      back++
      if (match.turn <= BEGIN + 12) return
      // Nobody looks there
      assert.equal(unseen.recovery_counter, 1)
      // The tree on the water does not stand for long
      for (const [thing, flag, model] of [
        [dusty, RAISES_DUST, DUST],
        [wet, SPLASHES, SPLASH],
      ] as const) {
        if (thing.class !== SCENERY || !(thing.flags3 & flag)) continue
        const isThere = before.some(one => String(one).startsWith(`${model},`))
        assert.ok(isThere, `no effect ${model} in turn ${match.turn}`)
        effects.set(model, effects.get(model)! + 1)
      }
    }
  }
  const plan = { name: 'ticks', map: 83, players: 2, seconds: 34, delay: [60, 25], jitter: 15 }
  await playMatch(plan, watch)
  assert.ok(back > 50, `only ${back} times back`)
  for (const [model, times] of effects) assert.ok(times, `never effect ${model}`)
  assert.equal(shakes.length, 1, `it shakes in the turns ${shakes}`)
  assert.equal(stops.length, 1, `it stops in the turns ${stops}`)
})

/** The attack groups after all people of a player were sent to an enemy. `left` is from the order before that. */
async function attack(left: number): Promise<[match: Match, marches: string]> {
  const game = await booted(80)
  const match = new Match(game, { map: 80, seat: 0 }, { send() {}, now: () => 0 })
  const { staged_orders, people } = game.tribe(0)
  game.engine.data.setUint16(staged_orders + SECOND_HALF, left, true)
  for (let at = people; at; at = game.view('object', at).next_in_list)
    game.view('person', at).selection_flags |= CHOSEN
  const target = game.view('object', game.tribe(1).shaman).id
  const packet = new Uint8Array(15)
  new DataView(packet.buffer).setUint32(4, ATTACK | (target << 16), true)
  packet[12] = SEND
  match['orders'].set(1, [{ seat: 0, packet }])
  match.closed = 8
  while (match.certainTurn < match.closed) match['playCertain']()
  assert.equal(game.globals.combat_march_count, 1)
  return [match, stateOf(game)]
}

test('an attack group is the same, whatever was ordered before it', { skip }, async () => {
  const [[match, marches], [, others]] = [await attack(0), await attack(0x0404)]
  assert.equal(marches, others)
  const { globals, engine } = match['game']
  // Every game tells the groups, and as often as the others, also if the turn had fewer ticks on this screen
  match['ticks'].set(0, { frame: 0, random: 0, count: 1 })
  match['redone'] = match['shown']
  for (const which of ['certain', 'redone', 'again'] as const) {
    // Four groups at their goal. One tick tells every other one
    engine.bytes.fill(0, globals.combat_marches, globals.combat_marches + 88)
    globals.combat_march_count = 4
    match['playTicks'](which, 0)
    assert.equal(globals.combat_march_count, 0, which)
  }
})

test('what two guesses tell side by side is heard once', () => {
  const heard = new Heard()
  const [guess, better] = [{}, {}]
  assert.ok(heard.isNew('a cry', 100, guess))
  // A better guess is on its way for some ticks, and the old one goes on meanwhile
  assert.ok(!heard.isNew('a cry', 100, better))
  assert.ok(heard.isNew('a cry', 103, guess))
  assert.ok(!heard.isNew('a cry', 103, better))
  assert.ok(heard.isNew('a cry', 106, better))
  // All three were heard. A fourth was not
  for (const turn of [100, 103, 106]) assert.ok(!heard.isNew('a cry', turn))
  assert.ok(heard.isNew('a cry', 109))
})
