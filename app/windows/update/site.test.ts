import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSite } from './site.ts'

Object.assign(globalThis, { document: { baseURI: 'http://host/' } })

/** A site with these files. */
function siteOf(...files: string[]) {
  const site = { files: new Map(files.map(name => [name, ''])), asked: [] as string[] }
  const load = async (url: string | URL | Request, options?: RequestInit) => {
    const name = new URL(String(url)).pathname.slice(1)
    site.asked.push(`${options?.method} ${name}`)
    assert.equal(options?.cache, 'no-store')
    const content = site.files.get(name)
    return new Response(content, { status: content === undefined ? 404 : 200 })
  }
  const has = (name: string, time: number, page: string, game = 'a') =>
    site.files
      .set('release.json', JSON.stringify({ name, time, game, files: ['same.js', `${name}.js`] }))
      .set('', `<script src="assets/index-${page}">`)
  const looker = createSite({ name: 'old', time: 1, game: 'a' }, load as typeof fetch)
  return { site, has, looker }
}

test('a new version counts once all of it was there three times', async () => {
  const { site, has, looker } = siteOf('same.js', 'old.js')
  has('old', 1, 'old')
  await looker.look()
  assert.ok(!looker.isOld)
  // Our program has the name of site.ts here
  has('new', 2, 'site.ts')
  for (let i = 0; i < 4; i++) await looker.look()
  assert.ok(looker.isOld && !looker.isReady, 'a file is missing')
  site.files.set('new.js', '')
  for (let i = 0; i < 4; i++) await looker.look()
  assert.ok(!looker.isReady, 'a server still gives the old page')
  has('new', 2, 'new')
  for (let i = 0; i < 2; i++) await looker.look()
  assert.ok(!looker.isReady)
  await looker.look()
  assert.ok(looker.isReady && !looker.isOtherGame)
  assert.ok(!site.asked.includes('HEAD same.js'), 'we have that one already')
  site.asked = []
  await looker.look()
  assert.ok(looker.isReady)
  assert.deepEqual(site.asked, ['GET release.json', 'GET '], 'its files are there by now')
  // A server that lags behind, right before the page is loaded
  has('new', 2, 'site.ts')
  assert.equal(await looker.isOther(), false)
  assert.ok(!looker.isReady)
  // The login of a hotel
  site.files.set('', '<h1>Hotel</h1>')
  await assert.rejects(looker.isOther(), /not the game/)
})

test('an older version is no news, nor is a server without one', async () => {
  const { site, has, looker } = siteOf('same.js', 'before.js')
  has('before', 0, 'before')
  for (let i = 0; i < 4; i++) await looker.look()
  assert.ok(!looker.isOld && !looker.isReady)
  site.files.delete('release.json')
  await looker.look()
  assert.ok(!looker.isOld)
})

test('a still newer version begins anew, and without a line nothing changes', async () => {
  const { site, has, looker } = siteOf('same.js', 'new.js', 'newest.js')
  has('new', 2, 'new')
  for (let i = 0; i < 3; i++) await looker.look()
  assert.ok(looker.isReady)
  site.files.delete('')
  await looker.look()
  assert.ok(looker.isReady)
  await assert.rejects(looker.isOther())
  has('newest', 3, 'newest', 'b')
  await looker.look()
  assert.ok(looker.isOld && !looker.isReady && looker.isOtherGame)
})
