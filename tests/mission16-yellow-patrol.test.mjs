import assert from 'node:assert/strict'
import test from 'node:test'
import { addUnit, createWorld, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { campaignRules } from '../app/campaign-command-runtime.ts'
import { campaignPersonCount, withCampaignTribe } from '../app/campaign-runtime.ts'
import { requestTraining } from '../app/computer.ts'
import { availableTrainingPeople } from '../app/computer-selection.ts'
import { createLivePerson, syncLivePersonCells } from '../app/live-people.ts'
import { computerSelectionWorld, stepComputerTasks } from '../app/computer-runtime.ts'
import script from '../app/original-script-sixteen.json' with { type: 'json' }

const person = u => u.entry?.person ?? u.native ?? u.flight ?? u.fight?.motion
const training = w => w.campaignAIs[2].tasks.filter(t => t.flags & 1 && t.type === 6)
const patrols = w => w.campaignAIs[2].tasks.filter(t => t.flags & 1 && t.type === 24)

test('Yellow patrol source keeps strict population conditions and staffing-first ordering', () => {
  const s = script.tribes[2]
  assert.equal(s.sha256, '22ece8e21540d8ca760230842a2eed1dde60f229e1fbccf050a08701525d7bc7')
  assert.deepEqual(
    s.codes.slice(613, 639),
    [
      1000, 1012, 151, 15, 1003, 1006, 1092, 8, 28, 15, 56, 1004, 1002, 1000, 1012, 152, 28, 1003,
      1006, 1092, 31, 37, 57, 56, 1004, 1002,
    ]
  )
  assert.deepEqual(
    [151, 152, 15, 28].map(i => s.fields[i]),
    [
      [2, 1147],
      [2, 1148],
      [0, 3],
      [0, 2],
    ]
  )
  const w = createWorld(16)
  w.turn = 127 // Supplied boundary, with the unmodified zero specialist population.
  withCampaignTribe(w, 2, () => campaignRules(w))
  assert.equal(patrols(w).length, 0)
  assert.deepEqual(
    w.campaignAIs[2].tasks.filter(t => t.flags & 1).map(t => t.type),
    [7, 7, 7, 7, 7]
  )
})

test('ordinary Yellow trains Preachers and dispatches moving patrol/sermon orders with Save/Load', async () => {
  let checkpoint
  const io = {
    read: async () => ({
      checkpoint: structuredClone(checkpoint),
      completed: [],
      incompatible: false,
    }),
    write: async (key, value) => {
      assert.equal(key, 'latest')
      checkpoint = structuredClone(value)
      return true
    },
  }
  const store = createGameStore(io)
  store.startMission(16)
  const w = store.getWorld()
  assert.equal(w.units.filter(u => u.team === 'yellow' && u.kind === 'preacher').length, 0)
  let firstPatrol
  while (w.turn < 640) {
    tick(w, 1 / 12)
    if (w.turn === 61) {
      assert.equal(w.randomState, 241535291)
      assert.equal(training(w).length, 0)
    }
    if (w.turn === 62) {
      assert.equal(w.randomState, 4157778237)
      assert.deepEqual(
        training(w).map(t => t.target),
        [285]
      )
    }
    if (w.turn === 180) {
      const school = w.buildings.find(b => b.id === 285)
      assert.deepEqual(
        school.admission.occupants.filter(Boolean).sort((a, b) => a - b),
        [103, 105]
      )
      for (const id of [103, 105]) {
        const u = w.units.find(u => u.id === id)
        const p = person(u)
        const order = currentPersonOrder(w.buildingOrders, p)
        assert.deepEqual([u.kind, u.inside, order.model, order.a], ['brave', 285, 8, 285])
        assert.equal(w.objectCells.objects.get(id), p)
      }
    }
    if (patrols(w).length && !firstPatrol) firstPatrol = w.turn
  }
  assert.equal(firstPatrol, 640)
  assert.equal(w.units.filter(u => u.team === 'yellow' && u.kind === 'preacher').length, 3)
  assert.deepEqual(
    patrols(w)[0]
      .route.slice(0, 3)
      .map(r => r.marker),
    [17, 19, 20]
  )
  assert.ok(await store.saveCheckpoint())
  const fresh = createGameStore(io)
  assert.ok(await fresh.restoreCheckpoint())
  assert.ok(fresh.loadCheckpoint())
  const replay = fresh.getWorld()
  assert.notEqual(replay, w)
  assert.deepEqual(replay, w)
  const initial = new Map(
    w.units.filter(u => u.team === 'yellow' && u.kind === 'preacher').map(u => [u.id, [u.x, u.z]])
  )
  while (w.turn < 1000) {
    tick(w, 1 / 12)
    tick(replay, 1 / 12)
  }
  assert.deepEqual(replay, w)
  const preachers = w.units.filter(u => initial.has(u.id))
  assert.ok(preachers.some(u => u.x !== initial.get(u.id)[0] || u.z !== initial.get(u.id)[1]))
  assert.deepEqual(
    preachers
      .map(u => currentPersonOrder(w.buildingOrders, person(u))?.model)
      .sort((a, b) => a - b),
    [17, 17, 25]
  )
  // Single-marker Preachers take only the native command-3 move (0x4cedd0 phase 5,
  // #1059) and preach on arrival, on the markers they previously guarded.
  assert.deepEqual(
    preachers
      .filter(u => currentPersonOrder(w.buildingOrders, person(u))?.model === 17)
      .map(u => [u.x, u.z])
      .sort(([a], [b]) => a - b),
    [
      [-97, 36.99609375],
      [-81.0078125, 28.99609375],
    ]
  )
  for (const u of preachers) {
    assert.equal(w.objectCells.objects.get(u.id), person(u))
    assert.equal(u.hp > 0, true)
  }
})

for (const [kind, count, expected, markers] of [
  ['preacher', 2, 0, []],
  ['preacher', 3, 1, [17, 19, 20]],
  ['warrior', 3, 0, []],
  ['warrior', 4, 1, [11, 13, 15]],
])
  test(`supplied Yellow ${count} ${kind}s uses strict patrol threshold`, () => {
    const w = createWorld(16)
    // Supplied specialist census isolates the condition, not natural training.
    for (const u of w.units.filter(u => u.team === 'yellow' && u.kind === 'brave').slice(0, count))
      u.kind = kind
    w.turn = 127
    withCampaignTribe(w, 2, () => campaignRules(w))
    const active = w.campaignAIs[2].tasks.filter(t => t.flags & 1)
    assert.deepEqual(
      active.map(t => t.type),
      [7, 7, 7, 7, 7, ...Array(expected).fill(24)]
    )
    if (expected)
      assert.deepEqual(
        patrols(w)[0]
          .route.slice(0, 3)
          .map(r => r.marker),
        markers
      )
  })

for (const [model, building, attribute, preference, expected] of [
  [6, 284, 8, 80, 4],
  [5, 285, 5, 20, 2],
])
  test(`supplied model${model} task uses its school preference, not Warrior preference`, () => {
    const w = createWorld(16)
    w.turn = 1 // Avoid the ordinary producer; isolate the native task6 dispatcher.
    if (model === 5) w.buildings.find(b => b.id === building).kind = 'spyHut'
    const ai = w.campaignAIs[2]
    ai.attributes[7] = 0
    ai.attributes[attribute] = preference
    withCampaignTribe(w, 2, () => {
      assert.ok(requestTraining(ai, 0, model, 20, () => building))
      stepComputerTasks(w, 2)
    })
    const task = ai.tasks.find(t => t.flags & 1 && t.type === 6)
    assert.equal(task.remaining, expected)
  })

test('Yellow training follows school order and the original availability threshold', () => {
  const base = createWorld(16)
  while (base.turn < 61) tick(base, 1 / 12)
  // Supply the probe's census and one completed school at a time. Busy flags
  // vary the pool independently of the 40-person percentage calculation.
  const temple = base.buildings.find(b => b.id === 285)
  assert.equal(campaignPersonCount(base, 2), 12)
  for (let i = 12; i < 40; i++) {
    const u = addUnit(base, 'yellow', 'brave', temple)
    u.native = createLivePerson(base, u)
    u.native.state = 17 // Idle, with a record that can carry the supplied reservation.
  }
  syncLivePersonCells(base)
  assert.equal(campaignPersonCount(base, 2), 40)
  for (const [kind, attribute, percentage] of [
    ['temple', 6, 20],
    ['spyHut', 5, 5],
    ['camp', 7, 25],
    ['firewarriorHut', 8, 25],
  ]) {
    for (const count of [4, 5, 6]) {
      const w = structuredClone(base)
      withCampaignTribe(w, 2, () => {
        w.buildings.find(b => b.id === 285).kind = kind
        w.buildings.find(b => b.id === 284).progress = 0
        assert.equal(w.ai.attributes[attribute], percentage)
        const selection = computerSelectionWorld(w, 2)
        const idle = selection.world.people.filter(
          p => availableTrainingPeople({ ...selection.world, people: [p] }) === 1
        )
        for (const p of idle.slice(count)) selection.sources.get(p.id).computerAssignment = 1
        assert.equal(availableTrainingPeople(computerSelectionWorld(w, 2).world), count)
        w.randomState = 0x12345678
        stepComputerTasks(w, 2)
        assert.equal(
          w.randomState,
          0x32be789b,
          kind + ' must draw once even when full capacity is unavailable'
        )
        assert.deepEqual(
          training(w).map(t => [t.target, t.requested]),
          count < 5 ? [] : [[285, 0]],
          kind
        )
      })
    }
  }

  // A separate browser-model control admits all four schools at once. The
  // draws below select indices 0, 1, 2 and 3 of the original ordered list.
  for (const [seed, school] of [
    [3, 285],
    [4, 280],
    [1, 281],
    [2, 284],
  ]) {
    const w = structuredClone(base)
    withCampaignTribe(w, 2, () => {
      w.buildings.find(b => b.id === 280).kind = 'spyHut'
      w.buildings.find(b => b.id === 281).kind = 'camp'
      w.randomState = seed
      stepComputerTasks(w, 2)
      assert.deepEqual(
        training(w).map(t => t.target),
        [school]
      )
    })
  }
})
