import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addMessage, messageText, stepMessages } from '../app/messages.ts'
import { requestTutorial } from '../app/world-effects.ts'
import { random } from '../app/native-math.ts'
import { createWorldState } from '../app/world-state.ts'
import { tick } from '../app/world-turn.ts'

function fixture(mission, { full = false, charging = false } = {}) {
  const w = createWorldState(mission)
  // Controlled fixture: give each real mission the same charging and stock inputs.
  w.manaWorld.spells[0].available = 1 << 2
  w.charging = charging
  w.shots.blast = full ? 15 : 0
  requestTutorial(w, 0x200000, 603)
  w.messages.nextSerial = 6
  const nearby = addMessage(w.messages, 1220, () => 0, 480, 1)
  w.lastMessage = nearby
  return [w, nearby]
}
const hint = w => w.messages.slots.find(m => m?.stringId === 1187)
function pulse(w) {
  w.manaTribes[0].available = 100
  tick(w, 1 / 12)
}

for (const mission of [6, 10]) {
  test(`M${mission} paused Blast emits authored message once`, () => {
    const [w, nearby] = fixture(mission)
    pulse(w)
    assert.equal(w.manaWorld.manaFlags & 1, 1)
    assert.equal(w.manaWorld.levelFlags & 0x1000000, 0x1000000)
    const message = hint(w)
    assert.ok(message)
    assert.equal(message.nativeId, -255)
    assert.equal(message.serial, 7)
    assert.equal(message.lifetime, 0)
    assert.equal(message.flags & 0x20201, 0x20000)
    assert.match(messageText(1187), /wasting Mana/)
    assert.equal(w.messages.slots[nearby]?.stringId, 1220)
    assert.equal(w.lastMessage, nearby)
    assert.equal(w.routeNotice?.serial, 1)
    pulse(w)
    assert.equal(w.messages.slots.filter(m => m?.stringId === 1187).length, 1)
    const next = addMessage(w.messages, 1220, () => 0)
    assert.equal(w.messages.slots[next]?.serial, 8)
    for (let i = 0; i < 256; i++) stepMessages(w.messages)
    assert.equal(hint(w), message)
  })
}

for (const [mission, options] of [[5, {}], [11, {}], [6, { full: true }], [6, { charging: true }]]) {
  test(`M${mission} negative control ${JSON.stringify(options)}`, () => {
    const [w] = fixture(mission, options)
    pulse(w)
    assert.equal(hint(w), undefined)
    assert.equal(w.manaWorld.levelFlags & 0x1000000, 0)
  })
}

test('direct dispatch consumes only one cosmetic RNG draw', () => {
  const [w] = fixture(6)
  const simulation = w.randomState
  const cosmetic = { ...w.cosmeticRandom }
  random(cosmetic)
  requestTutorial(w, 0x4000000, 1187)
  assert.ok(hint(w))
  assert.equal(w.randomState, simulation)
  assert.deepEqual(w.cosmeticRandom, cosmetic)
  assert.equal(w.sounds.filter(event => event.cue === 0xe3).length, 1)
  const state = structuredClone(w.messages)
  w.messages = state
  w.messages.slots[w.messages.slots.indexOf(hint(w))] = null
  requestTutorial(w, 0x4000000, 1187)
  assert.equal(hint(w), undefined)
  assert.equal(w.manaWorld.levelFlags & 0x1000000, 0)
  assert.equal(w.sounds.filter(event => event.cue === 0xe3).length, 1)
  assert.deepEqual(w.cosmeticRandom, cosmetic)
})

function fullQueue(w) {
  while (w.messages.slots.includes(null)) addMessage(w.messages, 1220, () => 0)
}
test('saturated queue with no aged standard slot declines safely; tick consumes opportunity', () => {
  const [w, alternate] = fixture(6)
  fullQueue(w)
  w.messages.slots[alternate].age = 999
  const serial = w.messages.nextSerial
  const simulation = w.randomState
  const cosmetic = { ...w.cosmeticRandom }
  requestTutorial(w, 0x4000000, 1187)
  assert.equal(w.randomState, simulation)
  assert.deepEqual(w.cosmeticRandom, cosmetic)
  assert.equal(w.messages.nextSerial, serial)
  assert.equal(hint(w), undefined)
  assert.equal(w.messages.tutorialHistory & 0x4000000, 0x4000000)
  delete w.messages.tutorialHistory
  for (const message of w.messages.slots) message.flags &= ~1
  pulse(w)
  assert.equal(w.manaWorld.levelFlags & 0x1000000, 0x1000000)
  assert.equal(w.messages.nextSerial, serial)
  assert.equal(hint(w), undefined)
  w.messages.slots[12] = null
  pulse(w)
  assert.equal(hint(w), undefined)
})

test('saturated queue replaces oldest aged standard slot but not alternate slot', () => {
  const [w, alternate] = fixture(6)
  fullQueue(w)
  w.messages.slots[alternate].age = 999
  w.messages.slots[10].age = 5
  w.messages.slots[12].age = 5
  const serial = w.messages.nextSerial
  requestTutorial(w, 0x4000000, 1187)
  assert.equal(w.messages.nextSerial, serial + 1)
  assert.equal(w.messages.slots[10], hint(w))
  assert.equal(w.messages.slots[12].stringId, 1220)
  assert.equal(w.messages.slots[alternate].age, 999)
})
