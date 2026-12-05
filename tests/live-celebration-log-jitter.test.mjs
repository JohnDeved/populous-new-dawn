import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, addUnit } from '../app/model.ts'
import { createLivePerson, initializeLiveCelebration } from '../app/live-people.ts'
import { browserPosition } from '../app/world-coordinates.ts'
const seed = 0x2466aff0
function draw(s) {
  const n = Number((BigInt(s) * 9377n + 9439n) & 0xffffffffn)
  return ((n >>> 13) | (n << 19)) >>> 0
}
const summary = []
test('M3 celebration loose-log centering and same-state native jitter', () => {
  for (const [x, y] of [
    [65513, 26],
    [4, 65519],
    [43721, 21955],
  ])
    for (const cargo of [0, 100, 201]) {
      const w = createWorld(3)
      const a = addUnit(w, 'blue', 'brave', browserPosition({ x, y }))
      a.native ??= createLivePerson(w, a)
      assert.deepEqual([a.native.x, a.native.y], [x, y])
      a.native.cargo = cargo
      w.randomState = seed
      const base = w.trees.length,
        id = w.nextId,
        beforeSound = w.soundSerial
      initializeLiveCelebration(w, a)
      const logs = w.trees.slice(base)
      const nr = Math.ceil(cargo / 100)
      assert.equal(logs.length, nr)
      assert.equal(w.nextId, id + nr)
      assert.equal(w.soundSerial, beforeSound + nr)
      assert.ok(w.sounds.filter(e => e.serial > beforeSound).every(e => e.cue === 11))
      assert.equal(a.native.cargo, 0)
      assert.deepEqual([a.native.x, a.native.y], [x, y])
      let s = draw(seed) // celebration initialization independently consumes one draw (zero cargo arm)
      const points = []
      for (const [i, t] of logs.entries()) {
        const offsets = [(s = draw(s)) & 63, (s = draw(s)) & 63]
        const tx = ((x & 0xfe00) + 288 - offsets[0]) & 65535,
          ty = ((y & 0xfe00) + 288 - offsets[1]) & 65535
        const signed = n => (n << 16) >> 16
        const actual = [
          (Math.round(t.x * 256) + 2048) & 65535,
          (-Math.round(t.z * 256) - 2048) & 65535,
        ]
        assert.deepEqual(actual, [tx, ty])
        assert.deepEqual([t.x, t.z], [signed(tx - 2048) / 256, -signed(ty + 2048) / 256])
        assert.deepEqual([t.id, t.logs, t.model, t.sceneryBirth], [id + i, 1, 11, 'loose-log'])
        points.push({ id: t.id, coord: actual, offsets })
      }
      assert.equal(w.randomState, s)
      summary.push({
        x,
        y,
        cargo,
        initialTrees: base,
        logs: points,
        randomState: s,
        cues: w.soundSerial - beforeSound,
        cargoLeft: a.native.cargo,
      })
    }
  assert.equal(summary.length, 9)
  for (const rows of [summary.slice(0, 3), summary.slice(3, 6), summary.slice(6, 9)]) {
    assert.equal(rows[0].randomState, 1450879636)
    assert.equal(rows[1].randomState, 1686489754)
    assert.equal(rows[2].randomState, 111389098)
  }
})
