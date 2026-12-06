import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld } from '../app/model.ts'
import { createAngelPresentation, requestAngelModel, stepAngelPresentation } from '../app/angel-presentation.ts'
import { initializeStoneHead, stepStoneHeadAnimation } from '../app/stone-head-animation.ts'

test('Angel transition changes only its two completion bits at the terminal visit', () => {
  const state = createAngelPresentation()
  stepAngelPresentation(state)
  requestAngelModel(state, 62)
  state.renderFlags |= 0x800 // Seed the unacknowledged bit to distinguish set-only from replacement.
  const before = state.renderFlags
  assert.equal(before & 0x1c00, 0x1800)
  stepAngelPresentation(state)
  assert.equal(state.morphTimer, 4)
  assert.equal(state.renderFlags, before)
  stepAngelPresentation(state)
  assert.equal(state.morphTimer, 8)
  assert.equal(state.renderFlags, (before & ~0x800) | 0x400)
})

test('ordinary Mission 1 stone-head clock holds only the 0x400-without-0x800 arm', () => {
  const world = createWorld(1)
  const head = world.shrines.find(s => s.model === 45 && s.kind !== 'vault')
  assert.ok(head)
  const initial = initializeStoneHead(head, 1)
  assert.ok(initial)
  for (const [mask, expected] of [[0, 4], [0x400, 0], [0x800, 4], [0xc00, 4]]) {
    const state = structuredClone(initial)
    state.renderFlags = (state.renderFlags & ~0x1c00) | mask
    state.f1 = 0
    stepStoneHeadAnimation(state, state.enabled, 1)
    assert.equal(state.f1, expected, 'clock after mask ' + mask.toString(16))
  }
})
