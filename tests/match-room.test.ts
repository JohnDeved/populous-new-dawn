/**
 * The room of a page, with the real server, the real game and the flow of the page: from the menu into a match,
 * out of it, and into the next one. Needs the built engine and the packs.
 */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { carryOut } from '../app/controls/at-once.ts'
import { createFlow } from '../app/flow.ts'
import { type Line, openLine, type Told } from '../app/match/line.ts'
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
afterEach(() => lines.splice(0).forEach(line => line.close()))

/** The page of Ann, who has the real game. `isOld`: the server is one that does not know of watching yet. */
async function page(isOld = false) {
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
  const room = createRoom({
    game,
    files,
    settings: createSettings(),
    sound: { play: cue => void played.push(cue), draw() {} } as Partial<Sound> as Sound,
    line(where, tells) {
      const told = ({ watchers, ...rest }: Told) =>
        tells.told((isOld ? rest : { ...rest, watchers }) as Told)
      const line = openLine(where, { ...tells, told }, own)
      lines.push(line)
      return line
    },
    now: own.now,
    play: setUp => void flow.change(async () => (await flow.boot(), await setUp())),
    menu: () => void flow.title(MULTIPLAYER),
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
    while (flow.loads || (room.state === 'waits' && !room.loaded))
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
  return { game, room, flow, errors, maps, play, give, played }
}
/** Bob has only a line, and a browser of his own. Without that he is Ann in another tab. */
function guest(code: string, browser = 'bob', fresh = false) {
  const ann = kept.get('match')!
  kept.set('match', kept.get(browser) ?? '{}')
  const heard = { room: undefined as Told | undefined, orders: 0 }
  const line = openLine(
    { code, name: browser, fresh, have: () => 0 },
    {
      told: room => void (heard.room = room),
      bytes: ({ length }) => void (heard.orders += (length - 4) / 20),
      chat() {},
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
  const { game, room, flow, errors, maps, play, give, played } = await page()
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
  assert.match(room.missing!, /Nobody/)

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
  room.ready(true)
  await play(100)
  assert.equal(room.missing, undefined)

  // The first turns come before the files
  const { promise, resolve } = Promise.withResolvers<void>()
  maps.load = promise
  room.start()
  pass(1000)
  assert.equal(room.state, 'loads')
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

  // Nothing comes any more, though the line itself does not know it yet
  net.isCut = true
  await play(2000)
  assert.ok(lines[0]!.open)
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

  // The third one on a map for two
  room.leave()
  await play(200)
  guest(code, 'cat')
  bob.line.say({ options: { map: 80, teams: [1, 1, 1, 1], seed: 1, next: 'abcdefghjkmn' } })
  await play(200)
  room.enter(code)
  await play(200)
  assert.deepEqual([room.state, room.you], ['waits', 2])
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
  assert.deepEqual([room.state, room.link], ['none', ''])
  assert.match(room.notice!, /needs two sides/)
  assert.deepEqual(errors, [])
})

test('the end of a match, and a line that is gone', { skip }, async () => {
  const { game, room, flow, errors, play } = await page(true)
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  const bob = guest(code)
  await play(200)
  bob.line.say({ ready: bob.heard.room!.choice })
  room.ready(true)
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
  room.choose({ map: 133 })
  await play(200)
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
  assert.deepEqual([room.watches, room.you, room.match!.plan.seat], [true, -1, -1])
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
  assert.deepEqual(back.heard.room!.watchers, [])
  room.again()
  await play(3000)
  assert.deepEqual([room.state, codeNow()], ['plays', code])
  assert.equal(back.heard.room!.watchers.length, 1)

  const last = guest(code)
  await play(200)
  last.line.say({ leave: true })
  await play(3000)
  assert.deepEqual([room.winners, room.result, room.eyes], [[2], undefined, 2])
  assert.equal(news().at(-1), 'bob has left the game')
  assert.equal(room.state, 'plays')
  await play(15_000)
  assert.deepEqual([room.state, room.you, game.globals.menu], ['ended', -1, MULTIPLAYER])
  assert.ok(!back.heard.room!.seats[2]!.out)
  // The first in the next room is its host, so that is a player
  assert.match(room.missing!, /players go first/)
  room.again()
  assert.equal(codeNow(), code)
  back.line.say({ chat: 'Play again!' })
  await play(100)
  // He has only said it
  assert.match(room.missing!, /players go first/)
  back.line.close()
  await play(100)
  assert.equal(room.missing, undefined)
  const { options } = room
  const host = guest(next, 'cat', true)
  await play(100)
  host.line.say({ options: { ...options, next: 'abcdefghjkmn' } })
  host.line.say({ seat: 2 })
  await play(100)
  // Another one who has watched has seat 0, and takes seat 3 in the moment in which Ann wants it
  const eve = guest(next, 'eve', true)
  await play(100)
  room.again()
  pass(15)
  eve.line.say({ seat: 3 })
  await play(300)
  assert.deepEqual([codeNow(), room.state, room.watches, room.you], [next, 'waits', false, 0])
  // The seat of bob stays free
  assert.equal(room.seats[1], null)
  assert.equal(room.host, 2)
  assert.deepEqual(errors, [])
})

test('who has watched a match on a full map does not get into the next one', { skip }, async () => {
  const { room, flow, errors, play } = await page()
  await flow.title(MULTIPLAYER)
  room.create()
  await play(200)
  const code = codeNow()
  room.leave()
  const [bob, cat] = [guest(code), guest(code, 'cat')]
  await play(200)
  assert.equal((bob.heard.room!.options as { map: number }).map, 80)
  for (const { line, heard } of [bob, cat]) line.say({ ready: heard.room!.choice })
  await play(100)
  for (const { line } of [bob, cat]) line.say({ start: true })
  await play(2000)
  room.enter(code)
  await play(3000)
  assert.equal(room.watches, true)
  // All leave in the same moment, so nobody has won, and he hears of it at once
  const heard: unknown[] = []
  room.on(() => heard.push(room.winners))
  for (const { line } of [bob, cat]) line.say({ leave: true })
  await play(3000)
  assert.deepEqual([room.winners, heard.at(-1)], [[], []])
  await play(15_000)
  for (const { line } of [bob, cat]) line.close()
  await play(100)
  assert.match(room.missing!, /no free place/)
  room.again()
  await play(100)
  assert.deepEqual([room.state, codeNow()], ['ended', code])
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
  room.ready(true)
  await play(100)
  room.start()
  await play(1000)
  const since = room.talk.length
  const news = () => room.talk.slice(since).map(({ text }) => text)
  const dan = guest(code, 'dan')
  await play(1000)
  dan.line.close()
  await play(5000)
  const again = guest(code, 'dan')
  await play(20_000)
  assert.deepEqual([news(), room.watchers], [['dan is watching'], ['dan']])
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
