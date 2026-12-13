import test from 'node:test'
import assert from 'node:assert/strict'
import { SPELLS, cast, command, setSelection, tick } from '../app/model.ts'
import { worshipHeadPose } from '../app/live-worship.ts'
import { worshipPositions } from '../app/worship.ts'
import { terrainPointHeight } from '../app/native-terrain.ts'
import { rightClickSpellCharging } from '../app/spell-charging.ts'
import { shrineRiseOffset } from '../app/stone-head-rise.ts'
import { createGameStore } from '../app/game-store.ts'

const BIRTH = 5488,
  SAVE_AT = BIRTH + 90,
  SURFACE = BIRTH + 183,
  END = SURFACE + 30
// contract: -550 base, +3 per visit, first visit on birth turn, clamp at 0 => surface on visit 184
const expected = t => Math.min(0, -550 + 3 * (t - BIRTH + 1))
const LITERAL = {
  [BIRTH]: -547,
  [BIRTH + 1]: -544,
  [BIRTH + 2]: -541,
  [SAVE_AT]: -277,
  [SURFACE - 1]: -1,
  [SURFACE]: 0,
  [END]: 0,
}
const byId = (w, id) => w.shrines.find(h => h.id === id)
const dry = (w, ring) => ring.filter(p => terrainPointHeight(w.land, p) > 0).length
// Track new requests on each branch even as older sounds leave the queue.
const rumbles = new WeakMap()
const step = w => {
  const seen = new Set(w.sounds)
  tick(w, 1 / 12)
  assert.ok(
    w.sounds.length < 128 || seen.has(w.sounds[0]),
    `cue history overflow at turn ${w.turn}`
  )
  const log = rumbles.get(w) ?? []
  for (const e of w.sounds) if (!seen.has(e) && e.cue === 0x9f) log.push([w.turn, e])
  rumbles.set(w, log)
}
// Requests at `stone`'s exact coordinates as [step turn, event turn, has owner].
const rumbleAt = (w, stone) =>
  (rumbles.get(w) ?? [])
    .filter(([, e]) => e.x === stone.x && e.z === stone.z)
    .map(([t, e]) => [t, e.turn, 'owner' in e])
const RUMBLE = [5519, 5551, 5583, 5615, 5647] // native visits 32, 64, 96, 128, 160

function checkHead303(w, label) {
  const h = byId(w, 303)
  assert.ok(h, `${label}: id303 present at turn ${w.turn}`)
  assert.equal(h.triggerSlot, 303, `${label}: triggerSlot`)
  assert.equal(h.model, 45, `${label}: model`)
  assert.equal(h.rewardMana, 0, `${label}: rewardMana`)
  assert.equal(h.rewardModel, 53, `${label}: rewardModel`)
  return h
}
function checkRise(w, label) {
  const t = w.turn,
    off = shrineRiseOffset(checkHead303(w, label), t)
  assert.equal(off, expected(t), `${label}: id303 offset at turn ${t}`)
  if (t in LITERAL) assert.equal(off, LITERAL[t], `${label}: literal offset at turn ${t}`)
  assert.equal(
    shrineRiseOffset(byId(w, 302), t),
    0,
    `${label}: non-rising id302 control at turn ${t}`
  )
  assert.equal(shrineRiseOffset(byId(w, 227), t), 0, 'Firestorm head at the same site stays put')
  return off
}

test('Mission 23 player route: Stone Head rises to the surface across a checkpoint reload', async () => {
  let saved,
    writes = 0
  const io = {
    write: async (_key, snapshot) => {
      writes++
      saved = structuredClone(snapshot)
      return true
    },
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
  }
  const store = createGameStore(io)
  store.startMission(23)
  const w = store.getWorld()
  const head = w.shrines.find(h => h.linkedShrine),
    u = w.units.find(u => u.id === 214),
    sh = w.units.find(u => u.id === 212)
  assert.equal(head.id, 302)
  assert.equal(head.triggerSlot, 305)
  assert.ok(u && sh, 'units 212/214 exist')
  assert.equal(byId(w, 303), undefined, 'id303 not revealed at mission start')

  tick(w, 160 / 12)
  assert.equal(w.turn, 160)
  assert.equal(shrineRiseOffset(head, w.turn), 0, 'id302 control before birth')
  const ring = worshipPositions(worshipHeadPose(w, head)),
    dryBefore = dry(w, ring)
  assert.ok(ring.length > 0, 'worship ring has slots')

  rightClickSpellCharging(
    w,
    SPELLS.find(s => s.id === 'bridge'),
    { ctrlKey: true, shiftKey: false }
  )
  setSelection(w, [212])
  assert.ok(command(w, { x: 50, z: 102 }), 'shaman move order accepted')
  for (let t = 161; t <= 4220; t++) {
    step(w)
    assert.equal(w.turn, t, 'clock')
    if (w.shots.bridge) break
  }
  assert.equal(w.turn, 4220, 'first bridge charge at 4220')
  assert.ok(sh.hp > 0, 'shaman alive')

  setSelection(w, [212])
  assert.ok(cast(w, 'bridge', { x: 61, z: 102 }), 'bridge cast at (61,102)')
  for (let i = 0; i < 200; i++) step(w)
  assert.equal(w.turn, 4420)
  const dryAfter = dry(w, ring)
  assert.ok(dryAfter > dryBefore, `dry worship slots ${dryBefore} -> ${dryAfter}`)

  setSelection(w, [214])
  assert.ok(command(w, head), 'prayer order accepted at 4420')
  for (let i = 0; i < 1068; i++) {
    step(w)
    if (head.uses) break
    assert.equal(byId(w, 303), undefined, `id303 still hidden at turn ${w.turn}`)
  }
  assert.equal(w.turn, BIRTH, 'id302 consumed during turn 5488')
  assert.equal(head.uses, 1)
  assert.equal(head.active, false)
  assert.ok(u.hp > 0, 'worshipper alive')
  const born = checkHead303(w, 'birth')
  assert.equal(checkRise(w, 'birth'), -547)

  while (w.turn < SAVE_AT) {
    step(w)
    assert.ok(checkRise(w, 'rise') < 0, 'still below surface')
  }
  assert.ok(await store.saveCheckpoint(), 'save mid-rise')
  assert.ok(await store.loadCheckpoint(), 'single load')
  store.resumeLoadedCheckpoint()
  const r = store.getWorld()
  assert.notEqual(r, w, 'resume yields fresh world')
  assert.notEqual(byId(r, 303), born, 'fresh shrine object')
  assert.equal(r.turn, SAVE_AT)
  assert.equal(byId(r, 302).uses, 1)
  assert.equal(byId(r, 302).active, false)
  assert.equal(checkRise(r, 'resumed'), -277, 'correct offset straight after one load')

  let surfaced
  while (w.turn < END) {
    step(w)
    step(r)
    assert.equal(r.turn, w.turn, 'lockstep clock')
    const off = checkRise(w, 'original')
    assert.equal(checkRise(r, 'resumed'), off, `resumed matches original at turn ${w.turn}`)
    if (off === 0 && surfaced === undefined) surfaced = w.turn
  }
  assert.equal(surfaced, SURFACE, 'surfaces at turn 5671')
  assert.equal(surfaced - BIRTH + 1, 184, 'surface on visit 184')
  assert.deepEqual(
    [byId(r, 303).rewardMana, byId(r, 303).rewardModel],
    [0, 53],
    'resumed reward intact'
  )
  assert.deepEqual(
    [byId(w, 303).rewardMana, byId(w, 303).rewardModel],
    [0, 53],
    'original reward intact'
  )
  assert.equal(byId(r, 303).riseStartTurn, undefined)
  assert.deepEqual(
    RUMBLE.map(t => t - BIRTH + 1),
    [32, 64, 96, 128, 160],
    'cue visits'
  )
  assert.deepEqual(
    rumbleAt(w, born),
    RUMBLE.map(t => [t, t, false]),
    'original 0x9f: a positional request every 32 visits while rising'
  )
  assert.deepEqual(
    rumbleAt(r, byId(r, 303)),
    RUMBLE.filter(t => t > SAVE_AT).map(t => [t, t, false]),
    'resumed (saved at 5578) 0x9f: visits 96..160 only'
  )
  const good = createGameStore(io)
  assert.equal(await good.restoreCheckpoint(), true)
  assert.equal(good.loadCheckpoint(), true)
  assert.equal(checkRise(good.getWorld(), 'reopened'), -277)
  for (const [id, value] of [
    [303, SAVE_AT + 1],
    [303, SAVE_AT - 183],
    [303, BIRTH + 0.5],
    [303, -1],
    [303, null],
    [302, BIRTH],
  ]) {
    const snapshot = structuredClone(saved)
    byId(snapshot.world, id).riseStartTurn = value
    const reader = createGameStore({
      ...io,
      read: async () => ({ checkpoint: snapshot, completed: [] }),
    })
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(byId(snapshot.world, id).riseStartTurn, value)
    assert.equal(writes, 1)
  }
})
