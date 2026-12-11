import {
  browserPosition,
  cast,
  command,
  setSelection,
  spellTargetError,
  tick,
} from '../app/model.ts'
import { missionData } from '../app/mission-data.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

export function probeMission10Island(world) {
  if (world.outcome.level !== 10 || world.status !== 'playing')
    throw Error('Expected a new Mission 10 game')
  const visit = () => tick(world, 1 / 12)
  const totem = world.shrines.find(s => s.kind === 'linkedEffects')
  const boat = world.vehicles.find(v => v.model === 1 && v.team === 'blue')
  const party = world.units.filter(u => u.team === 'blue' && ['shaman', 'warrior'].includes(u.kind))
  const ids = party.map(u => u.id)
  const move = (people, target) => {
    setSelection(world, people)
    if (!command(world, target))
      throw Error('The selected party could not take its order at turn ' + world.turn)
  }
  function until(predicate, budget, label) {
    for (let i = 0; i < budget && !predicate(); i++) visit()
    if (!predicate()) throw Error(label + ' timed out at turn ' + world.turn)
  }
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const corners = (x, y) => [0, 1, 128, 129].map(d => world.land.heights[y * 128 + x + d])
  function cell(tree) {
    const pos = nativePosition(world, tree)
    return [(pos.x & 65535) >>> 9, (pos.y & 65535) >>> 9]
  }
  function treesAt(x, y) {
    return world.trees
      .filter(tree => {
        const [cx, cy] = cell(tree)
        return cx === x && cy === y && tree.logs > 0
      })
      .map(({ id, model, logs, authoredSlot }) => ({ id, model, logs, authoredSlot }))
  }
  function observe() {
    const sourceTrees = treesAt(64, 4)
    return {
      turn: world.turn,
      uses: totem.uses,
      receiver: corners(1, 32),
      source: corners(64, 4),
      sourceTrees,
      sourceTree:
        sourceTrees.find(tree => tree.authoredSlot === 90 && tree.model === 1)?.id ?? null,
      receiverTrees: treesAt(1, 32),
      earthquakes: world.effects.filter(f => f.kind === 'earthquake').map(f => [f.id, f.x, f.z]),
      nextHead: world.shrines.some(s => s.name === 'Erosion Totem Pole'),
    }
  }
  visit()
  const before = observe()
  const rally = { x: 27, z: -27 }
  move(ids, rally)
  until(() => party.every(u => u.hp > 0 && near(u, rally) < 4), 2500, 'rally on the shore')
  for (let i = 0; i < 16; i++) visit()
  move(ids, { ...browserPosition(boat), id: boat.id })
  until(() => ids.every(id => boat.passengers.includes(id)), 2500, 'boarding the authored boat')
  const boarded = world.turn
  move(ids, { x: 29, z: -69 })
  let lastCast = -100,
    worship
  for (let i = 0; i < 4000 && !totem.uses && world.status === 'playing'; i++) {
    const shaman = party.find(u => u.kind === 'shaman' && u.hp > 0)
    const guards = world.units
      .filter(u => u.team === 'green' && u.hp > 0 && u.inside === null && near(u, totem) < 22)
      .sort((a, b) => Number(b.kind === 'preacher') - Number(a.kind === 'preacher'))
    if (shaman && !shaman.casting && world.turn - lastCast > 40 && world.shots.blast > 0) {
      const target = guards.find(u => !spellTargetError(world, 'blast', u))
      if (target && cast(world, 'blast', target, target.id)) lastCast = world.turn
    }
    if (i % 80 === 0) {
      const warriors = party
        .filter(
          u =>
            u.team === 'blue' &&
            u.kind === 'warrior' &&
            u.hp > 0 &&
            !u.native?.vehicle &&
            near(u, totem) < 25
        )
        .map(u => u.id)
      if (guards.length && warriors.length) move(warriors, guards[0])
      else if (!guards.length && warriors.length >= 2 && worship === undefined) {
        move(warriors, totem)
        worship = world.turn
      }
    }
    visit()
  }
  if (totem.uses !== 1) throw Error('The first Totem was still active at turn ' + world.turn)
  const activation = observe()
  const phases = []
  let firstSceneryChange = null
  for (let visits = 0; visits <= 280; visits++) {
    if (visits) visit()
    const sample = observe()
    if (
      !firstSceneryChange &&
      (sample.receiver.some((height, i) => height !== before.receiver[i]) ||
        sample.receiverTrees.length ||
        sample.sourceTree !== before.sourceTree ||
        sample.source.some((height, i) => height !== before.source[i]))
    )
      firstSceneryChange = { visits, ...sample }
    if ([0, 1, 140, 275, 280].includes(visits)) phases.push({ visits, ...sample })
  }
  const quakes = activation.earthquakes
  if (
    !before.sourceTree ||
    before.receiverTrees.length ||
    before.earthquakes.length ||
    worship === undefined ||
    !(boarded < worship && worship < activation.turn) ||
    !activation.nextHead ||
    quakes.length !== 2 ||
    quakes[0][0] === quakes[1][0] ||
    !quakes.some(([, x, z]) => x === 23 && z === -133) ||
    !quakes.some(([, x, z]) => x === 73 && z === -65)
  ) {
    throw Error('Missing opening or Totem controls at turn ' + activation.turn)
  }
  return {
    levelSha256: missionData(10).level.sourceSha256,
    boat: boat.id,
    boarded,
    worship,
    before,
    phases,
    firstSceneryChange,
  }
}

if (import.meta.main) {
  const { createGameStore } = await import('../app/game-store.ts')
  const store = createGameStore()
  store.startMission(10)
  console.log(JSON.stringify(probeMission10Island(store.getWorld()), null, 2))
}
