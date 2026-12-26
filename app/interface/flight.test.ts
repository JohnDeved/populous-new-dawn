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
  const middle = () => {
    let shown = NaN
    const card = { picture: (_picture: number, x: number) => (shown = x) }
    const view = { moment: { tickPart: 0.5 } }
    flight.draw(...([view, card] as unknown as Parameters<Flight['draw']>))
    return shown
  }
  const places = [thing(-1, 400), thing(1, 420), thing(-1, 50), thing(1, 60)].map(now => {
    flight.show([now], false)
    return middle()
  })
  assert.deepEqual(places, [400, 410, 50, 55])
})
