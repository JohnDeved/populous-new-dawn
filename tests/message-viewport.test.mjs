import test from 'node:test'
import assert from 'node:assert/strict'
import { campaignCommand } from '../app/campaign-command-runtime.ts'
import { createGameStore } from '../app/game-store.ts'
import { createWorld, requestTutorial } from '../app/model.ts'
import { advanceGame } from '../app/game-clock.ts'
import { addMessage, messageStringId } from '../app/messages.ts'
import { finishLevelStart } from './level-start-fixture.mjs'

const slots = w => w.messages.slots.filter(Boolean)
function publish(w, op, ...values) {
  campaignCommand(
    w,
    op,
    values.map((_, i) => i),
    { fields: values.map(x => [0, x]) }
  )
  return w.messages.slots[w.lastMessage]
}

test('type 1 and 3 producers sample the live game height independently, including starting messages', () => {
  let h = 768
  const store = createGameStore(undefined, () => h)
  store.startMission(15)
  const [intro] = slots(store.getWorld())
  assert.equal(intro.stringId, 1228)
  assert.equal(intro.height, 3276)
  store.startMission(22)
  const [next] = slots(store.getWorld())
  assert.equal(next.stringId, 1229)
  assert.equal(next.height, 3276)
  store.startMission(2)
  const w = finishLevelStart(store.getWorld()),
    first = slots(w).find(m => m.stringId === 641)
  assert.equal(first.height, 3276)
  h = 480
  const general = publish(w, 1176, 103)
  assert.equal(general.stringId, messageStringId(103))
  assert.equal(general.height, 3412)
  h = 900
  const positioned = publish(w, 1177, 68, 204, 96, 308)
  assert.deepEqual(positioned.view, { cell: 0x60cc, payload: 308 })
  assert.equal(positioned.height, 3276)
  h = 1000
  requestTutorial(w, 0x4000000, 1187)
  const mana = slots(w).find(m => m.stringId === 1187)
  assert.equal(mana.height, 3412)
  h = 768
  requestTutorial(w, 0x1000, 593)
  const hint = slots(w).find(m => m.stringId === 593)
  assert.equal(hint.height, 3276)
  assert.deepEqual(
    [first.height, general.height, positioned.height, mana.height],
    [3276, 3412, 3276, 3412]
  )
  assert.equal(
    addMessage(w.messages, 615, () => 0, 480),
    5
  )
  assert.equal(w.messages.slots[5].height, 3412)
  assert.deepEqual(structuredClone(w.messages), w.messages)
  assert.equal(slots(createWorld(15))[0].height, 3412)
})

test('a current checkpoint keeps saved heights and uses the new viewport only for later allocations', async () => {
  let h = 768
  const store = createGameStore({ write: async () => true }, () => h)
  store.startMission(2)
  const w = finishLevelStart(store.getWorld())
  assert.equal(slots(w)[0].height, 3276)
  const positions = structuredClone(w.messages)
  const before = [w.randomState, w.cosmeticRandom.randomState, w.turn, w.soundSerial]
  assert.equal(await store.saveCheckpoint(), true)
  h = 1000
  store.restart()
  assert.equal(slots(finishLevelStart(store.getWorld()))[0].height, 3412)
  assert.equal(store.loadCheckpoint(), true)
  const loaded = store.getWorld()
  assert.deepEqual(loaded.messages, positions)
  assert.deepEqual(
    [loaded.randomState, loaded.cosmeticRandom.randomState, loaded.turn, loaded.soundSerial],
    before
  )
  assert.equal(publish(loaded, 1177, 68, 204, 96, 308).height, 3412)
  assert.equal(slots(loaded)[0].height, 3276)
  h = 900
  assert.equal(publish(loaded, 1174, 102).height, 3276)
  assert.equal(slots(loaded).find(m => m.stringId === 644).height, 3412)
  store.restart()
  assert.deepEqual(
    slots(finishLevelStart(store.getWorld())).map(m => m.height),
    [3276]
  )
})

function visit(h, parts) {
  const w = createWorld(2, 'classic', () => h)
  const clock = { animationTime: 0, animationFrame: 0 }
  const dt = parts.reduce((sum, t) => sum + t, 0)
  assert.ok(Math.abs(dt - 7) < 1e-8)
  for (const t of parts) advanceGame(w, clock, t)
  const first = slots(w).find(m => m.stringId === 641)
  const geometry = [first.height, first.position, first.speed, first.flags, first.age]
  const before = structuredClone(w.messages)
  w.paused = true
  advanceGame(w, clock, 0.5)
  assert.deepEqual(w.messages, before)
  return {
    geometry,
    turn: w.turn,
    rng: w.randomState,
    cosmetic: w.cosmeticRandom.randomState,
    visit: clock.animationFrame,
    sounds: w.sounds.filter(e => [227, 228].includes(e.cue)).map(e => e.cue),
  }
}
test('real Mission 2 opening settles at each native height across frame rates and irregular delta times', () => {
  const irregular = Array.from({ length: 70 }, () => [0.007, 0.013, 0.048, 0.032]).flat()
  const schedules = [...[30, 60, 120, 144].map(rate => Array(7 * rate).fill(1 / rate)), irregular]
  const seen = []
  for (const [h, height] of [
    [480, 3412],
    [768, 3276],
    [900, 3276],
    [1000, 3412],
  ]) {
    const results = schedules.map(parts => visit(h, parts))
    const [first] = results
    assert.deepEqual(first.geometry.slice(0, 2), [height, 65536 - height])
    assert.ok(first.visit > 0 && first.turn > 0)
    assert.ok(first.sounds.includes(227) && first.sounds.includes(228))
    for (const result of results) assert.deepEqual(result, first)
    const { geometry, ...common } = first
    seen.push({ ...common, motion: geometry.slice(2) })
  }
  for (const item of seen) assert.deepEqual(item, seen[0])
})
