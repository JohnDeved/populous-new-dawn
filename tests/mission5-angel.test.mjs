import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPosition, command, createWorld, nativePosition, tick } from '../app/model.ts'
import { normalizeHistoricalFixture } from './helpers/historical-checkpoint.ts'
import { syncLivePersonCells } from '../app/live-people.ts'
import { worshipPositions } from '../app/worship.ts'

function preservedAngelState(world, angel) {
  return {
    id: angel.id,
    x: angel.x,
    z: angel.z,
    range: angel.range,
    angle: angel.angle,
    kind: angel.kind,
    name: angel.name,
    target: structuredClone(angel.angelTarget),
    reward: angel.reward,
    rewards: structuredClone(angel.rewards),
    rewardRecipient: angel.rewardRecipient,
    rewardDelay: angel.rewardDelay,
    work: angel.work,
    followers: angel.followers,
    remaining: angel.remaining,
    uses: angel.uses,
    active: angel.active,
    progress: angel.progress,
    duration: angel.duration,
    randomState: world.randomState,
    cosmeticRandom: structuredClone(world.cosmeticRandom),
  }
}

function stageAngelWorship(kind) {
  const world = createWorld(5),
    head = world.shrines.find(shrine => shrine.kind === 'angel'),
    follower = world.units.find(unit => unit.team === 'blue' && unit.kind === kind)
  assert.deepEqual(
    {
      x: head.x,
      z: head.z,
      target: head.angelTarget,
      remaining: head.remaining,
      model: head.model,
    },
    { x: -97, z: 117, target: { x: -51, z: 15 }, remaining: 1, model: 157 }
  )

  world.inputMask = 0
  const slot = worshipPositions({
    ...nativePosition(world, head),
    angle: Math.round((head.angle * 1024) / Math.PI) & 2047,
  })[0]
  Object.assign(follower, browserPosition(slot))
  syncLivePersonCells(world)
  world.selected = [follower.id]
  assert.equal(command(world, head), true)
  return { world, head, follower }
}

test('Mission 5 Angel head admits a Warrior without counting its worship', () => {
  const { world, head, follower } = stageAngelWorship('warrior')
  const arrived = []
  for (let turn = 0; turn < 80; turn++) {
    tick(world, 1 / 12)
    if (
      !(world.turn & 3) &&
      follower.native?.commandStatus === 27 &&
      follower.native.substate &&
      !follower.native.speed
    )
      arrived.push({ followers: head.followers, work: head.work })
  }
  assert.ok(arrived.length >= 5, 'the admitted Warrior is present over multiple worship samples')
  for (const sample of arrived) assert.deepEqual(sample, { followers: 0, work: 0 })
  assert.equal(head.uses, 0)
  assert.ok(head.active)
  assert.ok(!world.effects.some(effect => effect.angel))
  assert.equal(
    world.message,
    `Worshipping ${head.name}. Only your shaman can fill the worship meter.`
  )
})

test('Mission 5 Angel head delivers its linked hostile summon through live worship', () => {
  const { world, head } = stageAngelWorship('shaman')

  for (let turn = 0; turn < 120 && !world.effects.some(effect => effect.angel); turn++)
    tick(world, 1 / 12)
  const angel = world.effects.find(effect => effect.angel)
  assert.ok(angel)
  assert.deepEqual(
    {
      x: angel.x,
      z: angel.z,
      team: angel.team,
      kind: angel.kind,
      uses: head.uses,
      active: head.active,
      model: head.model,
    },
    { x: -51, z: 15, team: 'blue', kind: 'angel', uses: 1, active: false, model: 157 }
  )
  assert.ok(world.sounds.some(sound => sound.cue === 0xd9))
  assert.ok(world.sounds.some(sound => sound.cue === 0xdb))

  const candidates = world.units.filter(unit => unit.team !== 'blue' && unit.hp > 0).slice(0, 3),
    [ally, invisible, victim] = candidates
  assert.equal(candidates.length, 3)
  for (const unit of world.units) if (unit.team !== 'blue') unit.inside = 1
  Object.assign(ally, {
    x: angel.x + 0.5,
    z: angel.z,
    team: 'yellow',
    inside: null,
    native: null,
  })
  Object.assign(invisible, {
    x: angel.x + 1,
    z: angel.z,
    team: 'red',
    inside: null,
    native: null,
    invisibility: 600,
  })
  Object.assign(victim, {
    x: angel.x + 1.9,
    z: angel.z + 1.9,
    team: 'red',
    inside: null,
    native: null,
    shield: 600,
  })
  world.outcome.alliances[0] |= 1 << 2
  const credits = world.killCredits[0][1],
    hp = victim.hp
  tick(world, 1 / 12)
  assert.equal(angel.angel.target, victim.id, 'allied and invisible nearer people are ineligible')
  assert.deepEqual(
    { phase: angel.angel.phase, timer: angel.angel.timer },
    { phase: 'striking', timer: 28 },
    'native reach is a component-wise square, including its diagonal'
  )
  for (let turn = 0; turn < 20 && victim.hp === hp; turn++) tick(world, 1 / 12)
  assert.equal(victim.hp, 0, '004e0a30 bypasses Shield on the first timer-eight strike')
  assert.equal(world.killCredits[0][1], credits + 1)
  assert.ok(world.effects.some(effect => effect.kind === 'hit'))

  assert.deepEqual(
    { phase: angel.angel.phase, timer: angel.angel.timer },
    { phase: 'striking', timer: 8 }
  )
  assert.equal(world.killCredits[0][1], credits + 1)
  for (let turn = 0; turn < 7; turn++) tick(world, 1 / 12)
  assert.deepEqual(
    { phase: angel.angel.phase, timer: angel.angel.timer },
    { phase: 'striking', timer: 1 },
    'lethal impact retains the full post-strike recovery'
  )
  tick(world, 1 / 12)
  assert.equal(angel.angel.phase, 'seeking')
  assert.equal(ally.hp > 0, true)
  assert.equal(invisible.hp > 0, true)
  assert.ok(world.sounds.some(sound => sound.cue === 0xdc))

  angel.angel.lifetime = 1
  for (let turn = 0; turn < 20 && world.effects.includes(angel); turn++) tick(world, 1 / 12)
  assert.equal(world.effects.includes(angel), false)
  assert.ok(world.sounds.some(sound => sound.cue === 0xb2))
})

test('Mission 5 historical fixture reconstruction upgrades an explicit mode-5 legacy Angel without changing gameplay state', () => {
  const world = createWorld(5),
    angel = world.shrines.find(shrine => shrine.kind === 'angel')
  angel.model = 45
  angel.work = 7
  angel.followers = 2
  angel.uses = 3
  angel.reward = 'bridge'
  angel.rewards = ['bridge', 'lightning']
  angel.rewardRecipient = 2
  angel.rewardDelay = 9
  const before = preservedAngelState(world, angel)

  normalizeHistoricalFixture(world)
  assert.equal(angel.mode, 5)
  assert.equal(angel.model, 157)
  assert.deepEqual(preservedAngelState(world, angel), before)
  normalizeHistoricalFixture(world)
  assert.equal(angel.model, 157)
  assert.deepEqual(preservedAngelState(world, angel), before)
})

test('Mission 5 historical fixture reconstruction recovers an absent authored mode before upgrading the Angel model', () => {
  const world = createWorld(5),
    angel = world.shrines.find(shrine => shrine.kind === 'angel')
  angel.model = 45
  delete angel.mode
  angel.work = 11
  angel.followers = 4
  angel.uses = 2
  angel.reward = 'bridge'
  angel.rewards = ['bridge', 'lightning']
  angel.rewardRecipient = 1
  angel.rewardDelay = 13
  const before = preservedAngelState(world, angel)

  normalizeHistoricalFixture(world)
  assert.equal(angel.mode, 5)
  assert.equal(angel.model, 157)
  assert.deepEqual(preservedAngelState(world, angel), before)
  normalizeHistoricalFixture(world)
  assert.equal(angel.model, 157)
  assert.deepEqual(preservedAngelState(world, angel), before)
})

test('Mission 5 historical fixture reconstruction adds only the previously omitted Angel head', () => {
  const world = createWorld(5),
    angel = world.shrines.find(shrine => shrine.kind === 'angel'),
    other = world.shrines.find(shrine => shrine !== angel),
    oldId = world.nextId
  world.shrines = world.shrines.filter(shrine => shrine !== angel)
  other.progress = 7
  const before = structuredClone(other)

  normalizeHistoricalFixture(world)
  const restored = world.shrines.filter(shrine => shrine.kind === 'angel')
  assert.equal(restored.length, 1)
  assert.deepEqual(
    {
      id: restored[0].id,
      x: restored[0].x,
      z: restored[0].z,
      target: restored[0].angelTarget,
      model: restored[0].model,
    },
    { id: oldId, x: -97, z: 117, target: { x: -51, z: 15 }, model: 157 }
  )
  assert.equal(world.nextId, oldId + 1)
  assert.deepEqual(other, before)
  normalizeHistoricalFixture(world)
  assert.equal(world.shrines.filter(shrine => shrine.kind === 'angel').length, 1)
})
