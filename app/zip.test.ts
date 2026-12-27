import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { unzip, zip } from './zip.ts'

const files = new Map([
  ['report.json', new TextEncoder().encode('{"kind": "sound"}')],
  ['bytes', Uint8Array.from({ length: 70_000 }, (_, i) => i * 7)],
  ['empty', new Uint8Array()],
])

test('a zip has its files again', async () => {
  const content = new Uint8Array(await zip(files).arrayBuffer())
  assert.deepEqual(await unzip(content), files)
})

test('other programs read it', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'zip-'))
  t.after(() => rmSync(folder, { recursive: true }))
  const file = join(folder, 'report.zip')
  writeFileSync(file, new Uint8Array(await zip(files).arrayBuffer()))
  // It also looks at the checksums
  const said = execFileSync('python3', ['-I', '-m', 'zipfile', '-t', file], { encoding: 'utf8' })
  assert.match(said, /Done testing/)
  assert.doesNotMatch(said, /corrupt/)
})
