/** A page's line to the real match server, over a network that breaks. */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { type Line, newCode, openLine, type Told } from '../app/match/line.ts'
import type { RoomPlace } from '../app/parts.ts'
import { net, own, pass, placeOf } from './match-net.ts'

/** A page with a line, and what it has heard. */
function page(
  code: string,
  name: string,
  fresh = false,
  more: { place?: RoomPlace; host?: boolean } = {}
) {
  const heard = {
    name,
    turn: 0,
    broken: 0,
    chat: [] as string[],
    over: '',
    trip: 0,
    room: undefined as Told | undefined,
  }
  const line = openLine(
    { code, name: () => heard.name, fresh, ...more, have: () => heard.turn },
    {
      told: room => void (heard.room = room),
      chat: (from, text) => void heard.chat.push(`${from} ${text}`),
      bytes: bytes => void (heard.turn = new DataView(bytes.buffer).getUint32(0, true)),
      beacon() {},
      camera() {},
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
  Object.assign(net, { isCut: false, cutFor: '', asked: [], said: [] })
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
const storage = {
  value: {
    getItem: (name: string) => browser.get(name) ?? null,
    setItem: (name: string, value: string) => browser.set(name, value),
    removeItem: (name: string) => browser.delete(name),
  },
}
Object.defineProperties(globalThis, { localStorage: storage, sessionStorage: storage })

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

/** The way gets longer and shorter. How often the pages say so. */
function trips() {
  const from = net.said.length
  for (const delay of [40, 90, 10, 60]) {
    net.delay = delay
    pass(60_000)
  }
  net.delay = 10
  return net.said.slice(from).filter(text => text.includes('trip')).length
}

test('after the match a page says nothing of its way, so the server can sleep', () => {
  const { ann, bob } = together(true)
  assert.ok(trips() > 4)
  bob.line.say({ leave: true })
  pass(1000)
  // One still plays
  assert.ok(trips() > 4)
  ann.line.say({ leave: true })
  pass(1000)
  assert.equal(trips(), 0)
  assert.deepEqual([ann.heard.broken, bob.heard.broken], [0, 0])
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

test('a dead line is given up before the picture stands still, and a slow one has time to open', () => {
  const { bob } = together(true)
  net.isCut = true
  pass(1900)
  assert.equal(bob.heard.broken, 0)
  // The next one needs almost four seconds until it is open
  net.delay = 1900
  for (let time = 1900; !bob.heard.broken; time += 20) {
    assert.ok(time < 3100)
    pass(20)
  }
  net.isCut = false
  pass(50)
  const { turn } = bob.heard
  pass(9000)
  net.delay = 10
  assert.ok(bob.heard.turn > turn)
  assert.equal(bob.heard.broken, 1)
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
  const dan = page(code, 'dan', false, { place: { watch: true } })
  pass(100)
  cat.line.say({ seat: 3 })
  cat.line.say({ team: 5 })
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
  assert.deepEqual(before, ['ann 4', null, null, 'cat 5', 'bob', 'dan'])
  net.isCut = true
  pass(40_000)
  net.isCut = false
  pass(6500)
  assert.ok([bob, cat, dan].every(({ heard }) => heard.broken))
  assert.deepEqual(read(), before)
})

test('a page that is loaded again in the room has its place, and the name that it has now', () => {
  const { code, ann, bob } = together()
  const { team } = ann.heard.room!.seats[0]!
  bob.line.say({ team })
  bob.line.say({ name: (bob.heard.name = 'Robert') })
  pass(100)
  // The page goes without a word
  const saved = new Map(browser)
  placeOf(code).sockets[1]!.close()
  pass(2000)
  const read = () => ann.heard.room!.seats.map(one => one && [one.name, one.team])
  assert.deepEqual(read(), [['ann', team], ['Robert', team], null, null])
  const again = page(code, 'Robert')
  pass(100)
  assert.equal(bob.heard.over, 'again')
  assert.deepEqual(read()[1], ['Robert', team])
  for (const [name, value] of saved) browser.set(name, value)
  again.line.say({ watch: true })
  pass(100)
  const third = page(code, 'Robert')
  pass(100)
  assert.deepEqual([names(ann), names(third)], [['Robert'], ['Robert']])
  // Who leaves comes anew. Here all pages share one storage
  pass(20_000)
  browser.set('match place', JSON.stringify([code, { watch: true }]))
  third.line.say({ leave: true })
  third.line.close()
  assert.equal(browser.get('match place'), undefined)
  pass(100)
  browser.delete('match place')
  const { heard } = page(code, 'Robert')
  pass(100)
  assert.equal(heard.room!.you, 1)
  assert.notEqual(heard.room!.seats[1]!.team, team)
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
  // A host can say anything
  for (const wild of [[1e8, 1], [-1, '2'], [{}, null], 'x', 7]) {
    ann.line.say({ options: { ...options, teams: wild } })
    pass(100)
    assert.deepEqual(teams(), [0, undefined, 2, undefined])
  }
})

/** The names of who watches, as this page reads them. */
const names = ({ heard }: Pick<ReturnType<typeof page>, 'heard'>) =>
  heard.room!.watching.map(({ name }) => name)
/** Somebody without a seat, in a browser of his own. */
function watcher(code: string, name: string) {
  browser.clear()
  return page(code, name)
}

test('all lose the net together, and nobody says so: the match waits for them', () => {
  const { ann, bob } = together(true)
  pass(1000)
  const { turn } = ann.heard
  net.isCut = true
  pass(200_000)
  net.isCut = false
  // The last try into nothing takes 5 s, and the longest pause after it 6.25 s
  pass(13_000)
  for (const { heard } of [ann, bob]) {
    // It went on for the 15 s after which the server stops it, and again since they are back
    assert.ok(heard.turn > turn && heard.turn < turn + (15 + 13 + 1) * 12, `${heard.turn - turn}`)
    assert.ok(heard.room!.seats.every(one => !one?.out))
  }
})

test('one is gone for almost five minutes: the other plays on, and he has all turns when he is back', () => {
  const { code, ann, bob } = together(true)
  const { turn } = ann.heard
  net.cutFor = 'bob'
  pass(280_000)
  assert.ok(ann.heard.turn > turn + 279 * 12)
  assert.deepEqual([bob.heard.over, ann.heard.room!.seats[1]!.out], ['', false])
  net.cutFor = ''
  pass(13_000)
  assert.ok(Math.abs(bob.heard.turn - placeOf(code).match['turn']) < 3)
  const { out, here } = ann.heard.room!.seats[1]!
  assert.deepEqual([out, here], [false, true])
  // After that long he is out
  net.cutFor = 'bob'
  pass(310_000)
  assert.equal(ann.heard.room!.seats[1]!.out, true)
  net.cutFor = ''
})

test('the server closes a line that has been silent for too long, and the page comes back by itself', () => {
  const { code, ann, bob } = together()
  // He sleeps, and wakes up as somebody speaks
  placeOf(code).sockets[1]!.pinged = new Date(Date.now() - 91_000)
  ann.line.say({ chat: 'hi' })
  pass(1000)
  assert.deepEqual([bob.heard.broken, bob.heard.room!.you, bob.heard.over], [1, 1, ''])
  assert.equal(ann.heard.room!.seats[1]!.name, 'bob')
})

test('a spectator says nothing, and comes back after a hole in the line', () => {
  const { code, ann } = together(true)
  const { heard } = watcher(code, 'cat')
  const said = net.said.length
  pass(20_000)
  assert.equal(heard.room!.you, 6)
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
  const closing = Array.from({ length: 62 }, () => new Socket())
  sockets.push(...closing)
  const { heard } = watcher(code, 'cat')
  pass(3000)
  assert.equal(heard.room, undefined)
  assert.equal(heard.over, '')
  for (const one of closing) one.close()
  pass(3000)
  assert.equal(heard.room!.you, 6)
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
