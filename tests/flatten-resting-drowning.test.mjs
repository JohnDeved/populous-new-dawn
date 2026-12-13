import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { SPELLS, cast, command, setSelection, supportsFollower, tick } from '../app/model.ts'
import { rightClickSpellCharging } from '../app/spell-charging.ts'

const BRAVE = 217
const CASTER = 212
const ENTRY = 7552
const SAVE = 7560
const LAST = 7568
const ENTRY_CUE = 17

// Source: the original game's person dispatch 0x004d32b0, run with this one person supplied,
// tribe view 0, and the terrain notifications supplied through 7552. Each row is sampled after
// that turn.
// Row: [x, y, h, state, previousState, life].
// 7548 is the turn that changes if a notified 17 only gets motion over strictly lower ground.
// 7552 is water entry: cue 17 and one effect.
// 7568 is the threshold: it raises cue 16 and no effect, so there is no second splash.
const NATIVE = new Map([
  [7540, [16636, 12957, 97, 19, 17, 1000]],
  [7541, [16634, 12860, 68, 19, 17, 1000]],
  [7546, [16634, 12405, 3, 17, 19, 1000]],
  [7547, [16634, 12320, 0, 17, 19, 1000]],
  [7548, [16634, 12409, 1, 17, 19, 1000]],
  [7551, [16634, 12670, 1, 17, 19, 1000]],
  [7552, [16634, 12753, 0, 2, 17, 1000]],
  [7553, [16653, 12787, -16, 2, 17, 1000]],
  [7560, [16729, 12803, -128, 2, 17, 1000]],
  [7567, [16805, 12819, -240, 2, 17, 1000]],
  [7568, [16805, 12779, -256, 3, 2, 0]],
])

const native = p => [p.x, p.y, p.h, p.state, p.previousState, p.life]
const entryCues = w => w.sounds.filter(event => event.cue === ENTRY_CUE && event.owner === BRAVE)
const splashes = w => w.effects.filter(f => f.kind === 'splash').length

const step = w => {
  const from = w.turn
  tick(w, 1 / 12)
  assert.equal(w.turn, from + 1)
  return w.turn
}

const expectNative = (at, p) => {
  const row = NATIVE.get(at)
  if (row) assert.deepEqual(native(p), row, `0x004d32b0 sample at ${at}`)
}

// Runs a world from SAVE through LAST. The drowning is owned by stepOwnedLiveImpulse and ends at
// the native threshold. Every turn is checked, and the function returns comparable samples.
const finishDrowning = world => {
  assert.equal(world.turn, SAVE)
  const u = world.units.find(unit => unit.id === BRAVE)
  assert.ok(u)
  const p = u.native
  assert.ok(p)
  assert.equal(p.model, 2)
  assert.equal(u.flight, p, 'flight owner is the native person')
  assert.deepEqual(native(p), NATIVE.get(SAVE))
  assert.equal(u.hp, 50)

  const cues = new Set(entryCues(world))
  let count = splashes(world)
  let h = p.h
  let counter = p.counter
  const samples = []
  while (world.turn < LAST) {
    const at = step(world)
    assert.equal((p.counter - counter) & 255, 1, `one person visit at ${at}`)
    assert.ok(p.h < h, `sinking at ${at}`)
    assert.ok(
      entryCues(world).every(event => cues.has(event)),
      `no second entry cue at ${at}`
    )
    assert.ok(splashes(world) <= count, `no second splash at ${at}`)
    expectNative(at, p)
    if (at < LAST) {
      assert.equal(p.state, 2, `drowning at ${at}`)
      assert.equal(u.native, p, `same native person at ${at}`)
      assert.equal(u.flight, p, `same flight owner at ${at}`)
      assert.equal(u.hp, 50)
      assert.equal(world.units.includes(u), true)
    }
    samples.push({
      turn: at,
      native: native(p),
      hp: u.hp,
      owned: u.flight === p,
      listed: world.units.includes(u),
    })
    h = p.h
    counter = p.counter
    count = splashes(world)
  }
  assert.equal(u.hp, 0)
  assert.equal(u.flight, undefined)
  assert.equal(world.units.includes(u), false)
  assert.equal(splashes(world), 0, 'no second splash at the threshold')
  return samples
}

test('Mission 23 Flatten lowers resting Brave 217 into water through live physics, then drowns the same native person across checkpoint resume', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(23)
  const w = store.getWorld()
  tick(w, 160 / 12)
  assert.equal(w.turn, 160)
  const flatten = SPELLS.find(spell => spell.id === 'flatten')
  assert.ok(flatten)
  rightClickSpellCharging(w, flatten, { ctrlKey: true, shiftKey: false })
  while (w.turn < 7504) step(w)
  setSelection(w, [BRAVE])
  assert.equal(command(w, { x: 57, z: -59 }), true)
  while (w.turn < 7528) step(w)
  setSelection(w, [CASTER])
  assert.equal(cast(w, 'flatten', { x: 57, z: -55 }), true)
  while (w.turn < 7536) step(w)

  const u = w.units.find(unit => unit.id === BRAVE)
  assert.ok(u)
  const p = u.native
  assert.ok(p)
  assert.equal(p.model, 2)
  assert.deepEqual([p.state, p.previousState], [19, 17])
  assert.equal(u.hp, 50)
  assert.equal(u.flight, undefined)
  assert.equal(splashes(w), 0)

  const before = new Set(entryCues(w))
  const heard = new Set()
  let h = p.h
  let counter = p.counter
  let count = splashes(w)
  while (w.turn < SAVE) {
    const at = step(w)
    assert.equal(u.native, p, `same native person at ${at}`)
    assert.equal(w.units.includes(u), true)
    assert.equal(u.hp, 50)
    assert.equal((p.counter - counter) & 255, 1, `one person visit at ${at}`)
    expectNative(at, p)
    for (const event of entryCues(w)) if (!before.has(event)) heard.add(event)
    if (at < ENTRY) {
      assert.ok(p.state === 19 || p.state === 17, `resting at ${at}`)
      assert.equal(u.flight, undefined, `no flight owner at ${at}`)
      assert.equal(heard.size, 0, `no entry cue at ${at}`)
      assert.equal(splashes(w), 0, `no splash at ${at}`)
    } else {
      assert.equal(p.state, 2, `drowning at ${at}`)
      assert.equal(u.flight, p, `flight owner is the native person at ${at}`)
      assert.equal(heard.size, 1, `entry cue once at ${at}`)
      if (at === ENTRY) {
        assert.equal(supportsFollower(w, u), false)
        assert.equal(splashes(w), 1, 'entry splash')
      } else {
        assert.ok(p.h < h, `sinking at ${at}`)
        assert.ok(splashes(w) <= count, `no second splash at ${at}`)
      }
    }
    h = p.h
    counter = p.counter
    count = splashes(w)
  }

  assert.equal(await store.saveCheckpoint(), true)
  const expected = finishDrowning(w)
  assert.deepEqual(
    expected.map(sample => sample.turn),
    [7561, 7562, 7563, 7564, 7565, 7566, 7567, 7568]
  )

  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  const restored = store.getWorld()
  assert.deepEqual(finishDrowning(restored), expected)
})
