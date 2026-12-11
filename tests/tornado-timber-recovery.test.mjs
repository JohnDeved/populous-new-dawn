import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createNativeTerrain } from '../app/native-terrain.ts'
import { browserPosition, createWorld, nativePosition, tick } from '../app/model.ts'
import { createTornado } from '../app/tornado.ts'
import { stepLiveTornado } from '../app/tornado-runtime.ts'
import { stepTornadoTimber } from '../app/tornado-timber.ts'

// SHA-256 of the sampled fields at each original 004ed700 visit and 0050f490
// contact. Set PND_TIMBER_RECOVERY_TRACE to compare fields against the full raw trace.
const filename = process.env.PND_TIMBER_RECOVERY_TRACE
const trace = filename && JSON.parse(readFileSync(filename, 'utf8'))
if (trace)
  assert.equal(
    trace.executableSha256,
    '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
  )
const cases = [
  [
    'no-second-controller',
    144,
    null,
    '2410f3709b60bb5f2e7775f65c648948088133d553ee75f1f08e36e856afd621',
  ],
  ['state7', 152, 2, '27fffa3880bfe4d5fcc26ea9f42835c5c31d4970c30072600bf74888df6be6c0'],
  ['settled-state1', 144, 16, 'ff57927606177b19c2d00acfed0d7891271a759736b469923db84298b198916e'],
]

function raisedWorld() {
  const w = createWorld()
  w.land = createNativeTerrain(new Int16Array(16384).fill(100))
  w.land.walkMasks[0].fill(255)
  w.terrainVersion = w.landVersion
  w.units = []
  w.buildings = []
  w.effects = []
  w.randomState = 3677895440
  const motion = {
    h: 0,
    state: 2,
    phase: 0,
    heading: 790,
    flags2: 663552,
    velocity: { x: 116, y: -442, z: -132 },
    life: 0,
  }
  const tree = {
    id: 639,
    model: 11,
    logs: 1,
    flags4: 0x20000000,
    timberMotion: motion,
    ...browserPosition({ x: 2880, y: 9235 }),
  }
  w.trees = [tree]
  return { w, motion, tree }
}

function scanWithSecondTornado(w, tree) {
  const current = nativePosition(w, tree)
  const p = { x: (current.x & 0xfe00) + 256, y: (current.y & 0xfe00) + 256, h: 100 }
  const tornado = createTornado(w.land, p, p, 1, w)
  tornado.step = 0
  tornado.headingTimer = 10
  const fx = {
    id: 1820,
    kind: 'tornado',
    ...browserPosition(p),
    age: 0,
    duration: Infinity,
    tornado,
  }
  w.effects.push(fx)
  w.randomState = 0x4a8220
  assert.equal(stepLiveTornado(w, fx), true)
}

for (const [timing, visitCount, contactAfter, digest] of cases) {
  test('raised timber matches original visits for ' + timing, () => {
    const { w, motion, tree } = raisedWorld()
    const original = trace?.raisedSupport.find(c => c.timing === timing)
    if (trace) assert.equal(original.visits.length, visitCount)
    const hash = createHash('sha256')
    function sample(expected, label) {
      const p = nativePosition(w, tree)
      const actual = {
        class: tree.logs > 0 ? 5 : 0,
        x: p.x & 65535,
        y: p.y & 65535,
        h: motion.h,
        flags4: tree.flags4,
        flags2: motion.flags2,
        heading: motion.heading,
        phase: motion.phase,
        state: motion.state,
        life: motion.life,
        velocity: motion.velocity,
        backlink: motion.tornadoId ?? 0,
        speed: motion.speed ?? 0,
        countdown: motion.countdown ?? 0,
        object: motion.object ?? 23,
        rng: w.randomState,
      }
      if (expected)
        assert.deepEqual(
          actual,
          Object.fromEntries(Object.keys(actual).map(k => [k, expected[k]])),
          label
        )
      hash.update(
        JSON.stringify(
          Object.entries(actual).map(([k, v]) => (k === 'velocity' ? [v.x, v.y, v.z] : v))
        ) + '\n'
      )
    }
    for (let i = 0; i < visitCount; i++) {
      if (i === contactAfter) {
        scanWithSecondTornado(w, tree)
        sample(original?.contact.object, 'second controller')
      }
      assert.equal(
        !!stepTornadoTimber(w, tree),
        i === visitCount - 1,
        'retirement at visit ' + (i + 1)
      )
      sample(original?.visits[i], 'visit ' + (i + 1))
    }
    assert.equal(hash.digest('hex'), digest)
  })
}

test('terrain-dirty state 1 re-enters state 2 when ground support disappears', () => {
  const { w, tree, motion } = raisedWorld()
  stepTornadoTimber(w, tree)
  motion.flags2 = 0x20004
  tree.flags4 |= 0x400
  w.land.heights.fill(0)
  w.land.categories.fill(1)
  assert.equal(!!stepTornadoTimber(w, tree), false)
  assert.equal(motion.state, 2)
  assert.equal(motion.h, 0)
  assert.equal(motion.phase, 0)
  assert.equal(motion.life, 0)
  assert.equal(tree.flags4 & 0x400, 0)
  assert.equal(stepTornadoTimber(w, tree), true)
})

test('the world turn retires settled timber on the last countdown visit', () => {
  const { w, tree, motion } = raisedWorld()
  Object.assign(motion, { state: 1, flags2: 0x20000, h: 100, countdown: 2 })
  tick(w, 1 / 12)
  assert.equal(motion.countdown, 1)
  assert.ok(w.trees.includes(tree))
  tick(w, 1 / 12)
  assert.equal(motion.countdown, 0)
  assert.ok(!w.trees.includes(tree))
})

test('a grounded dynamic log loses support and retires on the following world turn', () => {
  const { w, tree } = raisedWorld()
  delete tree.timberMotion
  tree.sceneryBirth = 'loose-log'
  tick(w, 1 / 12)
  assert.equal(tree.timberMotion, undefined)
  w.land.heights.fill(0)
  w.land.categories.fill(1)
  w.land.walkMasks[0].fill(0)
  tick(w, 1 / 12)
  assert.equal(tree.timberMotion.state, 2)
  assert.ok(w.trees.includes(tree))
  tick(w, 1 / 12)
  assert.ok(!w.trees.includes(tree))
})
