import assert from 'node:assert/strict'
import { test } from 'node:test'
import { machineOf, Watched } from './health.ts'

const KIT = 'AppleWebKit/537.36 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'

test('the browser and the system have their names', () => {
  const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64'
  for (const [agent, points, name] of [
    [`${windows}) ${KIT} Chrome/143.0.0.0 Safari/537.36`, 0, 'Chrome 143, Windows'],
    [`${windows}) ${KIT} Chrome/143.0.0.0 Safari/537.36 Edg/142.0.0.0`, 0, 'Edge 142, Windows'],
    [`${windows}; rv:146.0) Gecko/20100101 Firefox/146.0`, 0, 'Firefox 146, Windows'],
    [`${MAC} AppleWebKit/605 (KHTML) Version/26.2 Safari/605.1`, 0, 'Safari 26, Mac'],
    [`${MAC} AppleWebKit/605 (KHTML) Version/26.2 Safari/605.1`, 5, 'Safari 26, iPad'],
    [`Mozilla/5.0 (X11; Linux x86_64) ${KIT} Chrome/140.0 Safari/537.36`, 0, 'Chrome 140, Linux'],
    [`Mozilla/5.0 (Linux; Android 10; K) ${KIT} Chrome/141.0 Mobile`, 5, 'Chrome 141, Android'],
    ['Something', 0, 'another browser, another system'],
  ] as const)
    assert.equal(machineOf(agent, points), name)
})

test('a usual second and a slow one, without the time in which nobody looks', () => {
  const watched = new Watched('here')
  assert.deepEqual(watched.health, { on: 'here', behind: 0, errors: 0 })
  let now = 0
  const pictures = (seconds: number, rate: number, isBehind = false) => {
    for (let i = 0; i < seconds * rate; i++) watched.picture((now += 1000 / rate), isBehind)
  }
  pictures(90, 60)
  // A hidden page
  now += 60_000
  pictures(10, 20, true)
  pictures(2, 60)
  pictures(2, 20, true)
  const { fps, low, behind } = watched.health
  assert.deepEqual([fps, low, behind], [60, 20, 2])
  // After a reload the first pictures wait for the turns of before
  const again = new Watched('here')
  for (const isBehind of [true, true, false, false, true]) again.picture((now += 16), isBehind)
  assert.equal(again.health.behind, 1)
})

test('of a minute it says the slowest second and the longest picture', () => {
  const watched = new Watched('here')
  let now = 0
  const pictures = (seconds: number, rate: number) => {
    for (let i = 0; i < seconds * rate; i++) watched.picture((now += 1000 / rate), false)
  }
  assert.equal(watched.minute(), undefined)
  pictures(20, 60)
  watched.picture((now += 400), false)
  pictures(20, 30)
  pictures(20, 60)
  assert.deepEqual(watched.minute(), [30, 400])
  pictures(20, 60)
  assert.deepEqual(watched.minute(), [60, 17])
})

test('of errors it says how many there were, and the first one without an address', () => {
  const watched = new Watched('here')
  watched.failed(
    'room: TypeError at https://stonehead.app/match/abcdefghij?id=1 of wss://x.y/z\n  line'
  )
  watched.failed('another one')
  const { errors, error } = watched.health
  assert.deepEqual([errors, error], [2, 'room: TypeError at … of … line'])
  // The console has cut the address, and a code can be letters alone
  for (const [words, code] of [
    ['Error at abcdefghijkl', 'abcdefghijkl'],
    ['Error at secretcode1 line', ''],
    ['Error at 9f8e7d6c5b4a3f2e1d0c line', ''],
  ] as const) {
    const one = new Watched('here')
    one.failed(words, code)
    assert.match(one.health.error!, /^Error at …/)
  }
})
