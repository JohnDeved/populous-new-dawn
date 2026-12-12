import assert from 'node:assert/strict'
import test from 'node:test'
import { cast, createWorld, tick } from '../app/model.ts'
import { createGameStore, migrateCheckpoint } from '../app/game-store.ts'
import { AUDIO_CUES } from '../app/audio.ts'
import { sinkingStoneHeight } from '../app/reincarnation.ts'

function prepare(w = createWorld(17)) {
  const shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
  w.shots.armageddon = 1
  w.selected = [shaman.id]
  assert.ok(cast(w, 'armageddon', { x: shaman.x + 1, z: shaman.z }))
  for (let i = 0; i < 180 && !w.effects.some(f => f.armageddon); i++) tick(w, 1 / 12)
  assert.equal(w.effects.find(f => f.armageddon).armageddon.terrainRemaining, 128)
  return w
}

const cues = w => w.sounds.filter(s => s.cue === 197)
const dust = w => w.effects.filter(f => f.sprite?.sequence === 'startStoneDust')
test('Mission 17 Armageddon lowers slots 7 to 0 on staggered owner clocks and resumes mid-descent', () => {
  const w = prepare()
  const start = w.turn
  w.effectCounter = 19
  let restored
  for (let visit = 1; visit <= 105; visit++) {
    tick(w, 1 / 12)
    if (visit === 1) assert.equal(w.effectCounter, 23)
    if (visit === 18) restored = migrateCheckpoint(structuredClone(w))
    else if (restored) tick(restored, 1 / 12)
    const starts = []
    for (let owner = 0; owner < 4; owner++) {
      for (let i = 0; i < 8; i++) {
        const first = 6 - owner + i * 8
        const height = sinkingStoneHeight(w, owner, 7 - i)
        if (visit < first) assert.equal(height, undefined)
        else {
          starts.push(first)
          const ground = w.stoneDescent[owner].heights[7 - i]
          assert.ok(Number.isInteger(ground))
          assert.equal(height, visit - first >= 31 ? null : ground - 8 * (visit - first + 1))
        }
      }
    }
    assert.deepEqual(
      cues(w).map(c => c.turn - start),
      starts.sort((a, b) => a - b)
    )
    assert.deepEqual(
      dust(w).map(f => f.turnsRemaining),
      starts.map(t => t + 40 - visit).filter(n => n > 0)
    )
    if (restored) {
      assert.deepEqual(restored.stoneDescent, w.stoneDescent)
      assert.deepEqual(cues(restored), cues(w))
      assert.deepEqual(dust(restored), dust(w))
    }
  }
  assert.equal(cues(w).length, 32)
  assert.ok(AUDIO_CUES.includes(197))
})
test('Armageddon skips disabled sites and ineligible tribes without reserving their effect counters', () => {
  const w = prepare()
  w.effectCounter = 255
  w.castingTribes[0].flags |= 0x10000
  w.manaTribes[1].active = false
  w.manaTribes[2].defeatTimer = 97
  w.manaTribes[3].defeatTimer = 96
  tick(w, 1 / 12)
  assert.equal(w.effectCounter, 0)
  tick(w, 1 / 12)
  assert.deepEqual(
    w.stoneDescent.map(d => d.tribe),
    [3]
  )
  assert.equal(cues(w).length, 1)
  assert.equal(sinkingStoneHeight(w, 0, 7), undefined)
  assert.equal(typeof sinkingStoneHeight(w, 3, 7), 'number')
})

test('a current checkpoint resumes the stone sequence and rejects missing or malformed active descent without writes', async () => {
  let saved,
    writes = 0
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = value
      writes++
      return true
    },
  }
  const store = createGameStore(io)
  store.startMission(17)
  const w = prepare(store.getWorld())
  for (let i = 0; i < 18; i++) tick(w, 1 / 12)
  assert.ok(await store.saveCheckpoint())
  const reader = createGameStore(io)
  assert.ok(await reader.restoreCheckpoint())
  assert.ok(reader.loadCheckpoint())
  const copy = reader.getWorld()
  for (let n = 0; n < 87; n++) {
    tick(w, 1 / 12)
    tick(copy, 1 / 12)
  }
  assert.deepEqual(copy.stoneDescent, w.stoneDescent)
  assert.deepEqual(cues(copy), cues(w))
  assert.equal(cues(copy).length, 32)
  reader.restart()
  assert.equal(reader.getWorld().stoneDescent, undefined)
  const row = saved.world.stoneDescent[0]
  for (const bad of [
    undefined,
    null,
    [{ ...row, tribe: 4 }],
    [row, row],
    Array(1),
    [{ ...row, heights: Array(8) }],
    [{ ...row, firstTurn: -1 }],
    [{ ...row, heights: [] }],
    [{ ...row, heights: Array(8).fill(1.25) }],
  ]) {
    saved.world.stoneDescent = bad
    const fresh = createGameStore(io)
    assert.equal(await fresh.restoreCheckpoint(), false)
    assert.equal(fresh.getCheckpointReadStatus(), 'incompatible')
    assert.equal(fresh.loadCheckpoint(), false)
    assert.deepEqual(saved.world.stoneDescent, bad)
    assert.equal(writes, 1)
  }
})

test('unfilled slots do not advance the next stone deadline', () => {
  const w = prepare()
  w.effectCounter = 7
  // Represent a partially populated site as the opening sequence does.
  w.levelStart.push({
    tribe: 0,
    phase: 4,
    wave: null,
    carriers: [],
    stoneTurns: [0, 0, 0, 0, 0, null, null, null],
  })
  for (let i = 1; i <= 3; i++) w.castingTribes[i].flags |= 0x10000
  for (let i = 0; i < 25; i++) tick(w, 1 / 12)
  assert.deepEqual(cues(w), [])
  tick(w, 1 / 12)
  assert.equal(cues(w).length, 1)
  assert.equal(typeof sinkingStoneHeight(w, 0, 4), 'number')
  assert.equal(sinkingStoneHeight(w, 0, 7), undefined)
})
