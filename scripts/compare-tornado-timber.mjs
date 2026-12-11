import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stepTornadoTimber } from '../app/tornado-timber.ts'
import { createTornado } from '../app/tornado.ts'
import { stepLiveTornado } from '../app/tornado-runtime.ts'
import { browserPosition } from '../app/world-coordinates.ts'
import { seamPickup, timberSample } from '../tests/support/tornado-timber.mjs'

const trace = JSON.parse(readFileSync(process.argv[2], 'utf8'))
assert.equal(
  trace.executableSha256,
  '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
)
let count = 0
function compare(w, tree, expected, label) {
  const got = timberSample(w, tree)
  assert.deepEqual(got, Object.fromEntries(Object.keys(got).map(k => [k, expected[k]])), label)
  count++
}
for (const test of trace.cases) {
  const { w, tree, other, fx } = seamPickup({
    prior: test.before.backlink,
    phase: test.before.phase,
    live: test.name === 'occupied',
  })
  assert.equal(other.timberMotion, undefined)
  compare(w, tree, test.picked, test.name + ' contact')
  for (const [visit, sample] of test.visits.entries()) {
    if (visit === 1 && test.name === 'water') {
      w.land.heights.fill(0)
      w.land.categories.fill(1)
      w.land.walkMasks[0].fill(0)
    }
    if (visit === 1 && test.name === 'lost-parent') fx.duration = 0
    const before = w.effects.length
    stepTornadoTimber(w, tree)
    compare(w, tree, sample.after, test.name + ' visit ' + (visit + 1))
    assert.equal(
      w.effects.length - before,
      sample.allocations.filter(([c, m]) => c === 7 && m === 3).length
    )
  }
  if (test.nextWaterVisit) {
    assert.equal(stepTornadoTimber(w, tree), true)
    assert.equal(tree.logs, 0)
    assert.equal(tree.timberMotion.flags2, test.nextWaterVisit.flags2)
  }
}

function reachCell(w, target, fx, id) {
  const p = { x: (target.x & 0xfe00) + 256, y: (target.y & 0xfe00) + 256, h: 100 }
  if (!fx) {
    fx = {
      id,
      kind: 'tornado',
      ...browserPosition(p),
      age: 0,
      duration: Infinity,
      tornado: createTornado(w.land, p, p, 1, w),
    }
    w.effects.push(fx)
  }
  Object.assign(fx.tornado, p, { step: 0, headingTimer: 10 })
  w.randomState = 0x4a8220
  stepLiveTornado(w, fx)
}

for (const test of trace.recaptures) {
  const { w, tree, fx } = seamPickup()
  for (let i = 0; i < 80; i++) {
    stepTornadoTimber(w, tree)
    if (tree.timberMotion.phase === test.before.phase && tree.timberMotion.h === test.before.h)
      break
  }
  compare(w, tree, test.before, test.timing + ' before')
  reachCell(w, test.before, null, test.second)
  compare(w, tree, test.captured, test.timing + ' contact')
  for (const sample of test.visits) {
    stepTornadoTimber(w, tree)
    compare(w, tree, sample, test.timing + ' visit')
  }
  if (test.timing === 'descending') {
    reachCell(w, test.visits.at(-1), fx, fx.id)
    stepTornadoTimber(w, tree)
  }
  compare(w, tree, test.final, test.timing + ' final')
}
console.log(
  'Matched ' +
    count +
    ' original timber contact and visit snapshots across ' +
    (trace.cases.length + trace.recaptures.length) +
    ' cases.'
)
