import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Card } from '../parts.ts'
import { enlarged, panelOf, screenOf } from '../screen.ts'
import { Element, type View } from './element.ts'
import { area, type Item } from './items.ts'

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })
const red = (x: number, width: number, more = {}): Item =>
  area('#ff0000', box(x, 0, width, 9), more)

const screen = screenOf({ width: 1440, height: 1080, ratio: 1 })
const show = (element: Element, items: Item[]) => element.show(items, false, screen)

const complaints: string[] = []
const complain = (_: unknown, { name }: Element) => complaints.push(name)

/** Real pixels of the sheets in a picture, and what is to be painted of each. */
function seen(element: Element, tickPart = 1) {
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
  const element = new Element('test', complain)
  show(element, [red(0, 11), red(11, 10, { glide: 'one' }), red(21, 10)])
  const [first, second, third] = seen(element)
  assert.deepEqual([first!.x, first!.width], [0, 25])
  assert.deepEqual([second!.x, second!.width], [25, 23])
  assert.deepEqual([third!.x, third!.width], [47, 23])
  show(element, [red(0, 11), red(12, 10, { glide: 'one' }), red(21, 10)])
  assert.equal(seen(element, 0.5)[1]!.x, Math.round(11.5 * 2.25))
  assert.equal(seen(element, 0.5)[1]!.width, 23)
})

test('a unit has as many hard pixels as its size allows, also where more of the world is seen', () => {
  const window = { width: 1920, height: 1080, ratio: 1, wide: true }
  for (const far of [1, 1.5, 2.25]) {
    const own = enlarged(screenOf(window, { seen: far }))
    for (const [on, unit] of [
      [own, [3, 3]],
      [panelOf(own), [3, 3]],
      [enlarged(screenOf({ ...window, width: 2560, height: 1440 }, { seen: far })), [3, 3]],
      [
        panelOf(enlarged(screenOf({ ...window, width: 2560, height: 1440 }, { seen: far }))),
        [4, 3],
      ],
    ] as const) {
      const element = new Element('test', complain)
      element.show([red(0, 10)], false, on)
      const units: unknown[][] = []
      const sheet: Card['sheet'] = (...given) => void units.push(given.slice(5, 7))
      const view = { screen: on, moment: { tickPart: 1, turnPart: 1 } } as unknown as View
      element.draw(view, { sheet } as Card)
      assert.deepEqual(units, [unit])
    }
  }
})

test('what glides goes on evenly when a tick comes early', () => {
  const element = new Element('test', complain)
  for (const x of [0, 10, 20]) show(element, [red(x, 10, { glide: 'one' })])
  const places = [-1, -0.5, 0, 0.5, 1].map(part => seen(element, part)[0]!.x)
  assert.deepEqual(
    places,
    [0, 5, 10, 15, 20].map(x => Math.round(x * 2.25))
  )
})

/** Where the graphics card draws the pictures that fly, and an M if there is a model. */
function flown(element: Element, tickPart: number) {
  const found: unknown[] = []
  const sine = () => {
    found[0] = 'M'
    return 0x10000
  }
  const game = { engine: { data: { getInt32: sine } }, globals: {} }
  const view = { game, screen, moment: { tickPart, turnPart: 1 } } as unknown as View
  const picture = (_: number, x: number) => void found.push(Math.round(x))
  element.draw(view, { picture } as unknown as Card)
  return found
}

test('what lands in an early tick is shown to the end of its way', () => {
  const element = new Element('test', complain)
  for (const x of [0, 10]) show(element, [{ kind: 'sprite', flies: 1, x, y: 0 } as Item])
  show(element, [])
  assert.deepEqual(
    [-0.7, -0.1, 0, 0.5].map(part => flown(element, part)),
    [[3], [9], [], []]
  )
  show(element, [])
  assert.deepEqual(flown(element, -0.5), [])
})

test('a model comes and goes with its page, also in an early tick', () => {
  const element = new Element('test', complain)
  show(element, [{ kind: 'model', flies: 1, spin: 0, faces: [] } as unknown as Item])
  assert.deepEqual(flown(element, -0.5), ['M'])
  show(element, [])
  assert.deepEqual(flown(element, -0.5), [])
})

test('only what looks different is painted again', () => {
  const element = new Element('test', complain)
  const two = (right: string) => [red(0, 10), area(right, box(10, 0, 5, 9))]
  show(element, two('#00ff00'))
  assert.deepEqual(seen(element)[0]!.changed, box(0, 0, 15, 9))
  show(element, two('#00ff00'))
  assert.equal(seen(element)[0]!.changed, undefined)
  show(element, two('#0000ff'))
  assert.deepEqual(seen(element)[0]!.changed, box(10, 0, 5, 9))
  assert.throws(() => show(element, [red(NaN, 5)]))
})

test('nothing far beside the window is painted', () => {
  const element = new Element('test', complain)
  show(element, [red(-9000, 90_000)])
  assert.deepEqual(seen(element)[0]!.changed, box(-640, 0, 3 * 640, 9))
  show(element, [red(9000, 9)])
  assert.equal(seen(element)[0]!.width, 0)
})

test('a part that cannot be drawn stops no other one', () => {
  const element = new Element('test', complain)
  show(element, [{ kind: 'model', flies: 1 } as unknown as Item, red(0, 9)])
  assert.equal(seen(element).length, 1)
  assert.equal(seen(element).length, 1)
  assert.deepEqual(complaints, ['test'])
})
