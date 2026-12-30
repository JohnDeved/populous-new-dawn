import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../bridge/game.ts'
import { Clocks, type Watched } from './clocks.ts'
import { Meter } from './meter.ts'

test('the clocks measure every part, and leave nothing behind', async () => {
  let time = 0
  const calls: unknown[] = []
  class Engine {
    tick(options: unknown) {
      calls.push(options)
      time += 5
    }
  }
  const layer = { draw: () => (time += 3) }
  const renderer = { render: () => void (time += 4) }
  const timer = { begin() {}, end: async () => ({ start: 0, end: 9, delta: 9 }) }
  const inside = { renderer, timer, layers: { land: layer } }
  const draw = () => {
    time += 1
    layer.draw()
    renderer.render()
  }
  const picture = { draw, inside: () => inside }
  const game = new Engine()
  const plain = { ...layer }
  const meter = new Meter(() => time)
  const clocks = new Clocks(game as unknown as Game, { picture } as unknown as Watched, meter)
  clocks.put()
  meter.begin(0)
  game.tick({ turn: true })
  picture.draw()
  meter.end()
  await Promise.resolve()
  const { sections, card, work } = meter.summary(0, 1)
  assert.deepEqual(
    sections.filter(({ average }) => average).map(({ name, average }) => [name, average]),
    [
      ['engine, turns', 5],
      ['picture, without these:', 1],
      ['- land', 3],
      ['to the card', 4],
    ]
  )
  assert.equal(work.average, 13)
  assert.equal(card?.average, 9)
  assert.deepEqual(calls, [{ turn: true }])
  clocks.take()
  assert.deepEqual(Object.keys(game), [])
  assert.equal(picture.draw, draw)
  assert.equal(layer.draw, plain.draw)
})

test('a picture that draws another one on its way is measured once', () => {
  const begun: boolean[] = []
  let active = false
  const timer = {
    begin() {
      assert.ok(!active, 'the timer runs already')
      begun.push((active = true))
    },
    end: async () => ((active = false), null),
  }
  let within = 0
  const renderer = {
    render() {
      if (within++ < 2) renderer.render()
      if (within > 5) throw new Error('broken')
    },
  }
  const picture = { inside: () => ({ renderer, timer, layers: {} }) }
  const clocks = new Clocks(
    { tick() {} } as unknown as Game,
    { picture } as unknown as Watched,
    new Meter(() => 0)
  )
  clocks.put()
  for (let i = 0; i < 3; i++) renderer.render()
  assert.throws(() => renderer.render(), /broken/)
  assert.throws(() => renderer.render(), /broken/)
  assert.equal(begun.length, 5)
})

test('a pass has a name, and does not pay for the one before it', async () => {
  // The second begins while the first still runs, as on cards with tiles
  const times = [
    { start: 10, end: 14, delta: 4 },
    { start: 11, end: 17, delta: 6 },
    { start: 20, end: 21, delta: 1 },
  ]
  let next = 0
  const timer = { begin() {}, end: async () => times[next++]! }
  let target: object | null = null
  const renderer = { render() {}, getRenderTarget: () => target }
  const glow = { width: 40, height: 30, texture: { name: 'glow' } }
  const film = {
    draw() {
      target = glow
      renderer.render()
      renderer.render()
      target = null
    },
  }
  const hd = { look() {}, drawers: { film, rays: undefined } }
  const picture = { inside: () => inside }
  const inside = { renderer, timer, layers: {}, stage: { hd } }
  const meter = new Meter(() => 0)
  const game = { tick() {} } as unknown as Game
  const clocks = new Clocks(game, { picture } as unknown as Watched, meter)
  clocks.put()
  meter.begin(0)
  film.draw()
  renderer.render()
  meter.end()
  await Promise.resolve()
  assert.deepEqual(
    meter.passes([0]).map(({ name, card, share }) => [name, card, share]),
    [
      ['film: glow 40x30', 4, 1],
      ['film: glow 40x30, 2', 3, 1],
      ['window', 1, 1],
    ]
  )
  assert.equal(meter.card[0], 8)
})
