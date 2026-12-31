import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { absent, ARRIVES } from '../late.ts'
import { createLine, NotLoaded } from './line.ts'

const whole = new Uint8Array(100).map((_, i) => i)

/** A server that gives `piece` bytes at a time, and whose line breaks after `breaks` of them. */
function serve({ parts = true, breaks = Infinity } = {}) {
  const asked: string[] = []
  const state = { breaks, slow: 0, missing: false }
  const load = (async (path: string, { headers }: { headers?: { Range?: string } } = {}) => {
    asked.push(`${path} ${headers?.Range ?? ''}`.trim())
    if (state.missing) return new Response('', { status: 404 })
    if (state.breaks <= 0) throw new TypeError('Failed to fetch')
    const range = parts && headers?.Range
    let at = range ? Number(range.match(/\d+/)![0]) : 0
    const body = new ReadableStream({
      async pull(to) {
        await setTimeout(state.slow)
        if (at === whole.length) return to.close()
        if (state.breaks <= 0) return to.error(new TypeError('network error'))
        to.enqueue(whole.slice(at, at + 10))
        at += 10
        state.breaks -= 10
      },
    })
    return new Response(body, { status: range ? 206 : 200 })
  }) as unknown as typeof fetch
  return { load, asked, state }
}
const content = async (response: Promise<Response>) =>
  new Uint8Array(await (await response).arrayBuffer())

for (const parts of [true, false])
  test(`a file goes on after a break, ${parts ? 'where it ended' : 'also from the beginning'}`, async () => {
    const { load, asked, state } = serve({ parts, breaks: 40 })
    const line = createLine('', () => false, {}, load)
    const coming = content(line.fetched('a.pack'))
    while (!line.broken) await setTimeout(5)
    state.breaks = Infinity
    assert.deepEqual(await coming, whole)
    assert.ok(!line.broken)
    assert.deepEqual(asked, ['a.pack', 'a.pack bytes=40-'])
  })

test('what nobody waits for gives way until somebody does', async () => {
  const { load, state } = serve()
  state.slow = 10
  let film = true
  const line = createLine('', () => film, {}, load)
  const done: string[] = []
  const get = (path: string, wish: { later: boolean }) =>
    content(line.fetched(path, wish)).then(() => done.push(path))
  const wishes = [{ later: true }, { later: true }]
  const all = [get('sounds', wishes[0]!), get('map', wishes[1]!), get('mission', { later: false })]
  await all[2]
  await setTimeout(250)
  assert.deepEqual(done, ['mission'], 'the film comes first')
  wishes[1]!.later = false
  await all[1]
  film = false
  await Promise.all(all)
  assert.deepEqual(done, ['mission', 'map', 'sounds'])
})

test('a file that is not there comes later, or is an error after a while', async context => {
  const now = performance.now.bind(performance)
  let passed = 0
  context.mock.method(performance, 'now', () => now() + passed)
  const { load, asked, state } = serve()
  const line = createLine('', () => false, { engine: 'engine.123' }, load)
  for (const later of [false, true]) {
    state.missing = true
    const file = content(line.fetched('engine', { later }))
    await setTimeout(50)
    assert.deepEqual([...absent], later ? [] : ['engine'])
    assert.ok(!line.broken)
    state.missing = false
    assert.deepEqual(await file, whole)
    assert.equal(absent.size, 0)
  }
  assert.equal(asked[0], 'engine.123')
  state.missing = true
  const never = line.fetched('engine')
  await setTimeout(50)
  passed += ARRIVES
  await assert.rejects(never, (error: NotLoaded) => error.missing)
  assert.equal(absent.size, 0)
})
