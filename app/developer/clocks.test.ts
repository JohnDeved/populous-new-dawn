import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../game/game.ts'
import { Clocks, type Watched } from './clocks.ts'
import { Meter } from './meter.ts'

test('the clocks measure every part, and leave nothing behind', async () => {
  let time = 0
  const calls: unknown[] = []
  class Rules {
    tick(options: unknown) {
      calls.push(options)
      time += 5
    }
  }
  const layer = { draw: () => (time += 3) }
  const renderer = { render: () => void (time += 4) }
  const timer = { begin() {}, end: async () => ({ start: 0, end: 0, delta: 9 }) }
  const inside = { renderer, timer, layers: { land: layer } }
  const draw = () => {
    time += 1
    layer.draw()
    renderer.render()
  }
  const picture = { draw, inside: () => inside }
  const game = new Rules()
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
      ['rules, turns', 5],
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
