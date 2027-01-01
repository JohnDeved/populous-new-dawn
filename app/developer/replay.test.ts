import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzip } from './recording.ts'
import { readMatch } from './replay.ts'

test('the file of a match can be packed or not', async () => {
  const text = JSON.stringify({ turns: 240, plan: {}, orders: [] })
  for (const content of [await gzip(text), new TextEncoder().encode(text)])
    assert.equal((await readMatch('match-1.json.gz', content))!.turns, 240)
  for (const other of ['5', '{"a":1}', 'null'])
    await assert.rejects(readMatch('match-1.json.gz', new TextEncoder().encode(other)), /no match/)
})
