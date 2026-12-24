import assert from 'node:assert/strict'
import test from 'node:test'
import { currentPersonOrder } from '../app/person-orders.ts'
import { campaignCommand, campaignRules } from '../app/campaign-command-runtime.ts'
import { campaignInternal } from '../app/campaign-runtime.ts'
import { encodeCheckpoint } from '../app/clearance-checkpoint-codec.ts'
import { createGameStore } from '../app/game-store.ts'
import { staggerMessageExpiry } from '../app/messages.ts'
import { createLivePerson, registerLivePerson } from '../app/live-people.ts'
import { missionScript } from '../app/mission-data.ts'
import { objectsInCell } from '../app/object-cells.ts'
import { cast, spellTargetError, addUnit, command, placeBuilding, tick } from '../app/model.ts'
import { originalStoneHead149Source, stoneHead149Model } from '../app/stone-head-149-model.ts'
import { spellHudVisibility } from '../app/spell-visibility.ts'
import { SPELLS } from '../app/world-rules.ts'
import { random } from '../app/native-math.ts'

const blastSpell = SPELLS.find(spell => spell.id === 'blast')
const head = (w, slot) => w.shrines.find(h => h.triggerSlot === slot)
const shaman = w => w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
const choices = w => w.shrines.filter(h => h.name === 'Obelisk' && h.active).map(h => h.triggerSlot)
const until = (w, check) => {
  for (let i = 0; i < 1200 && !check(); i++) tick(w, 1 / 12)
  assert.ok(check(), 'Tutorial timed out on turn ' + w.turn)
}
function endTour(w) {
  assert.ok(w.flyby.flags & 1)
  w.flyby.flags &= ~1
  w.inputMask &= ~64
}
function worship(w, slot) {
  w.selected = [shaman(w).id]
  assert.equal(command(w, head(w, slot)), true)
  until(w, () => head(w, slot).rewardDelay === 50)
}
async function reload(store) {
  assert.equal(await store.saveCheckpoint(), true)
  assert.equal(store.loadCheckpoint(), true)
  store.resumeLoadedCheckpoint()
  return store.getWorld()
}

test('Tutorial countdown releases three choices once, then each section survives a save in transit', async () => {
  let disk
  const store = createGameStore({
    write: async (_, value) => {
      disk = structuredClone(value)
      return true
    },
  })
  store.startMission(79)
  let w = store.getWorld()
  assert.equal(w.shots.blast, 0)
  assert.equal(spellHudVisibility(w, blastSpell), 'undiscovered')
  assert.equal(head(w, 42), undefined)
  assert.equal(head(w, 2).linkedShrine.triggerSlot, 42)
  assert.ok(await store.saveCheckpoint())
  assert.ok(store.loadCheckpoint())
  w = store.getWorld()
  assert.equal(head(w, 2).linkedShrine.triggerSlot, 42)
  const pending = w.tutorialTemplates.slice()
  assert.equal(pending.length, 24)
  const blue = () => w.units.filter(u => u.team === 'blue')
  assert.deepEqual(
    blue().map(u => u.kind),
    ['shaman']
  )
  const buildings = w.buildings.length
  until(w, () => w.ai.variables[9] === 2)
  w.drawMode = 0
  until(w, () => w.ai.variables[9] === 9)
  endTour(w)
  worship(w, 42)
  w = await reload(store)
  until(w, () => head(w, 42).rewardDelay === 1)
  assert.deepEqual(choices(w), [42])
  tick(w, 1 / 12)
  assert.deepEqual(choices(w), [44, 45, 43])
  assert.equal(head(w, 42).uses, 1)
  until(w, () => w.ai.variables[41] === 1)
  assert.deepEqual(
    w.flyby.events.filter(e => e.kind === 5).map(e => [e.value, e.start, e.duration]),
    [
      [11480, 1, 60],
      [14064, 62, 20],
      [7916, 83, 58],
    ]
  )
  endTour(w)
  until(w, () => w.ai.variables[41] === 99)
  assert.equal(w.messages.slots[w.lastMessage].stringId, 535)
  assert.ok(await store.saveCheckpoint())
  const hub = disk
  let beforeMarker, duel
  for (const [slot, visit, x, z, events] of [
    [44, 9, 29, -113, 7],
    [45, 12, -51, -117, 5],
    [43, 12, 65, 17, 0],
  ]) {
    const branch = createGameStore({
      read: async () => ({ checkpoint: structuredClone(hub), completed: [], incompatible: false }),
      write: async (_, value) => {
        if (slot === 44 && value.world.ai.variables[36] === 4) beforeMarker = structuredClone(value)
        if (slot === 44 && value.world.ai.variables[1] === 2) duel = structuredClone(value)
        return true
      },
    })
    assert.ok(await branch.restoreCheckpoint())
    assert.ok(branch.loadCheckpoint())
    branch.resumeLoadedCheckpoint()
    w = branch.getWorld()
    worship(w, slot)
    until(w, () => !head(w, slot).active)
    const transfer = () => w.effects.find(f => f.teleport)?.teleport
    assert.equal(transfer().visits, 1)
    assert.equal(blue().length, slot === 45 ? 7 : 1)
    assert.equal(w.buildings.length, buildings + Number(slot === 45))
    const remaining =
      slot === 45 ? pending.filter(i => ![19, 37, 38, 39, 116, 115, 117].includes(i)) : pending
    assert.deepEqual(w.tutorialTemplates, remaining)
    w = await reload(branch)
    const location = () => [shaman(w).x, shaman(w).z]
    until(w, () => transfer()?.visits === visit - 1)
    assert.notDeepEqual(location(), [x, z])
    w.selected = [shaman(w).id]
    tick(w, 1 / 12)
    assert.deepEqual(location(), [x, z])
    assert.equal(transfer(), undefined)
    if (events) {
      until(w, () => !!(w.flyby.flags & 1))
      assert.equal(w.flyby.events.length, events)
      assert.ok(w.inputMask & 64)
      assert.deepEqual(w.selected, [])
    } else {
      until(w, () => w.ai.variables[30] === 1)
      assert.deepEqual(w.tutorialCameraRequest, { x: 18176, y: 59136, angle: 1403 })
      assert.equal(w.tutorialPanelRequest, 'spells')
      assert.equal(w.messages.slots[w.lastMessage].stringId, 541)
    }
    w = await reload(branch)
    assert.equal(head(w, slot).uses, 1)
    assert.deepEqual(w.tutorialTemplates, remaining)
    assert.equal(blue().length, slot === 45 ? 7 : 1)
    assert.equal(w.buildings.length, buildings + Number(slot === 45))
    if (slot === 43) await checkStoneHead(branch)
    if (slot === 44) {
      endTour(w)
      until(w, () => w.ai.variables[37] === 7)
      assert.equal(head(w, 112).uses, 0)
      assert.equal(w.manaWorld.spells[0].available, 0)
      assert.equal(blue().length, 1)
      w = await reload(branch)
      const before = [w.shots.blast, w.shots.lightning]
      until(w, () => w.ai.variables[37] === 9)
      assert.equal(w.messages.slots[w.lastMessage].stringId, 568)
      assert.equal(w.tutorialPanelRequest, 'followers')
      assert.equal(w.manaWorld.spells[0].available, 12)
      assert.deepEqual([w.shots.blast, w.shots.lightning], before)
      assert.equal(head(w, 112).uses, 1)
      assert.equal(head(w, 112).forced, true)
      assert.deepEqual(
        w.tutorialTemplates,
        pending.filter(i => ![83, 85, 84].includes(i))
      )
      assert.deepEqual(
        blue()
          .filter(u => u.kind === 'brave')
          .map(u => [u.x, u.z]),
        [
          [3, -111],
          [3, -113],
        ]
      )
      w = await reload(branch)
      const camp = w.buildings.find(b => b.team === 'blue' && b.kind === 'camp')
      assert.ok(camp)
      assert.equal(w.manaWorld.spells[0].available, 12)
      w.selected = blue()
        .filter(u => u.kind === 'brave')
        .map(u => u.id)
      assert.equal(command(w, camp), true)
      until(w, () => blue().some(u => u.inside === camp.id))
      w = await reload(branch)
      until(w, () => w.stats.trained === 2)
      assert.equal(blue().filter(u => u.kind === 'warrior').length, 2)
      assert.equal(head(w, 112).uses, 1)
      assert.equal(w.buildings.filter(b => b.team === 'blue' && b.kind === 'camp').length, 1)
      assert.equal(w.tutorialTemplates.length, 21)
      // CPSCR057 words 936–1016. The camera, marker and prompt have
      // separate EVERY visits. Reload on both sides of the release.
      until(w, () => w.ai.variables[36] === 2)
      assert.ok(w.flyby.flags & 1)
      assert.deepEqual(
        w.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
        [
          [1, 32802, 1, 30],
          [3, 51, 1, 15],
          [2, 960, 1, 30],
          [3, 0, 16, 14],
        ]
      )
      endTour(w)
      until(w, () => w.ai.variables[36] === 4)
      assert.equal(head(w, 113).uses, 0)
      w = await reload(branch)
      const beforeRelease = w.turn
      // Only one turn remains before marker 2. A stale reset would clear
      // the force bit and still advance the script to the next lesson.
      for (let i = 0; i < 15; i++) tick(w, 1 / 12)
      w = await reload(branch)
      assert.equal(beforeMarker.world.turn, beforeRelease + 15)
      until(w, () => w.ai.variables[36] === 5)
      assert.equal(w.turn - beforeRelease, 16)
      assert.equal(head(w, 113).uses, 1)
      assert.equal(w.ai.variables[1], 0)
      assert.equal(w.tutorialTemplates.length, 19)
      const pair = () =>
        w.units.filter(u => u.kind === 'brave' && (u.team === 'blue' || u.team === 'red'))
      assert.deepEqual(
        pair().map(u => u.team),
        ['blue', 'red']
      )
      const terrainEffects = () => w.effects.filter(f => f.flatten || f.erosion)
      assert.deepEqual(
        terrainEffects().map(f => [f.kind, f.x, f.z, f.flatten?.remaining ?? f.erosion.remaining]),
        [
          ['flatten', 27, 119, 14],
          ['erosion', -1, -117, 63],
          ['erosion', -5, -111, 63],
          ['erosion', 5, -111, 63],
          ['erosion', 1, -105, 63],
        ]
      )
      w = await reload(branch)
      until(w, () => w.ai.variables[1] === 2)
      assert.equal(w.turn - beforeRelease, 32)
      assert.equal(w.messages.slots[w.lastMessage].stringId, 559)
      assert.equal(terrainEffects().length, 4)
      assert.equal(head(w, 113).uses, 1)
      w = await reload(branch)
      until(w, () => !terrainEffects().length)
      assert.equal(pair().length, 2)
      assert.ok(await branch.saveCheckpoint())
      assert.equal(w.tutorialTemplates.length, 19)
    } else {
      assert.equal(head(w, 112).uses, 0)
      assert.equal(w.manaWorld.spells[0].available, 0)
    }
    branch.restart()
    assert.equal(branch.getWorld().tutorialStoneRead, undefined)
    assert.equal(branch.getWorld().tutorialHighlight, undefined)
    w = branch.getWorld()
    assert.deepEqual(w.tutorialTemplates, pending)
    assert.deepEqual(
      blue().map(u => u.kind),
      ['shaman']
    )
  }
  await checkBraveOutcome(duel, 0, 'red', 561)
  await checkBraveOutcome(duel, 1, 'blue', 560)
  await reject(duel, s => (s.ai.variables[1] = 3))
  await reject(duel, s => (head(s, 110).reset = true))
  await reject(duel, s => (head(s, 110).x += 2))
  await reject(duel, s => {
    const other = head(s, 74)
    other.x = head(s, 110).x
    other.z = head(s, 110).z
  })
  await reject(beforeMarker, s => (head(s, 113).z -= 2))
  await reject(hub, s => (head(s, 112).x -= 2))
  await reject(hub, s => (s.ai.variables[30] = 1))
  await reject(hub, s => s.shrines.push(structuredClone(head(s, 76))))
  await reject(beforeMarker, s => (head(s, 113).reset = true))
  await reject(beforeMarker, s => (s.ai.variables[1] = 2))
  for (const mutate of [
    s => (s.ai.variables[12] = 1),
    s => (s.tutorialHighlight = 2),
    s => s.shrines.splice(s.shrines.indexOf(head(s, 9)), 1),
    s => (head(s, 3).cooldown = 1),
    s => s.shrines.splice(s.shrines.indexOf(head(s, 111)), 1),
    s => s.shrines.push(structuredClone(head(s, 3))),
    s => (head(s, 3).forced = true),
    s => (head(s, 3).remaining = 1),
    s => (head(s, 111).reset = true),
    s => (s.ai.variables[50] = 1),
    s => s.shrines.splice(s.shrines.indexOf(head(s, 110)), 1),
    s => s.shrines.push(structuredClone(head(s, 110))),
    s => (head(s, 110).forced = true),
    s => (s.ai.variables[23] = 1),
    s => (s.ai.variables[57] = 1),
    s => (head(s, 112).reset = true),
    s => (s.ai.variables[37] = 9),
    s => delete s.tutorialTemplates,
    s => s.shrines.splice(s.shrines.indexOf(head(s, 113)), 1),
    s => s.shrines.push(structuredClone(head(s, 113))),
    s => (head(s, 113).forced = true),
    s => (head(s, 113).uses = 1),
    s => (s.ai.variables[36] = 5),
    s => s.shrines.splice(s.shrines.indexOf(head(s, 112)), 1),
    s => s.shrines.push(structuredClone(head(s, 112))),
    s => (head(s, 112).uses = 1),
    s => (head(s, 112).forced = true),
    s => (head(s, 112).enabled = false),
    s => (head(s, 112).linkedShrine = structuredClone(head(s, 44))),
    s => (head(s, 42).rewardDelay = 1),
    s => s.shrines.push(structuredClone(head(s, 42))),
    s => (head(s, 42).active = true),
    s => (head(s, 42).remaining = 1),
    s => (head(s, 45).rewardDelay = -1),
    s => (head(s, 45).rewardDelay = 3.5),
    s => (head(s, 45).rewardDelay = 51),
    s => s.shrines.push(structuredClone(head(s, 45))),
    s => (head(s, 45).uses = 1),
    s => s.tutorialTemplates.pop(),
    s => (s.tutorialTemplates[0] = s.tutorialTemplates[1]),
  ]) {
    await reject(hub, mutate)
  }
  // One turn of player delay changes the combat random draws. Replay both
  // outcomes from the same training save without removing either fighter.
  async function checkBraveOutcome(start, delay, winner, message) {
    let saved
    const play = createGameStore({
      read: async () => ({
        checkpoint: structuredClone(start),
        completed: [],
        incompatible: false,
      }),
      write: async (_, value) => {
        saved = structuredClone(value)
        return true
      },
    })
    assert.ok(await play.restoreCheckpoint())
    assert.ok(play.loadCheckpoint())
    play.resumeLoadedCheckpoint()
    let world = play.getWorld()
    const braves = () => world.units.filter(u => u.kind === 'brave')
    const last = () => world.messages.slots[world.lastMessage]
    const terrain = () => world.effects.filter(f => f.flatten || f.erosion)
    const [attacker, defender] = braves()
    for (let i = 0; i < delay; i++) tick(world, 1 / 12)
    world.selected = [attacker.id]
    assert.ok(command(world, defender))
    until(world, () => braves().length === 1)
    assert.equal(braves()[0].team, winner)
    assert.equal(world.ai.variables[1], 2)
    until(world, () => world.ai.variables[1] === 3)
    const released = world.turn
    assert.equal(last().stringId, message)
    assert.equal(last().flags & 0x20200, 0x20200)
    assert.equal(head(world, 110).uses, 1)
    const pending = start.world.tutorialTemplates.filter(i => ![104, 103, 114, 105].includes(i))
    assert.deepEqual(world.tutorialTemplates, pending)
    assert.deepEqual(
      world.units.filter(u => u.id > defender.id).map(u => [u.team, u.kind, u.x, u.z]),
      [
        ['red', 'brave', 47, -113],
        ['red', 'brave', 47, -115],
        ['red', 'brave', 47, -117],
        ['blue', 'warrior', 55, -115],
      ]
    )
    assert.deepEqual(
      terrain().map(f => [f.kind, f.x, f.z, f.flatten?.remaining ?? f.erosion.remaining]),
      [
        ['flatten', 51, -115, 14],
        ['erosion', 29, 115, 63],
        ['erosion', 29, -135, 63],
        ['erosion', 21, 119, 63],
      ]
    )
    world = await reload(play)
    await reject(saved, s => (s.ai.variables[1] = 2))
    await reject(saved, s => (s.ai.variables[23] = 2))
    await reject(saved, s => s.tutorialTemplates.push(105))
    until(world, () => world.ai.variables[23] === 1)
    assert.equal(world.turn - released, 16)
    assert.deepEqual(
      world.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
      [
        [1, 27194, 1, 30],
        [3, 51, 1, 15],
        [2, 1456, 1, 30],
        [3, 0, 16, 14],
      ]
    )
    endTour(world)
    until(world, () => world.ai.variables[57] === 2)
    world = await reload(play)
    until(world, () => world.ai.variables[23] === 2)
    assert.equal(world.turn - released, 64)
    assert.equal(world.ai.variables[57], 3)
    assert.equal(last().stringId, 562)
    world = await reload(play)
    await reject(saved, s => (s.ai.variables[57] = 2))
    for (let i = 0; i < 32; i++) tick(world, 1 / 12)
    assert.equal(head(world, 110).uses, 1)
    assert.equal(world.ai.variables[57], 3)
    assert.deepEqual(world.tutorialTemplates, pending)
    assert.equal(terrain().length, 0)
    await checkWarriorOutcome(play, pending, mutate => reject(saved, mutate), winner === 'blue')
  }
  async function reject(saved, mutate) {
    const invalid = structuredClone(saved)
    mutate(invalid.world)
    const before = structuredClone(invalid)
    let writes = 0
    const reader = createGameStore({
      read: async () => ({ checkpoint: invalid, completed: [], incompatible: false }),
      write: async () => {
        writes++
        return true
      },
    })
    const original = reader.getWorld()
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(reader.getWorld(), original)
    assert.equal(writes, 0)
    assert.deepEqual(invalid, before)
  }
})

async function checkStoneHead(store, rejectSaved) {
  let w = store.getWorld()
  const state = () => [30, 34, 46].map(i => w.ai.variables[i])
  const message = () => w.messages.slots[w.lastMessage]
  assert.deepEqual(state(), [1, 1, 0])
  assert.equal(message().stringId, 541)
  delete w.tutorialCameraRequest
  w.selected = [shaman(w).id]
  assert.ok(command(w, head(w, 76)))
  until(w, () => head(w, 76).work > 0)
  w = await reload(store)
  until(w, () => head(w, 76).uses === 1)
  assert.equal(head(w, 76).remaining, 0)
  assert.deepEqual(state(), [1, 1, 0])
  const first = w.turn + ((8 - w.turn) & 15)
  for (let visit = 0; visit < 3; visit++) {
    until(w, () => w.turn === first + visit * 16)
    assert.equal(message().stringId, 541)
    assert.equal(w.tutorialCameraRequest, undefined)
    assert.deepEqual(state(), [1, Number(visit === 0), visit])
    w = await reload(store)
    if (rejectSaved) {
      await rejectSaved(s => (s.ai.variables[46] = (visit + 1) % 3))
      await rejectSaved(s => (s.ai.variables[30] = 2))
    }
    tick(w, 1 / 12)
    assert.equal(w.tutorialStoneRead, first)
  }
  assert.deepEqual(state(), [2, 0, 2])
  assert.deepEqual(w.tutorialCameraRequest, { x: 3840, y: 61184, angle: 778 })
  assert.equal(message().stringId, 536)
  assert.equal(w.shots.lightning, 0)
  const { serial } = message()
  delete w.tutorialCameraRequest
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => delete s.tutorialStoneRead)
    await rejectSaved(s => (s.tutorialStoneRead += 16))
    await rejectSaved(s => (s.ai.variables[34] = 1))
    await rejectSaved(s => (head(s, 76).remaining = 1))
    await rejectSaved(s => (head(s, 76).forced = true))
    await rejectSaved(s => s.shrines.splice(s.shrines.indexOf(head(s, 76)), 1))
  }
  until(w, () => w.shots.lightning === 1)
  w = await reload(store)
  for (let i = 0; i < 64; i++) tick(w, 1 / 12)
  assert.equal(w.shots.lightning, 1)
  assert.equal(head(w, 76).uses, 1)
  assert.equal(message().serial, serial)
  assert.equal(w.tutorialCameraRequest, undefined)
  const tower = w.buildings.find(o => o.kind === 'tower' && o.team === 'red')
  assert.equal(spellTargetError(w, 'lightning', tower)?.code, -2)
  w.mode = 'lightning'
  const [[, , , casts]] = w.spellCasts
  if (!rejectSaved) {
    // Alt requests approach only. Ctrl retains the spell after
    // accepting the order. The player can also replace a pending cast.
    const manual = structuredClone(w)
    assert.ok(cast(manual, 'lightning', tower, undefined, true, true))
    assert.equal(manual.mode, 'lightning')
    assert.equal(shaman(manual).native.animationMode, 3)
    until(manual, () => shaman(manual).native.substate === 1)
    tick(manual, 1 / 12)
    assert.equal(shaman(manual).native.state, 10)
    assert.equal(shaman(manual).native.speed, 0)
    assert.equal(manual.shots.lightning, 1)
    assert.equal(manual.spellCasts[0][3], casts)
    assert.equal(spellTargetError(manual, 'lightning', tower), null)
    assert.ok(cast(manual, 'lightning', tower))
    assert.equal(manual.shots.lightning, 0)

    const cancel = structuredClone(w)
    assert.ok(cast(cancel, 'lightning', tower))
    for (let i = 0; i < 20; i++) tick(cancel, 1 / 12)
    cancel.selected = [shaman(cancel).id]
    assert.ok(command(cancel, { x: 53, z: 19 }))
    for (let i = 0; i < 160; i++) tick(cancel, 1 / 12)
    assert.notEqual(shaman(cancel).native.state, 38)
    assert.equal(cancel.shots.lightning, 1)
    assert.equal(cancel.spellCasts[0][3], casts)
  }

  assert.ok(cast(w, 'lightning', tower))
  const caster = () => shaman(w).native
  assert.equal(w.mode, null)
  assert.equal(caster().animationMode, 0x83)
  assert.deepEqual([caster().goalX, caster().goalY], [3883, 61191])
  assert.equal(caster().state, 38)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (shaman(s).native.animationMode = 0x84))
    await rejectSaved(s => (shaman(s).native.goalY = -1))
    await rejectSaved(s => (shaman(s).native.substate = 2))
  }
  tick(w, 1 / 12)
  assert.deepEqual([caster().destinationX, caster().destinationY], [3883, 61191])
  for (let i = 0; i < 24; i++) tick(w, 1 / 12)
  assert.ok(shaman(w).x < 43)
  assert.equal(w.shots.lightning, 1)
  w = await reload(store)
  until(w, () => caster().substate === 2)
  assert.equal(caster().state, 38)
  assert.equal(caster().counter & 3, 0)
  assert.equal(spellTargetError(w, 'lightning', tower), null)
  assert.equal(w.spellCasts[0][3], casts)
  assert.equal(w.shots.lightning, 1)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (shaman(s).native.counter |= 1))
    await rejectSaved(s => (shaman(s).native.animationMode = 3))
    await rejectSaved(s => (shaman(s).native.goalX += 512))
    await rejectSaved(s => (shaman(s).native.timer = 7))
    await rejectSaved(s => {
      const p = shaman(s).native
      p.goalX = 32768
      p.destinationX = 32768
    })
  }
  // Controlled depletion between the positive sample and allocation.
  assert.equal(w.ai.variables[47], 2)
  if ((w.turn & 15) === 8) {
    // The third empty sample is before allocation, even on the same turn.
    const refilled = structuredClone(w)
    refilled.shots.lightning = 0
    tick(refilled, 1 / 12)
    assert.equal(refilled.ai.variables[47], 0)
    assert.equal(refilled.shots.lightning, 0)
    assert.equal(refilled.spellCasts[0][3], casts + 1)
    assert.equal(refilled.messages.slots[refilled.lastMessage].stringId, 543)
  }
  const depleted = structuredClone(w)
  depleted.shots.lightning = 0
  // Isolate depletion from the scheduled third empty-stock visit.
  depleted.ai.variables[47] = 0
  tick(depleted, 1 / 12)
  assert.equal(shaman(depleted).native.timer, 7)
  for (let i = 0; i < 8; i++) tick(depleted, 1 / 12)
  assert.equal(shaman(depleted).native.state, 10)
  assert.equal(depleted.spellCasts[0][3], casts)

  tick(w, 1 / 12)
  assert.equal(w.shots.lightning, 0)
  assert.equal(w.spellCasts[0][3], casts + 1)
  assert.equal(caster().state, 22)
  assert.deepEqual(w.projectiles.find(p => p.spell === 'lightning').target, { x: 7, z: 9 })
  w = await reload(store)
  until(w, () => (w.turn & 15) === 8)
  assert.equal(w.shots.lightning, 0)
  assert.equal(w.ai.variables[47], 2)
  assert.equal(campaignInternal(w, 1148), 1)
  assert.equal(campaignInternal(w, 1069), 1)
  // Either casualty before the poll suppresses the replacement.
  for (const kind of ['tower', 'preacher']) {
    const earlier = structuredClone(w)
    const group = kind === 'tower' ? earlier.buildings : earlier.units
    group.find(u => u.team === 'red' && u.kind === kind).hp = 0
    campaignRules(earlier)
    assert.equal(earlier.ai.variables[30], 2)
    assert.equal(earlier.ai.variables[47], 2)
    assert.equal(earlier.shots.lightning, 0)
  }
  const gift = w.giftStocks?.lightning
  tick(w, 1 / 12)
  assert.equal(w.ai.variables[47], 0)
  assert.equal(w.shots.lightning, 1)
  assert.equal(w.manaWorld.spells[0].stocks[3] & 15, 1)
  assert.equal(w.giftStocks?.lightning, gift)
  assert.equal(message().stringId, 543)
  w = await reload(store)
  until(w, () => campaignInternal(w, 1148) === 0)
  until(w, () => campaignInternal(w, 1069) === 0)
  assert.equal(w.spellCasts[0][3], casts + 1)
  assert.equal(w.shots.lightning, 1)
  w = await reload(store)
  assert.equal(campaignInternal(w, 1069), 0)
  assert.equal(campaignInternal(w, 1148), 0)
  const pending = [...w.tutorialTemplates]
  const linked = [79, 80, 81]
  assert.ok(linked.every(i => pending.includes(i)))
  assert.equal(head(w, 70), undefined)
  assert.equal(head(w, 7).linkedShrine.triggerSlot, 70)
  if (rejectSaved) {
    await rejectSaved(s => s.shrines.push(head(s, 7).linkedShrine))
    await rejectSaved(s => (head(s, 7).linkedShrine.work = 1))
    await rejectSaved(s => (s.ai.variables[47] = 3))
    await rejectSaved(s => s.shrines.splice(s.shrines.indexOf(head(s, 7)), 1))
  }
  const victory = w.turn + ((8 - w.turn) & 15)
  for (let visit = 0; visit < 3; visit++) {
    until(w, () => w.turn === victory + 16 * visit)
    assert.equal(w.tutorialCameraRequest, undefined)
    tick(w, 1 / 12)
    assert.equal(w.tutorialTower.cleared, victory)
    assert.equal(w.ai.variables[30], visit === 2 ? 4 : 3)
    assert.equal(w.ai.variables[58], visit)
    assert.equal(message().stringId, visit === 2 ? 544 : 542)
    assert.equal(head(w, 7).uses, 1)
    assert.equal(head(w, 7).linkedShrine, undefined)
    assert.equal(head(w, 70).remaining, 1)
    assert.equal(head(w, 74).uses, 0)
    assert.deepEqual(w.tutorialTemplates, pending)
    w = await reload(store)
    if (rejectSaved) {
      await rejectSaved(s => (s.ai.variables[58] = (visit + 1) % 3))
      await rejectSaved(s => delete s.tutorialTower)
      await rejectSaved(s => (head(s, 70).forced = true))
      await rejectSaved(s => (head(s, 70).bridgeTarget.x += 2))
    }
  }
  assert.deepEqual(w.tutorialCameraRequest, { x: 11008, y: 61184, angle: 249 })
  delete w.tutorialCameraRequest
  assert.deepEqual(originalStoneHead149Source(79, head(w, 70)), {
    triggerIndex: 70,
    sceneryIndex: 71,
  })
  assert.equal(stoneHead149Model(head(w, 70), 79), 149)
  const { bridges } = w.stats
  const braves = () => w.units.filter(u => u.team === 'red' && u.kind === 'brave')
  const existing = new Set(braves().map(u => u.id))
  const newBraves = () => braves().filter(u => !existing.has(u.id))
  const hud = message().serial
  for (let i = 0; i < 32; i++) tick(w, 1 / 12)
  assert.equal(message().serial, hud)
  assert.equal(w.ai.variables[33], 1)
  assert.equal(w.stats.bridges, bridges)
  assert.equal(newBraves().length, 0)
  w.selected = [shaman(w).id]
  assert.ok(command(w, head(w, 70)))
  until(w, () => head(w, 70).work === 9)
  w = await reload(store)
  assert.deepEqual(w.tutorialTemplates, pending)
  if (rejectSaved) await rejectSaved(s => (head(s, 70).work = 10))
  until(w, () => head(w, 70).uses === 1)
  assert.equal(w.tutorialTower.worshipped, w.turn)
  assert.equal(w.ai.variables[33], 1)
  assert.equal(w.ai.variables[30], 4)
  assert.equal(w.stats.bridges, bridges + 1)
  const fx = activeBridge(w).bridge
  assert.equal(fx.turn, 1)
  assert.deepEqual(fx.start, { x: 11008, y: 61696 })
  assert.deepEqual(fx.target, { x: 11008, y: 256 })
  assert.deepEqual(
    newBraves().map(u => [u.x, u.z]),
    [
      [25, -15],
      [31, -25],
      [37, -39],
    ]
  )
  const ids = newBraves().map(u => u.id)
  assert.deepEqual(
    w.tutorialTemplates,
    pending.filter(i => !linked.includes(i))
  )
  w = await reload(store)
  if (rejectSaved) {
    await rejectBridgeChanges(rejectSaved)
    await rejectSaved(s => s.tutorialTemplates.push(79))
    await rejectSaved(s => (head(s, 70).remaining = 1))
    await rejectSaved(s => (s.ai.variables[33] = 0))
  }
  until(w, () => (w.turn & 15) === 8)
  assert.equal(message().stringId, 544)
  tick(w, 1 / 12)
  assert.equal(message().stringId, 545)
  assert.equal(w.ai.variables[30], 5)
  assert.equal(w.ai.variables[33], 0)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => delete s.tutorialTower.worshipped)
    await rejectSaved(s => {
      s.ai.variables[30] = 4
      s.ai.variables[33] = 1
    })
  }
  const vault = message().serial
  until(w, () => w.effects.some(f => f.bridge?.turn === 32))
  // Reload in flight and compare the remaining controller lifetime and
  // every final height against the same uninterrupted game.
  const continuous = structuredClone(w)
  until(continuous, () => !continuous.effects.some(f => f.bridge))
  w = await reload(store)
  if (rejectSaved) await rejectBridgeChanges(rejectSaved)
  until(w, () => !w.effects.some(f => f.bridge))
  assert.equal(w.turn, w.tutorialTower.worshipped + 62)
  assert.equal(w.turn, continuous.turn)
  assert.deepEqual(w.land.heights, continuous.land.heights)
  w = await reload(store)
  assert.equal(w.stats.bridges, bridges + 1)
  assert.equal(message().serial, vault)
  assert.equal(head(w, 70).uses, 1)
  assert.equal(w.shots.lightning, 1)
  assert.deepEqual(
    newBraves().map(u => u.id),
    ids
  )
  await checkVault(store, rejectSaved)
}

async function checkVault(store, rejectSaved) {
  let w = store.getWorld()
  const state = () => [30, 32, 45].map(i => w.ai.variables[i])
  const message = () => w.messages.slots[w.lastMessage]
  assert.deepEqual(state(), [5, 1, 0])
  assert.equal(w.shots.blast, 0)
  assert.equal(spellHudVisibility(w, blastSpell), 'undiscovered')
  w.selected = [shaman(w).id]
  assert.ok(command(w, head(w, 74)))
  until(w, () => head(w, 74).work === 19)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (head(s, 74).rewards = []))
    await rejectSaved(s => (head(s, 74).ordinarySpellReward = {}))
    await rejectSaved(s => (head(s, 74).work = 21))
    await rejectSaved(s => (head(s, 74).model = 0))
    await rejectSaved(s => (s.shots.blast = 4))
  }
  until(w, () => head(w, 74).uses === 1)
  assert.equal(w.tutorialVaultUsed, w.turn)
  assert.equal(head(w, 74).remaining, 0)
  assert.equal(w.shots.blast, 0)
  const first = w.turn + ((8 - w.turn) & 15)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (s.shots.blast = 4))
    await rejectSaved(s => delete s.tutorialVaultUsed)
    await rejectSaved(s => s.tutorialVaultUsed++)
    await rejectSaved(s => (head(s, 74).remaining = 1))
    await rejectSaved(s => (head(s, 74).reward = 'lightning'))
  }
  for (let visit = 0; visit < 3; visit++) {
    until(w, () => w.turn === first + visit * 16)
    assert.deepEqual(state(), [5, Number(visit === 0), visit])
    assert.equal(message().stringId, 545)
    w = await reload(store)
    if (rejectSaved) {
      await rejectSaved(s => (s.ai.variables[45] = (visit + 1) % 3))
      await rejectSaved(s => (s.ai.variables[30] = 6))
    }
    tick(w, 1 / 12)
  }
  assert.deepEqual(state(), [6, 0, 2])
  assert.equal(message().stringId, 546)
  assert.equal(w.shots.blast, 3)
  assert.equal(w.giftCounts.blast, 0)
  assert.equal(spellHudVisibility(w, blastSpell), 'visible')
  const { serial } = message()
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (s.ai.variables[30] = 5))
    await rejectSaved(s => (s.ai.variables[32] = 1))
    await rejectSaved(s => (s.gifts = s.gifts.filter(g => g.reward !== 'blast')))
    await rejectSaved(s => s.gifts.find(g => g.reward === 'blast').remaining++)
    await rejectSaved(s => (s.giftCounts.blast = 1))
    await rejectSaved(s => (s.shots.blast = 4))
    await rejectSaved(s => (s.shots.blast = 1.5))
    await rejectSaved(s => (s.shots.blast = -1))
  }
  until(w, () => w.giftCounts.blast === 1)
  for (let i = 0; i < 64; i++) tick(w, 1 / 12)
  w = await reload(store)
  assert.equal(message().serial, serial)
  assert.equal(w.shots.blast, 4)
  assert.equal(w.giftStocks.blast, 1)
  if (rejectSaved) await rejectSaved(s => (s.shots.blast = 5))
  // Keep the original in-range cast on an independent copy of the same save.
  const close = createGameStore({
    read: async () => ({ checkpoint: encodeCheckpoint(w), completed: [], incompatible: false }),
    write: async () => true,
  })
  assert.ok(await close.restoreCheckpoint())
  assert.ok(close.loadCheckpoint())
  close.resumeLoadedCheckpoint()
  const nearby = close.getWorld()
  assert.equal(cast(nearby, 'blast', { x: 31, z: -13 }), true)
  assert.equal(nearby.shots.blast, 3)
  assert.equal(nearby.giftStocks.blast, 0)
  const continued = await reload(close)
  for (let i = 0; i < 32; i++) tick(continued, 1 / 12)
  assert.equal(continued.shots.blast, 3)
  assert.equal(continued.messages.slots[continued.lastMessage].serial, serial)
  assert.equal(head(continued, 74).uses, 1)

  assert.deepEqual(islandSample(w), [1, 1, 1, 0, 3, 6, 4, 0, 0, 0])
  if (rejectSaved) await rejectSaved(s => (s.ai.variables[60] = 1))
  else await checkIslandAlternates(w)
  await checkIslandApproach(store, rejectSaved)
  w = await reload(store)
  assert.equal(w.shots.blast, 3)
  assert.equal(w.giftStocks.blast, 0)
  for (let i = 0; i < 32; i++) tick(w, 1 / 12)
  assert.equal(w.shots.blast, 3)
  assert.equal(message().serial, serial)
  assert.equal(head(w, 74).uses, 1)
  await checkIslandOrders(store, rejectSaved)
}

const islandSample = w => [25, 26, 27, 28, 29, 30, 31, 60, 61, 62].map(i => w.ai.variables[i])
const redBraves = w => w.units.filter(u => u.kind === 'brave' && u.team === 'red' && u.hp > 0)
function blastIsland(w, x) {
  const unit = redBraves(w).find(u => u.x === x)
  assert.ok(unit)
  assert.ok(cast(w, 'blast', unit, unit.id))
}

async function checkIslandOrders(store, rejectSaved) {
  let w = store.getWorld()
  const caster = () => shaman(w).native
  const order = () => currentPersonOrder(w.buildingOrders, caster())
  const target = () => [order()?.model, order()?.a, order()?.b]
  const fourth = () => head(w, 1)
  const prompt = () => w.messages.slots[w.lastMessage]
  assert.deepEqual(islandSample(w), [0, 1, 1, 0, 2, 6, 3, 1, 0, 0])
  assert.deepEqual(target(), [3, 12544, 3328])
  assert.equal(fourth().forced, false)
  assert.ok(w.tutorialTemplates.includes(82))
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (head(s, 1).range = 65535))
    await rejectSaved(s => (s.ai.variables[62] = 1))
    await rejectSaved(s => (s.tutorialTower.firstWalk = 8))
    await rejectSaved(s => s.tutorialTower.firstWalk++)
    await rejectSaved(s => s.ai.variables[29]++)
    await rejectSaved(s => (s.ai.variables[60] = 0))
    await rejectSaved(s => (s.ai.variables[42] = 100))
    await rejectSaved(s => (s.ai.variables[61] = 1))
    await rejectSaved(s => (s.ai.variables[51] = 3))
    await rejectSaved(s => (s.ai.variables[31] = 5))
    await rejectSaved(s => (s.ai.variables[31] = 0))
    await rejectSaved(s => (head(s, 1).forced = true))
    await rejectSaved(s => (head(s, 1).reward = 'blast'))
    await rejectSaved(s => s.shrines.splice(s.shrines.indexOf(head(s, 1)), 1))
  }
  assert.deepEqual(target(), [3, 12544, 3328])
  const [first] = caster().commands
  for (let i = 0; i < 16; i++) tick(w, 1 / 12)
  assert.equal(caster().commands[0], first)
  until(w, () => !order())
  assert.ok(shaman(w).x > 39 && shaman(w).z < -19)
  for (let i = 0; i < 112; i++) tick(w, 1 / 12)
  assert.equal(order(), undefined)
  blastIsland(w, 31)
  until(w, () => w.ai.variables[62] === 1)
  assert.deepEqual(islandSample(w), [0, 0, 1, 0, 1, 6, 2, 1, 0, 1])
  assert.deepEqual(target(), [3, 14080, 4864])
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (s.ai.variables[62] = 0))
    await rejectSaved(s => (s.tutorialTower.secondWalk = s.tutorialTower.firstWalk))
    await rejectSaved(s => delete s.tutorialTower.secondWalk)
  }
  assert.deepEqual(target(), [3, 14080, 4864])
  until(w, () => !order())
  assert.ok(shaman(w).x > 45 && shaman(w).z < -25)
  for (let i = 0; i < 112; i++) tick(w, 1 / 12)
  assert.equal(order(), undefined)
  blastIsland(w, 37)
  until(w, () => w.ai.variables[30] === 7)
  assert.equal((w.turn - 1) & 15, 8)
  assert.deepEqual(islandSample(w), [0, 0, 0, 0, 0, 7, 1, 1, 0, 1])
  assert.equal(prompt().stringId, 538)
  const { serial } = prompt()
  assert.equal(fourth().forced, true)
  assert.equal(fourth().uses, 1)
  assert.ok(!w.tutorialTemplates.includes(82))
  const last = redBraves(w).find(u => u.x === 43 && u.z === -55)
  assert.ok(last)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (s.ai.variables[30] = 6))
    await rejectSaved(s => s.tutorialTemplates.push(82))
    await rejectSaved(s => (head(s, 1).uses = 0))
    await rejectSaved(s => (s.ai.variables[28] = 1))
  }
  for (let i = 0; i < 128; i++) tick(w, 1 / 12)
  assert.equal(fourth().uses, 1)
  assert.deepEqual(
    redBraves(w).map(u => u.id),
    [last.id]
  )
  assert.equal(w.shots.blast, 1)
  assert.equal(prompt().serial, serial)
  w = await reload(store)
  assert.deepEqual(
    redBraves(w).map(u => u.id),
    [last.id]
  )
  await checkSpellReturn(store, rejectSaved)
}

async function checkSpellReturn(store, rejectSaved) {
  let w = store.getWorld()
  const caster = () => shaman(w)
  const survivor = () => redBraves(w)[0]
  const exit = () => head(w, 15)
  const root = () => head(w, 4)
  const prompt = () => w.messages.slots[w.lastMessage]
  const nextPoll = world => {
    until(world, () => (world.turn & 15) === 8)
    tick(world, 1 / 12)
  }
  assert.deepEqual(islandSample(w), [0, 0, 0, 1, 1, 7, 1, 1, 0, 1])
  assert.equal(spellTargetError(w, 'blast', survivor())?.code, -2)
  assert.equal(exit(), undefined)
  assert.equal(root().linkedShrine.triggerSlot, 15)
  if (rejectSaved) {
    await rejectSaved(s => (s.ai.variables[40] = 1))
    await rejectSaved(s => (s.ai.variables[4] = 0))
    await rejectSaved(s => (s.ai.variables[30] = 8))
    await rejectSaved(s => delete s.tutorialTower.fourthReleased)
    await rejectSaved(s => (s.tutorialTower.fourthReleased = s.tutorialTower.secondWalk))
    await rejectSaved(s => (head(s, 4).linkedShrine.range = 65535))
    await rejectSaved(s => (head(s, 4).linkedShrine.rewardDelay = 5))
    await rejectSaved(s => (head(s, 4).linkedShrine.work = 1))
    await rejectSaved(s => (head(s, 4).linkedShrine.slotTimer = 1))
  }
  // Spending the last shot elsewhere takes two empty samples in stage 7.
  const miss = structuredClone(w)
  assert.ok(cast(miss, 'blast', { x: 41, z: -23 }))
  assert.equal(miss.shots.blast, 0)
  nextPoll(miss)
  assert.equal(miss.ai.variables[42], 1)
  assert.equal(miss.messages.slots[miss.lastMessage].stringId, 538)
  nextPoll(miss)
  assert.equal(miss.ai.variables[42], 2)
  assert.equal(miss.ai.variables[61], 1)
  assert.equal(miss.messages.slots[miss.lastMessage].stringId, 537)
  const dry = createGameStore({
    read: async () => ({ checkpoint: encodeCheckpoint(miss), completed: [], incompatible: false }),
    write: async () => true,
  })
  assert.ok(await dry.restoreCheckpoint())
  assert.ok(dry.loadCheckpoint())
  dry.resumeLoadedCheckpoint()
  const resumed = dry.getWorld()
  const { serial } = resumed.messages.slots[resumed.lastMessage]
  for (let i = 0; i < 128; i++) tick(resumed, 1 / 12)
  assert.equal(resumed.messages.slots[resumed.lastMessage].serial, serial)
  assert.equal(resumed.ai.variables[30], 7)
  assert.equal(head(resumed, 4).uses, 0)
  assert.equal(redBraves(resumed).length, 1)

  const tower = w.buildings.find(o => o.kind === 'tower' && o.team === 'blue')
  w.selected = [caster().id]
  assert.ok(command(w, tower))
  until(w, () => caster().inside === tower.id)
  for (let i = 0; i < 95; i++) tick(w, 1 / 12)
  w = await reload(store)
  assert.equal(caster().inside, tower.id)
  assert.equal(spellTargetError(w, 'blast', survivor()), null)
  assert.ok(cast(w, 'blast', survivor(), survivor().id))
  assert.equal(w.shots.blast, 0)
  until(w, () => w.ai.variables[30] === 8)
  const won = w.turn - 1
  assert.equal(won & 15, 8)
  // The area can sample empty while the last Brave is still in flight.
  assert.deepEqual(islandSample(w).slice(0, 5), [0, 0, 0, 0, 0])
  assert.equal(prompt().stringId, 539)
  assert.equal(root().uses, 0)
  assert.equal(exit(), undefined)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (s.ai.variables[30] = 9))
    await rejectSaved(s => s.tutorialTower.lastCleared--)
    await rejectSaved(s => (head(s, 4).forced = true))
  }
  for (let i = 0; i < 15; i++) tick(w, 1 / 12)
  assert.equal(exit(), undefined)
  assert.equal(prompt().stringId, 539)
  tick(w, 1 / 12)
  assert.equal(w.ai.variables[30], 9)
  assert.equal(redBraves(w).length, 0)
  assert.equal(prompt().stringId, 540)
  assert.equal(root().uses, 1)
  assert.equal(root().linkedShrine, undefined)
  assert.equal(exit().remaining, 1)
  assert.deepEqual(w.tutorialCameraRequest, { x: 18176, y: 5888, angle: 472 })
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => delete s.tutorialTower.lastCleared)
    await rejectSaved(s => (head(s, 15).range = 65535))
    for (const cursor of [-1, 0.5, 1, 50]) await rejectSaved(s => (head(s, 15).nextSlot = cursor))
    for (const timer of [-1, 1.5, 17]) await rejectSaved(s => (head(s, 15).slotTimer = timer))
    for (const work of [-1000000, 0.5, 1, 15]) await rejectSaved(s => (head(s, 15).work = work))
    await rejectSaved(s => (head(s, 15).rewardDelay = 1))
    await rejectSaved(s => s.shrines.push(structuredClone(head(s, 15))))
    await rejectSaved(s => s.shrines.splice(s.shrines.indexOf(head(s, 15)), 1))
  }
  w.selected = [caster().id]
  assert.ok(command(w, exit()))
  until(w, () => exit().slotTimer > 0)
  w = await reload(store)
  until(w, () => exit().work > 0)
  w = await reload(store)
  until(w, () => exit().rewardDelay === 50)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => head(s, 15).rewardDelay--)
    await rejectSaved(s => s.tutorialTower.returnWorshipped--)
  }
  until(w, () => exit().rewardDelay === 1)
  w = await reload(store)
  tick(w, 1 / 12)
  const transfer = () => w.effects.find(f => f.teleport)?.teleport
  assert.equal(transfer().visits, 1)
  assert.equal(exit().uses, 1)
  assert.equal(w.ai.variables[40], 0)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => delete s.tutorialTower.returnWorshipped)
    await rejectSaved(s => s.effects.find(f => f.teleport).teleport.visits++)
    await rejectSaved(s => s.effects.find(f => f.teleport).teleport.target.x++)
    await rejectSaved(s => (s.effects = s.effects.filter(f => !f.teleport)))
    await rejectSaved(s => (s.ai.variables[40] = 1))
  }
  until(w, () => transfer()?.visits === 10)
  w = await reload(store)
  tick(w, 1 / 12)
  assert.equal(transfer(), undefined)
  assert.deepEqual([caster().x, caster().z], [-35, -49])
  until(w, () => w.ai.variables[40] === 1)
  assert.equal(w.ai.variables[4], 0)
  assert.equal(w.tutorialPanelRequest, 'followers')
  assert.deepEqual(w.selected, [])
  assert.deepEqual(
    w.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
    [
      [1, 9444, 1, 30],
      [2, 120, 1, 30],
      [3, 102, 1, 15],
      [3, 0, 16, 15],
    ]
  )
  w = await reload(store)
  if (rejectSaved) await rejectSaved(s => (s.ai.variables[40] = 0))
  endTour(w)
  if (rejectSaved) w = await checkTutorialEnding(store, rejectSaved)
  for (let i = 0; i < 96; i++) tick(w, 1 / 12)
  assert.equal(w.flyby.flags & 1, 0)
  assert.equal(root().uses, 1)
  assert.equal(exit().uses, 1)
  assert.equal(transfer(), undefined)
  assert.equal(w.status, rejectSaved ? 'won' : 'playing')
  assert.equal(w.ai.variables[44], rejectSaved ? 2 : 0)
  assert.equal(w.ai.variables[48], Number(!!rejectSaved))
  w = await reload(store)
  if (rejectSaved) {
    assert.equal(w.status, 'won')
    assert.deepEqual(store.getCompletedMissions(), [])
    store.restart()
    w = store.getWorld()
    assert.equal(w.outcome.level, 79)
    assert.equal(w.status, 'playing')
    assert.equal(w.outcome.completedLevel, null)
    assert.equal(w.tutorialLessonsCompleted, undefined)
    assert.equal(w.castingTribes[0].flags & 0x40000, 0)
    assert.equal(w.ai.variables[44], 0)
    assert.equal(w.ai.variables[48], 0)
    assert.equal(head(w, 42), undefined)
    await reload(store)
  }
}

// Supply the other two final return states on copies of the spell-last
// route. Only their schedule and the ensuing save boundary are under test.
async function checkOtherReturnPhases(source) {
  for (const section of ['combat', 'settlement']) {
    const w = structuredClone(source)
    delete w.tutorialLessonsCompleted
    const v = w.ai.variables
    if (section === 'combat') v[1] = 7
    else {
      v[12] = 1
      v[13] = 9
      v[14] = 1
    }
    const combat = section === 'combat'
    until(w, () => w.tutorialLessonsCompleted !== undefined)
    const ready = w.turn - 1
    assert.equal(w.tutorialLessonsCompleted, ready)
    assert.equal(ready & (combat ? 15 : 31), combat ? 15 : 30)
    assert.equal(v[44], 0)
    assert.equal(v[48], 0)
    const first = w.turn + (combat ? 16 : 1)
    until(w, () => w.turn === first)
    assert.equal(v[44], 1)
    assert.equal(w.messages.slots[w.lastMessage].stringId, 1221)
    const checkpoint = encodeCheckpoint(w)
    const reader = createGameStore({
      read: async () => ({ checkpoint, completed: [], incompatible: false }),
      write: async () => true,
    })
    assert.ok(await reader.restoreCheckpoint())
    assert.ok(reader.loadCheckpoint())
    reader.resumeLoadedCheckpoint()
    const resumed = reader.getWorld()
    until(resumed, () => resumed.turn === first + 31)
    assert.equal(resumed.status, 'playing')
    tick(resumed, 1 / 12)
    assert.equal(resumed.status, 'won')
    assert.equal(resumed.ai.variables[1], 10)
    await reload(reader)
  }
}

async function checkTutorialEnding(store, rejectSaved) {
  let w = store.getWorld()
  const sample = () => [1, 4, 13, 30, 40, 44, 48].map(i => w.ai.variables[i])
  const prompt = () => w.messages.slots[w.lastMessage]
  const beforeWin = () => {
    assert.equal(w.status, 'playing')
    assert.equal(w.outcome.completedLevel, null)
    assert.equal(w.castingTribes[0].flags & 0x40000, 0)
    assert.equal(w.land.landFlags & 0x6000000, 0)
  }
  assert.deepEqual(sample(), [8, 0, 10, 9, 1, 0, 0])
  await checkOtherReturnPhases(w)
  until(w, () => (w.turn & 15) === 15)
  assert.equal(prompt().stringId, 540)
  beforeWin()
  w = await reload(store)
  tick(w, 1 / 12)
  const first = w.turn
  assert.deepEqual(sample(), [8, 0, 10, 9, 1, 1, 1])
  assert.equal(prompt().stringId, 1221)
  assert.equal(prompt().flags & 0x20200, 0x20000)
  const { serial } = prompt()
  beforeWin()
  w = await reload(store)
  await rejectSaved(s => (s.ai.variables[48] = 0))
  await rejectSaved(s => (s.ai.variables[44] = 2))
  await rejectSaved(s => delete s.tutorialLessonsCompleted)
  await rejectSaved(s => s.tutorialLessonsCompleted--)
  await rejectSaved(s => (s.tutorialLessonsCompleted = s.turn + 8))
  await rejectSaved(s => (s.ai.variables[1] = 10))
  await rejectSaved(s => (s.castingTribes[0].flags |= 0x40000))
  until(w, () => w.turn === first + 15)
  assert.equal(w.ai.variables[44], 1)
  tick(w, 1 / 12)
  assert.deepEqual(sample(), [8, 0, 10, 9, 1, 2, 1])
  assert.equal(prompt().serial, serial)
  beforeWin()
  w = await reload(store)
  await rejectSaved(s => (s.ai.variables[44] = 3))
  until(w, () => w.turn === first + 31)
  beforeWin()
  w = await reload(store)
  await rejectSaved(s => (s.castingTribes[0].flags |= 0x20000))
  await rejectSaved(s => (s.manaTribes[0].defeatTimer = 1))
  await rejectSaved(s => (s.land.landFlags |= 0x4000000))
  await rejectSaved(s => (s.manaWorld.loadFlags |= 0x200))
  await rejectSaved(s => (s.manaWorld.gameFlags |= 32))
  await rejectSaved(s => (s.manaWorld.playerTribe = 1))
  await rejectSaved(s => (s.outcome.progressFlags |= 1))
  await rejectSaved(s => (s.manaTribes[1].active = false))
  await rejectSaved(s => (s.manaTribes[1].playerType = 2))
  await rejectSaved(s => (s.tribeCount = 1))
  await rejectSaved(s => (s.activeCampaignTribe = 2))
  await rejectSaved(s => (s.campaignAIs[1] = null))
  await rejectSaved(s => {
    s.campaignAIs[1] = structuredClone(s.ai)
    s.campaignAIs[1].variables[44] = 3
  })
  tick(w, 1 / 12)
  assert.deepEqual(sample(), [10, 0, 10, 9, 1, 2, 1])
  assert.equal(prompt().serial, serial)
  assert.equal(w.status, 'won')
  assert.equal(w.land.landFlags & 0x6000000, 0x2000000)
  assert.equal(w.castingTribes[0].flags & 0x40000, 0x40000)
  assert.equal(w.outcome.completedLevel, 78)
  store.update()
  assert.deepEqual(store.getCompletedMissions(), [])
  w = await reload(store)
  await rejectSaved(s => (s.ai.variables[1] = 8))
  await rejectSaved(s => (s.castingTribes[0].flags &= ~0x40000))
  await rejectSaved(s => (s.land.landFlags &= ~0x2000000))
  await rejectSaved(s => (s.land.landFlags |= 0x4000000))
  await rejectSaved(s => (s.outcome.progressFlags &= ~1))
  await rejectSaved(s => (s.status = 'playing'))
  await rejectSaved(s => (s.outcome.completedLevel = 0))
  return w
}

async function checkIslandAlternates(w) {
  // Clear the middle island first. The first scripted walk is skipped.
  const middle = structuredClone(w)
  blastIsland(middle, 31)
  for (let i = 0; i < 200; i++) tick(middle, 1 / 12)
  assert.deepEqual(islandSample(middle), [1, 0, 1, 0, 2, 6, 3, 0, 0, 0])
  blastIsland(middle, 25)
  until(middle, () => middle.ai.variables[62] === 1)
  assert.equal(middle.ai.variables[60], 0)
  const order = currentPersonOrder(middle.buildingOrders, shaman(middle).native)
  assert.deepEqual([order.model, order.a, order.b], [3, 14080, 4864])

  // Spend all four shots away from the islands. Observe the six empty polls.
  const empty = structuredClone(w)
  const point = { x: 37, z: -1 }
  for (let i = 0; i < 4; i++) {
    until(empty, () => !spellTargetError(empty, 'blast', point))
    assert.ok(cast(empty, 'blast', point))
  }
  assert.equal(empty.shots.blast, 0)
  const message = () => empty.messages.slots[empty.lastMessage]
  const before = message().serial
  for (let i = 1; i <= 6; i++) {
    until(empty, () => (empty.turn & 15) === 8)
    tick(empty, 1 / 12)
    assert.equal(empty.ai.variables[51], i % 3)
    assert.equal(empty.ai.variables[42], Math.floor(i / 3))
    assert.equal(empty.ai.variables[61], Number(i === 6))
    if (i < 6) assert.equal(message().serial, before)
  }
  assert.equal(message().stringId, 537)
  const { serial } = message()
  const alternate = createGameStore({
    read: async () => ({ checkpoint: encodeCheckpoint(empty), completed: [], incompatible: false }),
    write: async () => true,
  })
  assert.ok(await alternate.restoreCheckpoint())
  assert.ok(alternate.loadCheckpoint())
  alternate.resumeLoadedCheckpoint()
  const resumed = alternate.getWorld()
  for (let i = 0; i < 120; i++) tick(resumed, 1 / 12)
  assert.equal(resumed.messages.slots[resumed.lastMessage].serial, serial)
  assert.equal(resumed.ai.variables[30], 6)
  assert.equal(head(resumed, 1).uses, 0)
  assert.equal(resumed.shots.blast, 0)
}

async function checkIslandApproach(store, rejectSaved) {
  let w = store.getWorld()
  const caster = () => shaman(w).native
  const brave = w.units.find(
    u => u.team === 'red' && u.kind === 'brave' && u.x === 25 && u.z === -15
  )
  assert.ok(brave)
  assert.equal(spellTargetError(w, 'blast', brave)?.code, -2)
  const empty = structuredClone(w)
  empty.shots.blast = 0
  empty.giftStocks.blast = 0
  assert.equal(cast(empty, 'blast', brave), false)
  assert.equal(
    empty.message,
    w.manaWorld.spells[0].available & 4
      ? 'Blast is charging. Braves working or inside huts generate more mana.'
      : 'No Blast shots left.'
  )
  assert.notEqual(shaman(empty).native.state, 38)
  const stop = structuredClone(w)
  stop.mode = 'blast'
  assert.ok(cast(stop, 'blast', brave, undefined, true, true))
  assert.equal(stop.mode, 'blast')
  assert.equal(shaman(stop).native.animationMode, 2)
  until(stop, () => shaman(stop).native.substate === 1)
  tick(stop, 1 / 12)
  assert.equal(shaman(stop).native.state, 10)
  assert.equal(shaman(stop).native.speed, 0)
  assert.equal(stop.shots.blast, 4)
  assert.equal(stop.giftStocks.blast, 1)
  // Direct Blast keeps the person, unlike the delayed cell allocation.
  const direct = structuredClone(stop)
  assert.ok(cast(direct, 'blast', brave, brave.id))
  assert.equal(direct.projectiles.find(f => f.spell === 'blast')?.blastTarget?.personId, brave.id)
  const counts = [...w.spellCasts[0]]
  w.mode = 'blast'
  assert.ok(cast(w, 'blast', brave, brave.id))
  assert.equal(w.mode, null)
  assert.equal(caster().animationMode, 0x82)
  assert.equal(caster().state, 38)
  assert.deepEqual([caster().goalX, caster().goalY], [8448, 1792])
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (shaman(s).native.animationMode = 0x81))
    await rejectSaved(s => (s.manaWorld.gameFlags |= 32))
  }
  tick(w, 1 / 12)
  assert.deepEqual([caster().destinationX, caster().destinationY], [8448, 1792])
  w = await reload(store)
  until(w, () => caster().state === 38 && caster().substate === 2)
  assert.equal(caster().counter & 3, 0)
  assert.equal(w.shots.blast, 4)
  assert.equal(w.giftStocks.blast, 1)
  assert.ok(shaman(w).x < 36)
  w = await reload(store)
  if (rejectSaved) {
    await rejectSaved(s => (shaman(s).native.animationMode = 2))
    await rejectSaved(s => (shaman(s).native.counter |= 1))
    // A forged height must not extend the range beyond the ground at the caster.
    await rejectSaved(s => {
      const p = shaman(s).native
      p.h = 896
      p.goalX = (p.x + 4500) & 65535
      p.goalY = p.y & 65535
      p.destinationX = p.goalX
      p.destinationY = p.goalY
    })
    await rejectSaved(s => (shaman(s).x += 8))
    // At every on-foot height 4800 exceeds Blast's maximum (4608)
    // but remains within Lightning's minimum (4896).
    await rejectSaved(s => {
      const p = shaman(s).native
      p.goalX = (p.x + 4800) & 65535
      p.goalY = p.y & 65535
      p.destinationX = p.goalX
      p.destinationY = p.goalY
    })
  }
  tick(w, 1 / 12)
  const shot = w.projectiles.find(p => p.spell === 'blast' && p.team === 'blue')
  assert.ok(shot)
  assert.equal(shot.blastTarget, undefined)
  assert.deepEqual(shot.target, { x: 25, z: -15 })
  assert.equal(w.spellCasts[0][2], counts[2] + 1)
  assert.equal(w.spellCasts[0][3], counts[3])
  assert.equal(w.shots.lightning, 1)
  assert.equal(w.shots.blast, 3)
  assert.equal(w.giftStocks.blast, 0)
}

const activeBridge = s => s.effects.find(f => f.bridge)

async function rejectBridgeChanges(rejectSaved) {
  await rejectSaved(s => s.effects.splice(s.effects.indexOf(activeBridge(s)), 1))
  await rejectSaved(s => s.effects.push(structuredClone(activeBridge(s))))
  await rejectSaved(s => activeBridge(s).bridge.turn++)
  await rejectSaved(s => (activeBridge(s).bridge.direction = 0))
  await rejectSaved(s => (activeBridge(s).bridge.endCell ^= 256))
  await rejectSaved(s => activeBridge(s).bridge.target.y++)
  await rejectSaved(s => activeBridge(s).bridge.heightStep++)
}

// Continue from the existing Warrior instruction in both Brave replays.
async function checkWarriorOutcome(play, pending, rejectSaved, expectRetry) {
  let w = play.getWorld()
  const blueWarrior = w.units.find(u => u.team === 'blue' && u.kind === 'warrior')
  const enemies = () => w.units.filter(u => u.team === 'red' && u.kind === 'brave')
  const group = () =>
    w.units.filter(
      u =>
        (u.kind === 'preacher' && u.team === 'blue') || (u.kind === 'warrior' && u.team === 'red')
    )
  const last = () => w.messages.slots[w.lastMessage]
  assert.equal(enemies().length, 3)
  assert.deepEqual(group(), [])
  w.selected = [blueWarrior.id]
  assert.ok(command(w, enemies()[1]))
  until(w, () => !enemies().length)
  assert.ok(w.units.includes(blueWarrior))
  assert.equal(w.ai.variables[1], 3)
  w = await reload(play)
  await rejectSaved(s => (head(s, 3).reset = true))
  await rejectSaved(s => (s.ai.variables[1] = 4))
  until(w, () => w.ai.variables[1] === 4)
  const released = w.turn
  assert.equal(last().stringId, 563)
  assert.equal(last().flags & 0x20200, 0x20200)
  assert.equal(head(w, 111).uses, 1)
  assert.deepEqual(
    group().map(u => [u.team, u.kind, u.x, u.z]),
    [
      ['red', 'warrior', 23, -93],
      ['red', 'warrior', 25, -93],
      ['red', 'warrior', 27, -93],
      ['blue', 'preacher', 25, -83],
    ]
  )
  const terrain = () => w.effects.filter(f => f.flatten || f.erosion)
  assert.deepEqual(
    terrain().map(f => [f.kind, f.x, f.z, f.flatten?.remaining ?? f.erosion.remaining]),
    [
      ['flatten', 25, -89, 14],
      ['erosion', 47, -117, 63],
      ['erosion', 49, -113, 63],
      ['erosion', 53, -117, 63],
      ['erosion', 53, -111, 63],
    ]
  )
  const ids = group().map(u => u.id)
  // Marker 70 keeps its four source records and refills over two visits.
  for (const [enabled, reset, forced, cooldown] of [
    [false, false, true, 1],
    [true, true, true, 0],
    [true, false, false, 0],
  ]) {
    const trigger = head(w, 3)
    assert.deepEqual(
      [trigger.enabled, trigger.reset, trigger.forced, trigger.cooldown],
      [enabled, reset, forced, cooldown]
    )
    assert.equal(trigger.uses, 1)
    assert.deepEqual(w.tutorialTemplates, pending)
    w = await reload(play)
    tick(w, 1 / 12)
  }
  await rejectSaved(s => (head(s, 3).uses = 0))
  await rejectSaved(s => (s.ai.variables[24] = 2))
  await rejectSaved(s => (head(s, 3).forced = true))
  await rejectSaved(s => (head(s, 3).enabled = false))
  await rejectSaved(s => (head(s, 111).uses = 0))
  await rejectSaved(s => s.tutorialTemplates.splice(s.tutorialTemplates.indexOf(109), 1))
  until(w, () => w.ai.variables[24] === 1)
  assert.equal(w.turn - released, 16)
  assert.deepEqual(
    w.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
    [
      [1, 20512, 1, 30],
      [3, 51, 1, 15],
      [2, 2016, 1, 30],
      [3, 0, 16, 14],
    ]
  )
  endTour(w)
  until(w, () => w.ai.variables[55] === 1)
  w = await reload(play)
  await rejectSaved(s => (s.ai.variables[55] = 0))
  until(w, () => w.ai.variables[50] === 2)
  assert.equal(w.turn - released, 64)
  assert.equal(last().stringId, 564)
  w = await reload(play)
  await rejectSaved(s => (s.ai.variables[24] = 2))
  for (let i = 0; i < 32; i++) tick(w, 1 / 12)
  assert.equal(terrain().length, 0)
  assert.deepEqual(
    group().map(u => u.id),
    ids
  )
  assert.deepEqual(w.tutorialTemplates, pending)
  const [, enemy, , preacher] = group()
  w.selected = [preacher.id]
  assert.ok(command(w, enemy))
  // A Preacher walks to the commanded cell, then acquires converts.
  const order = currentPersonOrder(w.buildingOrders, preacher.native)
  assert.deepEqual([order.model, order.a, order.b], [3, 8448, 21760])
  if (!expectRetry) {
    until(w, () => group().some(u => u.native?.state === 23))
    w = await reload(play)
    until(w, () => !group().some(u => u.team === 'red'))
    assert.equal(w.units.filter(u => u.kind === 'warrior' && u.team === 'blue').length, 3)
    until(w, () => w.ai.variables[1] === 5)
    assert.equal(last().stringId, 565)
    assert.equal(head(w, 9).uses, 1)
    assert.deepEqual(
      terrain().map(f => [f.kind, f.x, f.z, f.erosion.remaining]),
      [
        ['erosion', 27, -85, 63],
        ['erosion', 29, -93, 63],
        ['erosion', 21, -87, 63],
      ]
    )
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[1] = 4))
    const won = w.turn
    assert.equal(head(w, 5).linkedShrine.triggerSlot, 12)
    assert.equal(head(w, 12), undefined)
    assert.equal(w.manaWorld.spells[0].available, 12)
    await rejectSaved(s => delete head(s, 5).linkedShrine)
    await rejectSaved(s => (head(s, 5).reset = true))
    until(w, () => w.ai.variables[1] === 6)
    assert.equal(w.turn - won, 16)
    assert.equal(w.manaWorld.spells[0].available, 0)
    assert.deepEqual([w.shots.blast, w.shots.lightning], [0, 0])
    assert.equal(head(w, 5).uses, 1)
    assert.deepEqual(choices(w), [45, 43, 12])
    assert.deepEqual(
      w.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
      [
        [1, 26656, 1, 30],
        [3, 51, 1, 15],
        [2, 1744, 1, 30],
        [3, 0, 16, 14],
      ]
    )
    endTour(w)
    until(w, () => w.ai.variables[59] === 3)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[59] = 4))
    await rejectSaved(s => (head(s, 12).x += 2))
    await rejectSaved(s => (head(s, 12).enabled = false))
    await rejectSaved(s => (head(s, 12).forced = true))
    await rejectSaved(s => s.shrines.push(structuredClone(head(s, 12))))
    until(w, () => w.ai.variables[59] === 9)
    assert.equal(w.turn - won, 80)
    assert.equal(last().stringId, 566)
    until(w, () => !terrain().length)
    assert.equal(head(w, 9).uses, 1)
    assert.equal(w.ai.variables[1], 6)
    worship(w, 12)
    w = await reload(play)
    until(w, () => head(w, 12).rewardDelay === 1)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[1] = 7))
    tick(w, 1 / 12)
    const transfer = () => w.effects.find(f => f.teleport)?.teleport
    assert.equal(transfer().visits, 1)
    assert.deepEqual(choices(w), [45, 43])
    w = await reload(play)
    until(w, () => transfer()?.visits === 10)
    assert.notDeepEqual([shaman(w).x, shaman(w).z], [-31, -49])
    tick(w, 1 / 12)
    assert.equal(transfer(), undefined)
    assert.deepEqual([shaman(w).x, shaman(w).z], [-31, -49])
    until(w, () => w.ai.variables[1] === 7)
    assert.deepEqual(w.selected, [])
    assert.deepEqual(
      w.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
      [
        [1, 9444, 1, 30],
        [2, 120, 1, 30],
        [3, 102, 1, 15],
        [3, 0, 16, 15],
      ]
    )
    endTour(w)
    w = await reload(play)
    until(w, () => w.ai.variables[1] === 8)
    w = await reload(play)
    assert.equal(head(w, 12).uses, 1)
    assert.deepEqual(choices(w), [45, 43])
    worship(w, 45)
    until(w, () => w.ai.variables[12] === 1)
    assert.equal(w.flyby.events.length, 5)
    endTour(w)
    const start = w.turn
    assert.equal(start & 31, 31)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[43] = 3))
    until(w, () => w.ai.variables[43] === 2)
    assert.equal(w.turn - start, 64)
    assert.equal(w.ai.variables[13], 0)
    w = await reload(play)
    until(w, () => w.ai.variables[13] === 1)
    assert.equal(w.turn - start, 96)
    assert.deepEqual(w.tutorialCameraRequest, { x: 48896, y: 27904, angle: 1769 })
    assert.equal(w.manaWorld.spells[0].available, 0)
    assert.equal(w.tutorialHighlight, undefined)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[43] = 1))
    until(w, () => w.ai.variables[13] === 2)
    assert.equal(w.turn - start, 128)
    assert.equal(last().stringId, 548)
    assert.equal(w.tutorialPanelRequest, 'buildings')
    assert.equal(w.manaWorld.spells[0].available, 12)
    w = await reload(play)
    assert.equal(w.tutorialHighlight, 2)
    await rejectSaved(s => delete s.tutorialHighlight)
    await rejectSaved(s => (s.ai.variables[13] = 3))
    delete w.tutorialPanelRequest
    for (let i = 0; i < 32; i++) tick(w, 1 / 12)
    assert.equal(w.tutorialPanelRequest, undefined)
    assert.equal(w.ai.variables[13], 2)
    assert.equal(w.ai.variables[17], 0)

    // Choose a valid clearing alongside the existing Hut. The plan
    // must count before a second building is allocated.
    const hut = w.buildings.find(b => b.team === 'blue' && b.kind === 'hut')
    const second = { x: hut.x - 1, z: hut.z + 7 }
    const third = { x: hut.x - 1, z: hut.z - 8 }
    // A longer wait before placement lets another Brave mature into
    // eligibility. Four should take the newer plan, one the older.
    const twoPlans = structuredClone(w)
    for (let i = 0; i < 512; i++) tick(twoPlans, 1 / 12)
    assert.ok(placeBuilding(twoPlans, 'hut', second))
    const older = twoPlans.buildings.at(-1)
    until(twoPlans, () => twoPlans.ai.variables[13] === 3)
    until(twoPlans, () => twoPlans.turn === twoPlans.ai.variables[18] + 20)
    assert.ok(placeBuilding(twoPlans, 'hut', third))
    const newer = twoPlans.buildings.at(-1)
    tick(twoPlans, 1 / 12)
    assert.equal(twoPlans.units.filter(u => u.work === newer.id).length, 4)
    assert.equal(twoPlans.units.filter(u => u.work === older.id).length, 1)

    assert.ok(placeBuilding(w, 'hut', second))
    const site = w.buildings.find(b => b.team === 'blue' && b.preparation).id
    const crew = () => w.units.filter(u => u.work === site)
    assert.equal(crew().length, 0)
    assert.equal(w.manaWorld.gameFlags & 4, 4)
    campaignCommand(w, 1136, [])
    assert.equal(campaignInternal(w, 1082), 1, 'a bare plan is still class 9')
    for (let i = 0; i < 31; i++) tick(w, 1 / 12)
    assert.equal(w.ai.variables[13], 2)
    w = await reload(play)
    tick(w, 1 / 12)
    assert.equal(w.ai.variables[13], 3)
    assert.equal(w.ai.variables[17], 1)
    assert.equal(w.ai.variables[18], w.turn - 1 + 300)
    assert.equal(last().stringId, 549)
    assert.ok(w.buildings.find(b => b.id === site).preparation)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[17] = 0))
    await rejectSaved(s => (s.ai.variables[18] += 1))
    await rejectSaved(s => (s.ai.variables[13] = 4))
    await rejectSaved(s => (s.ai.variables[13] = 5))
    await rejectSaved(s => (s.ai.variables[20] = 1))
    await rejectSaved(s => {
      s.ai.variables[20] = 1
      s.manaWorld.gameFlags &= ~4
    })
    await rejectSaved(s => (s.manaWorld.gameFlags &= ~4))
    // A plain click on the placed plan must publish the same command 6
    // as selected placement. A browser-only work target leaves v21 at zero.
    const manual = structuredClone(w)
    const target = manual.buildings.find(b => b.id === site)
    manual.selected = manual.units
      .filter(u => u.team === 'blue' && u.kind === 'brave' && u.inside === null)
      .map(u => u.id)
    assert.ok(command(manual, target))
    const builders = manual.units.filter(u => u.work === site)
    assert.ok(builders.length > 0)
    for (const u of builders)
      assert.equal(
        currentPersonOrder(manual.buildingOrders, u.native ?? u.builder.person)?.model,
        6
      )
    until(manual, () => manual.turn === manual.ai.variables[18] + 21)
    assert.equal(manual.ai.variables[21], builders.length)
    assert.equal(manual.ai.variables[20], 0)
    assert.equal(manual.manaWorld.gameFlags & 4, 4)
    until(manual, () => manual.ai.variables[13] === 4)
    assert.equal(manual.ai.variables[20], 0)

    // Let the first scheduled visit strictly past the deadline send the reminder.
    // The automatic assignment happens on the person turn after the script.
    const reminder = w.ai.variables[18] + 20
    until(w, () => w.turn === reminder)
    assert.equal(crew().length, 0)
    assert.equal(w.ai.variables[20], 0)
    assert.equal(last().stringId, 549)
    w = await reload(play)
    tick(w, 1 / 12)
    assert.equal(w.ai.variables[20], 1)
    assert.equal(w.manaWorld.gameFlags & 4, 0)
    assert.equal(last().stringId, 550)
    assert.ok(last().flags & 0x200)
    assert.ok(crew().length > 0 && crew().length <= 4)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[20] = 0))
    until(w, () => w.ai.variables[21] > 0)
    assert.equal(w.ai.variables[21], crew().length)
    assert.equal(last().stringId, 550)
    until(w, () => !w.buildings.find(b => b.id === site).preparation)
    w = await reload(play)
    const building = w.buildings.find(b => b.id === site)
    assert.ok(building.progress > 0 && building.progress < 1)
    const script = missionScript(79)
    const control = structuredClone(w)
    campaignCommand(control, 1155, script.codes.slice(1483, 1484))
    assert.equal(control.ai.variables[17], 0)
    campaignCommand(control, 1142, script.codes.slice(1343, 1345))
    assert.equal(control.tutorialHighlight, undefined)
    campaignCommand(w, 1136, [])
    assert.equal(campaignInternal(w, 1082), 2)
    assert.equal(campaignInternal(w, 1082), 1)
    until(w, () => w.ai.variables[13] === 4)
    assert.equal(last().stringId, 555)
    w = await reload(play)
    until(w, () => w.ai.variables[13] === 5)
    assert.equal(last().stringId, 551)
    assert.equal(w.ai.variables[63], 2)
    assert.equal(w.tutorialHighlight, 2)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[16] = 256))
    assert.ok(placeBuilding(w, 'hut', third))
    const plan = w.buildings.find(b => b.team === 'blue' && b.preparation)
    campaignCommand(w, 1136, [])
    assert.equal(campaignInternal(w, 1082), 2)
    const braves = w.units.filter(u => u.team === 'blue' && u.kind === 'brave' && u.inside === null)
    w.selected = braves.slice(0, 3).map(u => u.id)
    assert.ok(w.selected.length)
    assert.ok(command(w, plan))
    assert.ok(w.units.some(u => u.work === plan.id))
    until(w, () => !plan.preparation)
    assert.equal(w.ai.variables[13], 5)
    w = await reload(play)
    until(w, () => w.ai.variables[13] === 6)
    assert.equal(w.ai.variables[63], 3)
    assert.equal(w.ai.variables[16], w.turn - 1 + 256)
    assert.equal(last().stringId, 552)
    assert.equal(w.tutorialHighlight, undefined)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[16] += 1))
    await rejectSaved(s => (s.ai.variables[16] += 32))
    await rejectSaved(s => (s.tutorialHighlight = 2))
    await checkOccupancyReminders(w)
    await rejectSaved(s => delete s.tutorialHousing)
    const finished = w.turn
    const occupants = () => w.ai.variables[15]
    const stage = () => w.ai.variables[13]
    const outside = w.units.filter(
      u => u.team === 'blue' && u.kind === 'brave' && u.inside === null
    )
    w.selected = outside.map(u => u.id)
    assert.ok(w.selected.length)
    assert.ok(
      command(
        w,
        w.buildings.find(b => b.id === plan.id)
      )
    )
    until(w, () => w.turn === finished + 31)
    assert.equal(stage(), 6)
    assert.equal(occupants(), 0)
    w = await reload(play)
    tick(w, 1 / 12)
    assert.equal(occupants(), 7)
    checkResidentCells(w, hut.id)
    assert.equal(stage(), 7)
    assert.equal(last().stringId, 557)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[15] = 4))
    await rejectSaved(s => (s.ai.variables[13] = 8))
    until(w, () => stage() === 8)
    assert.equal(w.turn, finished + 64)
    assert.equal(last().stringId, 553)
    assert.deepEqual(last().view, { cell: 27838, payload: 1769 })
    assert.equal(head(w, 61), undefined)
    w = await reload(play)
    await rejectSaved(s => delete head(s, 6).linkedShrine)
    await rejectSaved(s => (s.ai.variables[13] = 7))
    await rejectSaved(s => delete s.tutorialHousing.occupied)
    until(w, () => stage() === 9)
    assert.equal(w.turn, finished + 96)
    assert.equal(last().stringId, 556)
    assert.deepEqual(w.tutorialCameraRequest, { x: 55552, y: 27904, angle: 415 })
    assert.equal(w.manaWorld.spells[0].available, 0)
    assert.equal(head(w, 6).uses, 1)
    assert.equal(head(w, 118).uses, 0)
    assert.deepEqual(choices(w), [43, 61])
    w = await reload(play)
    await rejectSaved(s => (head(s, 61).forced = true))
    await rejectSaved(s => (head(s, 61).rewardDelay = 1))
    await rejectSaved(s => {
      s.messages.slots.fill(null)
      head(s, 61).rewardDelay = 1
    })
    await rejectSaved(s => (s.tutorialHousing.occupied += 32))
    await rejectSaved(s => (s.ai.variables[12] = 2))
    until(w, () => w.turn === finished + 128)
    assert.equal(w.ai.variables[14], 1)
    assert.equal(stage(), 9)
    w = await reload(play)
    worship(w, 61)
    w = await reload(play)
    until(w, () => head(w, 61).rewardDelay === 1)
    w = await reload(play)
    tick(w, 1 / 12)
    assert.equal(transfer().visits, 1)
    assert.equal(head(w, 61).uses, 1)
    assert.equal(w.effects.filter(f => f.erosion).length, 7)
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[13] = 10))
    until(w, () => stage() === 10)
    assert.equal(w.ai.variables[12], 2)
    assert.equal(w.ai.variables[14], 0)
    assert.equal(head(w, 118).uses, 1)
    assert.equal(w.tutorialPanelRequest, 'followers')
    assert.deepEqual(w.selected, [])
    assert.deepEqual(
      w.flyby.events.map(e => [e.kind, e.value, e.start, e.duration]),
      [
        [1, 9444, 1, 30],
        [2, 120, 1, 30],
        [3, 102, 1, 15],
        [3, 0, 16, 15],
      ]
    )
    w = await reload(play)
    await rejectSaved(s => (s.ai.variables[14] = 1))
    until(w, () => !transfer())
    assert.deepEqual([shaman(w).x, shaman(w).z], [-33, -51])
    endTour(w)
    until(w, () => !w.effects.some(f => f.erosion))
    w = await reload(play)
    assert.deepEqual(choices(w), [43])
    worship(w, 43)
    until(w, () => head(w, 43).uses === 1)
    assert.equal(transfer().visits, 1)
    w = await reload(play)
    until(w, () => !transfer())
    assert.deepEqual([shaman(w).x, shaman(w).z], [65, 17])
    until(w, () => w.ai.variables[30] === 1)
    await checkStoneHead(play, rejectSaved)
    return
  }
  until(w, () => !w.units.includes(preacher))
  assert.equal(group().length, 3)
  w = await reload(play)
  until(w, () => w.ai.variables[24] === 2)
  const cleared = w.turn
  assert.equal(last().stringId, 570)
  assert.deepEqual(group(), [])
  for (const id of ids) {
    assert.ok(!w.objectCells.objects.has(id))
    assert.ok(!w.selected.includes(id))
  }
  assert.ok(w.units.some(u => u.kind === 'shaman' && u.team === 'blue'))
  w = await reload(play)
  for (let i = 0; i < 15; i++) tick(w, 1 / 12)
  assert.equal(w.ai.variables[24], 2)
  w = await reload(play)
  await rejectSaved(s => Object.assign(head(s, 3), { forced: true, reset: true }))
  await rejectSaved(s => Object.assign(head(s, 3), { forced: true, enabled: false, cooldown: 1 }))
  tick(w, 1 / 12)
  assert.equal(head(w, 3).uses, 2)
  assert.equal(w.turn - cleared, 16)
  assert.deepEqual(
    group().map(u => [u.x, u.z]),
    [
      [23, -93],
      [25, -93],
      [27, -93],
      [25, -83],
    ]
  )
  assert.equal(head(w, 111).uses, 1)
  assert.equal(terrain().length, 0)
  assert.deepEqual(
    group().map(u => u.kind),
    ['warrior', 'warrior', 'warrior', 'preacher']
  )
  assert.ok(group().every(u => !ids.includes(u.id)))
  assert.deepEqual(w.tutorialTemplates, pending)
  w = await reload(play)
  tick(w, 1 / 12)
  w = await reload(play)
  until(w, () => w.ai.variables[56] === 2)
  assert.equal(w.turn - cleared, 32)
  assert.equal(last().stringId, 564)
  assert.equal(last().flags & 0x20200, 0x20200)
  assert.deepEqual(w.tutorialCameraRequest, { x: 8448, y: 20736, angle: 2016 })
  w = await reload(play)
  for (let i = 0; i < 32; i++) tick(w, 1 / 12)
  assert.equal(head(w, 3).uses, 2)
  assert.equal(group().length, 4)
  const [, nextEnemy, , nextPreacher] = group()
  w.selected = [nextPreacher.id]
  assert.ok(command(w, nextEnemy))
  assert.equal(currentPersonOrder(w.buildingOrders, nextPreacher.native).model, 3)
}

function checkResidentCells(w, originalHut) {
  // The sample follows the flagged person and cell, not a head count
  // of stored residents. Compare against a tower and an empty cell.
  const control = structuredClone(w)
  const b = control.buildings.find(site => site.id === originalHut)
  const query = () => {
    campaignCommand(control, 1156, missionScript(79).codes.slice(1283, 1284))
    return control.ai.variables[15]
  }
  const residents = control.units.filter(u => u.inside === b.id)
  assert.ok(residents.length)
  b.kind = 'tower'
  assert.equal(query(), 7 - residents.length)
  b.kind = 'hut'
  const { person } = residents[0].resident
  const index = ((person.y & 65535) >>> 9) * 128 + ((person.x & 65535) >>> 9)
  control.land.buildingIds[index] = 0
  assert.ok(query() < 7)
  control.land.buildingIds[index] = 0x8000 | b.id
  assert.equal(query(), 7)
  person.flags2 &= ~0x800000
  assert.equal(query(), 6)
}

async function checkOccupancyReminders(source) {
  const branch = createGameStore({
    read: async () => ({
      checkpoint: encodeCheckpoint(source),
      completed: [],
      incompatible: false,
    }),
    write: async () => true,
  })
  assert.ok(await branch.restoreCheckpoint())
  assert.ok(branch.loadCheckpoint())
  branch.resumeLoadedCheckpoint()
  let w = branch.getWorld()
  const { 16: deadline } = w.ai.variables
  // Move the Braves away from the Huts across both deadline visits.
  for (let i = 1; i <= 800; i++) {
    if ((i - 1) % 96 === 0) {
      w.selected = w.units.filter(u => u.kind === 'brave' && u.team === 'blue').map(u => u.id)
      assert.ok(command(w, { x: -63, z: -113 }))
    }
    tick(w, 1 / 12)
    if (i === 256 || i === 768) {
      assert.equal(w.ai.variables[16], w.turn - 1)
      assert.equal(w.messages.slots[w.lastMessage].stringId, i === 256 ? 552 : 554)
    }
    if (i === 288 || i === 800) {
      const reminder = w.messages.slots[w.lastMessage]
      assert.equal(reminder.stringId, 554)
      assert.ok(reminder.flags & 0x200)
      assert.equal(w.ai.variables[13], 6)
      assert.ok(w.ai.variables[15] < 5)
      assert.equal(w.ai.variables[16], deadline + (i === 288 ? 512 : 1024))
      w = await reload(branch)
    }
  }
}

test('CPSCR057 return revokes only the named spell, including stored gifts', () => {
  const store = createGameStore()
  store.startMission(79)
  const w = store.getWorld(),
    script = missionScript(79),
    stock = w.manaWorld.spells[0],
    blast = script.codes.slice(515, 517),
    lightning = script.codes.slice(521, 523)
  stock.available = 0x8000000c
  stock.stocks[2] = 0xf4
  stock.stocks[3] = 0x12
  w.shots.blast = 4
  w.shots.lightning = 2
  w.giftStocks = { blast: 15, lightning: 1 }
  assert.throws(() => campaignCommand(w, 1163, [blast[0], blast[0]]), /knowledge command/)
  assert.equal(stock.available, 0x8000000c)
  // After the spell lesson (v30=9) only the Lightning command runs.
  campaignCommand(w, 1163, lightning)
  assert.equal(stock.available, 0x80000004)
  assert.deepEqual(stock.stocks.slice(2, 4), [0xf4, 0])
  assert.deepEqual([w.shots.blast, w.shots.lightning], [4, 0])
  assert.deepEqual(w.giftStocks, { blast: 15 })
  campaignCommand(w, 1163, blast)
  assert.equal(stock.available, 0x80000000)
  assert.deepEqual(stock.stocks.slice(2, 4), [0, 0])
  assert.equal(w.shots.blast, 0)
  assert.deepEqual(w.giftStocks, {})
  store.startMission(22)
  assert.throws(
    () => campaignCommand(store.getWorld(), 1163, blast, script),
    /Unbound campaign command 1163/
  )
})

test('CPSCR057 word 717 clears linked people on all four edges and preserves adjacent cells', () => {
  const store = createGameStore()
  store.startMission(79)
  const w = store.getWorld()
  const script = missionScript(79)
  const args = script.codes.slice(719, 722)
  function person(x, y, team) {
    const u = addUnit(w, team, 'warrior', { x: x - 8, z: -y - 8 })
    u.native = createLivePerson(w, u)
    registerLivePerson(w, u.native)
    return u
  }
  const inside = [
    person(22, 70, 'blue'),
    person(43, 71, 'red'),
    person(22, 90, 'green'),
    person(43, 91, 'yellow'),
    person(32, 80, 'red'),
    person(32, 80, 'blue'),
    person(33, 81, 'red'),
  ]
  const outside = [
    person(21, 80, 'blue'),
    person(44, 80, 'red'),
    person(32, 69, 'red'),
    person(32, 92, 'blue'),
  ]
  const unlinked = addUnit(w, 'red', 'warrior', { x: 25, z: -89 })
  w.selected = [inside[0].id, outside[0].id]
  const before = structuredClone(w.units)
  assert.throws(() => campaignCommand(w, 1216, args.slice(1)), /Invalid campaign command arguments/)
  assert.throws(
    () => campaignCommand(w, 1216, [args[1], args[0], args[2]]),
    /Unexpected Tutorial clear region/
  )
  assert.deepEqual(w.units, before)
  campaignCommand(w, 1216, args)
  for (const u of inside) {
    assert.ok(!w.units.includes(u))
    assert.ok(!w.objectCells.objects.has(u.id))
  }
  for (const u of outside) {
    assert.ok(w.units.includes(u))
    assert.equal(w.objectCells.objects.get(u.id), u.native)
  }
  assert.deepEqual([...objectsInCell(w.objectCells, (80 << 8) | 32)], [])
  assert.ok(w.units.includes(unlinked))
  assert.deepEqual(w.selected, [outside[0].id])
  store.startMission(22)
  assert.throws(
    () => campaignCommand(store.getWorld(), 1216, args, script),
    /Unbound campaign command 1216/
  )
})

test('CPSCR057 word 343 credits only Blue on the 16-turn training mana phase', () => {
  const store = createGameStore()
  store.startMission(79)
  const w = store.getWorld(),
    credits = []
  for (let turn = 0; turn < 48; turn++) {
    w.turn = turn
    const before = w.manaTribes.map(m => m.available)
    campaignRules(w)
    const changes = w.manaTribes.map((m, i) => m.available - before[i])
    if (changes.some(Boolean)) credits.push([turn, ...changes])
  }
  assert.deepEqual(credits, [
    [15, 500, 0, 0, 0],
    [31, 500, 0, 0, 0],
    [47, 500, 0, 0, 0],
  ])
  assert.equal(w.manaWorld.spells[0].available, 0)
})

test('00431040 schedules the oldest first list with a pinned tail and five cosmetic draws', () => {
  const rng = { randomState: 71 },
    draw = () => random(rng)
  const messages = Array.from({ length: 6 }, (_, i) => ({ age: 6 - i, lifetime: 0 }))
  staggerMessageExpiry({ slots: [] }, draw)
  staggerMessageExpiry({ slots: [null, messages[5]] }, draw)
  assert.equal(messages[5].lifetime, 3)
  assert.equal(rng.randomState, 71)
  staggerMessageExpiry(
    {
      slots: [
        messages[3],
        null,
        messages[1],
        messages[0],
        messages[5],
        null,
        messages[4],
        messages[2],
      ],
    },
    draw
  )
  assert.deepEqual(
    messages.map(m => m.lifetime),
    [15, 12, 9, 3, 6, 18]
  )
  assert.equal(rng.randomState, 0x85e17222)
})

test('the teleport controller has no sprite of its own, its sparkle still renders', async () => {
  const { loadSceneFixture } = await import('./support/bloodlust-scene.mjs')
  await loadSceneFixture()
  const { updateEffectsFrame } = await import('../app/scene-effects.ts')
  const controller = { id: 1, kind: 'teleport', teleport: { visits: 1 } },
    sparkle = { id: 2, kind: 'trail', sprite: { sequence: 'sparkle', frame: 0 } },
    drawn = []
  const scene = {
    world: { effects: [controller, sparkle] },
    fxMeshes: new Map(),
    makeFx: f => ({ id: f.id }),
    ground: { add() {} },
    locate() {},
    projectileMotion: { position() {} },
    animateFx: (_, f) => drawn.push(f.id),
  }
  updateEffectsFrame(scene)
  assert.deepEqual([...scene.fxMeshes.keys()], [sparkle.id])
  assert.deepEqual(drawn, [sparkle.id])
})
