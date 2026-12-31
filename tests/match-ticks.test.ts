// The ticks between the turns change a little of the match too, and the original does some of that while it draws. A
// match that goes back must not begin it anew. The attack groups that the ticks tell of are in match-play.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import { Heard } from '../bridge/match-heard.ts'
import type { Match } from '../bridge/match.ts'
import type { Records } from '../bridge/names.ts'
import { playMatch, skip } from './match-play.ts'

/** Class of scenery, a model of it, the first model that is no tree, and a class and models of effects. */
const [SCENERY, STONE_HEAD, NO_TREE, EFFECT, DUST, SPLASH] = [5, 9, 7, 7, 0x33, 0x41]
/** Bits of `render_flags`: its shape stands still, or goes on to a certain one. Of `flags3`: dust, or splashes. */
const [HELD, RUNS_ON, RAISES_DUST, SPLASHES] = [0x400, 0x800, 0x400000, 0x200000]
/** Voices for an attack group of one, and of more than three. */
const [ONE_MARCHES, MANY_MARCH] = [0x2d, 0x30]
/** Length of a cell. */
const CELL = 512
/** The shape in which a Stone Head stops once the Shaman has prayed. */
const LAST_SHAPE = 49
/** The turn in which it all begins, and the one in which the dust ends. */
const [BEGIN, END] = [60, 240]
const SHORT_LIVED = 1840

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
    const march = (cue: number) => match['nameOf']('play_sound', [head.address, cue, 0])
    assert.equal(march(ONE_MARCHES), march(MANY_MARCH))
    // Four groups at their goal. One tick tells every other one
    game.engine.bytes.fill(0, game.globals.combat_marches, game.globals.combat_marches + 88)
    game.globals.combat_march_count = 4
    match['playTicks']('again', 0)
    assert.equal(game.globals.combat_march_count, 0)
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
    match['replace'] = () => {
      // The state with what the player has seen
      match['copies'].redone.take()
      match['copies'].shown.put()
      const before = seen()
      match['copies'].redone.put()
      replace()
      assert.deepEqual(seen(), before)
      for (const [model, times] of effects)
        if (before.some(one => String(one).startsWith(`${model},`))) effects.set(model, times + 1)
      // Nobody looks there
      if (match.turn > BEGIN + 12) assert.equal(unseen.recovery_counter, 1)
      back++
    }
  }
  const plan = { name: 'ticks', map: 83, players: 2, seconds: 34, delay: [60, 25], jitter: 15 }
  await playMatch(plan, watch)
  assert.ok(back > 50, `only ${back} times back`)
  for (const [model, times] of effects) assert.ok(times > 20, `effect ${model} only ${times} times`)
  assert.equal(shakes.length, 1, `it shakes in the turns ${shakes}`)
  assert.equal(stops.length, 1, `it stops in the turns ${stops}`)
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
