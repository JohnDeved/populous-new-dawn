import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { createLate, createLine, NotLoaded } from './line.ts'

const whole = new Uint8Array(100).map((_, i) => i)

/** A server that gives `piece` bytes at a time, and whose line breaks after `breaks` of them. */
function serve({ parts = true, breaks = Infinity } = {}) {
  const asked: string[] = []
  const state = { breaks, slow: 0 }
  const load = (async (path: string, { headers }: { headers?: { Range?: string } } = {}) => {
    asked.push(`${path} ${headers?.Range ?? ''}`.trim())
    if (path === 'none') return new Response('', { status: 404 })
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
    const line = createLine('', () => false, load)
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
  const line = createLine('', () => film, load)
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

test('a file that is not there is an error at once', async () => {
  const line = createLine('', () => false, serve().load)
  await assert.rejects(line.fetched('none'), (error: NotLoaded) => error.missing)
  assert.ok(!line.broken)
})

test('a program file that did not come is asked for again, and only over a line that works', async () => {
  const { load, asked, state } = serve({ breaks: 0 })
  const line = createLine('', () => false, load)
  let tries = 0
  const file = createLate(line)(async () => {
    if (++tries === 1) throw new TypeError('it did not come')
    return 'file'
  })
  const first = file()
  while (!line.broken) await setTimeout(5)
  assert.equal(tries, 0, 'without a line nobody asks: the browser would remember it')
  state.breaks = Infinity
  await assert.rejects(first, /did not come/)
  assert.deepEqual(await Promise.all([file(), file()]), ['file', 'file'])
  const before = asked.length
  assert.equal(await file(), 'file')
  assert.deepEqual([tries, asked.length], [2, before], 'once it is there nothing is asked for')
})
