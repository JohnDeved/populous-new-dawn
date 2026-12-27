import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { deflateRawSync } from 'node:zlib'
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

test('one that is damaged or endless is refused', async () => {
  const good = new Uint8Array(await zip(files).arrayBuffer())
  const end = good.length - 22
  const list = new DataView(good.buffer).getUint32(end + 16, true)
  const changed = (change: (data: DataView) => void) => {
    const content = good.slice()
    change(new DataView(content.buffer))
    return unzip(content)
  }
  for (const change of [
    (data: DataView) => data.setUint32(list + 20, good.length, true),
    (data: DataView) => data.setUint32(list + 42, 0xfffffff0, true),
    (data: DataView) => data.setUint16(end + 10, 9, true),
    (data: DataView) => data.setUint16(list + 10, 8, true),
  ])
    await assert.rejects(changed(change), /damaged/)
  await assert.rejects(unzip(good.slice(0, -1)), /damaged/)

  const packed = new Uint8Array(deflateRawSync(new Uint8Array(201_000_000)))
  const endless = new Uint8Array(await zip(new Map([['a', packed]])).arrayBuffer())
  const data = new DataView(endless.buffer)
  data.setUint16(data.getUint32(endless.length - 6, true) + 10, 8, true)
  await assert.rejects(unzip(endless), /too large/)
})
