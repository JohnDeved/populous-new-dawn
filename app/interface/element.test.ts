import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Card } from '../parts.ts'
import { Element, type View } from './element.ts'
import { area, type Item } from './items.ts'

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })
const red = (x: number, width: number, more = {}): Item =>
  area('#ff0000', box(x, 0, width, 9), more)

/** Real pixels of the sheets in a picture, and what is to be painted of each. */
function seen(element: Element, tickPart = 1) {
  const screen = { width: 640, height: 480, scale: 2.25, ratio: 1, panel: 100 }
  const view = { screen, moment: { tickPart, turnPart: 1 } } as unknown as View
  const found: { x: number; width: number; changed: unknown }[] = []
  const sheet: Card['sheet'] = (one, x, _y, width) => {
    found.push({ x, width, changed: one.changed })
    one.changed = undefined
  }
  element.draw(view, { sheet } as Card)
  return found
}

test('sheets that stand still meet at a whole pixel, and a moving one keeps its size', () => {
  const element = new Element('test')
  element.show([red(0, 11), red(11, 10, { glide: 'one' }), red(21, 10)])
  const [first, second, third] = seen(element)
  assert.deepEqual([first!.x, first!.width], [0, 25])
  assert.deepEqual([second!.x, second!.width], [25, 23])
  assert.deepEqual([third!.x, third!.width], [47, 23])
  element.show([red(0, 11), red(12, 10, { glide: 'one' }), red(21, 10)])
  assert.equal(seen(element, 0.5)[1]!.x, Math.round(11.5 * 2.25))
  assert.equal(seen(element, 0.5)[1]!.width, 23)
})

test('only what looks different is painted again', () => {
  const element = new Element('test')
  const two = (right: string) => [red(0, 10), area(right, box(10, 0, 5, 9))]
  element.show(two('#00ff00'))
  assert.deepEqual(seen(element)[0]!.changed, box(0, 0, 15, 9))
  element.show(two('#00ff00'))
  assert.equal(seen(element)[0]!.changed, undefined)
  element.show(two('#0000ff'))
  assert.deepEqual(seen(element)[0]!.changed, box(10, 0, 5, 9))
  assert.throws(() => element.show([red(NaN, 5)]))
})
