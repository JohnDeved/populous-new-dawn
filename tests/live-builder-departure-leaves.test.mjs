import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, addUnit, createWorld, nativePosition, tick } from '../app/model.ts'
import { BuilderTask } from '../app/building-workers.ts'
import { processBuilderWork } from '../app/live-construction-runtime.ts'
import { createLivePerson } from '../app/live-people.ts'

// The native task-9 dispatcher operates on actual land and worker fields. Supply
// only the departure subphase and boundary inputs; no claim of natural admission.
const seed = 0x12345678
const draw = seed => {
  const x = (Math.imul(seed, 0x24a1) + 0x24df) >>> 0
  return ((x >>> 13) | (x << 19)) >>> 0
}
function worker(kind = 'temple') {
  const w = createWorld(7, 'scalable')
  const b = addBuilding(w, 'blue', kind, { x: -73, z: 25 }, false, { plan: true })
  const u = addUnit(w, 'blue', 'brave', { x: -75, z: 27 })
  const p = createLivePerson(w, u)
  u.work = b.id
  u.native = null
  const task = (u.builder = {
    task: BuilderTask.Leave,
    busy: 0,
    phase: 0,
    restart: false,
    person: p,
  })
  const pos = nativePosition(w, u)
  const cell = ((pos.y & 65535) >> 9) * 128 + ((pos.x & 65535) >> 9)
  function visit(phase, turn, entry, occupied, timer = 77) {
    Object.assign(p, { assignment: 0x200 | (entry ? 16 : 0), speed: -1, object: 123, timer })
    task.phase = phase
    w.turn = turn
    w.land.buildingIds[cell] = occupied
    w.randomState = seed
    processBuilderWork(w, u, b)
    assert.equal(task.task, BuilderTask.Leave)
    assert.equal(task.person, p)
    assert.equal(u.work, b.id)
    assert.equal(p.assignment & ~16, 0x200)
  }
  return { w, u, p, task, visit }
}

test('departure phase 18: start the turn once and advance only on signed-word countdown to zero', () => {
  const { w, p, task, visit } = worker()
  visit(18, 33, true, 0)
  assert.equal(w.randomState, draw(draw(seed)))
  assert.equal(task.phase, 18)
  assert.equal(p.assignment & 16, 0)
  assert.equal(p.timer, 4)
  assert.ok(p.speed > 0)
  assert.equal(p.turnAngle, (p.heading + (draw(seed) % 796) - 398) & 2047)
  for (const [initial, expectedTimer, nextPhase] of [
    [5, 4, 18],
    [2, 1, 18],
    [1, 0, 21],
    [0, -1, 18],
    [-32768, 32767, 18],
  ]) {
    visit(18, 34, false, 0, initial)
    assert.equal(p.timer, expectedTimer)
    assert.equal(task.phase, nextPhase)
    assert.equal(p.assignment & 16, nextPhase === 21 ? 16 : 0)
    assert.equal(p.speed, -1)
    assert.equal(w.randomState, seed)
  }
})

test('departure phase 6 stops only on entry; caller checks low ten occupancy bits every 32 turns', () => {
  const { w, u, p, task, visit } = worker()
  for (const entry of [true, false])
    for (const cargo of [0, 1])
      for (const turn of [31, 32])
        for (const occupied of [0, 0x400, 0x401]) {
          u.cargo = cargo
          visit(6, turn, entry, occupied)
          const advance = turn === 32 && (occupied & 1023) !== 0
          assert.equal(task.phase, advance ? 2 : 6)
          assert.equal(p.assignment & 16, advance ? 16 : 0)
          assert.equal(p.timer, 77)
          assert.equal(w.randomState, seed)
          assert.equal(p.speed, entry ? 0 : -1)
          assert.equal(p.object, entry ? (cargo ? 80 : 48) : 123)
        }
})

test('departure clear-site completion tests low ten occupancy bits on multiples of four only', () => {
  for (const kind of ['temple', 'boatHouse']) {
    const { w, p, task, visit } = worker(kind)
    for (const entry of [false, true])
      for (const turn of [3, 4])
        for (const occupied of [0, 0x400, 0x401]) {
          visit(19, turn, entry, occupied)
          const advance = turn === 4 && (occupied & 1023) === 0
          assert.equal(task.phase, advance ? 21 : 19)
          assert.equal(p.assignment & 16, advance ? 16 : 0)
          assert.equal(p.timer, 77)
          assert.equal(w.randomState, entry ? draw(draw(seed)) : seed)
          if (entry) {
            assert.ok(p.speed > 0)
            assert.equal(p.flags2 & 0x1080, 0x1080)
            // This supplied Boat House's entrance bearing is 1024 native angle units.
            assert.equal(
              p.turnAngle,
              kind === 'temple' ? draw(seed) & 2047 : (1024 + (draw(seed) & 1023) - 512) & 2047
            )
          } else assert.equal(p.speed, -1)
        }
  }
})

test('world ticks carry a supplied departing worker through Turn, FaceSite, Settle, Ready', () => {
  const { w, u, p, task } = worker()
  p.assignment = 16
  task.phase = 18
  const observations = []
  for (let i = 0; i < 13; i++) {
    tick(w, 1 / 12)
    assert.equal(u.builder.person, p)
    observations.push([task.phase, p.timer])
  }
  assert.deepEqual(observations, [
    [18, 4],
    [18, 3],
    [18, 2],
    [18, 1],
    [21, 0],
    [5, 0],
    [5, 5],
    [5, 4],
    [5, 3],
    [5, 2],
    [5, 1],
    [6, 0],
    [6, 0],
  ])
})
