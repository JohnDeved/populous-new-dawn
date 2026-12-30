/** A page's line to the real match server, over a network that breaks. */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { type Line, newCode, openLine, type Told } from '../app/match/line.ts'
import { net, own, pass, placeOf } from './match-net.ts'

/** A page with a line, and what it has heard. */
function page(code: string, name: string, fresh = false, place = {}) {
  const heard = {
    turn: 0,
    broken: 0,
    chat: [] as string[],
    over: '',
    trip: 0,
    room: undefined as Told | undefined,
  }
  const line = openLine(
    { code, name, fresh, place, have: () => heard.turn },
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

test('a line that comes back in the room has its place there again', () => {
  const { code, ann, bob } = together()
  browser.clear()
  const cat = page(code, 'cat')
  browser.clear()
  const dan = page(code, 'dan', false, { watch: true })
  pass(100)
  cat.line.say({ seat: 3 })
  cat.line.say({ team: 1 })
  bob.line.say({ watch: true })
  pass(100)
  const read = () => {
    const { seats, watching } = ann.heard.room!
    return [
      ...seats.map(one => one && `${one.name} ${one.team}`),
      ...watching.map(({ name }) => name).toSorted(),
    ]
  }
  const before = read()
  assert.deepEqual(before, ['ann 0', null, null, 'cat 1', 'bob', 'dan'])
  net.isCut = true
  pass(40_000)
  net.isCut = false
  pass(6500)
  assert.ok([bob, cat, dan].every(({ heard }) => heard.broken))
  assert.deepEqual(read(), before)
})

test('an older server, and a room of an older page', () => {
  const { ann, bob } = together()
  bob.line.say({ seat: 2 })
  net.isOld = true
  bob.line.say({ name: 'Bob' })
  pass(100)
  const teams = () => ann.heard.room!.seats.map(one => one?.team)
  assert.deepEqual([teams(), ann.heard.room!.watching], [[0, undefined, 2, undefined], []])
  net.isOld = false
  // There the teams are for the seats, so all pages have to read them there
  const options = { map: 133, teams: [2, 3, 2, 3], seed: 1, next: 'abcdefghjkmn' }
  ann.line.say({ options })
  bob.line.say({ team: 0 })
  pass(100)
  const [one, , other] = teams()
  assert.ok(one === other && one! >= 4)
  ann.line.say({ options: { ...options, teams: [1, 1, 1, 1] } })
  pass(100)
  assert.deepEqual(teams(), [0, undefined, 2, undefined])
})

/** The names of who watches, as this page reads them. */
const names = ({ heard }: Pick<ReturnType<typeof page>, 'heard'>) =>
  heard.room!.watching.map(({ name }) => name)
/** Somebody without a seat, in a browser of his own. */
function watcher(code: string, name: string) {
  browser.clear()
  return page(code, name)
}

test('a spectator says nothing, and comes back after a hole in the line', () => {
  const { code, ann } = together(true)
  const { heard } = watcher(code, 'cat')
  const said = net.said.length
  pass(20_000)
  assert.equal(heard.room!.you, 4)
  assert.deepEqual(names(ann), ['cat'])
  // One word a second of each player, and no more
  assert.ok(net.said.slice(said).filter(text => text === 'here').length <= 40)
  const { turn } = heard
  net.isCut = true
  pass(6000)
  assert.ok(heard.broken > 0)
  net.isCut = false
  pass(6500)
  assert.ok(Number(askedBy('cat').get('have')) >= turn)
  assert.ok(Math.abs(heard.turn - placeOf(code).match['turn']) < 3)
  assert.deepEqual(names(ann), ['cat'])
  assert.equal(heard.over, '')
})

test('while no player is there a spectator keeps his line, until the room is gone', async () => {
  const { code, ann, bob } = together(true)
  const { heard } = watcher(code, 'cat')
  pass(1000)
  ann.line.close()
  bob.line.close()
  pass(1000)
  const [{ turn }, tries] = [heard, net.asked.length]
  pass(600_000)
  assert.deepEqual([heard.turn, heard.broken, net.asked.length], [turn, 0, tries])
  const place = placeOf(code)
  // The last turn has ended a moment after the last line, so the first look comes too early
  for (let look = 0; look < 2; look++) {
    pass(place.alarm - Date.now())
    await place.match.alarm()
  }
  pass(1000)
  assert.equal(heard.over, 'gone')
})

test('the thirteenth in a match hears that it is full, and does not try again', () => {
  const { code } = together(true)
  const some = Array.from({ length: 11 }, (_, i) => watcher(code, `cat${i}`))
  pass(100)
  const tries = net.asked.length
  pass(30_000)
  assert.deepEqual(
    some.map(({ heard }) => heard.over),
    [...Array<string>(10).fill(''), 'full']
  )
  assert.equal(net.asked.length, tries)
})

test('a spectator who finds no free line tries again, and gets in', () => {
  const { code } = together(true)
  const { sockets } = placeOf(code)
  const Socket = sockets[0]!.constructor as new () => (typeof sockets)[0]
  // Lines that are being closed
  const closing = Array.from({ length: 14 }, () => new Socket())
  sockets.push(...closing)
  const { heard } = watcher(code, 'cat')
  pass(3000)
  assert.equal(heard.room, undefined)
  assert.equal(heard.over, '')
  for (const one of closing) one.close()
  pass(3000)
  assert.equal(heard.room!.you, 4)
})

test('a page whose player is out goes on after a hole, and a new page of his watches', () => {
  const { code, ann, bob } = together(true)
  const saved = new Map(browser)
  bob.line.say({ leave: true })
  pass(100)
  net.isCut = true
  pass(20_000)
  net.isCut = false
  pass(12_000)
  assert.equal(askedBy('bob').get('played'), '1')
  bob.line.say({ chat: 'hi' })
  pass(100)
  assert.deepEqual(ann.heard.chat, ['1 hi'])
  assert.deepEqual(names(ann), [])
  for (const [name, value] of saved) browser.set(name, value)
  const { heard } = page(code, 'bob')
  pass(100)
  assert.equal(bob.heard.over, 'again')
  assert.deepEqual([heard.room!.you, names({ heard })], [1, ['bob']])
  // He is still a spectator when his line comes back
  const tries = net.asked.length
  net.isCut = true
  pass(6000)
  net.isCut = false
  pass(6500)
  assert.ok(net.asked.length > tries)
  assert.equal(askedBy('bob').get('played'), null)
  assert.deepEqual(names(ann), ['bob'])
})

test('who cannot come in hears why, and does not try again', () => {
  const { code, ann, bob } = together(true)
  for (const { line } of [ann, bob]) line.say({ leave: true })
  pass(100)
  const late = watcher(code, 'cat')
  const lost = page(newCode(), 'dan')
  pass(100)
  assert.equal(lost.heard.over, 'gone')
  const tries = net.asked.length
  pass(200_000)
  assert.equal(net.asked.length, tries)
  assert.equal(late.heard.over, 'over')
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
