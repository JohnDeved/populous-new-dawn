import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/world-initialization.ts'
import { spellHudSlots, spellHudRoster } from '../app/spell-visibility.ts'
import { applySpellTestCheat } from '../app/spell-test-cheats.ts'
import { spellButton } from '../app/spell-button.ts'

// 0049daf0, in physical control order. Empty, undiscovered and owned.
// Rows 13, 20, 21 and 23 use the 18-slot probe for browser Ghost Army grants.
const starts = {
  1: '.*....??.........',
  2: '.*.?.....?.......',
  3: '.*.*.............',
  4: '.*?*...?.........',
  5: '.*?*..?*.........',
  6: '.*?*..?*?.?...?..',
  7: '.***?.**.....?...',
  8: '.****?**.?.......',
  9: '.****.**.?..?...?',
  10: '.****.**.........',
  11: '.****.**?.??.....',
  12: '.****.***?*..?...',
  13: '.*****?****..?*?.?',
  14: '.****?*****?**??.',
  15: '.**************.?',
  16: '?**************?.',
  17: '?**************..',
  18: '?**************.?',
  19: '?**************.?',
  20: '.***************??',
  21: '.***************.?',
  22: '.*.**************',
  23: '.*****************',
  79: '.?.....?.........',
}
const special = { 16: 20, 17: 18, 18: 18, 19: 21 }
const models = slots => slots.map(entry => entry?.spell.model)
for (const [level, row] of Object.entries(starts)) {
  test(`spell control layout at level ${level}`, () => {
    const world = createWorld(Number(level))
    const slots = spellHudSlots(world)
    const order = [special[level], 2, 17, 5, 6, 19, 12, 3, 7, 4, 11, 15, 14, 10, 8, 13, 16]
    if (row.length === 18) order.splice(3, 0, 9)
    assert.deepEqual(
      models(slots),
      order.map((model, i) => (row[i] === '.' ? undefined : model))
    )
    assert.deepEqual(
      slots.map(s => s?.visibility),
      Array.from(row, k => ({ '.': undefined, '?': 'undiscovered', '*': 'visible' })[k])
    )
    assert.deepEqual(
      models(slots.filter(Boolean)).toSorted(),
      models(spellHudRoster(world)).toSorted()
    )
  })
}

test('discovery and stock use the same positions and empty frames stay reserved', () => {
  const w = createWorld(1)
  const before = spellHudSlots(w)
  w.shots.bridge = 1
  w.shots.flatten = 1
  const after = spellHudSlots(w)
  assert.equal(before[6].visibility, 'undiscovered')
  assert.equal(after[6].visibility, 'visible')
  assert.equal(before[11], undefined)
  assert.equal(after[11].spell.id, 'flatten')
  assert.deepEqual(models(after.toSpliced(11, 1, undefined)), models(before))
  w.shots.bridge = 0
  w.shots.flatten = 0
  assert.deepEqual(spellHudSlots(w), before)
})

test('the alternate layout reserves Ghost Army even before a grant', () => {
  const w = createWorld(1)
  w.manaWorld.gameFlags |= 8
  const before = spellHudSlots(w)
  assert.equal(before.length, 18)
  assert.equal(before[3], undefined)
  w.shots.ghostArmy = 1
  const after = spellHudSlots(w)
  assert.equal(after[3].spell.model, 9)
  assert.deepEqual(after.toSpliced(3, 1, undefined), before)
})

test('test menu unlocks preserve every spell exactly once', () => {
  const w = createWorld(16)
  assert.equal(applySpellTestCheat(w, 'unlock'), true)
  const slots = spellHudSlots(w)
  assert.equal(slots.length, 20)
  assert.equal(new Set(models(slots)).size, 20)
  assert.ok(slots.every(s => s?.visibility === 'visible'))
})

test('the centered upper pair has a one-pixel narrower Volcano charge track', () => {
  const input = {
    model: 16,
    permanent: true,
    charging: true,
    stock: 0,
    gifts: 0,
    progress: 400000,
    selected: false,
    hovered: false,
  }
  const narrow = spellButton({ ...input, width: 30 }),
    standard = spellButton(input)
  assert.equal(narrow.fills.at(-1).width, 11)
  assert.equal(standard.fills.at(-1).width, 12)
  assert.deepEqual(narrow.sprites, standard.sprites)
})
