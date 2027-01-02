// Braves who are sent from tree to tree with Ctrl. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../bridge/built.ts'
import type { Pointed } from '../bridge/game.ts'
import { IMPROVED, NO_HINTS } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
const [BRAVE, SCENERY, LOG, TREES] = [2, 5, 11, 6]
/** Wood of a log, which is all that somebody can carry. */
const LOAD = 100
const NONE = { ctrlKey: false, shiftKey: false, altKey: false, metaKey: false }
/** Order packet: chooses somebody and nobody else. */
const CHOOSE = 0x7b
const short = (way: number) => (way << 16) >> 16
type Place = { x: number; y: number }
const far = (a: Place, b: Place) => Math.hypot(short(a.x - b.x), short(a.y - b.y))
/** So near to a tree lies what was cut there. */
const AT_TREE = 1000

async function forest(improved: boolean) {
  const game = await begin()
  const { globals, player } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  globals.session_flags_2 |= NO_HINTS
  let under: Omit<Pointed, 'screen'> = {}
  const { page, controls, camera } = connect(game, () => under)
  game.engine.call('set_up_menus')
  let ticks = 0
  const tick = (count = 1) => {
    for (; count; count--) {
      controls.move(0.025)
      controls.aim()
      game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
    }
    camera.at(1, 1)
  }
  const scenery = () => {
    const all: ReturnType<typeof game.view<'scenery'>>[] = []
    game.each(one => void all.push(game.view('scenery', one.address)), SCENERY)
    return all
  }
  const braves: ReturnType<typeof game.view<'person'>>[] = []
  for (let at = player.people; at;) {
    const person = game.view('person', at)
    if (person.model === BRAVE) braves.push(person)
    at = person.next_in_list
  }
  const [brave] = braves
  // Full ones, each far from the others, the nearest first
  const trees: ReturnType<typeof scenery> = []
  const all = scenery().filter(one => one.model <= TREES && one.wood === 4 * LOAD)
  for (const tree of all.toSorted((a, b) => far(a, brave!) - far(b, brave!)))
    if (trees.every(other => far(other, tree) > 2 * AT_TREE)) trees.push(tree)
  game.order(CHOOSE, 1, brave!.id)
  tick(6)
  /** As a player does, with Ctrl for one more order. */
  const clickAt = (place: typeof under, more: Partial<typeof NONE> = {}) => {
    const held = { ...NONE, ...more }
    under = place
    page.fire('pointermove', { clientX: 300, clientY: 200 })
    if (held.ctrlKey) page.fire('keydown', { code: 'ControlLeft', key: 'Control', ...held })
    tick()
    page.fire('mousedown', { button: 0, detail: 1, ...held })
    tick()
    page.fire('mouseup', { button: 0, detail: 1, ...held })
    tick(4)
    if (held.ctrlKey) page.fire('keyup', { code: 'ControlLeft', key: 'Control', ...NONE })
    tick(3)
  }
  const click = (tree: { id: number }, more?: Partial<typeof NONE>) =>
    clickAt({ thing: tree.id }, more)
  const logsAt = (tree: Place) =>
    scenery().filter(one => one.model === LOG && far(one, tree) < AT_TREE).length
  const until = (holds: () => boolean, most = 3000) => {
    for (let i = 0; i < most; i++) {
      if (holds()) return
      tick()
    }
    assert.fail('it never happens')
  }
  return { brave: brave!, trees, click, clickAt, tick, logsAt, until }
}

const CTRL = { ctrlKey: true }

test('with improved gameplay he gets wood from each tree in a row', { skip }, async () => {
  const { brave, trees, click, logsAt, until } = await forest(true)
  const [first, second, third] = trees
  // Trees grow all the time, so what he took counts at once
  const taken: number[] = []
  const logs: number[] = []
  for (const tree of [first!, second!, third!]) click(tree, CTRL)
  for (const [i, tree] of [first!, second!, third!].entries()) {
    const before = tree.wood
    until(() => tree.wood < before)
    taken.push(before - tree.wood)
    if (i) logs.push(logsAt(trees[i - 1]!))
  }
  assert.deepEqual(taken, [LOAD, LOAD, LOAD])
  assert.deepEqual(logs, [1, 1], 'a log lies at each that he has left')
  assert.equal(brave.cargo, LOAD, 'and he has the last one')
})

test(
  'with original gameplay his hands stay full, and the next tree keeps its wood',
  { skip },
  async () => {
    const { brave, trees, click, logsAt, until, tick } = await forest(false)
    const [first, second] = trees
    click(first!, CTRL)
    click(second!, CTRL)
    until(() => brave.cargo === LOAD)
    until(() => far(brave, second!) < AT_TREE / 2)
    const before = second!.wood
    until(() => brave.substate === 4)
    tick(3)
    assert.equal(second!.wood, before)
    assert.equal(logsAt(first!), 0)
  }
)

test('who carries wood home and is sent to a tree puts it down first', { skip }, async () => {
  const { brave, trees, click, logsAt, until } = await forest(true)
  const [first, second] = trees
  click(first!)
  until(() => brave.cargo === LOAD)
  click(second!)
  assert.equal(brave.cargo, 0)
  assert.equal(logsAt(first!), 1)
  const before = second!.wood
  until(() => second!.wood < before)
  assert.equal(brave.cargo, LOAD)
})

test(
  'who is sent for a walk after a tree takes his wood along, as in the original',
  { skip },
  async () => {
    for (const improved of [true, false]) {
      const { brave, trees, click, clickAt, until } = await forest(improved)
      const home = { x: brave.x, y: brave.y }
      click(trees[0]!, CTRL)
      clickAt({ ground: home }, CTRL)
      until(() => brave.cargo === LOAD)
      until(() => far(brave, home) < AT_TREE / 2)
      assert.equal(brave.cargo, LOAD)
    }
  }
)
