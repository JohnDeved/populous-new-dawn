import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld } = await loadSceneFixture()
const { createLivePerson } = await import('../app/live-people.ts')
const { chooseFollowers } = await import('../app/scene-input-runtime.ts')
const { hudTaskPeople } = await import('../app/follower-tasks-runtime.ts')

// Native 0045174b -> 004518c0. Drive the game's actual single-person HUD
// command, not the nearest helper. Positions and Idle/Selected rows are
// supplied controls, not naturally played turns or a browser interaction.
test('task HUD picks the first eligible minimum at the snapped camera cell', () => {
  const w = createWorld(1)
  w.inputMask = 0
  w.manaWorld.gameFlags &= ~32
  const base = w.units.filter(u => u.team === 'blue' && u.kind === 'brave').slice(0, 3)
  assert.deepEqual(
    base.map(u => u.id),
    [13, 14, 15]
  )
  function run({ rows, category = 2, selected = [], nearby = false, cameraX = 0xfffe, model = 2 }) {
    w.units = rows.map(([idx, dx, dy, state = 19, flags = 0]) => {
      const u = base[idx]
      u.native = createLivePerson(w, u)
      Object.assign(u.native, { state, x: (0xff00 + dx) & 65535, y: (0x100 + dy) & 65535 })
      u.native.flags4 |= flags
      return u
    })
    w.castingTribes[0].flags = nearby ? 128 : 0
    w.selected = [...selected]
    const before = w.randomState
    const people = hudTaskPeople(w)
    assert.deepEqual(
      people.map(p => [p.x, p.y]),
      rows.map(([, x, y]) => [(0xff00 + x) & 65535, (0x100 + y) & 65535])
    )
    let changed = 0
    chooseFollowers(
      {
        world: w,
        overviewStage: 0,
        cameraPosition: { x: cameraX, y: 0 },
        onChange() {
          changed++
        },
      },
      model,
      { shiftKey: false, ctrlKey: false },
      false,
      category
    )
    assert.equal(changed, 1)
    assert.equal(w.randomState, before)
    return w.selected
  }
  // Point is 0xfffe, snapped center 0xff00. Distances sqrt(101) and 10
  // both truncate to 10: an untruncated metric or raw cursor picks 14 instead.
  assert.deepEqual(
    run({
      rows: [
        [0, 10, 1],
        [1, 10, 0],
      ],
    }),
    [13]
  )
  assert.deepEqual(
    run({
      rows: [
        [1, 10, 0],
        [0, 10, 1],
      ],
    }),
    [14]
  )
  assert.deepEqual(
    run({
      rows: [
        [0, 0, 0],
        [1, 250, 0],
      ],
    }),
    [13]
  )
  // East seam: the candidate across 65535 is 350 units away, not 65186.
  assert.deepEqual(
    run({
      rows: [
        [0, 350, 0],
        [1, -400, 0],
      ],
    }),
    [13]
  )
  assert.deepEqual(run({ rows: [[0, 6143, 0]], nearby: true }), [13])
  assert.deepEqual(run({ rows: [[0, 6144, 0]], nearby: true }), [])
  assert.deepEqual(run({ rows: [[0, 6144, 0]], nearby: false }), [13])
  assert.deepEqual(
    run({
      rows: [
        [0, 2, 0, 22],
        [1, 5, 0],
      ],
    }),
    [14]
  )
  assert.deepEqual(
    run({
      rows: [
        [0, 2, 0, 19, 0x800],
        [1, 5, 0],
      ],
    }),
    [14]
  )
  assert.deepEqual(
    run({
      rows: [
        [0, 2, 0],
        [1, 5, 0],
      ],
      selected: [13],
    }),
    [13, 14]
  )
  assert.deepEqual(
    run({
      rows: [
        [0, 2, 0],
        [1, 5, 0, 22],
      ],
      selected: [14],
      category: 1,
    }),
    []
  )
  assert.deepEqual(run({ rows: [[0, 2, 0]], model: 3 }), [])
})
