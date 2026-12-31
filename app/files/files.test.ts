import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { createFiles, type PackIndex } from './files.ts'

const text = (content: Uint8Array | undefined) => content && new TextDecoder().decode(content)
const bytes = (content: string) => new TextEncoder().encode(content)

const index: PackIndex = {
  packs: {
    core: { file: 'core.1.pack', files: { 'data/a.dat': [0, 2], 'data/b.dat': [2, 3] } },
    'land c': { file: 'land-c.2.pack', files: { 'data/c.dat': [0, 1] } },
  },
  missions: { 5: ['core', 'land c'] },
  demos: { 1: ['core'] },
  sounds: { c: ['core'] },
  films: { outro: ['outro-1.3.film', 'outro-2.4.film'] },
}
const folder: Record<string, Uint8Array<ArrayBuffer>> = {
  'index.json': bytes(JSON.stringify(index)),
  'core.1.pack': new Uint8Array(gzipSync('aabbb')),
  'land-c.2.pack': new Uint8Array(gzipSync('c')),
}

test('packs are fetched once, a mission brings its packs, and what failed is tried again', async () => {
  const asked: string[] = []
  let broken = 'index.json'
  const files = createFiles(async name => {
    asked.push(name)
    if (name === broken) throw new Error('offline')
    return new Response(folder[name]!)
  })
  await assert.rejects(files.load('core'), /offline/)
  broken = 'land-c.2.pack'
  assert.equal(files.read('data/a.dat'), undefined)
  await Promise.all([files.load('core'), files.load('core')])
  assert.equal(text(files.read('data/b.dat')), 'bbb')
  await assert.rejects(files.load('mission 5'), /offline/)
  broken = ''
  await files.load('mission 5')
  assert.equal(text(files.read('data/c.dat')), 'c')
  assert.deepEqual(asked, [
    'index.json',
    'index.json',
    'core.1.pack',
    'land-c.2.pack',
    'land-c.2.pack',
  ])
  await files.load('sounds c', 'demo 1')
  assert.equal(asked.length, 5)
  await files.keep('sounds c')
  assert.deepEqual([files.read('data/c.dat'), text(files.read('data/b.dat'))], [undefined, 'bbb'])
  await files.load('mission 5')
  assert.equal(text(files.read('data/c.dat')), 'c')
  assert.equal(asked.length, 6)
  await assert.rejects(files.load('mission 7'), /no pack mission 7/)
  assert.deepEqual(await files.film('outro'), ['outro-1.3.film', 'outro-2.4.film'])
  await assert.rejects(files.film('intro'), /no film intro/)
})

test('who waits for packs finds them, and they go the next time', async () => {
  const [asked, arrives] = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  const files = createFiles(async name => {
    if (name === 'land-c.2.pack') {
      asked.resolve()
      await arrives.promise
    }
    return new Response(folder[name]!)
  })
  // The first is there long before the second
  const found = files
    .load('core', 'land c')
    .then(() => ['data/a.dat', 'data/c.dat'].map(path => text(files.read(path))))
  await asked.promise
  await files.keep()
  arrives.resolve()
  assert.deepEqual(await found, ['aa', 'c'])
  await files.keep('core')
  assert.deepEqual([text(files.read('data/a.dat')), files.read('data/c.dat')], ['aa', undefined])
})

test('the file of a mod comes first, also if its pack loads later', async () => {
  const files = createFiles(async name => new Response(folder[name]!))
  const undo = files.set('data/a.dat', bytes('mod'))
  assert.ok(files.isChanged!('data/a.dat'))
  assert.ok(!files.isChanged!('data/b.dat'))
  await files.load('core')
  assert.equal(text(files.read('data/a.dat')), 'mod')
  undo()
  assert.ok(!files.isChanged!('data/a.dat'))
  assert.equal(text(files.read('data/a.dat')), 'aa')
})
