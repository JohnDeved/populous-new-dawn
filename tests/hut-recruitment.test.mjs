import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { createWorld, tick } from '../app/model.ts'

function opening(world = createWorld(1)) {
  while (world.turn < 143) tick(world, 1 / 12)
  const byId = (a, b) => a.id - b.id
  const huts = world.buildings.filter(b => b.kind === 'hut' && b.team === 'blue').sort(byId)
  const people = world.units
    .filter(u => u.kind === 'brave' && u.team === 'blue' && u.idleTurns === 19)
    .sort(byId)
  assert.deepEqual(
    huts.map(b => [b.id, b.counter]),
    [
      [36, 143],
      [37, 143],
    ]
  )
  assert.equal(people.length, 2)
  assert.deepEqual(
    people.map(u => u.work),
    [null, null]
  )
  return { world, huts, people }
}

test('Mission 1 ordinary autonomous recruitment carries both idle Braves home', () => {
  const { world, people } = opening()
  tick(world, 1 / 12)
  assert.deepEqual(
    people.map(u => [u.work, u.path.length]),
    [
      [36, 2],
      [37, 2],
    ]
  )
  while (world.turn < 167) tick(world, 1 / 12)
  assert.deepEqual(
    people.map(u => u.inside),
    [36, 37]
  )
})

for (const flag of [8, 32])
  test('Mission 1 game flag ' + flag + ' vetoes autonomous recruitment only while set', () => {
    const { world, people } = opening()
    world.manaWorld.gameFlags |= flag
    tick(world, 1 / 12)
    assert.deepEqual(
      people.map(u => [u.work, u.path.length]),
      [
        [null, 0],
        [null, 0],
      ]
    )
    world.manaWorld.gameFlags &= ~flag
    while (world.turn < 159) tick(world, 1 / 12)
    assert.deepEqual(
      people.map(u => u.work),
      [null, null]
    )
    tick(world, 1 / 12)
    assert.deepEqual(
      people.map(u => u.work),
      [36, 37]
    )
  })

for (const control of ['congestion', 'full'])
  test('Mission 1 checks ' + control + ' after the Hut entry clock', () => {
    const { world, huts, people } = opening()
    const entry = huts[0].admission
    if (control === 'congestion') {
      entry.flags3 |= 64
      entry.entering = 1
    } else {
      entry.entering = 3
      entry.entryTimer = 2
    }
    tick(world, 1 / 12)
    assert.equal(entry.entering, control === 'congestion' ? 0 : 3)
    assert.deepEqual(
      people.map(u => u.work),
      [null, 37]
    )
    tick(world, 1 / 12)
    assert.equal(entry.entering, 0)
    assert.equal(entry.flags3 & 64, 0)
    while (world.turn < 160) tick(world, 1 / 12)
    assert.deepEqual(
      people.map(u => u.work),
      [36, 37]
    )
  })

test('a late Hut keeps its own recruitment phase across a current checkpoint', async () => {
  let checkpoint
  const io = {
    write: async (_, value) => {
      checkpoint = structuredClone(value)
      return true
    },
    read: async () => ({ checkpoint, completed: [], incompatible: false }),
  }
  const store = createGameStore(io)
  store.startMission(1)
  const { world, huts, people } = opening(store.getWorld())
  huts[0].counter--
  tick(world, 1 / 12)
  assert.deepEqual(
    people.map(u => u.work),
    [null, 37]
  )
  assert.equal(await store.saveCheckpoint(), true)
  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  const loaded = fresh.getWorld()
  for (const w of [world, loaded]) {
    const pair = people.map(person => w.units.find(u => u.id === person.id))
    assert.equal(w.turn, 144)
    assert.deepEqual(
      pair.map(u => u.work),
      [null, 37]
    )
    tick(w, 1 / 12)
    assert.deepEqual(
      pair.map(u => u.work),
      [36, 37]
    )
    while (w.turn < 167) tick(w, 1 / 12)
    assert.deepEqual(
      pair.map(u => u.inside),
      [36, 37]
    )
  }
  fresh.restart()
  const restarted = opening(fresh.getWorld())
  tick(restarted.world, 1 / 12)
  assert.deepEqual(
    restarted.people.map(u => u.work),
    [36, 37]
  )
})
