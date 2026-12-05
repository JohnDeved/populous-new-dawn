import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { addMessage, messageIcon, PAUSED_MANA_HINT_STRING_ID } from '../app/messages.ts'
import { requestTutorial } from '../app/world-effects.ts'

const type3 = '/original/message.png'
const type1 = '/original/message-type1.png'

test('actual Mana reminder keeps type 3 art after clearing the replacement flag and reloading', async () => {
  const store = createGameStore()
  const world = store.getWorld()
  requestTutorial(world, 0x4000000, PAUSED_MANA_HINT_STRING_ID)
  const slot = world.messages.slots.findIndex(m => m?.stringId === PAUSED_MANA_HINT_STRING_ID)
  assert.notEqual(slot, -1)
  const hint = world.messages.slots[slot]
  assert.equal(hint.nativeId, -255)
  assert.equal(hint.flags & 1, 0)
  assert.equal(messageIcon(hint), type3)
  await store.saveCheckpoint()
  assert.equal(store.loadCheckpoint(), true)
  assert.notEqual(store.getWorld(), world)
  const restored = store.getWorld().messages.slots[slot]
  assert.deepEqual(restored, hint)
  assert.equal(messageIcon(restored), type3)
})

test('ordinary notifications and genuine popups keep their art; neither identifier alone defines the Mana reminder', () => {
  const state = createGameStore().getWorld().messages
  const notification = state.slots[addMessage(state, 42, () => 0)]
  const popup = state.slots[addMessage(state, PAUSED_MANA_HINT_STRING_ID, () => 0, 480, 1)]
  assert.equal(messageIcon(notification), type3)
  assert.equal(messageIcon(popup), type1)
  assert.equal(messageIcon({ ...popup, stringId: 43, nativeId: -255 }), type1)
})
