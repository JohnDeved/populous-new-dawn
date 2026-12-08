import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { addMessage, PAUSED_MANA_HINT_STRING_ID } from '../app/messages.ts'
import { rightClickSpellCharging, spellChargingCommand } from '../app/spell-charging.ts'
import { SPELLS } from '../app/world-rules.ts'
import { createWorldState } from '../app/world-state.ts'
import { tick } from '../app/world-turn.ts'

// Exercise the shipped spell-card handler without replacing its event guards or
// charging implementation. Only the event and synchronous store are supplied.
const page = ts.createSourceFile(
  'page.tsx', readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8'),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX
)
const handlers = []
function findHandler(node) {
  if (ts.isJsxAttribute(node) && node.name.getText(page) === 'onContextMenu') {
    const expression = node.initializer?.expression?.getText(page)
    if (expression?.includes('rightClickSpellCharging')) handlers.push(expression)
  }
  ts.forEachChild(node, findHandler)
}
findHandler(page)
assert.equal(handlers.length, 1)
const bindContextMenu = Function(
  'world', 's', 'undiscovered', 'store', 'spellChargingCommand', 'rightClickSpellCharging',
  'return (' + handlers[0] + ')'
)
const blast = SPELLS.find(spell => spell.id === 'blast')

for (const [name, publishes, charging] of [
  ['resume', 1, true],
  ['blocked', 0, false],
  ['no click', 0, false],
  ['pause', 1, false],
  ['replacement', 1, true],
  ['Ctrl-primary', 0, false],
]) test(`Mission 6 mana reminder: ${name}`, () => {
  const world = createWorldState(6)
  world.manaWorld.spells[0].available = 1 << blast.model
  world.charging = false
  world.shots.blast = 0
  world.manaTribes[0].available = 100
  tick(world, 1 / 12)

  const { messages } = world
  const slot = messages.slots.findIndex(message => message?.nativeId === -255)
  assert.ok(slot >= 0)
  assert.equal(messages.slots[slot].stringId, PAUSED_MANA_HINT_STRING_ID)
  const other = addMessage(messages, 679, () => 0)
  if (name === 'blocked') world.manaWorld.gameFlags |= 32
  if (name === 'pause') {
    world.charging = true
    world.manaWorld.spells[0].disabled &= ~2
  }
  if (name === 'replacement') messages.slots[slot] = { ...messages.slots[other], serial: messages.slots[slot].serial }

  const expected = structuredClone(messages)
  if (name === 'resume') expected.slots[slot] = null
  const randomBefore = structuredClone([world.randomState, world.cosmeticRandom])
  const soundsBefore = structuredClone(world.sounds)
  let writes = 0, prevented = false
  const store = { change: fn => { writes++; fn(world) } }
  if (name !== 'no click') {
    bindContextMenu(world, blast, false, store, spellChargingCommand, rightClickSpellCharging)({
      button: name === 'Ctrl-primary' ? 0 : 2, ctrlKey: name === 'Ctrl-primary', shiftKey: false,
      preventDefault() { prevented = true },
    })
    assert.ok(prevented)
  }

  assert.equal(writes, publishes)
  assert.equal(world.charging, charging)
  assert.deepEqual(messages, expected)
  assert.deepEqual([world.randomState, world.cosmeticRandom], randomBefore)
  assert.deepEqual(world.sounds, soundsBefore)
  for (let i = 0; i < 5; i++) tick(world, 1 / 12)
  assert.equal(messages.slots[slot]?.serial, expected.slots[slot]?.serial)
  assert.equal(messages.slots[other]?.stringId, 679)
  assert.equal(messages.tutorialHistory, expected.tutorialHistory)
})
