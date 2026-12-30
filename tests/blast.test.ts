// The "Blast Trick": who casts just before a Blast throws his Shaman saves her from the hard landing. With improved
// gameplay the same clicks do that as in the original, no more and no fewer, also in a match and at a higher speed.
// Needs the built engine and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { holdsCast } from '../app/controls/at-once.ts'
import { Recorder } from '../app/developer/record.ts'
import { checksum, Playback, setUp } from '../app/developer/recording.ts'
import { readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import { IMPROVED, isMenuOpen } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'
import { booted, files, skip } from './match-play.ts'

const BLAST = 2
/** What the Shaman of the player calls when she casts. */
const OWN_CAST = 0x76
/** A map for a match. */
const MAP = 80
/** Orders: cast, choose somebody, and send him to a cell. */
const [CAST, CHOOSE, SEND, WALK] = [0x51, 0x7b, 0x57, 3]
/** The order of a click on the land with nobody selected: a box around people. */
const BOX = 0x6d
/** Bit of `flags4`: a hit has thrown her. Only the hard landing takes so much life at once. */
const [FLIES, HARD] = [0x400, 400]
/** Bit of `session_flags`: computer players rest. */
const NO_SCRIPTS = 0x800000
/** The Shaman of the player walks from this turn on, the other one casts in this one, and all is over after so many. */
const [WALKS, CASTS, LASTS] = [60, 70, 115]
/** Ticks in a turn, and milliseconds of a tick. */
const [TICKS, TICK] = [3, 1000 / 12 / 3]

/** The button comes up so many turns before the push or after it, first never. */
const CLICKS = [undefined, -3, -2, -1, 0, 1]
/** So many turns a match goes on without news. */
const AHEAD = 20
/** The turn in which the cast counts, from the push, and how she lands. */
const AS_ORIGINAL = ['none, hard', '-2, hard', '-1, hard', '0, soft', '1, soft', 'none, hard']
/** Far from a push every cast counts one turn earlier. */
const AS_IMPROVED = AS_ORIGINAL.with(1, '-3, hard').with(2, '-2, hard')

const cellOf = (x: number, y: number) => ((x >> 8) & 0xfe) | (y & 0xfe00)

/** What a mission and a match do in their own way. */
interface Course {
  /** The turn that is played, or gets the orders that come now. */
  turnNow(): number
  /** It is no guess of a match. */
  isReal(): boolean
  tick(turn: boolean, controls: () => void): void
}

/** Both Shamans stand near each other. The one of the player walks away and gets a Blast. */
function duel(game: Game, { turnNow, isReal }: Course) {
  const { engine } = game
  const seen = {
    push: 0,
    orders: [] as { command: number; turn: number }[],
    hard: false,
    menu: false,
  }
  const shaman = (seat: number) => game.view('person', game.tribe(seat).shaman)
  const give = (seat: number, command: number, first: number, second: number) =>
    engine.borrow(16, at => {
      engine.bytes.fill(0, at, at + 16)
      engine.data.setUint32(at + 4, first, true)
      engine.data.setUint32(at + 8, second, true)
      engine.bytes[at + 12] = command
      engine.call('process_tribe_cmd', game.tribe(seat).address, at)
    })
  const mod = game.mod()
  let life = 0
  mod.hook('main_loop_inner', {
    before() {
      const [me, foe] = [shaman(0), shaman(1)]
      if (turnNow() === WALKS) {
        const [x, y] = [me.x + 1500, me.y]
        engine.borrow(8, at => {
          ;[x, y, engine.call('calc_point_height', x, y)].forEach((value, i) =>
            engine.data.setUint16(at + 2 * i, value, true)
          )
          engine.call('move_object', foe.address, at)
        })
        for (const seat of [0, 1]) {
          engine.call('enable_spell', BLAST, seat)
          engine.call('set_spell_stock', seat, BLAST, 2)
        }
        give(0, CHOOSE, 0, me.id)
        give(0, SEND, WALK, cellOf(me.x - 2000, me.y + 2000))
      }
      if (turnNow() === CASTS)
        give(1, CAST, (BLAST << 27) | (me.id << 16) | cellOf(foe.x, foe.y), me.x | (me.y << 16))
    },
    after() {
      if (!isReal()) return
      const { flags4, life: now } = shaman(0)
      if (flags4 & FLIES) seen.push ||= turnNow()
      seen.hard ||= life - now > HARD
      life = now
    },
  })
  mod.hook('process_tribe_cmd', {
    before({ args: [tribe, order] }) {
      const command = engine.bytes[order! + 12]!
      if (tribe === game.tribe(0).address && turnNow() > WALKS && command && isReal())
        seen.orders.push({ command, turn: turnNow() })
    },
  })
  return seen
}

/** In the last duel: ticks from the click until she calls out, and how long the button shows a shot less early. */
let calls: number[] = []
let early = 0

/** The whole duel with one click, in the last tick but one before the turn `at`. `then` comes right behind it. */
function play(game: Game, course: Course, at?: number, then = (_page: Page) => {}) {
  const seen = duel(game, course)
  const { x, y } = game.view('person', game.player.shaman)
  const { page, controls } = connect(game, () => ({ ground: { x, y } }))
  page.fire('pointermove', { clientX: 300, clientY: 200 })
  // The first tick has turn 1
  const press = (at! - 1) * TICKS - 2
  let i = 0
  ;[calls, early] = [[], 0]
  game.events.on('play_sound', (_, sound) => sound === OWN_CAST && calls.push(i - press - 1))
  for (; i <= LASTS * TICKS; i++) {
    if (i === press) page.fire('mousedown', { button: 0 })
    if (i === press + 1) {
      page.fire('mouseup', { button: 0 })
      then(page)
    }
    controls.hear?.()
    controls.move(0.025)
    controls.aim()
    course.tick(i % TICKS === 0, () => {
      const { engine } = game
      if (i === press) engine.call('click_spell_button', engine.call('spell_button', BLAST))
      controls.deliver()
    })
    // What waits behind a cast needs no tick before its time
    assert.ok(!holdsCast(game) || !controls.hurries)
    if (game.waitingCast) early++
  }
  seen.menu = isMenuOpen(game)
  return seen
}
type Page = ReturnType<typeof connect>['page']

/** On one computer. `step`: a tick of the game. */
function inMission(
  game: Game,
  step: Course['tick'] = (turn, controls) => game.tick({ turn, controls })
): Course {
  let i = -1
  return {
    turnNow: () => Math.ceil(i / TICKS) + 1,
    isReal: () => true,
    tick(turn, controls) {
      i++
      step(turn, controls)
    },
  }
}

const mission = skip ? undefined : (await begin()).engine.bytes.slice()
function begun(improved: boolean): Game {
  const game = new Game(readProgram())
  game.restore([{ address: 0, content: mission! }])
  game.globals.session_flags |= NO_SCRIPTS
  if (improved) game.globals.session_flags_2 |= IMPROVED
  return game
}

/**
 * On the page of a match, with a server that closes a turn every 83 ms. `wait`: milliseconds to the server, and back.
 * `downFrom`: the line is down for 2.5 seconds when so many turns are closed.
 */
async function matches(wait: number) {
  const { engine } = await booted(MAP)
  const lines: { at: number; tell(): void }[] = []
  let [now, closed] = [0, 0]
  const later = (tell: () => void) => lines.push({ at: now + wait, tell })
  return (at?: number, then?: (page: Page) => void, downFrom?: number) => {
    let down = downFrom === undefined ? 0 : 2500
    const game = new Game(readProgram(), { readFile: files.read })
    game.restore([{ address: 0, content: engine.bytes }])
    lines.length = now = closed = 0
    /** The server tells the number of closed turns, and an order with its turn and seat. */
    const say = (turn = 0, order?: Uint8Array) => {
      const news = new Uint8Array(order ? 24 : 4)
      const view = new DataView(news.buffer)
      view.setUint32(0, closed, true)
      if (order) {
        view.setUint32(4, turn, true)
        news.set(order, 9)
      }
      later(() => match.hear(news))
    }
    const match = new Match(
      game,
      { map: MAP, seat: 0, empty: [2, 3] },
      {
        now: () => now,
        send(bytes) {
          const order = bytes.slice()
          // The others are sums
          if (order.length !== 15) return
          later(() =>
            say(Math.max(closed + 1, new DataView(order.buffer).getUint32(0, true)), order)
          )
        },
      }
    )
    match.measured(2 * wait)
    const seen = play(
      game,
      {
        turnNow: () => match['turnNow'],
        isReal: () => match['plays'] === 'certain',
        tick(turn, controls) {
          now += TICK
          // It waits until an order for the turn on the screen can have come
          if (closed === downFrom && down > 0) down -= TICK
          else if (now > (closed + 1) * TICK * TICKS + wait + 50) {
            closed++
            say()
          }
          for (; lines[0] && lines[0].at <= now; lines.shift()) lines[0].tell()
          game.tick({ turn, controls })
        },
      },
      at,
      then
    )
    match.end()
    return seen
  }
}

/** For each of `CLICKS`. */
function table(duelWith: (at?: number) => ReturnType<typeof duel>): string[] {
  const { push } = duelWith()
  assert.ok(push > CASTS + 5)
  return CLICKS.map(click => {
    const seen = duelWith(click === undefined ? click : push + click)
    // Her own Blast must not have pushed her
    assert.equal(seen.push, push)
    const casts = seen.orders.map(({ turn }) => turn - push).join(' and ') || 'none'
    return `${casts}, ${seen.hard ? 'hard' : 'soft'}`
  })
}

/** In a mission. `extra`: so many more turns are played in the time of one, once the Blast is on its way. */
const missions =
  (improved: boolean, extra = 0) =>
  (at?: number) => {
    const game = begun(improved)
    const course = inMission(game, (turn, controls) => {
      if (course.turnNow() > CASTS) game.globals.extra_turns = extra
      game.tick({ turn, controls })
    })
    return play(game, course, at)
  }

test('the same clicks save a thrown Shaman as in the original', { skip }, () => {
  assert.deepEqual(table(missions(false)), AS_ORIGINAL)
  assert.deepEqual(table(missions(true)), AS_IMPROVED)
})

test('the same at a higher game speed', { skip }, () => {
  for (const extra of [1, 2]) {
    const [original, improved] = [missions(false, extra), missions(true, extra)]
    const { push } = original()
    const clicks = [push - 1, push]
    const landings = clicks.map(at => original(at))
    assert.ok(landings.some(({ hard }) => !hard))
    assert.deepEqual(
      clicks.map(at => improved(at)),
      landings
    )
  }
})

for (const ping of [30, 150, 250])
  test(`the same in a match with a ping of ${ping}`, { skip }, async () => {
    assert.deepEqual(table(await matches(ping / 2)), AS_IMPROVED)
  })

test('her voice comes with the click in a match, and once', { skip }, async () => {
  const game = begun(true)
  const { push } = play(game, inMission(game))
  // In a mission with the turn of the cast, as in the original
  missions(true)(push)
  assert.deepEqual([calls, early], [[2], 0])
  for (const ping of [30, 250]) {
    const duelWith = await matches(ping / 2)
    duelWith(duelWith().push)
    assert.deepEqual([calls, early], [[0], 2])
  }
})

const escape = (page: Page) => {
  page.fire('keydown', { code: 'Escape', key: 'Escape' })
  page.fire('keyup', { code: 'Escape', key: 'Escape' })
}
test(
  'a cast that waits lets the keys through when the line of a match is down',
  { skip },
  async () => {
    const duelWith = await matches(50)
    const { push } = duelWith()
    // The picture stands still one turn before the push
    const { orders, menu } = duelWith(push, escape, push - 1 - AHEAD)
    assert.ok(menu)
    assert.deepEqual(orders, [{ command: CAST, turn: push }])
  }
)

test('what follows a cast stays behind it, and a recording holds both', { skip }, () => {
  const game = begun(true)
  const { push } = play(game, inMission(game))
  const [played, again] = [begun(true), begun(true)]
  const recorder = new Recorder(played, false)
  recorder.start()
  // He casts, and clicks on the land in the same moment
  const seen = play(played, inMission(played), push - 1, page => {
    page.fire('mousedown', { button: 0 })
    page.fire('mouseup', { button: 0 })
  })
  assert.deepEqual(seen.orders, [
    { command: CAST, turn: push },
    { command: BOX, turn: push },
  ])

  const recording = recorder.result!
  setUp(again, recording)
  const playback = new Playback(again, recording)
  const course = inMission(again, () => void playback.step())
  const repeated = duel(again, course)
  while (!playback.over) course.tick(false, () => {})
  assert.deepEqual(repeated, seen)
  assert.equal(checksum(again), checksum(played))
})
