import assert from 'node:assert/strict'
import { test } from 'node:test'
import { warmth } from './heat.ts'

test('the air shimmers over deserts by day, and elsewhere only in a blazing sun', () => {
  assert.equal(warmth(false), 0)
  assert.equal(warmth(false, 13), 0)
  assert.ok(warmth(false, 13, 0, 1) > 0.5)
  assert.equal(warmth(true, 13), 1)
  assert.ok(warmth(true) > 0.5)
  assert.equal(warmth(true, 2, 0, 1), 0)
  assert.ok(warmth(true, 13, 0.8) < 0.3)
})
