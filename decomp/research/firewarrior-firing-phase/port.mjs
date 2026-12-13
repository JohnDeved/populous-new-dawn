// Expose the existing private caller for a bounded comparison. No body is replaced.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../../../', import.meta.url)
const caller = new URL('app/live-building-combat.ts', root).href
// Compared with 6553a1a2, the new range callback handles on-foot command 19
// building approaches. These 16 command-21 cases start in substates 10/11.
// The source from the prepareCombatOrderVisit call through EOF is unchanged
// (SHA-256 66c01f249e9316125f6e9be090f805507f40a8f3dbca9c391f2829075cb0ef4f).
const expectedCaller = '89babfbac6216834fc8e97b0c6f39a44aa9be46fa099915dcef49bcad865e0e9'
const raw = readFileSync(fileURLToPath(caller))
assert.equal(createHash('sha256').update(raw).digest('hex'), expectedCaller)
let exposures = 0
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context)
    if (url !== caller) return result
    assert.equal(String(result.source), raw.toString())
    exposures++
    return { ...result, source: `${result.source}\nexport { stepAreaAttack as probeStepAreaAttack }\n` }
  },
})
const { probeStepAreaAttack } = await import(caller)
const { createNativeTerrain } = await import(new URL('app/native-terrain.ts', root))
const { browserPosition } = await import(new URL('app/world-coordinates.ts', root))
const { TURNS_PER_SECOND } = await import(new URL('app/world-rules.ts', root))
assert.equal(exposures, 1)
assert.equal(TURNS_PER_SECOND, 12)
let input = ''
for await (const part of process.stdin) {
  input += part
  assert.ok(input.length <= 100_000)
}
const cases = JSON.parse(input)
assert.equal(cases.length, 16)
const result = []
for (const fixture of cases) {
  const p = structuredClone(fixture.person)
  const u = {
    id: 1, kind: 'firewarrior', team: 'blue', hp: 50, inside: null,
    native: p, ...browserPosition(p), heading: 0, fighting: false,
    cooldown: fixture.spec.cooldown / TURNS_PER_SECOND,
  }
  const target = { id: 2, kind: fixture.targetClass === 2 ? 'tower' : 'brave',
    team: 'red', hp: 50, progress: 1, inside: null,
    ...browserPosition({ x: 0x2600, y: 0x2400 }) }
  const w = {
    land: createNativeTerrain(new Int16Array(16384).fill(128)),
    landVersion: 0, terrainVersion: 0,
    buildings: fixture.targetClass === 2 ? [target] : [], fights: [],
    units: fixture.targetClass === 2 ? [u] : [u, target],
    effects: fixture.spec.projectile ? [{ id: 4, kind: 'firewarriorShot' }] : [],
    nextId: 3, effectCounter: 0, soundSerial: 0, sounds: [], turn: 0,
    randomState: 0x12345678, musicActivity: 0, combatMarches: [],
    manaWorld: { playerTribe: 0, gameFlags: 0 },
    manaTribes: Array.from({ length: 4 }, () => ({ playerType: 0 })),
    castingTribes: Array.from({ length: 4 }, () => ({ flags: 0 })),
  }
  const snapshot = () => ({
    person: structuredClone(p),
    unit: { cooldown: u.cooldown, target: u.target ?? null, heading: u.heading,
      fighting: u.fighting },
    world: { randomState: w.randomState, musicActivity: w.musicActivity,
      nextId: w.nextId, effectCounter: w.effectCounter,
      effects: structuredClone(w.effects), sounds: structuredClone(w.sounds) },
    fields: Object.fromEntries(fixture.compareFields.map(name => [name,
      name === 'trackedProjectile' ? p.stateObject
        : name === 'cooldown' ? Math.round(u.cooldown * TURNS_PER_SECOND) : p[name]])),
  })
  const visits = []
  for (let visit = 0; visit < fixture.spec.visits; visit++) {
    const before = snapshot()
    const complete = probeStepAreaAttack(w, u, p, fixture.order)
    visits.push({ visit, before, after: snapshot(), complete })
    if (complete) break
  }
  result.push({ name: fixture.spec.name, visits })
}
console.log(JSON.stringify({ callerHash: expectedCaller, exposures, cases: result }))
