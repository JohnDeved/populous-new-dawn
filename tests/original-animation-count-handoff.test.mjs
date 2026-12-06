import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { createWorld } from '../app/model.ts'
import { advanceGame } from '../app/game-clock.ts'
import { createLivePerson, setLivePersonAnimation } from '../app/live-people.ts'
import rules from '../app/original-rules.json' with { type: 'json' }
import units from '../app/original-units.json' with { type: 'json' }

const digest = value => createHash('sha256').update(value).digest('hex')
const expectedCounts = '608e09881a12aa927f2c4830d300648957d794e1a180d8ec9e0f2176d296ce2e'
const dataDir = process.env.POPULOUS_ORIGINAL_ANIMATION_DIR

test('0042c320 derived count bytes feed the ordinary mode-2 frame limit', () => {
  assert.equal(units.frameCounts.length, 792)
  assert.equal(digest(Buffer.from(units.frameCounts)), expectedCounts)
  function sample(override) {
    const w = createWorld(1)
    const u = w.units.find(x => x.team === 'blue' && x.kind === 'brave')
    assert.equal(u.id, 13)
    const p = createLivePerson(w, u)
    w.manaWorld.gameFlags = 32
    p.state = 14
    setLivePersonAnimation(w, p, rules.personAnimationObjects[p.model])
    p.f1 = p.f2 = 0
    u.native = p
    assert.deepEqual([p.object, p.draw, units.frameCounts[p.object]], [48, 14, 6])
    const original = units.frameCounts[p.object]
    if (override !== undefined) units.frameCounts[p.object] = override
    try {
      const timing = { animationTime: 0, animationFrame: 0 }
      const seen = [p.f2]
      for (let i = 0; i < 7; i++) {
        advanceGame(w, timing, 1 / 12)
        seen.push(p.f2)
      }
      assert.equal(p.stamp, 7)
      return seen
    } finally { units.frameCounts[48] = original }
  }
  assert.deepEqual(sample(), [0, 1, 2, 3, 4, 5, 0, 1])
  assert.deepEqual(sample(5), [0, 1, 2, 3, 4, 0, 1, 2])
})

test('optional original animation-bank replay: each of 792 count bytes agrees', {
  skip: dataDir ? false : 'set POPULOUS_ORIGINAL_ANIMATION_DIR to a private original data directory',
}, () => {
  const bank = (name, hash) => {
    const data = readFileSync(join(dataDir, name))
    assert.equal(digest(data), hash)
    return data
  }
  const starts = bank('VSTART-0.ANI', '64a8975f234aa67eafc4d4d9edd7cc4aeba9f5743d028d8203e0c67ca199a1aa')
  const frames = bank('VFRA-0.ANI', 'c91720da3c636fb74cb749c5f8747ae884c1d76dbeed4b845f5a199ef1a55258')
  const elements = bank('VELE-0.ANI', 'e6158220383ae2f17db8d12844c16e4fb931030780fb3d02416fde303257a7c9')
  assert.deepEqual([starts.length / 4, frames.length / 8, elements.length / 10], [792, 3961, 16076])
  const counts = [], distinct = new Set()
  let mirrors = 0
  for (let offset = 0; offset < starts.length; offset += 4) {
    const first = starts.readUInt16LE(offset), seen = new Set()
    distinct.add(first)
    mirrors += Number(Boolean(starts.readUInt16LE(offset + 2)))
    let f = first
    while (f && !seen.has(f)) {
      seen.add(f)
      assert.ok(f * 8 < frames.length)
      assert.ok(frames.readUInt16LE(f * 8) * 10 < elements.length)
      f = frames.readUInt16LE(f * 8 + 6)
    }
    assert.ok(f === 0 || f === first)
    counts.push(seen.size & 255)
  }
  assert.deepEqual([distinct.size, mirrors, starts.readUInt16LE(48 * 4)], [505, 297, 81])
  assert.deepEqual(counts, units.frameCounts)
})
