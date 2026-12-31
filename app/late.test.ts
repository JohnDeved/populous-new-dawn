import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { absent, ARRIVES, arrived, bring, late, type NotLoaded } from './late.ts'

/** Time runs so many times faster here. */
const FAST = 500
const [now, wait] = [performance.now.bind(performance), globalThis.setTimeout]
mock.method(performance, 'now', () => now() * FAST)
mock.method(globalThis, 'setTimeout', (then: () => void, time = 0) => wait(then, time / FAST))

/** A server that has all files or none. */
function serve(isThere: boolean) {
  const server = { isThere, asked: [] as string[] }
  mock.method(globalThis, 'fetch', async (file: string, { cache }: RequestInit) => {
    server.asked.push(`${file} ${cache}`)
    return new Response('file', { status: server.isThere ? 200 : 404 })
  })
  return server
}

test('a missing file is not there yet, and import() begins only when all have come', async () => {
  const server = serve(false)
  const from = 'http://host/assets/index.js'
  let begun = false
  const load = async () => (begun = true)
  const program = bring(load, ['./page.js', './react.js'], from)
  while (server.asked.length < 6) await new Promise(done => wait(done))
  assert.deepEqual(
    [...absent],
    ['page', 'react'].map(name => `http://host/assets/${name}.js`)
  )
  assert.ok(!begun)
  server.isThere = true
  assert.ok(await program)
  assert.equal(absent.size, 0)
  assert.equal(server.asked[0], 'http://host/assets/page.js default')
  assert.ok(server.asked.slice(2).every(one => one.endsWith(' reload')))
  const before = server.asked.length
  await bring(load, ['./page.js'], from)
  assert.equal(server.asked.length, before, 'once it is there nobody asks for it')
})

test('a file that never comes is an error in the end, and the next call asks again', async () => {
  const server = serve(false)
  const start = performance.now()
  await assert.rejects(arrived('gone.js'), (error: NotLoaded) => error.missing)
  assert.ok(performance.now() - start > ARRIVES)
  assert.equal(absent.size, 0)
  server.asked = []
  await assert.rejects(arrived('gone.js'))
  assert.deepEqual(server.asked, ['gone.js reload'], 'it has had its time')
  server.isThere = true
  await arrived('gone.js')
})

test('without a line it is an error at once', async () => {
  mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('no line')
  })
  await assert.rejects(arrived('line.js'), (error: NotLoaded) => !error.missing)
})

test('a page in place of a file is not the file, and the next call asks a server', async () => {
  const asked: string[] = []
  let type = 'text/html; charset=utf-8'
  mock.method(globalThis, 'fetch', async (_: string, { cache }: RequestInit) => {
    asked.push(String(cache))
    return new Response('file', { headers: { 'Content-Type': type } })
  })
  await assert.rejects(arrived('hotel.js'), (error: NotLoaded) => !error.missing)
  type = 'text/javascript'
  await arrived('hotel.js')
  assert.deepEqual(asked, ['default', 'reload'])
})

test('an import() that fails all the same needs a new page', async () => {
  serve(true)
  const fails = Promise.reject(new TypeError('Importing a module script failed.'))
  await assert.rejects(
    bring(() => fails, ['./forgets.js'], 'http://host/assets/index.js'),
    (error: NotLoaded) => error.missing && error.forGood
  )
})

test('an error inside a file that has come keeps its own words', async () => {
  serve(true)
  const inside = new TypeError('Cannot read properties of undefined')
  await assert.rejects(
    bring(() => Promise.reject(inside), ['./broken.js'], 'http://host/assets/index.js'),
    (error: unknown) => error === inside
  )
})

test('what comes late is made once, but anew after an error', async () => {
  let tries = 0
  const file = late(async () => {
    if (++tries === 1) throw new Error('it did not come')
    return 'file'
  })
  await assert.rejects(file(), /did not come/)
  assert.deepEqual(await Promise.all([file(), file()]), ['file', 'file'])
  assert.equal(tries, 2)
})
