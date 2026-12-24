import test from 'node:test'
import assert from 'node:assert/strict'
import { createConvertWild } from '../app/convert-wild.ts'
import { createGameStore } from '../app/game-store.ts'
import { collisionWorld, createLivePerson, registerLivePerson, stepLiveWildShore } from '../app/live-people.ts'
import { acceptLivePath } from '../app/live-pathfinding.ts'
import { createWorld, effect, nativeCellPoint, nativePosition, tick } from '../app/model.ts'
import { objectsInCell } from '../app/object-cells.ts'
import { restingCellCollision } from '../app/person-collision.ts'
import { attachPersonRoute, motionRouteReferences } from '../app/person-routes.ts'

const cellOf = p => ((p.x >>> 8) & 254) | (p.y & 0xfe00)
const pointOf = p => [p.x, p.y, p.h]
const who = (w, id) => w.units.find(u => u.id === id)
const person = (w, id) => who(w, id).native
const entry = p => !!(p.flags2 & 0x40000000)
const step = (w, turns = 1) => {
  for (let i = 0; i < turns; i++) tick(w, 1 / 12)
}
const code = (w, p) => {
  const c = collisionWorld(w)
  return restingCellCollision(c.cell(p), c.walkMask, p)
}
const registered = (w, id, p) => {
  assert.equal(w.objectCells.objects.get(id), p)
  assert.ok([...objectsInCell(w.objectCells, cellOf(p))].includes(p))
}

function injectController(w, counter = 172) {
  // The controller is injected; the effect pass, targets and terrain are stock.
  // Playback deliberately does not inject a person state or claim a paid spell.
  const point = nativeCellPoint(0x64de), fx = effect(w, 'convertWild', point, true)
  fx.convertWild = createConvertWild(nativePosition(w, point), 3, counter, true)
  fx.team = 'green'
  fx.duration = Infinity
  return fx
}

function fixture() {
  let envelope
  const io = {
    read: async () => ({ checkpoint: envelope && structuredClone(envelope), completed: [] }),
    write: async (_, data) => {
      envelope = structuredClone(data)
      return true
    },
  }
  const store = createGameStore(io)
  store.startMission(6)
  const w = store.getWorld()
  const reload = async () => {
    assert.equal(await store.saveCheckpoint(false), true)
    const fresh = createGameStore(io)
    assert.equal(await fresh.restoreCheckpoint(), true)
    assert.equal(fresh.loadCheckpoint(), true)
    return fresh.getWorld()
  }
  return { w, reload }
}

test('the stock footprint still replaces only dry #82 on the first scan', () => {
  const w = createWorld(6), fx = injectController(w), dry = who(w, 82)
  const ids = new Set(w.units.map(u => u.id))
  step(w, 3)
  assert.equal(fx.convertWild.counter, 175)
  assert.equal(who(w, 82), dry)
  assert.deepEqual([80, 81, 82].map(id => {
    const p = person(w, id)
    return [cellOf(p), code(w, p)]
  }), [[0x5ed8, 4], [0x62e0, 4], [0x5ee2, 0]])
  step(w)
  assert.equal(w.turn, 4)
  assert.equal(fx.convertWild.counter, 176)
  assert.equal(who(w, 82), undefined)
  assert.equal(w.units.filter(u => !ids.has(u.id) && u.team === 'green' && u.kind === 'brave').length, 1)
  assert.equal(w.spellCasts[3][17], 0, 'not a paid cast')
  for (const id of [80, 81]) assert.equal(who(w, id).team, 'wild')
})

test('a first-visit Convert scan admits its two newly materialized coastal people before movement', async () => {
  const { w, reload } = fixture()
  const ids = [80, 81]
  for (const id of ids) {
    assert.equal(person(w, id), null)
    assert.equal(w.objectCells.objects.has(id), false)
  }
  injectController(w, 175)
  step(w)
  const people = ids.map(id => person(w, id))
  assert.deepEqual(people.map(p => [p.state, p.substate, p.counter, p.timer, entry(p), p.heading]), [
    [8, 3, 1, 63, false, 1792],
    [8, 3, 1, 63, false, 256],
  ])
  assert.equal(who(w, 82), undefined)
  assert.equal(w.spellCasts[3][17], 0)
  const start = people.map(pointOf)
  for (const p of people) registered(w, p.id, p)
  const restored = await reload()
  step(w)
  step(restored)
  for (const [i, p] of people.entries()) {
    assert.notDeepEqual(pointOf(p), start[i])
    assert.equal(person(w, p.id), p)
    registered(w, p.id, p)
    registered(restored, p.id, person(restored, p.id))
    assert.deepEqual(person(restored, p.id), p)
  }
})

test('only a new same-turn Convert entry can claim an empty shoreline cell record', () => {
  for (const scenario of ['accepted', 'detached', 'repeat', 'occupied']) {
    const w = createWorld(6), u = who(w, 80)
    const p = createLivePerson(w, u)
    u.native = p
    // T0 seeds 255. Make the next visit eligible so each owner check is exercised.
    p.counter = 0
    p.state = 8
    p.substate = 3
    p.flags2 = (p.flags2 | 0x40000000) >>> 0
    const created = new Set(scenario === 'detached' ? [] : [p])
    const entered = new Set(scenario === 'repeat' ? [] : [p])
    const owner = scenario === 'occupied' ? createLivePerson(w, u) : null
    if (owner) registerLivePerson(w, owner)
    const before = structuredClone(p)
    const accepted = scenario === 'accepted'
    assert.equal(stepLiveWildShore(w, u, { created, entered }), accepted, scenario)
    if (accepted) {
      registered(w, 80, p)
      assert.deepEqual([p.counter, p.timer, entry(p), p.heading], [1, 63, false, 1792])
    } else {
      assert.deepEqual(p, before, scenario)
      if (owner) registered(w, 80, owner)
      else assert.equal(w.objectCells.objects.has(80), false)
    }
  }
})

test('same registered shoreline people steer, do not reenter, stop and expire without a second clock', async () => {
  const { w, reload } = fixture()
  injectController(w)
  step(w, 3)
  const a = person(w, 80), b = person(w, 81), control = person(w, 41)
  const start = [pointOf(a), pointOf(b)]
  // Separate artificial route owner: only the shoreline actor's one reference
  // is released. The underlying shared record and the inert peer survive.
  attachPersonRoute(w.motionRoutes, a, 1)
  attachPersonRoute(w.motionRoutes, control, 1, true)
  w.motionRoutes.records.set([220, 112, 0, 0], 109 + 4)
  a.goalX = 56576
  a.goalY = 28928
  acceptLivePath(w, who(w, 80), a)
  assert.equal(motionRouteReferences(w.motionRoutes, 1), 2)
  step(w)
  assert.equal(person(w, 80), a)
  assert.equal(person(w, 81), b)
  assert.deepEqual([pointOf(a), pointOf(b)], start, 'ordinary movement precedes the new steering')
  assert.deepEqual([a, b].map(p => [p.state, p.substate, p.counter, p.timer, entry(p)]), [
    [8, 3, 1, 63, false], [8, 3, 1, 63, false],
  ])
  assert.deepEqual([a, b].map(p => [p.heading, p.turnAngle]), [[1792, 1792], [256, 256]])
  assert.equal(a.motionGroup, 0)
  assert.equal(w.pathfinding.people.has(a.id), false)
  assert.equal(motionRouteReferences(w.motionRoutes, 1), 1)
  assert.equal(control.motionGroup, 1)
  assert.equal(w.motionRoutes.records[109 + 2] & 4, 4)
  const previous = [a.previousState, b.previousState]

  // Scan again immediately, before the next motion can make either target dry.
  injectController(w, 175)
  const loaded = await reload()
  step(w)
  step(loaded)
  assert.deepEqual([a, b].map(p => [p.counter, p.timer, entry(p)]), [[2, 62, false], [2, 62, false]])
  assert.deepEqual([a.previousState, b.previousState], previous)
  for (const [i, id] of [80, 81].entries()) {
    const p = person(w, id)
    assert.notDeepEqual(pointOf(p), start[i])
    assert.deepEqual(person(loaded, id), p)
    registered(w, id, p)
    registered(loaded, id, person(loaded, id))
  }
  // Remove only the two injected effects so later scans can't replace either
  // Wildman before we can observe the post-stop timer and retained identity.
  for (const world of [w, loaded]) world.effects = world.effects.filter(fx => !fx.convertWild)
  const stopped = new Map()
  for (let i = 0; i < 87; i++) {
    step(w)
    step(loaded)
    for (const id of [80, 81]) {
      const p = person(w, id)
      if (!p.speed && !stopped.has(id)) stopped.set(id, [w.turn, code(w, p), p.timer, pointOf(p)])
      assert.deepEqual(person(loaded, id), p)
    }
  }
  assert.equal(stopped.size, 2)
  for (const id of [80, 81]) {
    const p = person(w, id)
    assert.notEqual(stopped.get(id)[1], 4)
    assert.deepEqual(pointOf(p), stopped.get(id)[3])
    assert.deepEqual([p.state, p.substate, p.timer, entry(p)], [8, 0, -1, true])
    registered(w, id, p)
  }
  assert.deepEqual([control.state, control.substate, control.timer], [10, 0, 0])
  assert.equal(loaded.randomState, w.randomState)
})

test('ordinary Mission 6 Matak casting moves both grounded Wildmen before a second conversion', async () => {
  const { w, reload } = fixture()
  // Follow the real campaign task to this footprint. No added spell, person,
  // controller, time step or stock. The bound is a failure guard, not a due turn.
  const scan = () => w.effects.find(fx => {
    const s = fx.convertWild
    return s?.tribe === 3 && cellOf(s.center) === 0x64de && !((s.counter + 1) & 7)
  })
  while (!scan() && w.turn < 950) step(w)
  assert.ok(scan(), 'the paid Matak spell must reach the coastal group')
  assert.ok(w.spellCasts[3][17] > 0)
  const people = [person(w, 80), person(w, 81)]
  const start = people.map(pointOf)
  const slots = [81, 82].map(id => w.units.indexOf(who(w, id)))
  const original = new Set(w.units.map(u => u.id))
  const converted = slot => {
    const u = w.units[slot]
    assert.ok(!original.has(u.id))
    assert.deepEqual([u.team, u.kind], ['green', 'brave'])
  }
  assert.deepEqual([...people, person(w, 82)].map(p => code(w, p)), [4, 4, 0])
  step(w)
  assert.equal(who(w, 82), undefined)
  converted(slots[1])
  assert.deepEqual(people.map(p => [p.state, p.substate, p.timer, entry(p), p.heading]), [
    [8, 3, 63, false, 1792], [8, 3, 63, false, 256],
  ])
  const loaded = await reload()
  const stopped = new Map()
  for (let i = 1; i <= 70; i++) {
    step(w)
    step(loaded)
    assert.equal(w.randomState, loaded.randomState)
    for (const [j, p] of people.entries()) {
      if (j === 1 && i >= 8) {
        assert.equal(who(w, 81), undefined)
        assert.equal(who(loaded, 81), undefined)
        continue
      }
      assert.equal(person(w, p.id), p)
      registered(w, p.id, p)
      registered(loaded, p.id, person(loaded, p.id))
      assert.deepEqual(person(loaded, p.id), p)
      if (i === 1) assert.notDeepEqual(pointOf(p), start[j])
      if (stopped.has(p)) assert.deepEqual(pointOf(p), stopped.get(p))
      else if (!p.speed) {
        assert.notEqual(code(w, p), 4)
        stopped.set(p, pointOf(p))
      }
    }
    if (i === 8) {
      converted(slots[0])
      assert.notEqual(w.units[slots[0]].id, w.units[slots[1]].id)
      assert.equal(loaded.units[slots[0]].id, w.units[slots[0]].id)
    }
  }
  assert.equal(stopped.size, 2)
  assert.deepEqual([people[0].state, people[0].substate, people[0].timer], [8, 0, -1])
})

test('unresolved cold phase zero stays unowned after repeated scans, natural ticks and reload', async () => {
  const { w, reload } = fixture()
  injectController(w)
  step(w, 3)
  const a = person(w, 80), b = person(w, 81)
  const origin = pointOf(a)
  // Place the next person visit on the two adjacent counter phases. This is
  // a preemption-gate diagnostic, not native stock counter timing.
  a.counter = 15
  b.counter = 14
  step(w)
  const rejected = () => [8, 3, 15, 0, true]
  const status = p => [p.state, p.substate, p.counter, p.timer, entry(p)]
  assert.deepEqual(status(a), rejected())
  assert.deepEqual(status(b), [8, 3, 15, 63, false])
  injectController(w, 175)
  const loaded = await reload()
  step(w)
  step(loaded)
  assert.deepEqual(status(a), rejected())
  assert.deepEqual(status(b), [8, 3, 16, 63, false], 'warm body owns phase zero')
  for (let i = 0; i < 24; i++) {
    step(w)
    step(loaded)
    assert.deepEqual(status(person(w, 80)), rejected())
    assert.deepEqual(status(person(loaded, 80)), rejected())
    assert.deepEqual(pointOf(person(w, 80)), origin)
    assert.deepEqual(pointOf(person(loaded, 80)), origin)
  }
  // If another owner changed a detached actor's counter, a later warm phase
  // alone must still not resurrect this old cold entry (no producer token).
  person(loaded, 80).counter = 0
  step(loaded)
  assert.deepEqual(status(person(loaded, 80)), [8, 3, 0, 0, true])
  registered(loaded, 80, person(loaded, 80))
})
