import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { cast, command, placeBuilding, selectUnit, tick } from '../app/model.ts'
import { spellTargetError } from '../app/live-command.ts'
import { clearanceCellRecord, clearanceDecorations } from '../app/removable-clearance.ts'
import { rightClickSpellCharging } from '../app/spell-charging.ts'
import { SPELLS } from '../app/world-rules.ts'

// Normal campaign commands with a deterministic clock and disposable checkpoint storage.
let checkpoint
const storage = {
  read: async () => ({ checkpoint: structuredClone(checkpoint), completed: [] }),
  write: async (key, value) => {
    assert.equal(key, 'latest')
    checkpoint = structuredClone(value)
    return true
  },
}
const store = createGameStore(storage)
store.startMission(22)
const world = store.getWorld()
const shaman = world.units.find(u => u.team === 'blue' && u.kind === 'shaman')
const head = world.shrines.find(h => h.rewardMana === 600000)
const bySlot = (w, slot) => clearanceDecorations(w).find(d => d.slot === slot)
const target = bySlot(world, 39),
  neighbor = bySlot(world, 38)
assert.deepEqual(
  [target.model, neighbor.model, target.status, neighbor.status],
  [7, 7, 'active', 'active']
)
assert.ok(!world.units.some(u => u.team === 'blue' && u.kind === 'brave'))
const actions = [],
  visits = []
const record = (action, data = {}) => actions.push({ turn: world.turn, action, ...data })
const advance = () => tick(world, 1 / 12)
function waitFor(predicate, limit, label) {
  for (let i = 0; i < limit && !predicate(); i++) advance()
  assert.ok(predicate(), `${label} at turn ${world.turn}`)
}
function focusCharge(id) {
  rightClickSpellCharging(
    world,
    SPELLS.find(spell => spell.id === id),
    { ctrlKey: true, shiftKey: false }
  )
  record('focus-charge', { spell: id })
}
function order(unit, point) {
  selectUnit(world, unit.id, false)
  assert.ok(
    command(world, { x: point.x, z: point.z, id: point.id }),
    `Order rejected for ${unit.id} at ${world.turn}`
  )
  record('order', { unit: unit.id, x: point.x, z: point.z, targetId: point.id ?? null })
}
function scenery(w, slot) {
  const row = bySlot(w, slot)
  return { ...row, linked: !!clearanceCellRecord(w, row.id) }
}

focusCharge('bridge')
waitFor(() => world.shots.bridge, 5000, 'Land Bridge charging')
assert.ok(cast(world, 'bridge', { x: -29, z: -49 }))
record('cast', { spell: 'bridge', x: -29, z: -49 })
focusCharge('hypnotise')
waitFor(() => !shaman.casting, 100, 'Land Bridge release')
for (let i = 0; i < 160; i++) advance()
order(shaman, head)
waitFor(() => head.uses === 1, 1500, 'Southern Head worship')
record('head-used', { head: head.id, rewardMana: head.rewardMana })
waitFor(() => world.shots.hypnotise, 4000, 'Hypnotise charging')
assert.ok(placeBuilding(world, 'hut', { x: -20, z: -32 }))
const hut = world.buildings.at(-1)
record('place-hut', { hut: hut.id, x: hut.x, z: hut.z })
order(shaman, { x: 1, z: -23 })

const assigned = new Set()
let lastStatus = target.status
for (let i = 0; i < 2200 && shaman.hp > 0 && target.status !== 'retired'; i++) {
  const converts = world.units.filter(
    u => u.team === 'blue' && u.kind === 'brave' && u.hp > 0 && u.hypnotise
  )
  if (converts.length && !assigned.size) order(shaman, { x: -24, z: -39 })
  for (const brave of converts) {
    if (assigned.has(brave.id)) continue
    order(brave, hut)
    assigned.add(brave.id)
  }
  for (const u of world.units) if (u.team === 'red') assigned.delete(u.id)
  if (
    !converts.length &&
    world.shots.hypnotise &&
    !shaman.casting &&
    !world.effects.some(e => e.kind === 'hypnotise')
  ) {
    const distance = u => Math.hypot(u.x - target.x, u.z - target.z)
    const brave = world.units
      .filter(
        u =>
          u.team === 'red' &&
          u.kind === 'brave' &&
          u.hp > 0 &&
          !spellTargetError(world, 'hypnotise', u)
      )
      .sort((a, b) => distance(a) - distance(b))[0]
    if (brave && cast(world, 'hypnotise', { x: brave.x, z: brave.z }))
      record('cast', { spell: 'hypnotise', x: brave.x, z: brave.z, targetId: brave.id })
  }
  advance()
  if (target.status === lastStatus) continue
  lastStatus = target.status
  const workers = world.units.filter(
    u => assigned.has(u.id) && u.builder?.person?.target === target.id
  )
  assert.ok(workers.some(u => u.hp > 0 && u.cargo === 0))
  visits.push({
    turn: world.turn,
    target: scenery(world, 39),
    neighbor: scenery(world, 38),
    workers: workers.map(u => ({ id: u.id, hp: u.hp, cargo: u.cargo, phase: u.builder.phase })),
  })
}
assert.deepEqual(
  visits.map(v => [v.turn, v.target.status, v.target.visit, v.target.budget, v.target.linked]),
  [
    [5773, 'burn-requested', undefined, undefined, true],
    [5774, 'burning', 1, 100, true],
    [5775, 'retired', 2, 96, false],
  ]
)
assert.ok(visits.every(v => v.neighbor.status === 'active' && v.neighbor.linked))
assert.ok(shaman.hp > 0)
assert.ok(await store.saveCheckpoint())
const freshStore = createGameStore(storage)
assert.ok(await freshStore.restoreCheckpoint())
assert.ok(freshStore.loadCheckpoint())
const restored = freshStore.getWorld()
assert.equal(restored.turn, world.turn)
assert.deepEqual(scenery(restored, 39), scenery(world, 39))
assert.deepEqual(scenery(restored, 38), scenery(world, 38))
console.log(
  JSON.stringify(
    {
      mission: 22,
      source: world.scenerySource,
      actions,
      visits,
      restored: {
        turn: restored.turn,
        target: scenery(restored, 39),
        neighbor: scenery(restored, 38),
      },
    },
    null,
    2
  )
)
