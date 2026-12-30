// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../bridge/built.ts'
import { Clock, SHOW_TURN } from '../../bridge/clock.ts'
import { Game } from '../../bridge/game.ts'
import { MODEL, PERSON, Things, TORNADO } from './objects.ts'

const skip = !isBuilt()
const [AT, ID] = [0xd20000, 7]
/** Units of the map per turn: a walking brave. */
const [EAST, NORTH] = [48, -30]

/** One person who walks across the end of the map. `step` is what the engine does in a turn. */
function walker() {
  const game = new Game(readProgram())
  game.engine.reserve(AT + 0x1000)
  const { data } = game.engine
  data.setUint32(game.globals.object_by_id + 4 * ID, AT, true)
  const person = game.view('object', AT)
  Object.assign(person, { id: ID, class: 1, model: 2, flags3: 0x100, x: 65000, y: 1000 })
  const things = new Things(game)
  things.mission()
  const step = () => {
    game.state.turn++
    Object.assign(person, { velocity_x: EAST, velocity_y: NORTH, angle_change: 0 })
    person.x += EAST
    person.y += NORTH
  }
  return { game, things, person, step }
}

const shown = (things: Things, part: number) => things.x[ID]! + things.dx[ID]! * (part - 1)
const round = (way: number) => ((((way + 0x8000) % 0x10000) + 0x10000) % 0x10000) - 0x8000

for (const [name, wait] of Object.entries({
  '60 pictures per second': () => 1000 / 60,
  '144 pictures per second': () => 1000 / 144,
  'uneven pictures': (i: number) => [4, 21, 9, 33, 12][i % 5]!,
})) {
  test(`people walk evenly at ${name}`, { skip }, () => {
    const { things, step } = walker()
    const clock = new Clock()
    let [now, before, worst] = [0, NaN, 0]
    for (let i = 0; i < 2000; i++) {
      const pause = wait(i)
      now += pause
      for (const due of clock.advance(now, () => 25)) {
        if (due === SHOW_TURN) things.turn()
        else {
          if (due.turn) step()
          things.tick()
        }
      }
      const place = shown(things, clock.turnPart)
      if (now > 500) {
        // A turn is 83 ms here, as in the original
        const speed = round(place - before) / pause
        worst = Math.max(worst, Math.abs(speed / (EAST / 83) - 1))
      }
      before = place
    }
    assert.ok(worst < 0.01, `${Math.round(worst * 100)} % off`)
  })
}

test('who is put somewhere else jumps, who is new stands', { skip }, () => {
  const { game, things, person, step } = walker()
  step()
  things.turn()
  assert.equal(shown(things, 0), 65000)
  // Three turns in one tick at high speed: his whole way is shown, across the end of the map
  for (let i = 0; i < 3; i++) step()
  things.turn()
  assert.equal(things.dx[ID], 3 * EAST)
  assert.equal(things.dy[ID], 3 * NORTH)
  // Another person gets his number, far away
  const cell = game.state.cells + ((20 * 128 + 30) * 16 + 6)
  game.engine.data.setUint16(cell, ID, true)
  game.view('draw_type', game.engine.address('draw_types') + 13 * 11).kind = PERSON
  Object.assign(person, { velocity_x: 0, velocity_y: 0, x: 30 * 512, y: 20 * 512, draw_type: 13 })
  things.tick()
  things.gather(28, 20)
  assert.equal(things.count, 1)
  assert.equal(shown(things, 0.3), 30 * 512)
})

test('who is corrected in a match comes from where he was seen', { skip }, () => {
  const { game, things, person, step } = walker()
  step()
  things.turn()
  const seen = shown(things, 1)
  // The match goes back and finds him 600 units ahead, and in this turn he glides a quarter of the way
  person.x += 600
  step()
  game.asides = new Map([[ID, { x: -450, y: 0, height: 0, way: { x: 150, y: 0, height: 0 } }]])
  things.turn()
  assert.deepEqual([round(shown(things, 0) - seen), things.dx[ID]], [0, EAST + 150])
})

test('in a pause everybody stands still at the end of the way', { skip }, () => {
  const { things, step } = walker()
  const clock = new Clock()
  const places: number[] = []
  let ticks = 0
  for (let now = 0; now < 2000; now += 1000 / 144) {
    for (const due of clock.advance(now, () => 25)) {
      if (due === SHOW_TURN) things.turn()
      // After half a second the clock goes on without the engine
      else if (due.turn && ticks++ < 6) step()
    }
    places.push(shown(things, clock.turnPart))
  }
  const ways = places.slice(1).map((place, i) => round(place - places[i]!))
  assert.ok(ways.every(way => way >= 0 && way < 6))
  assert.equal(round(places.at(-1)! - 65000), 6 * EAST)
})

test('what the original does not blend goes on from where it was shown', { skip }, () => {
  const { game, things, person } = walker()
  // The original's type for a part of a tornado
  game.engine.bytes[game.engine.address('draw_types') + 34 * 11] = TORNADO
  Object.assign(person, { class: 7, model: 41, draw_type: 34, flags3: 0 })
  things.mission()
  assert.equal(shown(things, 0), 65000)
  game.state.turn++
  person.x += 20
  things.turn()
  assert.equal(shown(things, 0), 65000)
  assert.equal(shown(things, 1), 65020)
})

/** A model of ours in the place of the walker, which the engine moves without a velocity. */
function stone(more: object = {}) {
  const { game, things, person } = walker()
  game.engine.bytes[game.engine.address('draw_types') + 13 * 11] = MODEL
  Object.assign(person, { class: 5, model: 12, draw_type: 13, height: 0, ...more })
  const { data } = game.engine
  const body = (tilt: number, roll: number, scale: number) => {
    data.setInt16(AT + 0x6c, tilt, true)
    data.setInt16(AT + 0x6e, roll, true)
    data.setUint32(AT + 0x68, scale, true)
  }
  const turn = () => {
    game.state.turn++
    things.turn()
  }
  return { game, things, person, body, turn }
}

test(
  'stones that rise and trees that grow glide, though the engine gives them no velocity',
  {
    skip,
  },
  () => {
    const { things, person, body, turn } = stone({ render_flags: 0x200, angle: 2040 })
    body(0, 2040, 256)
    things.mission()
    Object.assign(person, { height: 16, angle: 8 })
    body(-32, 4, 288)
    turn()
    const { height, dheight, angle, dangle, tilt, dtilt, roll, droll, scale, dscale } = things
    assert.deepEqual([height[ID], dheight[ID]], [16, 16])
    // The short way round
    assert.deepEqual([angle[ID], dangle[ID]], [8, 16])
    assert.deepEqual([tilt[ID], dtilt[ID]], [-32, -32])
    assert.deepEqual([roll[ID], droll[ID]], [4, 12])
    assert.deepEqual([scale[ID], dscale[ID]], [1.125, 0.125])
    // Then it stands
    turn()
    assert.deepEqual(
      [dheight, dangle, dtilt, droll, dscale].map(way => way[ID]),
      [0, 0, 0, 0, 0]
    )
  }
)

test('a new spark does not come from where the last one with its number went out', { skip }, () => {
  const { things, person, turn } = stone({ class: 7, model: 3, counter: 5 })
  things.mission()
  Object.assign(person, { x: 65100, counter: 6 })
  turn()
  assert.equal(things.dx[ID], 100)
  Object.assign(person, { x: 65400, velocity_x: 20, counter: 0 })
  turn()
  assert.equal(things.dx[ID], 20)
})

test('exact pictures move only what the original moves', { skip }, () => {
  const { game, person, body } = stone()
  const things = new Things(game, () => true)
  things.mission()
  person.height = 16
  body(32, 0, 0)
  game.state.turn++
  things.turn()
  assert.deepEqual([things.height[ID], things.dheight[ID]], [16, 0])
  assert.deepEqual([things.tilt[ID], things.dtilt[ID]], [32, 0])
})
