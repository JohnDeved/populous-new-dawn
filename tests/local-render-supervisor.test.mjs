import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

test('local-render owner checks phase deadlines, cleanup and ephemeral output', () => {
  const result = spawnSync('python3', ['-IB', 'tests/local-render-supervisor.test.py'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    timeout: 15000,
  })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
})
