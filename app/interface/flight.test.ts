import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Flight } from './flight.ts'
import type { SpriteItem } from './items.ts'

const thing = (flies: number, x: number): SpriteItem => ({
  kind: 'sprite',
  file: 'hfx0-0',
  picture: 1,
  x,
  y: 0,
  width: 8,
  height: 8,
  flies,
})

test('a thing flies evenly between two ticks, but a new flight begins at its own place', () => {
  const flight = new Flight()
  const middle = (tickPart = 0.5) => {
    let shown = NaN
    const card = { picture: (_picture: number, x: number) => (shown = x) }
    const view = { moment: { tickPart } }
    flight.draw(...([view, card] as unknown as Parameters<Flight['draw']>))
    return shown
  }
  const places = [thing(-1, 400), thing(1, 420), thing(-1, 50), thing(1, 60)].map(now => {
    flight.show([now], false)
    return middle()
  })
  assert.deepEqual(places, [400, 410, 50, 55])
  // A tick that comes early finds it still on the way to the one before
  flight.show([thing(1, 80)], false)
  assert.deepEqual(
    [-0.5, 0, 0.5].map(part => middle(part)),
    [55, 60, 70]
  )
  // What is new in it begins only at its time
  flight.show([thing(-1, 300)], false)
  assert.deepEqual(
    [-0.5, 0, 0.5].map(part => middle(part)),
    [70, 300, 300]
  )
})
