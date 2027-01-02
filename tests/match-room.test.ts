/**
 * The room of a page, with the real server, the real game and the flow of the page: from the menu into a match,
 * out of it, and into the next one. Needs the built engine and the packs.
 */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { carryOut } from '../app/controls/at-once.ts'
import { createFlow } from '../app/flow.ts'
import { type Line, type LineTells, openLine, type Told } from '../app/match/line.ts'
import { createRoom } from '../app/match/room.ts'
import { onFront } from '../app/front.ts'
import type { Controls, Files, Sound } from '../app/parts.ts'
import { createSettings } from '../app/settings.ts'
import { gameVersion, isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { MOUSE } from '../bridge/input.ts'
import { fileOf } from '../bridge/match-file.ts'
import { IMPROVED, MENU_OPEN, MENUS, MULTIPLAYER, PLAYING } from '../bridge/situation.ts'
import { net, own, pass } from './match-net.ts'
import { tellMatch } from './original/match-report.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
/** An order that the server passes on. */
const ORDER = 0x55
const [ESCAPE, ENTER, DOWN] = [1, 0x1c, 0xd0]
/** Bits of `session_flags`: a network game, and the player has closed the statistics after it. */
const [NETWORK, LEAVES] = [8, 0x20]

const UPDATE = { title: 'New version', text: 'It is there' }

const kept = new Map<string, string>()
const listeners = new Map<string, (event: Event) => void>()
Object.assign(globalThis, {
  location: new URL('https://stonehead.app/?match=new'),
  history: { replaceState: (_: null, __: '', to: URL) => (location.href = to.href) },
  document: { title: 'Stonehead', hidden: false },
  addEventListener(name: string, hear: (event: Event) => void, how?: { signal?: AbortSignal }) {
    listeners.set(name, hear)
    how?.signal?.addEventListener('abort', () => listeners.delete(name))
  },
  Element: class extends EventTarget {},
})
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
    removeItem: (name: string) => kept.delete(name),
  },
})

const lines: Line[] = []
afterEach(() => {
  lines.splice(0).forEach(line => line.close())
  net.isOld = false
  net.release = {}
})

/** The page of Ann, who has the real game. */
async function page() {
  const packed = packedFiles()
  const maps = { load: Promise.resolve(), missing: 0, tries: 0 }
  const files: Files = {
    ...packed,
    async load(...names) {
      if (names.includes('mission 82')) await maps.load
      if (names.includes(`mission ${maps.missing}`)) {
        maps.tries++
        throw Object.assign(new Error('gone'), { missing: true })
      }
      await packed.load(...names)
    },
    keep: async () => {},
  }
  const errors: unknown[] = []
  const game = new Game(readProgram(), {
    readFile: files.read,
    complain: error => void errors.push(error),
  })
  let keys: number[] = []
  let order = 0
  const controls = {
    aim: () => game.point({ screen: { x: 0, y: 0 } }),
    deliver() {
      for (const down of [true, false]) for (const key of keys) game.key(key, down)
      if (order) game.order(order)
      carryOut(game)
      ;[keys, order] = [[], 0]
    },
  } as unknown as Controls
  const played: unknown[] = []
  /** Whether mods have run, and whether the page can be loaded again. */
  const again = { needed: false, works: true }
  /** The picture waits for no file. */
  const picture = { stands: true }
  /** What the page did whenever it was asked about the computer. */
  const asked: string[] = []
  let hears: LineTells | undefined
  let mine: Line | undefined
  const room = createRoom({
    game,
    files,
    settings: createSettings(),
    sound: { play: cue => void played.push(cue), draw() {} } as Partial<Sound> as Sound,
    line(where, tells) {
      hears = tells
      mine = openLine(where, tells, own)
      lines.push(mine)
      return mine
    },
    now: own.now,
    play: setUp => void flow.change(async () => (await flow.boot(), await setUp())),
    menu: () => void flow.title(MULTIPLAYER),
    rest: () => !again.needed,
    updateFor: isOld => (isOld ? UPDATE : undefined),
    stands: () => flow.ready && picture.stands,
    look: () => ({ x: 0, y: 0, angle: 0, zoom: 0, tilt: 0, view: 1 }),
    opens: () => false,
    computer: () => (asked.push(room.state), 'a card'),
    reach: () => (again.works ? Promise.resolve() : Promise.reject(new Error('no line'))),
  })
  const flow = createFlow({
    game,
    files,
    parts: [room],
    controls,
    camera: { before() {}, after() {} },
    leaves: room.stop,
    fail: error => void (error && errors.push(error)),
    rescue(error) {
      throw error
    },
  })
  let time = 0
  /** The files take real time. */
  async function settled() {
    const waits = () => picture.stands && room.state === 'waits' && room.options.map
    while (flow.loads || (waits() && !room.loaded))
      await new Promise(resolve => setImmediate(resolve))
  }
  /** A picture every 25 ms for so long. */
  async function play(length: number, ...pressed: number[]) {
    keys = pressed
    for (const end = time + length; time < end;) {
      pass(25)
      flow.run(room.time((time += 25)))
      await settled()
    }
  }
  const give = (command: number) => void (order = command)
  /** The server refuses the line. */
  function refused(why: string, next?: string) {
    mine!.close()
    ;(hears as { over(why: string, next?: string): void }).over(why, next)
  }
  return { asked, game, room, flow, errors, maps, play, give, played, again, picture, refused }
}
/** Bob has only a line, and a browser of his own. Without that he is Ann in another tab. */
function guest(code: string, browser = 'bob', { fresh = false, place = {} } = {}) {
  const ann = kept.get('match')!
  kept.set('match', kept.get(browser) ?? '{}')
  const heard = { room: undefined as Told | undefined, orders: 0 }
  const line = openLine(
    { code, name: () => browser, fresh, place, have: () => 0 },
    {
      told: room => void (heard.room = room),
      bytes: ({ length }) => void (heard.orders += (length - 4) / 20),
      camera() {},
      chat() {},
      beacon() {},
      differs() {},
      trip() {},
      broken() {},
      over() {},
    },
    own
  )
  kept.set(browser, kept.get('match')!)
  kept.set('match', ann)
  lines.push(line)
  return { line, heard }
}
const codeNow = () => location.search.match(/match=(\w+)/)![1]!

test('from the menu into a match, out of it, and into the next one', { skip }, async () => {
  const { asked, game, room, flow, errors, maps, play, give, played } = await page()
  const { globals } = game
  await flow.title(MULTIPLAYER)
  assert.equal(globals.menu, MULTIPLAYER)
  const mine = globals.session_flags_2 & IMPROVED
  room.name('  Ann with a very long name ')
  room.create()
  assert.equal(room.state, 'enters')
  await play(200)
  assert.equal(room.state, 'waits')
  assert.deepEqual([room.you, room.host, room.options.map], [0, 0, 80])
  assert.equal(room.missing, 'Send the link to your friends')
  // The pictures of all maps come with the first question
  assert.equal(room.picture(133), undefined)
  await new Promise<void>(done => room.on(() => room.picture(133) && done()))
  assert.deepEqual(
    [133, 100, 80].map(map => room.picture(map)!.starts.length),
    [4, 3, 2]
  )

  // The page is behind another window when somebody comes
  onFront(() => {})
  listeners.get('blur')!(new Event('blur'))
  const bob = guest(codeNow())
  await play(200)
  assert.deepEqual(
    room.talk.map(({ text }) => text),
    ['bob joined']
  )
  assert.equal(document.title, 'bob joined')
  assert.deepEqual(played, [0xe3])
  listeners.get('focus')!(new Event('focus'))
  assert.equal(document.title, 'Stonehead')
  assert.equal(room.seats[0]!.name, 'Ann with a very')
  // The second choice comes before the answer to the first
  const first = room.options
  room.choose({ map: 84 })
  room.choose({ seed: 7 })
  room.choose({ map: 82 })
  await play(100)
  assert.deepEqual(room.options, { ...first, map: 82, seed: 7 })
  assert.deepEqual(bob.heard.room!.options, room.options)
  bob.line.say({ ready: bob.heard.room!.choice })
  await play(100)
  // The host says with Start that he is ready, and not before
  assert.deepEqual([room.missing, room.seats[0]!.ready], [undefined, false])

  // The first turns come before the files
  const { promise, resolve } = Promise.withResolvers<void>()
  maps.load = promise
  room.start()
  pass(1000)
  assert.equal(room.state, 'loads')
  // The first time may take long, so it is not in the match
  assert.deepEqual(asked, ['loads'])
  resolve()
  while (!flow.ready) await new Promise(done => setImmediate(done))
  assert.equal(room.state, 'plays')
  assert.ok(room.match!.closed > 5)
  await play(3000)
  assert.equal(globals.interface_state, PLAYING)
  assert.ok(room.match!.turn >= room.match!.closed)
  const sends = game.hurryOrder
  give(ORDER)
  await play(300)
  assert.ok(bob.heard.orders > 0)

  // Nothing comes any more, and after a while the picture stands still
  net.isCut = true
  await play(3600)
  assert.match(room.notice!, /Connection lost/)
  assert.equal(room.say('hello?'), false)
  net.isCut = false
  await play(5000)
  assert.equal(room.notice, undefined)

  // Hidden: no ticks, only the line
  const before = room.match!.certainTurn
  pass(5000)
  assert.ok(room.match!.certainTurn > before + 50)
  assert.ok(room.match!.closed - room.match!.certainTurn < 3)
  await play(1500)
  assert.equal(room.notice, undefined)

  // The menu, Quit Game, Yes
  await play(100, ESCAPE)
  for (const key of [DOWN, DOWN, ENTER, ENTER]) await play(100, key)
  await play(300)
  assert.deepEqual([globals.interface_state, globals.menu], [MENUS, MULTIPLAYER])
  assert.equal(room.state, 'ended')
  assert.equal(room.match, undefined)
  assert.ok(bob.heard.room!.seats[0]!.out)
  assert.ok(!(globals.session_flags & NETWORK))
  assert.equal(globals.session_flags_2 & IMPROVED, mine)
  assert.notEqual(game.hurryOrder, sends)
  assert.ok(room.say('good game'))
  await play(100)
  assert.equal(room.talk.at(-1)!.text, 'good game')

  const { next } = room.options
  bob.line.close()
  room.again()
  await play(200)
  assert.equal(codeNow(), next)
  assert.equal(room.state, 'waits')
  assert.equal(room.options.map, 82)
  assert.notEqual(room.options.next, next)

  room.leave()
  assert.equal(room.state, 'none')
  assert.equal(location.search, '')
  assert.deepEqual(errors, [])
})

test('what is said into a dead line is said again, once and in its order', { skip }, async () => {
  const { room, flow, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const said = () => room.talk.map(({ text }) => text)
  room.say('one')
  await play(100)
  net.isCut = true
  assert.ok(room.say('two') && room.say('three'))
  await play(20_000)
  assert.match(room.notice!, /Connection lost/)
  assert.equal(room.say('four'), false)
  assert.deepEqual(said(), ['one'])
  net.isCut = false
  while (room.notice) {
    // Until the room is told what is written stays in its field, or it would come first
    assert.equal(room.say('four'), false)
    await play(25)
  }
  assert.ok(room.say('four'))
  await play(200)
  const all = ['one', 'two', 'three', 'four']
  assert.deepEqual(said(), all)
  // After the next break nothing is left to say
  net.isCut = true
  await play(20_000)
  net.isCut = false
  // The last try into nothing takes 7.5 s, and the longest pause after it 6.25 s
  await play(15_000)
  assert.equal(room.notice, undefined)
  assert.deepEqual(said(), all)
})

test('nobody pushes out of the chat what the others have said', { skip }, async () => {
  const { room, flow, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const [bob, cat] = ['bob', 'cat'].map(name => guest(codeNow(), name))
  await play(200)
  room.say('hi')
  bob!.line.say({ chat: 'I go left' })
  await play(100)
  for (let i = 0; i < 100; i++) cat!.line.say({ chat: `spam ${i}` })
  await play(100)
  const said = room.talk.map(({ text }) => text)
  assert.equal(said.length, 50)
  assert.deepEqual(said.slice(0, 5), ['bob joined', 'cat joined', 'hi', 'I go left', 'spam 54'])
  assert.equal(said.at(-1), 'spam 99')
})

test('an old link leads on to the room where its players are', { skip }, async () => {
  const { room, flow, play, refused } = await page()
  await flow.title(MULTIPLAYER)
  const [old, next] = ['abcdefghjkmn', 'nmkjhgfedcba']
  for (const known of [undefined, next]) {
    room.enter(old)
    refused('over', known)
    assert.deepEqual([room.state, room.notice, room.link], ['none', 'This game is over.', ''])
    assert.equal(room.goesOn, known !== undefined)
    room.again()
    await play(200)
    assert.equal(room.state, known ? 'waits' : 'none')
  }
  assert.equal(codeNow(), next)
  assert.deepEqual([room.goesOn, room.notice], [false, undefined])
  room.leave()
})

test('after a match its link leads into the room of "Play again"', { skip }, async () => {
  const { room, flow, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const [old, { next }] = [codeNow(), room.options]
  const bob = guest(old)
  await play(200)
  bob.line.say({ ready: bob.heard.room!.choice })
  await play(100)
  room.start()
  await play(1000)
  assert.equal(room.state, 'plays')
  bob.line.say({ leave: true })
  room.leave()
  await play(1000)
  // Somebody else, who has only the old link
  kept.delete('match')
  room.enter(old)
  await play(200)
  assert.deepEqual([room.notice, room.goesOn], ['This game is over.', true])
  room.again()
  await play(200)
  assert.deepEqual([room.state, codeNow()], ['waits', next])
  room.leave()
})

test('Ready and Start wait for the picture too', { skip }, async () => {
  const { room, flow, play, picture } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const bob = guest(codeNow())
  await play(200)
  bob.line.say({ ready: bob.heard.room!.choice })
  await play(100)
  assert.deepEqual([room.loaded, room.missing], [true, undefined])
  // 2D-HD is on, and its file is still on its way
  picture.stands = false
  await play(100)
  assert.deepEqual([room.loaded, room.missing], [false, 'Loading the graphics'])
  room.start()
  await play(200)
  assert.equal(room.state, 'waits')
  let isTold = false
  room.on(() => (isTold = true))
  picture.stands = true
  await play(100)
  assert.ok(isTold && room.loaded)
  bob.line.say({ ready: bob.heard.room!.choice })
  await play(100)
  room.start()
  await play(1000)
  assert.equal(room.state, 'plays')
  room.leave()
})

/** Two releases whose games differ. */
const [BEFORE, AFTER] = [
  { version: 'a', time: '100' },
  { version: 'b', time: '200' },
]

test('an update in the room: the place, the host and the chat stay', { skip }, async () => {
  const session = new Map<string, string>()
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (name: string) => session.get(name) ?? null,
      setItem: (name: string, value: string) => session.set(name, value),
      removeItem: (name: string) => session.delete(name),
    },
  })
  const old = await page()
  await old.flow.title(MULTIPLAYER)
  net.release = BEFORE
  old.room.create()
  await old.play(200)
  const code = codeNow()
  const bob = guest(code)
  await old.play(200)
  old.room.choose({ map: 133 })
  old.room.say('one')
  await old.play(100)
  bob.line.say({ chat: 'two' })
  bob.line.say({ ready: bob.heard.room!.choice })
  await old.play(100)
  assert.deepEqual([old.room.update, old.room.missing], [undefined, undefined])

  net.release = AFTER
  const cat = guest(code, 'cat', { place: { watch: true } })
  await old.play(200)
  assert.equal(old.room.update, UPDATE)
  assert.ok(!old.room.isNewest && old.room.state === 'waits')
  old.room.types('half a li')
  old.room.updates(true)
  await old.play(100)
  assert.equal(cat.heard.room!.seats[0]!.updates, true)
  // Bob goes to another place meanwhile, and what he has said stays his
  bob.line.say({ seat: 2 })
  await old.play(100)

  const { room, flow, play } = await page()
  await flow.title(MULTIPLAYER)
  assert.ok(room.enter(code))
  await play(200)
  assert.equal(old.room.state, 'none')
  assert.deepEqual([room.you, room.host, room.options.map], [0, 0, 133])
  assert.deepEqual(
    room.talk.map(({ text, from }) => [text, from]),
    [
      ['bob joined', undefined],
      ['one', 0],
      ['two', 2],
      ['cat joined', undefined],
    ]
  )
  // None of them is news that stands over a match which begins soon
  assert.ok(room.talk.every(({ at }) => at === -Infinity))
  assert.equal(room.draft, 'half a li')
  assert.deepEqual([room.update, room.isNewest], [undefined, true])
  assert.equal(room.missing, 'Waiting for bob to update')
  room.start()
  await play(100)
  assert.equal(room.state, 'waits')
  bob.line.close()
  const again = guest(code)
  await play(200)
  again.line.say({ ready: again.heard.room!.choice })
  await play(100)
  assert.deepEqual([room.missing, room.isNewest], [undefined, false])
  // Once more the chat is not there twice
  assert.equal(session.has('match talk'), false)
  Reflect.deleteProperty(globalThis, 'sessionStorage')
})

test(
  'a reload after a release does not lead back into the match, and says why',
  { skip },
  async () => {
    const old = await page()
    await old.flow.title(MULTIPLAYER)
    net.release = BEFORE
    old.room.create()
    await old.play(200)
    const code = codeNow()
    const bob = guest(code)
    await old.play(200)
    bob.line.say({ ready: bob.heard.room!.choice })
    await old.play(100)
    old.room.start()
    await old.play(1000)
    assert.equal(old.room.state, 'plays')

    net.release = AFTER
    const anew = await page()
    await anew.flow.title(MULTIPLAYER)
    anew.room.enter(code)
    await anew.play(200)
    assert.match(anew.room.notice!, /^A new version of the game has come since this match began/)
    // Another try would end the same way
    assert.deepEqual([anew.room.state, anew.room.link], ['none', ''])
    // Whoever has not been in it can also have the older one
    kept.delete('match began')
    anew.room.enter(code)
    await anew.play(200)
    assert.match(anew.room.notice!, /^Not all have the same version/)
    assert.ok(anew.room.link)
  }
)

test('a map that only the new version has throws nobody out', { skip }, async () => {
  const { room, flow, play } = await page()
  await flow.title(MULTIPLAYER)
  net.release = AFTER
  const code = 'mnpabcdefghjk'
  const bob = guest(code, 'bob', { fresh: true })
  await play(100)
  bob.line.say({ options: { map: 999, seed: 1, next: 'abcdefghjkmn' }, places: 4 })
  net.release = BEFORE
  room.enter(code)
  await play(200)
  assert.deepEqual([room.state, room.update, room.loaded], ['waits', UPDATE, false])
  bob.line.close()
  await play(10_200)
  assert.equal(room.options.map, 80)
  room.leave()
})

test('what keeps a match from beginning is said', { skip }, async () => {
  const { room, flow, errors, maps, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  const bob = guest(code)
  await play(200)
  // A new version of the page has other files
  maps.missing = 84
  room.choose({ map: 84 })
  pass(100)
  await new Promise(done => setImmediate(done))
  assert.ok(!room.loaded)
  assert.match(room.notice!, /missing.*Load the page again/)
  // One more try every five seconds, however often the server says something of the room
  for (let second = 0; second < 12; second++) {
    bob.line.say({ trip: 20 + second })
    pass(1000)
    await new Promise(done => setImmediate(done))
  }
  assert.equal(maps.tries, 3)
  // Also after he has looked at another map
  room.choose({ map: 80 })
  room.choose({ map: 84 })
  for (let i = 0; i < 12; i++) {
    pass(1000)
    await new Promise(done => setImmediate(done))
  }
  assert.equal(maps.tries, 6)
  room.choose({ map: 82 })
  await play(100)
  assert.equal(room.notice, undefined)

  // The host has a page that knows no teams, and says nothing of the places. The third one is on a map for two
  room.leave()
  await play(200)
  guest(code, 'cat')
  bob.line.say({ options: { map: 80, teams: [1, 1, 1, 1], seed: 1, next: 'abcdefghjkmn' } })
  await play(200)
  room.enter(code)
  await play(200)
  assert.deepEqual([room.state, room.you], ['waits', 2])
  assert.match(room.missing!, /only 2 places/)
  room.ready(true)
  await play(100)
  assert.ok(!room.seats[2]!.ready)
  room.leave()

  // The other one goes in the moment of the start
  room.create()
  await play(200)
  const last = guest(codeNow())
  await play(200)
  last.line.say({ ready: last.heard.room!.choice })
  room.ready(true)
  await play(100)
  last.line.close()
  room.start()
  await play(200)
  assert.deepEqual([room.state, room.missing], ['waits', 'Waiting for bob'])
  await play(10_000)
  assert.deepEqual([room.state, room.seats[1], room.seats[0]!.ready], ['waits', null, false])
  room.leave()
  await play(200)
  // The page of the host says that the map has more places than it has. No page begins then
  const host = guest('abcdefghjkmnp', 'bob', { fresh: true })
  await play(200)
  room.enter('abcdefghjkmnp')
  await play(200)
  const options = { map: 80, seed: 1, next: 'abcdefghjkmn' }
  host.line.say({ options, places: 4, seat: 3 })
  await play(200)
  host.line.say({ ready: host.heard.room!.choice })
  room.ready(true)
  await play(100)
  host.line.say({ start: true })
  await play(200)
  assert.deepEqual([room.state, room.link], ['none', ''])
  assert.match(room.notice!, /needs two teams/)
  assert.deepEqual(errors, [])
})

test('the end of a match, and a line that is gone', { skip }, async () => {
  const { game, room, flow, errors, play } = await page()
  net.isOld = true
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  const bob = guest(code)
  await play(200)
  bob.line.say({ ready: bob.heard.room!.choice })
  await play(100)
  room.start()
  // The server begins with what was chosen before
  room.choose({ map: 82 })
  await play(2000)
  assert.equal(room.state, 'plays')
  assert.equal(room.options.map, 80)
  assert.equal(room.match!.plan.map, 80)

  bob.line.say({ leave: true })
  await play(3000)
  assert.deepEqual(
    room.talk.slice(-1).map(({ text }) => text),
    ['bob has left the game']
  )
  assert.equal(room.result, 'won')
  assert.equal(room.state, 'plays')
  // Space on the statistics
  game.globals.session_flags |= LEAVES
  await play(200)
  assert.equal(room.state, 'ended')
  assert.equal(game.globals.menu, MULTIPLAYER)

  // The same tab once more takes the line away for good
  guest(code, 'match')
  await play(200)
  assert.equal(room.notice, 'This game is open in another tab.')
  assert.equal(room.state, 'ended')
  // Then the text stays in the field
  assert.equal(room.say('hello?'), false)
  // And that tab, for which the match is over
  room.leave()
  assert.ok(room.enter(`https://stonehead.app/?match=${code}`))
  await play(200)
  assert.equal(room.state, 'ended')
  assert.equal(room.notice, 'You are out of this game.')
  assert.deepEqual(errors, [])
})

test('who has no seat watches a match, and plays the next one', { skip }, async () => {
  const { game, room, flow, errors, play, played } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  const [bob, cat] = [guest(code), guest(code, 'cat')]
  await play(200)
  assert.deepEqual([bob.heard.room!.you, cat.heard.room!.you], [1, 6])
  room.choose({ map: 133 })
  await play(200)
  // Nobody is taken there by himself
  assert.equal(cat.heard.room!.you, 6)
  cat.line.say({ seat: 2 })
  // The room of the others. She has only made it
  const { next } = room.options
  room.leave()
  await play(200)
  for (const { line, heard } of [bob, cat]) line.say({ ready: heard.room!.choice })
  await play(100)
  bob.line.say({ start: true })
  cat.line.say({ start: true })
  await play(8000)
  assert.ok(bob.heard.room!.playing)

  const news = () => room.talk.map(({ text }) => text)
  const notices = new Set<string | undefined>()
  room.on(() => void notices.add(room.notice))
  room.enter(code)
  await play(3000)
  assert.deepEqual([room.watches, room.you, room.match!.plan.seat], [true, 4, -1])
  assert.ok([...notices].some(notice => /^Catching up\.\.\. \d+%$/.test(notice ?? '')))
  assert.deepEqual(
    [room.state, room.notice, room.living, room.eyes],
    ['plays', undefined, [1, 2], 1]
  )
  assert.ok(room.match!.behind > 0 && room.match!.behind < 12)
  assert.deepEqual([news(), played], [[], []])
  // The report of somebody who watches, too
  const { lines: told, different } = await tellMatch(fileOf(room.match!, gameVersion()), {})
  assert.ok(room.match!.log.seen.from > 7 * 12 && !different)
  assert.match(told.join(), /somebody who watched.*the same game, at all.*known only from 0:0/)
  room.watch(2)
  await play(100)
  assert.equal(game.globals.player_tribe, 2)
  // Loading the page again asks nothing
  const event = new Event('beforeunload', { cancelable: true })
  listeners.get('beforeunload')!(event)
  assert.ok(!event.defaultPrevented)

  // All players are away: the match stands, and nothing is wrong with the line
  bob.line.close()
  cat.line.close()
  await play(5000)
  assert.match(room.notice!, /No player is here/)
  const back = guest(code, 'cat')
  await play(2000)
  assert.equal(room.notice, undefined)

  // He goes before the end, and comes back
  flow.title()
  while (!flow.ready) await new Promise(done => setImmediate(done))
  await play(300)
  assert.deepEqual([room.state, room.winners, room.watchers.length], ['ended', undefined, 1])
  assert.deepEqual(back.heard.room!.watching, [])
  room.again()
  await play(3000)
  assert.deepEqual([room.state, codeNow()], ['plays', code])
  assert.equal(back.heard.room!.watching.length, 1)

  const last = guest(code)
  await play(200)
  last.line.say({ leave: true })
  await play(3000)
  assert.deepEqual([room.winners, room.result, room.eyes], [[2], undefined, 2])
  assert.equal(news().at(-1), 'bob has left the game')
  assert.equal(room.state, 'plays')
  await play(15_000)
  assert.deepEqual([room.state, room.you, game.globals.menu], ['ended', 4, MULTIPLAYER])
  assert.ok(!back.heard.room!.seats[2]!.out)
  // She is the first in the next room, and chooses nothing there: that is for the first player
  room.again()
  await play(200)
  assert.deepEqual([codeNow(), room.state, room.watches, room.you], [next, 'waits', false, 4])
  assert.deepEqual([room.host, room.options.map, room.missing], [-1, 0, 'Waiting for the others'])
  const host = guest(next, 'cat', { fresh: true, place: { seat: 2, team: 2 } })
  await play(100)
  const { options } = back.heard.room!
  host.line.say({ options: { ...(options as object), next: 'abcdefghjkmn' }, places: 4 })
  await play(200)
  assert.deepEqual(
    [room.host, room.options.map, room.missing],
    [2, 133, 'A match needs two players']
  )
  assert.ok(room.say('may I play?'))
  room.move({ team: -1 })
  await play(100)
  assert.deepEqual([room.you, room.teams, room.watchers], [0, [[2], [0]], []])
  assert.equal(room.talk.at(-1)!.from, 4)
  assert.deepEqual(errors, [])
})

/** Everybody with a seat says that he is ready. */
const allReady = (...guests: ReturnType<typeof guest>[]) => {
  for (const { line, heard } of guests) line.say({ ready: heard.room!.choice })
}

test('the host watches a match of two, and all come back', { skip }, async () => {
  const { game, room, flow, errors, play } = await page()
  await flow.title(MULTIPLAYER)
  room.name('ann')
  room.create()
  await play(200)
  room.choose({ map: 128 })
  const code = codeNow()
  const [bob, cat, dan] = ['bob', 'cat', 'dan'].map(name => guest(code, name)) as [
    ReturnType<typeof guest>,
    ReturnType<typeof guest>,
    ReturnType<typeof guest>,
  ]
  await play(200)
  assert.deepEqual(room.teams, [[0], [1], [2], [3]])
  room.move({ watch: true })
  dan.line.say({ watch: true })
  await play(100)
  assert.deepEqual([room.you, room.host, room.watches, room.teams], [4, 4, false, [[1], [2]]])
  assert.deepEqual(
    room.watchers.map(({ who, name }) => [who, name]),
    [
      [4, 'ann'],
      [7, 'dan'],
    ]
  )
  // Moving is no news, and he may talk
  assert.deepEqual(
    room.talk.map(({ text }) => text),
    ['bob joined', 'cat joined', 'dan joined']
  )
  assert.ok(room.say('have fun'))
  await play(100)
  assert.deepEqual([room.talk.at(-1)!.text, room.talk.at(-1)!.from], ['have fun', 4])
  assert.equal(room.missing, 'Waiting for bob and cat')
  allReady(bob, cat)
  await play(100)
  assert.equal(room.missing, undefined)
  const since = room.talk.length
  room.start()
  await play(3000)
  assert.deepEqual([room.state, room.watches, room.match!.plan.seat], ['plays', true, -1])
  assert.deepEqual(
    [room.match!.plan.empty, room.living],
    [
      [0, 3],
      [1, 2],
    ]
  )
  assert.equal(game.state.tribes_in_level, 2)
  assert.ok(room.match!.turn > 20 && room.match!.behind < 12)
  assert.ok(dan.heard.orders === 0 && bob.heard.room!.playing)
  // Those of the room are no news. In the match he says nothing
  assert.equal(room.talk.length, since)
  room.say('behind you!')
  await play(200)
  assert.equal(room.talk.length, since)

  bob.line.say({ leave: true })
  await play(20_000)
  assert.deepEqual([room.state, room.winners, room.missing], ['ended', [2], undefined])
  const { next } = room.options
  const again = guest(next, 'bob', { fresh: true, place: { seat: 1, team: 0 } })
  await play(100)
  assert.equal(again.heard.room!.host, 1)
  // The host is still the host, also if somebody else was faster, and has the map
  room.again()
  await play(100)
  const last = guest(next, 'cat', { place: { seat: 2, team: 1 } })
  await play(200)
  assert.deepEqual([room.watches, room.you, room.teams], [false, room.host, [[1], [2]]])
  assert.deepEqual([again.heard.room!.host, room.options.map], [room.you, 128])
  assert.equal(last.heard.room!.you, 2)
  assert.deepEqual(errors, [])
})

test(
  'a break of the line after a match takes no place from who has watched',
  { skip },
  async () => {
    const { room, flow, play, refused } = await page()
    for (const isOver of [true, false]) {
      await flow.title(MULTIPLAYER)
      room.create()
      await play(200)
      room.choose({ map: 128 })
      const guests = ['bob', 'cat'].map(name => guest(codeNow(), name))
      await play(200)
      room.move({ watch: true })
      await play(100)
      allReady(...guests)
      await play(100)
      room.start()
      await play(3000)
      const { next } = room.options
      if (isOver) {
        guests[0]!.line.say({ leave: true })
        await play(20_000)
      }
      assert.equal(room.state, isOver ? 'ended' : 'plays')
      // The match has ended without her, so the server does not know her any more
      refused('over', next)
      assert.deepEqual([room.goesOn, room.notice], [!isOver, 'This game is over.'])
      const host = guest(next, 'bob', { fresh: true })
      await play(100)
      room.again()
      await play(200)
      assert.deepEqual([codeNow(), room.you > 3, room.teams], [next, true, [[0]]])
      // Who has left the match in the middle has only the way in of somebody new
      if (isOver) assert.deepEqual([room.host, room.options.map], [room.you, 128])
      else assert.equal(room.host, host.heard.room!.you)
      room.leave()
      await play(200)
    }
  }
)

test('one against three, from the room to its end and into the next one', { skip }, async () => {
  const { game, room, flow, errors, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  room.choose({ map: 133 })
  const code = codeNow()
  const names = ['bob', 'cat', 'dan', 'eve']
  const guests = names.map(name => guest(code, name))
  const [bob, cat, dan, eve] = guests as [
    ReturnType<typeof guest>,
    ReturnType<typeof guest>,
    ReturnType<typeof guest>,
    ReturnType<typeof guest>,
  ]
  await play(200)
  // The fifth is not refused
  assert.deepEqual([room.teams.length, room.watchers.map(({ name }) => name)], [4, ['eve']])
  const team = room.seats[1]!.team
  cat.line.say({ team })
  room.move({ team }, 3)
  // She takes the start of cat, who wants hers too
  room.move({ seat: 2 })
  await play(100)
  assert.deepEqual([room.you, room.teams], [2, [[2], [0, 1, 3]]])
  allReady(bob, cat, dan)
  await play(100)
  // A smaller map in the last moment: nobody is ready for it, and the last ones watch
  room.choose({ map: 100 })
  room.start()
  await play(200)
  assert.deepEqual([room.state, room.teams], ['waits', [[2], [0, 1]]])
  assert.deepEqual(
    room.watchers.map(({ name }) => name),
    ['dan', 'eve']
  )
  assert.ok(room.seats.every(one => !one?.ready))
  room.choose({ map: 133 })
  await play(100)
  dan.line.say({ team })
  await play(100)
  allReady(bob, cat, dan)
  await play(100)
  assert.equal(room.missing, undefined)
  room.start()
  await play(2000)
  assert.deepEqual([room.state, room.match!.plan.teams], ['plays', [3, 3, 2, 3]])
  const { alliances } = game.state
  assert.deepEqual([...game.engine.bytes.subarray(alliances, alliances + 4)], [11, 11, 4, 11])

  // Two of the three are out, and nobody has won
  bob.line.say({ leave: true })
  cat.line.say({ leave: true })
  await play(3000)
  assert.deepEqual([room.result, room.living], [undefined, [2, 3]])
  dan.line.say({ leave: true })
  await play(3000)
  assert.equal(room.result, 'won')
  assert.equal(eve.heard.room!.seats[2]!.out, false)
  room.leave()
  await play(300)
  assert.equal(room.state, 'ended')

  const { next } = room.options
  // Somebody else is faster, and sits where she was
  const first = guest(next, 'dan', { fresh: true, place: { seat: 2, team: 1 } })
  await play(100)
  room.again()
  await play(200)
  // Her team is the first one again, and she the host
  assert.deepEqual([room.you, room.host, first.heard.room!.host], [0, 0, 0])
  assert.deepEqual(room.teams, [[0], [2]])
  assert.deepEqual(errors, [])
})

test('all have left in the same moment: nobody has won', { skip }, async () => {
  const { room, flow, errors, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  room.leave()
  const [bob, cat] = [guest(code), guest(code, 'cat')]
  await play(200)
  for (const { line, heard } of [bob, cat]) line.say({ ready: heard.room!.choice })
  await play(100)
  for (const { line } of [bob, cat]) line.say({ start: true })
  await play(2000)
  room.enter(code)
  await play(3000)
  assert.equal(room.watches, true)
  // He hears of it at once
  const heard: unknown[] = []
  room.on(() => heard.push(room.winners))
  for (const { line } of [bob, cat]) line.say({ leave: true })
  await play(3000)
  assert.deepEqual([room.winners, heard.at(-1)], [[], []])
  await play(15_000)
  assert.equal(room.state, 'ended')
  assert.deepEqual(errors, [])
})

test('a player reads who watches, but not of each break of a line', { skip }, async () => {
  const { room, flow, errors, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  const bob = guest(code)
  await play(200)
  bob.line.say({ ready: bob.heard.room!.choice })
  await play(100)
  room.start()
  await play(1000)
  const since = room.talk.length
  const news = () => room.talk.slice(since).map(({ text }) => text)
  const names = () => room.watchers.map(({ name }) => name)
  const dan = guest(code, 'dan')
  await play(1000)
  dan.line.close()
  await play(5000)
  const again = guest(code, 'dan')
  await play(20_000)
  assert.deepEqual([news(), names()], [['dan is watching'], ['dan']])
  again.line.close()
  await play(16_000)
  assert.deepEqual([news()[1], room.watchers], ['dan has stopped watching', []])

  // Who has left and opens the link again watches. For the server his seat stays out
  room.leave()
  await play(200)
  room.leave()
  room.enter(code)
  await play(3000)
  assert.deepEqual([room.state, room.watches, room.you, room.eyes], ['plays', true, -1, 1])
  assert.ok(room.seats[0]!.out && !room.seats[0]!.here)
  room.leave()
  await play(200)
  assert.deepEqual([room.state, room.winners], ['ended', [1]])
  assert.deepEqual(errors, [])
})

const settle = () => new Promise(done => setImmediate(done))

test('what a reload does on the way into a room', { skip }, async () => {
  const { room, flow, errors, play, again } = await page()
  const went: string[] = []
  Object.assign(location, { replace: (to: URL) => went.push(to.search) })
  await flow.title(MULTIPLAYER)
  // The server is gone. Nobody has made this room, so it must not be looked for
  net.isCut = true
  room.create()
  await play(12_000)
  assert.equal(location.search, '?match=new')
  assert.match(room.notice!, /does not answer/)
  net.isCut = false
  await play(12_000)
  assert.equal(room.state, 'waits')
  assert.equal(location.search, `?match=${codeNow()}`)
  assert.equal(codeNow().length, 12)
  const code = codeNow()
  room.leave()

  // With mods the page is loaded again, but only if that works
  Object.assign(again, { needed: true, works: false })
  room.create()
  assert.equal(room.state, 'enters')
  await settle()
  assert.deepEqual([room.state, room.link, location.search], ['none', '', ''])
  assert.match(room.notice!, /could not be loaded again/)
  again.works = true
  // Back comes before the answer
  room.enter(code)
  room.leave()
  await settle()
  assert.deepEqual(went, [])
  room.enter(code)
  room.leave()
  room.create()
  await settle()
  assert.deepEqual(went, ['?match=new'])
  room.enter(code)
  await settle()
  assert.equal(went[1], `?match=${code}`)
  assert.deepEqual(errors, [])
})

test(
  'the file of a match has what the player did, but nothing that he typed',
  { skip },
  async t => {
    // An event says when it was, and a tick can come much later
    t.mock.method(performance, 'now', own.now)
    const { game, room, flow, errors, play, give } = await page()
    await flow.title(MULTIPLAYER)
    room.create()
    await play(200)
    const code = codeNow()
    const bob = guest(code)
    await play(200)
    bob.line.say({ ready: bob.heard.room!.choice })
    room.ready(true)
    await play(100)
    const { next } = room.options
    const hear = (name: string, event = {}) =>
      listeners.get(name)?.({ timeStamp: own.now(), target: null, ...event } as Event)
    room.start()
    while (room.state !== 'plays') await play(25)
    // He was writing in the chat of the room, and its field is gone
    for (const typed of ['KeyE', 'KeyR', 'Space', 'KeyT']) {
      hear('keydown', { code: typed })
      await play(700)
    }
    // Now another window is in front
    pass(6000)
    hear('visibilitychange')
    await play(4000)
    const { match } = room
    const click = async (x: number, order = 0) => {
      hear('mousedown', { button: 0, clientX: x, clientY: 200 })
      game.point({ screen: { x: 300, y: 200 }, ground: { x: 5000, y: 6000 }, onWorld: true })
      game.mouse(MOUSE.left, true)
      await play(50)
      hear('mouseup', { button: 0, clientX: x + 1, clientY: 200 })
      if (order) give(order)
      await play(100)
    }
    await click(310, ORDER)
    await click(320)
    // A click that does nothing, and at once a key with an order of its own
    await click(330)
    hear('keydown', { code: 'KeyG' })
    give(ORDER)
    await play(100)
    // Three clicks while the page stands still. The game gets one after the other, and the second does nothing
    pass(900)
    for (const button of [0, 0, 2]) {
      hear('mousedown', { button, clientX: 350, clientY: 200 })
      hear('mouseup', { button, clientX: 350, clientY: 200 })
    }
    for (const [button, order] of [
      [MOUSE.left, ORDER],
      [MOUSE.left, 0],
      [MOUSE.right, ORDER],
    ] as const) {
      game.mouse(button, true)
      game.mouse(button, false)
      if (order) game.order(order)
      carryOut(game)
      await play(25)
    }
    hear('keydown', { code: 'KeyM' })
    // He is faster than the page, which stands still
    pass(100)
    const quick = { code: 'KeyJ', timeStamp: own.now() }
    pass(2600)
    hear('keydown', quick)
    // And he waits for it before he writes
    hear('keydown', { code: 'KeyK' })
    // The chat is open now
    Object.assign(document, { activeElement: {} })
    for (const typed of ['KeyQ', 'KeyZ', 'Enter']) hear('keydown', { code: typed })
    room.say('a secret plan')
    Object.assign(document, { activeElement: undefined })
    hear('keydown', { code: 'KeyH' })
    // In the menu no chat opens
    game.globals.level_flags_1 |= MENU_OPEN
    for (const typed of ['KeyM', 'KeyU', 'KeyV']) hear('keydown', { code: typed })
    hear('mousedown', { button: 0, clientX: 340, clientY: 200 })
    hear('mouseup', { button: 0, clientX: 340, clientY: 200 })
    game.globals.level_flags_1 &= ~MENU_OPEN
    for (const deltaY of [100, 50]) hear('wheel', { deltaY, clientX: 1, clientY: 2 })

    net.isCut = true
    await play(1000)
    give(ORDER)
    while (!match!.waits) await play(100)
    await play(4000)
    net.isCut = false
    let stood = 0
    for (; match!.waits; stood += 100) await play(100)
    await play(6000)
    // The match is over, and its file is still there
    room.leave()
    await play(200)
    await flow.title(MULTIPLAYER)
    hear('keydown', { code: 'KeyX' })
    const text = JSON.stringify(fileOf(match!, 'x'))
    const { from, presses, troubles, lost, sums } = (JSON.parse(text) as ReturnType<typeof fileOf>)
      .seen!
    const hidden = troubles.find(({ what }) => what === 'hidden')!
    assert.ok(from === 0 && hidden.turn < 40 && Math.abs(hidden.ms! - 6000) < 100)
    const [first, second, third, hotkey, left, idle, right, chat, key, menu, wheel] = presses
    assert.equal(presses.length, 11, text)
    assert.deepEqual(
      [first!.what, first!.place, first!.to, first!.ground, first!.heard, first!.onWorld],
      ['left', [310, 200], [311, 200], [5000, 6000], true, true]
    )
    assert.deepEqual([first!.orders!.length, first!.orders![0]![1]], [1, ORDER])
    assert.deepEqual([second!.heard, second!.orders], [true, undefined])
    assert.deepEqual([third!.heard, third!.orders], [true, undefined])
    assert.deepEqual([hotkey!.what, hotkey!.orders?.length], ['KeyG', 1])
    assert.deepEqual(
      [left, idle, right].map(press => [press!.what, press!.heard, press!.orders?.length]),
      [
        ['left', true, 1],
        ['left', true, undefined],
        ['right', true, 1],
      ]
    )
    assert.deepEqual([chat!.what, key!.what], ['KeyM', 'KeyH'])
    assert.deepEqual([menu!.place, menu!.onPage], [[340, 200], true])
    assert.deepEqual([wheel!.what, wheel!.way], ['wheel', 150])
    const secret = Object.values(JSON.parse(kept.get('match')!) as Record<string, string>)
    assert.ok(secret.length > 0)
    for (const one of [code, next, ...secret, 'secret plan', ...'ERTJKQZUVX'])
      assert.ok(!text.includes(one.length > 1 ? one : `Key${one}`), one)

    // The page finds out after three to five seconds, but the line is gone from the first moment on
    const [waits, line] = ['waits', 'line'].map(name => troubles.find(({ what }) => what === name))
    assert.ok(Math.abs(waits!.ms! - 4000 - stood) <= 200, `${waits!.ms} ${stood}`)
    assert.ok(line!.at < waits!.at && line!.ms! > waits!.ms!, `${line!.ms}`)
    assert.deepEqual(
      lost.map(({ sent, packet }) => [sent, packet[12]]),
      [[true, ORDER]]
    )
    assert.ok(sums.length >= 2)
    assert.deepEqual(errors, [])
  }
)
