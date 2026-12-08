import test from 'node:test'
import assert from 'node:assert/strict'
import { missionAI } from '../app/campaign-runtime.ts'
import { createWorld } from '../app/world-initialization.ts'

test('Mission 7 seeds Yellow task 9 with the authored marker and radius', () => {
  const yellow = createWorld(7).campaignAIs[2]
  assert.deepEqual([yellow.task9a, yellow.task9b, yellow.flags & 0x10], [33, 16, 0x10])

  const red = createWorld(1).campaignAIs[1]
  assert.deepEqual([red.task9a, red.task9b, red.flags & 0x10], [0, 0, 0])
})

test('task 9 seed operands also resolve script variables and attributes before byte conversion', () => {
  const ai = missionAI({
    codes: [12, 1003, 1006, 1066, 0, 1006, 1067, 1, 1004, 1019],
    fields: [[1, 0], [2, 1043]],
    variables: [289],
    commands: { 1066: 1, 1067: 1 },
  })
  assert.deepEqual([ai.task9a, ai.task9b, ai.flags & 0x10], [33, 12, 0x10])
})
