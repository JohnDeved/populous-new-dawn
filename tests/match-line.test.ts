/** A page's line to the real match server, over a network that breaks. */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { type Line, newCode, openLine, type Told } from '../app/match/line.ts'
import { net, own, pass, placeOf } from './match-net.ts'

/** A page with a line, and what it has heard. */
function page(code: string, name: string, fresh = false) {
  const heard = {
    turn: 0,
    broken: 0,
    chat: [] as string[],
    over: '',
    trip: 0,
    room: undefined as Told | undefined,
  }
  const line = openLine(
    { code, name, fresh, have: () => heard.turn },
    {
      told: room => void (heard.room = room),
      chat: (from, text) => void heard.chat.push(`${from} ${text}`),
      bytes: bytes => void (heard.turn = new DataView(bytes.buffer).getUint32(0, true)),
      differs() {},
      trip: (_, usual) => void (heard.trip = usual),
      broken: () => void heard.broken++,
      over: why => void (heard.over = why),
    },
    own
  )
  lines.push(line)
  return { heard, line }
}
const lines: Line[] = []
afterEach(() => lines.splice(0).forEach(line => line.close()))
/** What the last try of a page has asked for. */
const askedBy = (name: string) => net.asked.findLast(about => about.get('name') === name)!
/** Two in a room that is new. Each has a browser of his own, or they would have one secret id. */
function together(play = false) {
  Object.assign(net, { isCut: false, asked: [], said: [] })
  const code = newCode()
  const ann = page(code, 'ann', true)
  pass(100)
  browser.clear()
  const bob = page(code, 'bob')
  pass(100)
  if (play) {
    for (const { line, heard } of [ann, bob]) line.say({ ready: heard.room!.choice })
    pass(100)
    ann.line.say({ start: true })
    pass(1000)
    assert.ok(bob.heard.turn > 5)
  }
  return { code, ann, bob }
}
const browser = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (name: string) => browser.get(name) ?? null,
    setItem: (name: string, value: string) => browser.set(name, value),
  },
})

test('codes are long and of the letters that the server takes', () => {
  const codes = Array.from({ length: 200 }, newCode)
  assert.ok(codes.every(code => /^[a-z0-9]{12}$/.test(code)))
  assert.equal(new Set(codes).size, 200)
})

test('two meet in a room, talk, and see how long the way of each is', () => {
  const { ann, bob } = together()
  bob.line.say({ chat: 'hi' })
  pass(4000)
  assert.deepEqual(ann.heard.chat, ['1 hi'])
  assert.deepEqual(
    ann.heard.room!.seats.slice(0, 2).map(one => [one!.name, one!.trip]),
    [
      ['ann', 20],
      ['bob', 20],
    ]
  )
  assert.equal(ann.heard.trip, 20)
  // It is said once, and not with each ping
  pass(60_000)
  assert.equal(net.said.filter(text => text.includes('trip')).length, 2)
  assert.equal(ann.heard.broken, 0)
})

test('a dead line that nobody closes is found, and the new one goes on where the old one ended', () => {
  const { code, bob } = together(true)
  net.isCut = true
  pass(6000)
  assert.ok(bob.heard.broken > 0)
  const { turn } = bob.heard
  pass(4000)
  net.isCut = false
  pass(6500)
  assert.ok(Math.abs(bob.heard.turn - placeOf(code).match['turn']) < 3)
  assert.equal(askedBy('bob').get('have'), String(turn))
  // Nobody makes a room twice, or the line would open an empty one after a match
  assert.equal(askedBy('ann').get('new'), null)
  assert.equal(net.asked[0]!.get('new'), '1')
  assert.ok(bob.heard.room!.seats.every(one => !one?.out))
})

test('a page that plays nothing is not out while the server speaks', () => {
  const { ann } = together(true)
  pass(90_000)
  assert.ok(ann.heard.room!.seats.slice(0, 2).every(one => !one!.out))
  assert.equal(ann.heard.broken, 0)
})

test('a page that is loaded again has the same seat', () => {
  const { code, bob } = together(true)
  const again = page(code, 'bob')
  pass(200)
  assert.equal(again.heard.room!.you, 1)
  // The old tab must not take it back
  assert.equal(bob.heard.over, 'again')
  pass(20_000)
  assert.equal(again.heard.over, '')
  assert.equal(net.asked.length, 3)
})

test('who cannot come in hears why, and does not try again', () => {
  const { code } = together(true)
  browser.clear()
  const late = page(code, 'cat')
  const lost = page(newCode(), 'dan')
  pass(100)
  assert.equal(lost.heard.over, 'gone')
  const tries = net.asked.length
  pass(200_000)
  assert.equal(net.asked.length, tries)
  assert.equal(late.heard.over, 'playing')
})

test('when the free day of the server is used up, a new player hears it, and those in a match', () => {
  const { ann, bob, code } = together(true)
  placeOf(code).full = true
  // Pings are still answered
  pass(12_000)
  assert.deepEqual([ann.heard.over, bob.heard.over], ['limit', 'limit'])
  const next = newCode()
  placeOf(next).full = true
  const { heard } = page(next, 'cat', true)
  pass(100)
  assert.equal(heard.over, 'limit')
})

test('without an answer it tries less and less often, and stops', () => {
  net.isCut = true
  net.asked = []
  const { heard } = page(newCode(), 'eve', true)
  pass(60_000)
  assert.ok(net.asked.length < 8)
  assert.equal(heard.over, '')
  pass(120_000)
  assert.equal(heard.over, 'silent')
  net.isCut = false
})
