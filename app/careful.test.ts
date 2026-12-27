import assert from 'node:assert/strict'
import { test } from 'node:test'
import { careful, complainer } from './careful.ts'
import type { Moment, Part } from './parts.ts'

test('an error costs one step, and only the first ones are written down', async () => {
  const written: unknown[] = []
  let drawn = 0
  const part: Part = {
    mission: () => Promise.reject(new Error('no sound')),
    draw() {
      drawn++
      if (drawn < 30) throw new Error('broken')
    },
  }
  const complain = complainer(name => written.push(name))
  const sound = careful(part, 'sound', complain)
  await sound.mission!()
  for (let i = 0; i < 40; i++) sound.draw!({} as Moment)
  assert.deepEqual([drawn, written.length], [40, 10])
  await assert.rejects(async () => careful(part, 'picture', complain, true).mission!(), /no sound/)
})
