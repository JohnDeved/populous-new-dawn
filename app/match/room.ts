/**
 * The room that the player is in, and the match that runs in it. The line knows nothing of the game, and the
 * match nothing of a line: they meet only here.
 */
import type { Game } from '../../bridge/game.ts'
import { GAP, Match } from '../../bridge/match.ts'
import { MAIN_MENU, MENUS, MULTIPLAYER, RUNS } from '../../bridge/situation.ts'
import { call } from '../front.ts'
import type {
  Drawn,
  Files,
  NetworkMap,
  Room,
  RoomOptions,
  Settings,
  Sound,
  Talk,
} from '../parts.ts'
import { addressOf, goTo } from './address.ts'
import { type Line, type LineTells, newCode, openLine, type Refused, type Told } from './line.ts'
import { drawMap, listMaps } from './maps.ts'
import { ALONE, codeOf, faultOf, missingOf, optionsOf, planOf, sidesOf } from './plan.ts'

/** Name of the setting with the name of the player, and how many letters the engine has room for. */
const [NAME, LETTERS] = ['player name', 15]
/** The last lines of the chat. */
const LINES = 50
/** Bit of `session_flags`: the player leaves the statistics after a match. */
const LEAVES = 0x20
/** Cues: somebody has won, a new message. */
const [BEGINS, COMES] = [0x30, 0xe3]
/** So long without a tick, in milliseconds, and the page is hidden or loads. Then the match works by itself. */
const [STANDS, WORK] = [100, 20]
/** Milliseconds of work in a picture while somebody who watches catches up. He has nothing else to look at. */
const WORK_WATCHING = 40
/** Nobody has looked for so long, or it was decided so long ago. Then the server need not wait for this page. */
const [FORGOTTEN, DECIDED] = [10 * 60_000, 3 * 60_000]
/** So long somebody who watches looks on after the end. And the line of one can be gone before it is news. */
const [LOOKS_ON, BREAKS] = [15_000, 15_000]
/** So long a line may be gone before the player hears of it, and until a file is wanted once more. */
const [SHORT, AGAIN] = [1500, 5000]

const LOST = 'Connection lost. Trying again...'
const BEHIND = 'Catching up...'
const ALONE_HERE = 'No player is here. Waiting for them...'
const AWAY = 'You were away for too long.'
/** Who has left, or was away before the page was loaded. */
const OUT = 'You are out of this game.'
const OTHER =
  'Not all have the same version of the game. Load the page again, all of you, and create a new game.'
/** What a player says as he goes to the next room. */
const ONCE_MORE = 'Play again!'
/** Why somebody who has watched a match does not get into the next room. */
const [NOT_YET, NO_PLACE] = [
  'The players go first. Wait until they are in the next game.',
  'The next game has no free place. Ask a player for its link, and watch it once it has begun.',
]
const UNEVEN = 'This match cannot begin. It needs two sides, and a place for each player.'
const [NO_FILE, NO_LINE] = [
  'A file of this map is missing. Load the page again.',
  'The map does not come. Trying again...',
]
const SILENT = 'The match server does not answer. Look at your connection, or try again later.'
const NO_RELOAD =
  'The page could not be loaded again without your mods. Look at your connection, or try again later.'
/** The free day of the server begins at midnight UTC. */
const opens = () =>
  new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
const LIMIT = `The match server has reached its limit for today. Matches work again from ${opens()} on.`
/** A browser does not say why a line was not made. */
const NO_ANSWER = `The match server does not answer. Trying again... If your connection is good, the server may be at its limit for today. Then matches work again from ${opens()} on.`
const WORDS: Record<Refused | 'silent', string> = {
  version: OTHER,
  over: 'This game is over.',
  full: 'This game is full. Four can play, and eight others can watch once it has begun.',
  again: 'This game is open in another tab.',
  kicked: 'The host has taken you out of the game.',
  gone: 'This game does not exist any more.',
  limit: LIMIT,
  id: SILENT,
  flood: SILENT,
  silent: SILENT,
}
/** Another try would end the same way. */
const NEVER = new Set<string>(['over', 'kicked', 'gone', 'limit'])
const NOTHING: RoomOptions = { map: 0, teams: ALONE, seed: 0, next: '' }

interface Needs {
  game: Game
  files: Files
  settings: Settings
  sound: Sound
  /** Another one for tests. */
  line?: typeof openLine
  now?(): number
  /** `setUp` puts something else into memory, in place of what is on, see `Flow.change`. */
  play(setUp: () => Promise<void>): void
  /** The menu Multiplayer, in place of what is on. */
  menu(): void
  /** Lets the mods rest. False: only a page that is loaded again has none. */
  rest(): boolean
  /** Fails if the page could not be loaded now. */
  reach(): Promise<void>
}

export interface MatchRoom extends Room {
  readonly match: Match | undefined
  /** Something else takes the place of the match. */
  stop(): void
}

export function createRoom(needs: Needs): MatchRoom {
  const { game, files, settings, sound, play, menu, rest, reach, line: open = openLine } = needs
  const { now = () => performance.now() } = needs
  const { globals } = game
  const listeners = new Set<() => void>()
  let state: Room['state'] = 'none'
  let code = ''
  /** The page loads this address as soon as that is sure to work. */
  let loads: URL | undefined
  let line: Line | undefined
  let told: Told | undefined
  let options = NOTHING
  /** Those are the choice of the host here, and the server has not told them yet. */
  let isOwn = false
  let talk: readonly Talk[] = []
  let maps: readonly NetworkMap[] | undefined
  /** The last map whose files were wanted, and whose are here. */
  let [wants, has] = [0, 0]
  /** The map whose files did not come, and what the player reads then. */
  let fails: { map: number; words: string } | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  /** The last one that was drawn. */
  let picture: { map: number; drawn: Drawn | undefined } | undefined
  let trip: number | undefined
  let match: Match | undefined
  /** What the server has said of a match before that was there. */
  let early: Uint8Array[] = []
  /** We start the match now, so nobody leaves it. */
  let starts = false
  let result: Match['result']
  /** This page has no part in the match, and only watches it. */
  let watches = false
  let winners: Match['winners']
  /** The tribe that he watches, as the page shows it. */
  let eyes: number | undefined
  /** Who else watches, as the player has read it, and since when the line of one is gone. */
  let watchers: { name: string; gone?: number }[] = []
  /** When it was decided for all, when the last tick was, and since when the line is gone. */
  let [decided, ticked] = [0, 0]
  /** An error has stopped the match. The player hears of it from the page. */
  let isBroken = false
  let lost: number | undefined
  let notice: string | undefined
  /** Stands until the next room. */
  let reason: string | undefined
  /** The way out of the match leads to the main menu, but the room is in the menu Multiplayer. */
  let returns = false
  /** The seats of players who have said that they go to the next room. */
  let going: number[] = []
  /** For the room of the next match: the seats that he may take, and the options of the one before. */
  let before: { places: readonly number[]; options: RoomOptions } | undefined

  // Taken away at once, or the name would be in every report
  settings.add({ name: NAME, page: 'Game', label: '', standard: '', set() {} })()

  /** Everybody hears that something is different. */
  function change() {
    notice = noticeOf()
    for (const one of listeners) one()
  }
  function noticeOf() {
    if (reason) return reason
    // Then nothing comes any more, and nothing is wrong
    if (winners) return undefined
    if (lost !== undefined && now() - lost > SHORT) return state === 'enters' ? NO_ANSWER : LOST
    if (match?.waits)
      return watches && line?.open && !told!.seats.some(one => one?.here) ? ALONE_HERE : LOST
    if (state === 'waits' && fails?.map === options.map) return fails.words
    if (!match || match.behind <= GAP) return undefined
    return watches ? `${BEHIND} ${Math.floor(100 * match.progress)}%` : BEHIND
  }
  /** The places that were free in this match. */
  const freePlaces = () => {
    const count = mapOf()?.players ?? 0
    return told!.seats.flatMap((one, seat) => (one || seat >= count ? [] : [seat]))
  }
  /**
   * For somebody who had no seat. Who comes into a room first is its host, and the first four get the seats. So
   * the players go first: one of them if there are places for all who watch, or else all.
   */
  function missingForNext() {
    if (!watches || !winners || told!.you >= 0) return undefined
    const { seats, watchers: names = [] } = told!
    const count = freePlaces().length
    if (!count) return NO_PLACE
    const allGone = !line?.open || !seats.some(one => one?.here)
    const goesOn = going.some(seat => !seats[seat]?.here)
    return allGone || (goesOn && names.length <= count) ? undefined : NOT_YET
  }
  const allMaps = () => (maps ??= listMaps(game))
  const mapOf = () => allMaps().find(({ map }) => map === options.map)
  const isOn = () => state === 'loads' || state === 'plays'

  function tell(text: string, from?: number) {
    talk = [...talk, { text, at: now(), ...(from !== undefined && { from }) }].slice(-LINES)
  }
  /** For somebody who looks elsewhere. */
  function wake(words: string, cue: number) {
    if (!call(words)) return
    sound.play(cue)
    // Without pictures nobody hands it to the browser
    sound.draw()
  }

  /** `place`: where a reload leads to until the server has said that there is this room. */
  function enter(next: string, fresh = false, place = next) {
    line?.close()
    ;[line, told, options, result, trip, lost, reason] = [
      undefined,
      undefined,
      NOTHING,
      undefined,
      undefined,
      undefined,
      undefined,
    ]
    isOwn = watches = false
    going = []
    winners = undefined
    state = 'enters'
    if (!rest()) return loadAgain(addressOf(place))
    code = next
    goTo(place)
    const name = settings.get(NAME) ?? ''
    line = open({ code, name, fresh, have: () => match?.closed ?? 0 }, tells)
    change()
  }

  function loadAgain(to: URL) {
    code = ''
    loads = to
    reach().then(
      () => loads === to && location.replace(to),
      () => loads === to && refuse(NO_RELOAD)
    )
    change()
  }

  /** A short break of a line is no news. */
  function countWatchers(names: readonly string[]) {
    const more = [...names]
    for (const one of watchers) {
      const at = more.indexOf(one.name)
      if (at < 0) one.gone ??= now()
      else {
        more.splice(at, 1)
        delete one.gone
      }
    }
    for (const name of more) {
      watchers.push({ name })
      tell(`${name} is watching`)
    }
  }
  function forgetWatchers() {
    const left = watchers.filter(({ gone }) => gone !== undefined && now() - gone > BREAKS)
    if (!left.length) return
    watchers = watchers.filter(one => !left.includes(one))
    // At the end everybody goes
    if (!decided) for (const { name } of left) tell(`${name} has stopped watching`)
    change()
  }

  /** What is new about the others. A server that is older than the page does not name those who watch. */
  function compare(old: Told | undefined, { seats, playing, you, watchers: names = [] }: Told) {
    // Who comes finds them there
    if (!old) watchers = names.map(name => ({ name }))
    if (!old || old.playing !== playing) return
    if (playing) {
      if (state !== 'ended') countWatchers(names)
      for (const [seat, one] of seats.entries()) {
        const last = old.seats[seat]
        if (!one || !last || last.out || seat === you) continue
        // Once it is decided, everybody leaves
        if (one.out && (decided || state === 'ended')) continue
        if (one.out) tell(`${one.name} has left the game`)
        // That he is away stands over the match until then
        else if (one.here && !last.here) tell(`${one.name} is back`)
      }
      return
    }
    const [was, is] = [namesOf(old.seats), namesOf(seats)]
    // As many as before: somebody has another name or another seat
    if (is.length === was.length) return
    const [more, less] = is.length > was.length ? [is, was] : [was, is]
    for (const name of less) if (more.includes(name)) more.splice(more.indexOf(name), 1)
    for (const name of more) tell(`${name} ${more === is ? 'joined' : 'left'}`)
    if (more === is) wake(`${more[0]} joined`, COMES)
  }

  const tells: LineTells = {
    told(room) {
      if (!told) goTo(code)
      compare(told, room)
      told = room
      lost = undefined
      const me = room.seats[room.you]
      const found = optionsOf(room.options, allMaps())
      // Another choice could come before the answer to the last one, and must not begin from an old state.
      // The server takes none once the match has begun
      if (room.playing || room.you !== room.host || isSame(found, options)) isOwn = false
      if (found) options = isOwn ? options : found
      // A room begins without
      else if (Object.keys(room.options ?? {}).length || room.playing) return refuse(OTHER)
      else if (room.you === room.host && !isOwn)
        choose({ seed: Math.floor(Math.random() * 2 ** 31), next: newCode() })
      load()
      const place = before?.places.find(seat => !room.seats[seat])
      if (room.playing || place === undefined || before!.places.includes(room.you))
        before = undefined
      // Again if another one was faster
      else line!.say({ seat: place })
      if (!room.playing) state = 'waits'
      else if (state === 'ended') {
        // The line was gone when he left
        if (me && !me.out) line!.say({ leave: true })
      } else if (isOn()) {
        if (me?.out && !watches) return finish(AWAY)
      } else {
        if (me?.out && isEmpty(room)) return finish(OUT)
        watches = !me || me.out
        begin()
      }
      change()
    },
    chat(from, text) {
      if (text === ONCE_MORE) going.push(from)
      tell(text, from)
      change()
    },
    bytes(message) {
      if (state === 'loads' && !match) return void early.push(message)
      if (!match) return
      match.hear(message)
      const stands = now() - ticked
      if (stands > FORGOTTEN) finish(AWAY)
      else if (stands > STANDS) work()
    },
    differs: () => match?.again(),
    trip(last, usual) {
      match?.measured(last)
      const isNew = Math.round(usual) !== trip
      trip = Math.round(usual)
      if (isNew) change()
    },
    broken() {
      lost ??= now()
      isOwn = false
      // The next line tells everything once more
      early = []
      match?.reconnected()
    },
    over(why) {
      line = undefined
      // There is no way in later either
      if (NEVER.has(why)) goTo((code = ''))
      refuse(WORDS[why])
    },
  }

  /** There is no way into this room, or no way back. */
  function refuse(words: string) {
    const goes = isOn()
    line?.say({ leave: true })
    line?.close()
    line = undefined
    reason = words
    // The page after a match is of use without a line
    if (state !== 'ended') [state, told] = ['none', undefined]
    change()
    if (goes) menu()
  }

  function choose(given: Partial<RoomOptions>) {
    const [first] = allMaps()
    const old = options.map ? options : { ...NOTHING, map: first!.map, ...before?.options }
    const next = { ...old, ...given }
    const playersOf = (number: number) => allMaps().find(({ map }) => map === number)?.players
    // The teams are for the seats of a map
    if (!given.teams && playersOf(next.map) !== playersOf(old.map)) next.teams = ALONE
    if (!line?.open) return
    options = next
    isOwn = true
    line.say({ options })
    load()
    change()
  }

  /** The files of the map come while the players still talk, so nobody waits for them later. */
  function load() {
    const { map } = options
    if (!map || wants === map) return
    clearTimeout(retry)
    wants = map
    files.load(`mission ${map}`).then(
      () => {
        // Meanwhile it can be another one
        if (wants !== map) return
        has = map
        fails = undefined
        change()
      },
      (error: { missing?: boolean }) => {
        if (wants !== map) return
        fails = { map, words: error.missing ? NO_FILE : NO_LINE }
        // Until then nothing asks for it
        retry = setTimeout(() => {
          wants = 0
          load()
        }, AGAIN)
        change()
      }
    )
  }

  function begin() {
    // The page of the host can start anything, and a line can go in the last moment. All pages see the same
    if (faultOf(told!.seats, options, mapOf()!)) {
      goTo((code = ''))
      return refuse(UNEVEN)
    }
    state = 'loads'
    early = []
    if (!watches) wake('Your match begins', BEGINS)
    const you = watches ? -1 : told!.you
    const plan = planOf({ ...told!, you }, options, mapOf()!.players)
    ;[isBroken, decided] = [false, 0]
    starts = true
    play(async () => {
      await files.load(`mission ${plan.map}`)
      // He has left meanwhile, or was away for too long
      if (state !== 'loads') return
      ticked = now()
      match = new Match(game, plan, {
        now,
        send: bytes => line?.send(bytes),
        ended(end) {
          result = end
          change()
        },
        over(seats) {
          winners = seats
          change()
        },
        out(seat) {
          const player = told?.seats[seat]
          if (!player || player.out || seat === plan.seat) return
          // Old news for somebody who has just come
          if (watches && match!.behind > GAP) return
          tell(`${player.name} is beaten`)
          change()
        },
      })
      globals.session_flags &= ~LEAVES
      if (trip !== undefined) match.measured(trip)
      for (const message of early.splice(0)) match.hear(message)
    })
    starts = false
  }

  /** The match goes on to another player by itself when one is out. */
  function look() {
    if (!watches || eyes === match?.eyes) return
    eyes = match?.eyes
    change()
  }

  /** While nothing else drives the match. */
  function work() {
    if (isBroken) return
    try {
      match!.work(watches ? WORK_WATCHING : WORK)
    } catch (error) {
      isBroken = true
      game.complain(error, 'match')
    }
  }

  /** Nobody is left to fight. Who is beaten before that may watch the others. */
  function isDecided({ result: end, behind }: Match): boolean {
    // Once all have left no turn comes any more, also not that in which the last one leaves
    if (watches) return winners !== undefined || (isEmpty(told!) && !behind)
    return end !== undefined && sidesOf(living(), options.teams) < 2
  }
  const living = () =>
    (told?.seats ?? NOBODY).flatMap((one, seat) => (one && !match?.out[seat] ? [seat] : []))

  /** The page has left the match. The line stays for the chat, but not if the others are still playing. */
  function part() {
    line?.say({ leave: true })
    if (!watches || decided) return
    line?.close()
    line = undefined
  }

  /** The match is over for this page. */
  function finish(words?: string) {
    const goes = isOn()
    state = 'ended'
    reason = words
    part()
    change()
    if (goes) menu()
  }

  addEventListener('beforeunload', event => {
    // The keys for groups are beside Ctrl+W. Without ticks there is nothing to lose
    if (state === 'plays' && !result && !watches && now() - ticked < 1000) event.preventDefault()
  })

  return {
    get state() {
      return state
    },
    get seats() {
      return told?.seats ?? NOBODY
    },
    get you() {
      return watches ? -1 : (told?.you ?? -1)
    },
    get host() {
      return told?.host ?? -1
    },
    get options() {
      return options
    },
    get maps() {
      return allMaps()
    },
    get link() {
      return code && `${location.origin}${location.pathname}?match=${code}`
    },
    get talk() {
      return talk
    },
    get notice() {
      return notice
    },
    get trip() {
      return trip
    },
    get loaded() {
      return has !== 0 && has === options.map
    },
    get result() {
      return result
    },
    get watches() {
      return watches
    },
    get winners() {
      return winners
    },
    get living() {
      return living()
    },
    get eyes() {
      return eyes
    },
    watch(seat) {
      if (match) match.eyes = seat
      look()
    },
    get watchers() {
      return watchers.map(({ name }) => name)
    },
    get missing() {
      if (state === 'ended') return missingForNext()
      const map = mapOf()
      return told && map ? missingOf(told, options, map) : 'Loading'
    },
    get match() {
      return match
    },
    picture(map) {
      if (picture?.map !== map || !picture.drawn)
        picture = { map, drawn: drawMap(game, files, map) }
      return picture.drawn
    },

    create() {
      if (isOn()) return
      talk = []
      enter(newCode(), true, 'new')
    },
    enter(link) {
      const next = codeOf(link)
      if (!next || isOn()) return false
      talk = []
      enter(next)
      return true
    },
    leave() {
      if (isOn()) return finish()
      line?.say({ leave: true })
      line?.close()
      ;[line, told, reason, lost, options] = [undefined, undefined, undefined, undefined, NOTHING]
      loads = undefined
      code = ''
      talk = []
      state = 'none'
      goTo('')
      change()
    },
    again() {
      if (state !== 'ended') return
      if (watches && !winners) return enter(code)
      if (!options.next || missingForNext()) return
      const { you } = told!
      before = { places: you < 0 ? freePlaces() : [you], options }
      // The others see that he goes, and may wonder where to
      line?.say({ chat: ONCE_MORE })
      enter(options.next, true)
    },
    name(name) {
      const short = name.trim().slice(0, LETTERS)
      settings.set(NAME, short)
      if (short) line?.say({ name: short })
    },
    sit: seat => line?.say({ seat }),
    ready(on) {
      const hasPlace = told && told.you < (mapOf()?.players ?? 0)
      line?.say({ ready: on && hasPlace && has === options.map ? told!.choice : 0 })
    },
    choose,
    kick: seat => line?.say({ kick: seat }),
    start: () => line?.say({ start: true }),
    say(text) {
      if (!text.trim()) return true
      // A line can be dead for seconds before it is known
      if (!line?.open || notice === LOST) return false
      line.say({ chat: text })
      return true
    },

    time: milliseconds => match?.time(milliseconds) ?? milliseconds,
    on(one) {
      listeners.add(one)
      return () => void listeners.delete(one)
    },

    stop() {
      match?.end()
      match = undefined
      if (starts || !isOn()) return
      state = 'ended'
      returns = true
      part()
      change()
    },
    mission() {
      returns = false
      // The files of the map go when something else begins
      if (!match) return void ([wants, has] = [0, 0])
      state = 'plays'
      ticked = now()
      eyes = watches ? match.eyes : undefined
      change()
    },
    tick() {
      ticked = now()
      if (returns && globals.interface_state === MENUS && globals.interface_state_3 === RUNS) {
        returns = false
        if (globals.menu === MAIN_MENU) game.engine.call('open_menu', MULTIPLAYER)
      }
      if (match) {
        const leaves = globals.session_flags & LEAVES
        globals.session_flags &= ~LEAVES
        if (isDecided(match)) {
          decided ||= ticked
          if (watches && !winners) {
            winners = []
            change()
          }
        }
        if (leaves || (decided && ticked - decided > (watches ? LOOKS_ON : DECIDED)))
          return finish()
        forgetWatchers()
        look()
      }
      if (noticeOf() !== notice) change()
    },
    draw() {
      // The picture stands still until it has caught up
      if (match && match.behind > GAP) work()
    },
  }
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const NOBODY: Room['seats'] = [null, null, null, null]
/** Nobody plays any more. */
const isEmpty = ({ seats }: Told) => seats.every(one => !one || one.out)
const namesOf = (seats: Room['seats']) => seats.flatMap(one => (one ? [one.name] : []))
