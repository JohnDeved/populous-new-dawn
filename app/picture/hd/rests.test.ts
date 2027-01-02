// What is slow rests in most pictures of a fast screen, and no picture has all of it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Rests } from './rests.ts'

/** Two seconds of pictures on a screen of this rate, one letter for what each of them has. */
function picturesOf(rate: number, holds: (i: number) => boolean = () => true): string[] {
  const rests = new Rests()
  return Array.from({ length: 2 * rate }, (_, i) => {
    // No screen is exact
    rests.begin((1 + 0.02 * Math.sin(i * 1.7)) / rate, holds(i))
    const has = `${rests.isDue ? 'd' : ''}${rests.hasShadows ? 's' : ''}${rests.hasRays ? 'r' : ''}`
    rests.end()
    return has
  })
}
const count = (all: string[], what: string) => all.filter(one => one.includes(what)).length / 2

test('a usual screen has lamps and clouds in each picture, and shadows and rays in turns', () => {
  for (const rate of [60, 75]) {
    const all = picturesOf(rate)
    assert.equal(count(all, 'd'), rate)
    assert.deepEqual([...new Set(all)].toSorted(), ['dr', 'ds'])
    assert.ok(all.every((one, i) => !i || one !== all[i - 1]))
  }
})

test('a fast screen has them as often, and never both of the slowest in one picture', () => {
  for (const rate of [80, 90, 100, 120, 144, 165, 240, 600]) {
    const all = picturesOf(rate)
    // On a usual screen the shadows come 30 times a second
    for (const [what, least] of Object.entries({ d: 55, s: 29, r: 29 })) {
      const found = count(all, what)
      assert.ok(found <= 80 && found >= least, `${rate}: ${what} ${found}`)
    }
    assert.ok(!all.some(one => one.includes('s') && one.includes('r')))
  }
})

test('shadows that no longer show all that is seen come at once', () => {
  const all = picturesOf(240, i => i % 100 !== 50)
  assert.ok(all.every((one, i) => i % 100 !== 50 || one.includes('s')))
})

test('what was due is still due if its picture was not drawn', () => {
  const rests = new Rests()
  rests.begin(0.016, true)
  rests.end()
  rests.begin(0.016, false)
  assert.ok(rests.hasShadows)
  // Shaders are being built, and nothing is drawn
  rests.begin(0.004, true)
  assert.ok(rests.hasShadows && rests.isDue)
  rests.end()
  assert.ok(rests.hasRays)
})

test('who measures pictures and lets no time pass gets those of a usual screen', () => {
  const rests = new Rests()
  const all = Array.from({ length: 8 }, () => {
    rests.begin(0, true)
    const { hasShadows, hasRays } = rests
    rests.end()
    return Number(hasShadows) + 2 * Number(hasRays)
  })
  assert.deepEqual(all, [1, 2, 1, 2, 1, 2, 1, 2])
})
