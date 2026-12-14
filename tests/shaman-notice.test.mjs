import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { addMessage, messageText, stepMessages } from '../app/messages.ts'
import { select, command, tick } from '../app/model.ts'
import { random } from '../app/native-math.ts'
import { requestTutorial } from '../app/world-effects.ts'
import { createWorldState } from '../app/world-state.ts'
import { finishLevelStart } from './level-start-fixture.mjs'

const notice = w => w.messages.slots.find(m => m?.stringId === 593)
const dispatch = w => requestTutorial(w, 0x1000, 593)
const cues = w => w.sounds.filter(event => event.cue === 227)

test('Mission 2 death queues the original one-shot hint and keeps the campaign slot across Load', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(2)
  const w = finishLevelStart(store.getWorld())
  select(w, 'shaman')
  assert.equal(
    command(
      w,
      w.units.find(u => u.id === 13)
    ),
    true
  )
  for (let turn = 0; turn < 2000 && !w.respawn; turn++) tick(w, 1 / 12)
  assert.ok(w.respawn > 0)
  assert.equal(w.messages.slots[w.lastMessage]?.stringId, 641)
  assert.notEqual(w.message, 'Your shaman will reincarnate.')
  assert.equal(notice(w).flags, 0x202d1)
  assert.equal(notice(w).lifetime, 48)
  assert.equal(w.messages.tutorialHistory & 0x1000, 0x1000)
  assert.equal(cues(w).filter(s => s.turn === w.turn).length, 1)
  await store.saveCheckpoint()
  assert.ok(store.loadCheckpoint())
  const loaded = store.getWorld()
  assert.notEqual(loaded, w)
  assert.deepEqual(loaded.messages, w.messages)
  assert.equal(loaded.respawn, w.respawn)
  assert.equal(loaded.randomState, w.randomState)
  for (let i = 0; i < 48; i++) stepMessages(loaded.messages)
  assert.equal(notice(loaded), undefined)
  const before = structuredClone(loaded.messages)
  dispatch(loaded)
  assert.deepEqual(loaded.messages, before)
  const remaining = Math.round(loaded.respawn * 12)
  for (let turn = 0; turn < remaining; turn++) tick(loaded, 1 / 12)
  assert.equal(loaded.respawn, 0)
  assert.equal(
    loaded.units.filter(u => u.team === 'blue' && u.kind === 'shaman' && !u.ghost).length,
    1
  )
  assert.equal(notice(loaded), undefined)
  store.restart()
  assert.equal(store.getWorld().messages.tutorialHistory & 0x1000, 0)
})

test('593 matches original slot, popup timing and expiry for the supplied seed', () => {
  const w = createWorldState(2)
  w.messages.nextSerial = 7
  w.cosmeticRandom.randomState = 0xabcdef01
  w.messages.tutorialHistory = 16
  const simulation = w.randomState,
    cosmetic = { ...w.cosmeticRandom }
  random(cosmetic)
  dispatch(w)
  dispatch(w)
  const m = notice(w)
  assert.deepEqual(m, {
    age: 0,
    position: 0,
    serial: 7,
    stringId: 593,
    flags: 0x202d1,
    height: 3412,
    speed: 1268,
    lifetime: 48,
  })
  assert.equal(
    messageText(m.stringId),
    'The Shaman has been killed but, provided you have some Followers left, she will be reincarnated on the Reincarnation Site.'
  )
  assert.equal(w.messages.nextSerial, 8)
  assert.equal(w.messages.tutorialHistory, 0x1010)
  assert.equal(cues(w).length, 1)
  assert.equal(w.randomState, simulation)
  assert.deepEqual(w.cosmeticRandom, cosmetic)
  for (let i = 1; i <= 47; i++) {
    stepMessages(w.messages)
    assert.equal(notice(w), m)
    assert.equal(m.lifetime, 48 - i)
    assert.equal(!!(m.flags & 2), i === 10)
    m.flags &= ~2
  }
  stepMessages(w.messages)
  assert.equal(notice(w), undefined)
})

test('blocked or mismatched hint requests preserve history, random state and sound', () => {
  for (const [key, flag] of [
    ['gameFlags', 2],
    ['manaFlags', 8],
    ['landFlags', 8],
    ['landFlags', 0x2000000],
    ['landFlags', 0x4000000],
    ['flags', 0x10000],
  ]) {
    const w = createWorldState(2)
    const owner = { landFlags: w.land, flags: w.castingTribes[0] }[key] ?? w.manaWorld
    owner[key] |= flag
    const before = structuredClone([w.messages, w.sounds, w.randomState, w.cosmeticRandom])
    dispatch(w)
    requestTutorial(w, 0x4000000, 593)
    requestTutorial(w, 0x1000, 1187)
    assert.deepEqual([w.messages, w.sounds, w.randomState, w.cosmeticRandom], before, key)
  }
})

test('an unreplaceable full queue consumes only the hint opportunity', () => {
  const w = createWorldState(2)
  while (w.messages.slots.includes(null)) addMessage(w.messages, 641, () => 0)
  const before = structuredClone([
    w.messages.slots,
    w.messages.nextSerial,
    w.sounds,
    w.cosmeticRandom,
  ])
  dispatch(w)
  assert.equal(w.messages.tutorialHistory, 0x1000)
  assert.deepEqual([w.messages.slots, w.messages.nextSerial, w.sounds, w.cosmeticRandom], before)
})
