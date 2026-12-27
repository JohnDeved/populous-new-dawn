/**
 * Make a fresh packs folder for the first ten Watch recordings. Use the published packs
 * from #1810 at a60e59f9. No installer, program, films or audio.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { PackIndex } from '../app/files/files.ts'

const source = 'https://25f42c29-populous-new-dawn.webtorrent.workers.dev/packs/'
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

async function get(name: string) {
  const response = await fetch(source + name, {
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok) throw new Error(`${name} returned ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

// Pin both lists before looking up a single download. Only accept these buckets.
const manifest = readFileSync(new URL('../tools/files.json', import.meta.url))
assert.equal(hash(manifest), '46307ed41aa9b6c7cdfb76845f66e6adb45719987a2205e85212a05cad67b001')
const expected: Record<string, Record<string, string>> = JSON.parse(manifest.toString())
expected.core!['start.bin'] = '6517596b1376fb9f5fefc7e420f64801564b7c10897a76e7b1a10f16e422e88f'
const raw = await get('index.json')
assert.equal(hash(raw), '71984c6ddef0fca34be4a7d1939c6a03b1800be0b30e3445d45ae7abec1eb81d')
const index: PackIndex = JSON.parse(raw.toString())
const packs: PackIndex['packs'] = {}
const missions: PackIndex['missions'] = {}
const sounds: PackIndex['sounds'] = {}
const lands = 'cspdmc6b5p'
const groups = new Set(['first', 'core', 'levels', 'models 6'])
for (const [i, land] of [...lands].entries()) {
  const name = `land ${land}`
  groups.add(name)
  sounds[land] = []
  missions[i + 1] = ['levels', name, ...([3, 5].includes(i + 1) ? ['models 6'] : [])]
  assert.deepEqual(missions[i + 1], index.missions[i + 1])
}

// A fresh folder keeps an earlier full build out of the preview.
mkdirSync('packs')
for (const group of groups) {
  const pack = index.packs[group]!
  const { file, files } = pack
  const wanted = expected[group]!
  assert.deepEqual(Object.keys(files), Object.keys(wanted))
  assert.match(file, /^[a-z0-9-]+\.[a-f0-9]{12}\.pack$/)
  assert.equal(file.split('.')[0], group.replace(' ', '-'))
  const bytes = gunzipSync(await get(file), { maxOutputLength: 6000000 })
  assert.equal(hash(bytes).slice(0, 12), file.split('.')[1])
  let end = 0
  for (const [name, [offset, length]] of Object.entries(files)) {
    assert.equal(offset, end)
    end += length
    assert.equal(hash(bytes.subarray(offset, end)), wanted[name], name)
  }
  assert.equal(end, bytes.length)
  writeFileSync(`packs/${file}`, gzipSync(bytes))
  packs[group] = pack
}

const watch: PackIndex = { packs, missions, demos: {}, sounds, films: {} }
writeFileSync('packs/index.json', JSON.stringify(watch))
