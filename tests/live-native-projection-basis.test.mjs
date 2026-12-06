import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import rules from '../app/original-rules.json' with { type: 'json' }

// Expose only the real projection row helper in this test process. Production
// imports and the on-disk source stay unchanged.
const url = new URL('../app/projection.ts', import.meta.url)
const hook = registerHooks({
  load(specifier, context, next) {
    const result = next(specifier, context)
    if (specifier !== url.href) return result
    return { ...result, source: String(result.source) + '\nexport {dot as testDot}\n' }
  },
})
const { testDot, modelMatrix, rotateBasis } = await import(url.href)
hook.deregister()

const low = x => Number(BigInt.asIntN(32, x))
const rowProduct = (row, v) => low(row.reduce((n, x, i) => n + BigInt(x) * BigInt(v[i]), 0n))

test('0047f750: three disjoint row outputs use signed low products before the consumer shift', () => {
  let state = 0x47f750
  const next = () => (state = (Math.imul(state, 1664525) + 1013904223) | 0)
  let overflow = 0
  for (let n = 0; n < 8192; n++) {
    const rows = Array.from({ length: 3 }, () => Array.from({ length: 3 }, next))
    const v = Array.from({ length: 3 }, next)
    for (const row of rows) {
      const value = rowProduct(row, v)
      assert.equal(testDot(row, v), value)
      if (value >> 14 !== Number(row.reduce((a, x, i) => a + BigInt(x) * BigInt(v[i]), 0n) >> 14n))
        overflow++
    }
  }
  assert.ok(overflow > 24000)
})

const trig = angle => [rules.sine[angle & 2047] >> 2, rules.sine[(angle + 512) & 2047] >> 2]
const product = (a, b) =>
  a.flatMap(row =>
    [0, 1, 2].map(
      j =>
        rowProduct(
          row,
          b.map(r => r[j])
        ) >> 14
    )
  )
test('00471490 consumer: pitch then left roll, before separate heading', () => {
  // Use the production heading stage on both sides: this checks its input,
  // not native heading normalization or a rendered frame.
  let wrongOrder = 0,
    noPitch = 0,
    noRoll = 0
  for (const pitch of [
    0, 1, -1, 37, -214, 511, 512, 1024, 1500, 2047, 2048, 4097, 801, 33, -777, 128,
  ]) {
    const [s, c] = trig(pitch)
    const p = [
      [16384, 0, 0],
      [0, c, -s],
      [0, s, c],
    ]
    for (const roll of [
      0, 1, -1, 63, 512, 1024, 511, 999, -154, 1877, 2048, 2049, 289, -997, 31, 255,
    ]) {
      const [u, v] = trig(roll)
      const r = [
        [v, -u, 0],
        [u, v, 0],
        [0, 0, 16384],
      ]
      for (let h = 0; h < 32; h++) {
        const heading = h * 67
        const finish = m => (heading || pitch || roll ? rotateBasis(m, -heading, 2) : m)
        const actual = modelMatrix(heading, pitch, roll)
        assert.deepEqual(actual, finish(product(r, p)))
        const differs = m => actual.some((x, i) => x !== m[i])
        wrongOrder += Number(differs(finish(product(p, r))))
        noPitch += Number(differs(finish(r.flat())))
        noRoll += Number(differs(finish(p.flat())))
      }
    }
  }
  assert.ok(wrongOrder > 4000 && noPitch > 4000 && noRoll > 4000)
})
