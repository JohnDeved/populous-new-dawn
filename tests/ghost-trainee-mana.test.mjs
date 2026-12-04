import assert from 'node:assert/strict'
import test from 'node:test'
import { interruptFlyby } from '../app/flyby.ts'
import { createGameStore } from '../app/game-store.ts'
import { cast, command, liveCommandContext, placeBuilding } from '../app/live-command.ts'
import { cancelInteraction, selectUnit, tick } from '../app/model.ts'
import { rightClickSpellCharging } from '../app/spell-charging.ts'
import { SPELLS } from '../app/world-rules.ts'

const SCHOOL = 1021, GHOST = 1134, BRAVE = 235, GHOST_FLAG = 0x800
const unit = (world, id) => world.units.find(u => u.id === id)
const school = world => world.buildings.find(b => b.id === SCHOOL)
const rate = world => world.manaTribes[0].previousRate

function advance(world, target) {
  const camera = { x: 0, y: 0, angle: 0, zoom: 0 }
  while (world.turn < target) {
    // Same game-side interrupt and input release as Skip Introduction.
    if (world.flyby.flags & 1) {
      interruptFlyby(world.flyby, camera)
      if (!(world.flyby.flags & 1)) world.inputMask &= ~64
    }
    const next = world.turn + 1
    tick(world, 1 / 12)
    assert.equal(world.turn, next)
  }
}

function openMission({ castGhosts = true } = {}) {
  const store = createGameStore()
  store.startMission(13)
  const world = store.getWorld()
  const spell = SPELLS.find(s => s.id === 'ghostArmy')
  advance(world, 70)
  assert.ok(rightClickSpellCharging(world, spell, { ctrlKey: true, shiftKey: false }))
  assert.equal(world.shots.ghostArmy, 0)
  cancelInteraction(world)
  assert.ok(placeBuilding(world, 'camp', { x: -16, z: -68 }))
  advance(world, 870)
  const camp = school(world)
  assert.equal(camp.progress, 1)
  assert.equal(world.shots.ghostArmy, 1)
  if (castGhosts) {
    assert.ok(cast(world, 'ghostArmy', { x: camp.x + 4, z: camp.z + 4 }))
    assert.equal(world.shots.ghostArmy, 0)
  }
  advance(world, 970)
  const ghosts = world.units.filter(u => u.team === 'blue' && u.ghost)
  assert.equal(ghosts.length, castGhosts ? 6 : 0)
  assert.equal(rate(world), 67)
  if (castGhosts) assert.equal(unit(world, GHOST).native.flags4 & GHOST_FLAG, GHOST_FLAG)
  return store
}

function sendToSchool(world, id) {
  const camp = school(world)
  const modifiers = { ctrlKey: true }
  cancelInteraction(world)
  selectUnit(world, id, false)
  assert.deepEqual(world.selected, [id])
  assert.equal(liveCommandContext(world, camp, modifiers)?.model, 8)
  assert.ok(command(world, camp, modifiers))
}

function ownedEntry(world, id, inside, ghostFlag) {
  const person = unit(world, id)
  assert.equal(person.native, null)
  assert.strictEqual(world.objectCells.objects.get(id), person.entry.person)
  assert.equal(person.entry.person.flags4 & GHOST_FLAG, ghostFlag)
  assert.equal(person.inside, inside)
}

test('an earned Ghost Brave produces no mana while entering or occupying a school', async () => {
  const store = openMission()
  const world = store.getWorld()
  sendToSchool(world, GHOST)
  advance(world, 972)
  ownedEntry(world, GHOST, null, GHOST_FLAG)
  assert.equal(rate(world), 67, 'approaching Ghost must not boost the mana pulse')
  advance(world, 1007)
  ownedEntry(world, GHOST, SCHOOL, GHOST_FLAG)
  assert.deepEqual([school(world).admission.inside, school(world).admission.trainingCost], [1, 3500])

  // Exercise the real Save/Load methods; IndexedDB is not required for an in-session Save.
  assert.equal(store.hasCheckpoint(), false)
  await store.saveCheckpoint()
  assert.ok(store.hasCheckpoint())
  const continuation = w => {
    const samples = []
    for (let turn = 1008; turn <= 1028; turn += 4) {
      advance(w, turn)
      ownedEntry(w, GHOST, SCHOOL, GHOST_FLAG)
      assert.equal(rate(w), 67, 'occupied Ghost must not boost the mana pulse')
      samples.push([rate(w), school(w).admission.storedMana])
    }
    return samples
  }
  const uninterrupted = continuation(world)
  assert.ok(uninterrupted.at(-1)[1] > uninterrupted[0][1], 'the school still receives mana')
  assert.ok(store.loadCheckpoint())
  const restored = store.getWorld()
  assert.notStrictEqual(restored, world)
  assert.equal(restored.turn, 1007)
  assert.deepEqual(continuation(restored), uninterrupted)
})

test('ordinary Ghosts remain excluded and a living trainee still contributes', () => {
  for (const castGhosts of [true, false]) {
    const world = openMission({ castGhosts }).getWorld()
    advance(world, 1008)
    assert.equal(rate(world), 67)
    assert.equal(school(world).admission.inside, 0)
    if (castGhosts) assert.equal(unit(world, GHOST).native.flags4 & GHOST_FLAG, GHOST_FLAG)
  }

  const world = openMission().getWorld()
  sendToSchool(world, BRAVE)
  advance(world, 972)
  ownedEntry(world, BRAVE, null, 0)
  assert.equal(rate(world), 81)
  advance(world, 1008)
  ownedEntry(world, BRAVE, SCHOOL, 0)
  assert.equal(rate(world), 81)
  assert.ok(school(world).admission.storedMana > 0)
})
