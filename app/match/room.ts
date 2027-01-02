/**
 * The room that the player is in, and the match that runs in it. The line knows nothing of the game, and the
 * match nothing of a line: they meet only here.
 */
import type { Game } from '../../bridge/game.ts'
import { GAP, Match } from '../../bridge/match.ts'
import { MAIN_MENU, MENUS, MULTIPLAYER, RUNS } from '../../bridge/situation.ts'
import { call } from '../front.ts'
import type {
  Beacon,
  Files,
  Look,
  MapPicture,
  NetworkMap,
  Room,
  RoomOptions,
  RoomPlace,
  RoomSeat,
  RoomUpdate,
  Settings,
  Sound,
  Talk,
  Watcher,
} from '../parts.ts'
import { addressOf, goTo } from './address.ts'
import { Cameras, CameraTeller } from './cameras.ts'
import {
  keepTalk,
  type Line,
  type LineTells,
  newCode,
  openLine,
  type Refused,
  SEATS,
  takeTalk,
  type Told,
} from './line.ts'
import { machineOf, Watched } from './health.ts'
import { drawMap, listMaps } from './maps.ts'
import { codeOf, faultOf, missingOf, optionsOf, planOf, teamsOf, updatesOf } from './plan.ts'
import { notePresses } from './presses.ts'

/** Name of the setting with the name of the player, and how many letters the engine has room for. */
const [NAME, LETTERS] = ['player name', 15]
/** So many places that the team shows are remembered. */
const BEACONS = 8
/** So many lines of the chat stay. */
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
/** The flight to the land is over so many milliseconds after the first tick. */
const FLIGHT = 4000
/** Turns in which somebody who watches is one of those who have been here from the beginning. */
const BEGINNING = 96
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
/** Who loads the page again does not get the game of before. */
const NEWER =
  'A new version of the game has come since this match began. This page cannot come back into it.'
/** The browser keeps the room of the last match that this page was in. */
const BEGAN = 'match began'
/** What a player says as he goes to the next room. */
const ONCE_MORE = 'Play again!'
/** So often the server hears how well the match runs here. */
const HEALTH = 60_000
/** So many parts of the track go out at once at the most. The server cuts off who sends too much. */
const TRACKS = 3
const UNEVEN = 'This match cannot begin. It needs two teams, and a place for each player.'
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
  full: 'This game is full. Twelve can be in it.',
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
const NOTHING: RoomOptions = { map: 0, seed: 0, next: '' }

interface Needs {
  game: Game
  files: Files
  settings: Settings
  sound: Sound
  /** Another one for tests and for a replay. */
  line?: typeof openLine
  /** A match of before. The browser keeps the room of the last real one. */
  isReplay?: boolean
  now?(): number
  /** `setUp` puts something else into memory, in place of what is on, see `Flow.change`. */
  play(setUp: () => Promise<void>): void
  /** The menu Multiplayer, in place of what is on. */
  menu(): void
  /** Lets the mods rest. False: only a page that is loaded again has none. */
  rest(): boolean
  /** Fails if the page could not be loaded now. */
  reach(): Promise<void>
  /** What stands in a waiting room for a new version, if there is one. `isOld`: somebody there has it. */
  updateFor(isOld: boolean): RoomUpdate | undefined
  /** False: the picture waits for a file, so a match would begin without this player. */
  stands(): boolean
  /** Where the player looks now, and whether that is still the flight to the land at the beginning. */
  look(): Look
  opens(): boolean
  /** The card, the size of the picture and its settings, for the records. */
  computer?(): string
}
/** The page remembers who has said something also when he has another seat by then. */
interface Said extends Talk {
  number?: number | undefined
  name?: string | undefined
}

export interface MatchRoom extends Room {
  readonly match: Match | undefined
  /** Where the player looks whose eyes somebody has who watches, and who that is. */
  guide(turnPart: number): { look: Look; seat: number } | undefined
  /** The page is about to load a new version, or it does not. The place of the player waits for him. */
  updates(on: boolean): void
  /** Something else takes the place of the match. */
  stop(): void
  /** An error somewhere on the page. */
  failed(words: string): void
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
  let talk: readonly Said[] = []
  /** Parts of the track that the server does not have yet. */
  let tracks: string[] = []
  let draft = ''
  /** What he has said and the server has not told yet. After a break it is said again, but only once. */
  let unheard: { text: string; toTeam: boolean; again?: boolean }[] = []
  let beacons: readonly Beacon[] = []
  let maps: readonly NetworkMap[] | undefined
  /** The last map whose files were wanted, and whose are here. */
  let [wants, has] = [0, 0]
  /** The map whose files did not come, and what the player reads then. */
  let fails: { map: number; words: string } | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  const pictures = new Map<number, MapPicture>()
  /** Their file is on its way, or here. */
  let paints = false
  let trip: number | undefined
  let match: Match | undefined
  let endPresses: (() => void) | undefined
  /** How well the match runs here, and when the server has heard of it. */
  let watched: Watched | undefined
  let toldHealth = 0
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
  /** Where the players look, and what this page tells of its own one. */
  let cameras = new Cameras()
  let teller = new CameraTeller()
  /** When the first tick of the match was, and whether somebody who watches sees his own flight to the land. */
  let begun: number | undefined
  let flies = false
  /** The turn on the screen, and the one before it. The same while the match stands. */
  let [shown, previous] = [0, 0]
  /** Who else watches, as the player has read it, and since when the line of one is gone. */
  let watchers: (Watcher & { gone?: number })[] = []
  /** When it was decided for all, when the last tick was, and since when the line is gone. */
  let [decided, ticked] = [0, 0]
  /** An error has stopped the match. The player hears of it from the page. */
  let isBroken = false
  let lost: number | undefined
  let notice: string | undefined
  let update: RoomUpdate | undefined
  /** Stands until the next room. */
  let reason: string | undefined
  /** He has come to a match that is over, and its players go on here. */
  let after: string | undefined
  /** The way out of the match leads to the main menu, but the room is in the menu Multiplayer. */
  let returns = false
  /** In the room of the next match: the options of the last one. */
  let before: RoomOptions | undefined

  // Taken away at once, or the name would be in every report
  settings.add({ name: NAME, page: 'Game', label: '', standard: '', set() {} })()

  /** What this page still waits for: the files of the map, or those of the picture. */
  const lacks = () =>
    !has || has !== options.map
      ? 'Loading the map'
      : needs.stands()
        ? undefined
        : 'Loading the graphics'
  const loaded = () => !lacks()
  /** As all have heard it last. */
  let wasLoaded = false
  /** The number of the room that the player has seen. 0: he cannot play here yet. */
  const seen = () => (told && told.you < (mapOf()?.players ?? 0) && loaded() ? told.choice : 0)
  /** Two can change their seats before our word is at the server. */
  const numberOf = (who?: number) => told?.seats[who ?? -1]?.number ?? who
  const personAt = (who?: number) =>
    told?.seats[who ?? -1] ?? told?.watching.find(one => one.who === who)

  /** Everybody hears that something is different. */
  function change() {
    update = updateOf()
    notice = noticeOf()
    wasLoaded = loaded()
    for (const one of listeners) one()
  }
  const updateOf = () =>
    state === 'waits' ? needs.updateFor(Boolean(personAt(told!.you)?.old)) : undefined
  function noticeOf() {
    if (reason) return reason
    // Then nothing comes any more, and nothing is wrong
    if (winners) return undefined
    if (lost !== undefined && now() - lost > SHORT) return state === 'enters' ? NO_ANSWER : LOST
    if (match?.waits)
      return watches && line?.open && !told!.seats.some(one => one?.here) ? ALONE_HERE : LOST
    // A new version has its own files
    if (state === 'waits' && fails?.map === options.map && !update) return fails.words
    if (!match || match.behind <= GAP) return undefined
    return watches ? `${BEHIND} ${Math.floor(100 * match.progress)}%` : BEHIND
  }
  const allMaps = () => (maps ??= listMaps(game))
  const mapOf = () => allMaps().find(({ map }) => map === options.map)
  const isOn = () => state === 'loads' || state === 'plays'

  function tell(text: string, from?: number, isTeam = false) {
    const who = from !== undefined && { from, number: numberOf(from), name: personAt(from)?.name }
    talk = shortened([...talk, { text, at: now(), ...who, ...(isTeam && { team: true }) }])
  }
  /** What was said here before an update, so it is no news. Who has left has no number any more. */
  function readKept(room: Told) {
    const kept = takeTalk<Said>(code)
    ;({ draft } = kept)
    const at = -Infinity
    const lines = kept.lines.map(({ text, number, name, team }): Said => {
      const seat = room.seats.findIndex(one => one && one.number === number)
      const from = seat < 0 ? room.watching.find(({ who }) => who === number)?.who : seat
      if (number !== undefined && from !== undefined)
        return { text, at, from, number, name, ...(team && { team }) }
      return { text: name === undefined ? text : `${name}: ${text}`, at }
    })
    talk = shortened([...lines, ...talk])
  }
  /** For somebody who looks elsewhere. */
  function wake(words: string, cue: number) {
    if (!call(words)) return
    sound.play(cue)
    // Without pictures nobody hands it to the browser
    sound.draw()
  }

  /** `address`: where a reload leads to until the server has said that there is this room. */
  function enter(
    next: string,
    about: { fresh?: boolean; host?: boolean; address?: string; place?: RoomPlace } = {}
  ) {
    const { fresh = false, address = next, ...more } = about
    line?.close()
    line = told = result = trip = lost = reason = after = undefined
    options = NOTHING
    unheard = []
    beacons = []
    isOwn = watches = false
    winners = undefined
    state = 'enters'
    if (!rest()) return loadAgain(addressOf(address))
    code = next
    goTo(address)
    const name = () => settings.get(NAME) ?? ''
    line = open({ code, name, fresh, ...more, have: () => match?.closed ?? 0 }, tells)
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
  function countWatchers(watching: readonly Watcher[]) {
    const more = [...watching]
    for (const one of watchers) {
      const at = more.findIndex(({ name }) => name === one.name)
      if (at < 0) one.gone ??= now()
      else {
        Object.assign(one, more.splice(at, 1)[0])
        delete one.gone
      }
    }
    for (const one of more) {
      watchers.push({ ...one })
      tell(`${one.name} is watching`)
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

  /** What is new about the others. */
  function compare(old: Told | undefined, room: Told) {
    const { seats, playing, you, watching } = room
    const isNew = !old || old.playing !== playing
    // Who comes finds them there, and those of the room are no news when the match begins
    if (isNew || !playing) watchers = watching.map(one => ({ ...one }))
    if (isNew) return
    if (playing) {
      if (state !== 'ended') countWatchers(watching)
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
    const [was, is] = [namesOf(old), namesOf(room)]
    // As many as before: somebody has another name or another place
    if (is.length === was.length) return
    const [more, less] = is.length > was.length ? [is, was] : [was, is]
    for (const name of less) if (more.includes(name)) more.splice(more.indexOf(name), 1)
    for (const name of more) tell(`${name} ${more === is ? 'joined' : 'left'}`)
    if (more === is) wake(`${more[0]} joined`, COMES)
  }

  const tells: LineTells = {
    told(room) {
      const isBack = told && lost !== undefined
      if (!told) {
        goTo(code)
        readKept(room)
      }
      compare(told, room)
      told = room
      lost = undefined
      // It can be news for somebody who has just come
      teller.again()
      const me = room.seats[room.you]
      const found = optionsOf(room.options, allMaps())
      // Another choice could come before the answer to the last one, and must not begin from an old state.
      // The server takes none once the match has begun
      if (room.playing || room.you !== room.host || isSame(found, options)) isOwn = false
      if (found) options = isOwn ? options : found
      else if (room.playing) return refuse(OTHER)
      // A room begins without. And a host with another version can have chosen what this one does not know
      else if (room.you !== room.host) options = NOTHING
      else if (!isOwn) choose({ seed: Math.floor(Math.random() * 2 ** 31), next: newCode() })
      load()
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
      if (isBack) {
        unheard = unheard.filter(({ again }) => !again)
        for (const one of unheard) {
          one.again = true
          line!.say(one.toTeam ? { ally: one.text } : { chat: one.text })
        }
      }
      change()
    },
    chat(from, text, isTeam) {
      // They come back in their order
      if (from === told?.you) unheard.shift()
      tell(text, from, isTeam)
      change()
    },
    beacon(from, x, y) {
      if (!isOn()) return
      beacons = [...beacons, { from, x, y, at: now() }].slice(-BEACONS)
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
    camera: (from, message) => cameras.hear(from, message),
    differs: turn => match?.again(turn),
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
    over(why, next?: string) {
      line = undefined
      const isNewer = why === 'version' && code === lastBegun()
      // There is no way in later either
      if (NEVER.has(why) || isNewer) goTo((code = ''))
      // Who has read the result here goes on with "Play again", to his old place
      after = state === 'ended' ? undefined : next && codeOf(next)
      refuse(isNewer ? NEWER : WORDS[why])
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
    const old = options.map ? options : { ...NOTHING, map: first!.map, ...before }
    if (!line?.open) return
    options = { ...old, ...given }
    isOwn = true
    // Whose seat the map does not have, the server moves
    line.say({ options, places: mapOf()?.players })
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

  /** The pictures of all maps come from one file. Nobody waits for it. */
  function paint() {
    if (paints) return
    paints = true
    files.later('maps').then(
      () => {
        for (const { map } of allMaps()) pictures.set(map, drawMap(game, files, map)!)
        change()
      },
      // The next question asks for it once more
      () => (paints = false)
    )
  }

  function begin() {
    // The page of the host can start anything, and a line can go in the last moment. All pages see the same
    if (faultOf(told!.seats, mapOf()!)) {
      goTo((code = ''))
      return refuse(UNEVEN)
    }
    state = 'loads'
    early = []
    // Those of players who rest come only once, and maybe before the match is there
    cameras = new Cameras()
    teller = new CameraTeller()
    if (!needs.isReplay) keepBegun(code)
    if (!watches) wake('Your match begins', BEGINS)
    // The first question can keep the page busy for a moment, and in the match everybody would see that
    if (!watches) computer()
    const you = watches ? -1 : told!.you
    const plan = planOf({ ...told!, you }, options, mapOf()!.players)
    ;[isBroken, decided] = [false, 0]
    starts = true
    play(async () => {
      await files.load(`mission ${plan.map}`)
      // He has left meanwhile, or was away for too long
      if (state !== 'loads') return
      ticked = now()
      watched = new Watched(machineOf(navigator.userAgent, navigator.maxTouchPoints))
      toldHealth = ticked
      tracks = []
      match = new Match(game, plan, {
        now,
        send: bytes => line?.send(bytes),
        ended(end) {
          result = end
          if (watched) watched.result = end === 'won' ? 'won' : 'lost'
          tellHealth()
          change()
        },
        over(seats) {
          winners = seats
          if (!seats) decided = 0
          change()
        },
        out(seat) {
          const player = told?.seats[seat]
          if (!player || player.out || seat === plan.seat) return
          // Old news for somebody who has just come
          if (watches && match!.behind > GAP) return
          // Who goes back in a match from a file comes past it again
          const words = `${player.name} is beaten`
          if (!needs.isReplay || !talk.some(one => one.text === words)) tell(words)
          change()
        },
      })
      if (needs.isReplay) match.keepFrames()
      endPresses = notePresses(game, match.log)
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
    // Before the first turn the flight begins anew, to the home of that one
    if (match?.turn) flies = false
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
    const left = told!.seats.map((one, seat) => (match!.out[seat] ? null : one))
    return end !== undefined && teamsOf(left).length < 2
  }
  const allies = () => {
    const { seats, you } = told ?? { seats: NOBODY, you: -1 }
    const mine = seats[you]
    if (!mine || mine.out) return []
    const isAlly = (one: RoomSeat | null) => one?.team === mine.team && !one.out
    return seats.flatMap((one, seat) => (seat !== you && isAlly(one) ? [seat] : []))
  }
  const timeAt = (turnPart: number) => previous + (shown - previous) * turnPart
  /** Each page has its own flight to the land, at its own time. So nobody hears of it, or he would see two. */
  const isOpening = () => needs.opens() && (begun === undefined || now() - begun < FLIGHT)
  const living = () =>
    (told?.seats ?? NOBODY).flatMap((one, seat) => (one && !match?.out[seat] ? [seat] : []))

  /** It asks the card, and the way out of a match must not hang on that. */
  function computer() {
    try {
      return needs.computer?.()
    } catch {
      return undefined
    }
  }
  /** For the records of the server. Who watches says nothing. */
  function tellHealth() {
    if (!watched || watches) return
    toldHealth = now()
    line?.say({ health: watched.health })
    const minute = match?.log.minute.take()
    const fps = watched.minute()
    // A server of before does not know it, and lets it be
    if (minute) line?.say({ minute: { ...minute, ...(fps && { fps }), about: computer() } })
    // Without a line it waits for the next minute. After an hour in a hidden page all at once would be a flood
    tracks.push(...(match?.track?.take() ?? []))
    if (line?.open) for (const track of tracks.splice(0, TRACKS)) line.say({ track })
  }

  /** The page has left the match. The line stays for the chat, but not if the others are still playing. */
  function part() {
    tellHealth()
    watched = undefined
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
    get teams() {
      return teamsOf(told?.seats ?? NOBODY)
    },
    get watchers() {
      return told ? watchers : []
    },
    get you() {
      const you = told?.you ?? -1
      // One whose player is out has his old seat too
      return watches && you < SEATS ? -1 : you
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
    get draft() {
      return draft
    },
    types: text => void (draft = text),
    get notice() {
      return notice
    },
    get trip() {
      return trip
    },
    get loaded() {
      return loaded()
    },
    get goesOn() {
      return after !== undefined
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
    get missing() {
      if (state === 'ended') return undefined
      const late = told && updatesOf(told)
      if (late) return late
      if (told && namesOf(told).length < 2)
        return before ? 'Waiting for the others' : 'Send the link to your friends'
      const map = mapOf()
      if (told && map) return missingOf(told, map, lacks())
      // Those who watch are the first ones here. The first player chooses the map
      return told && told.host < 0 ? 'A match needs two players' : 'Loading the map'
    },
    get isNewest() {
      return Boolean(told && isMixed(told) && !personAt(told.you)?.old)
    },
    get update() {
      return update
    },
    get match() {
      return match
    },
    guide(turnPart) {
      if (state !== 'plays' || !match || eyes === undefined || match.out[eyes]) return undefined
      flies &&= match.turn < BEGINNING && isOpening()
      if (flies) return undefined
      const his = cameras.of(eyes, timeAt(turnPart))
      return his && { look: his, seat: eyes }
    },
    picture(map) {
      paint()
      return pictures.get(map)
    },

    create() {
      if (isOn()) return
      talk = []
      before = undefined
      enter(newCode(), { fresh: true, host: true, address: 'new' })
    },
    enter(link) {
      const next = codeOf(link)
      if (!next || isOn()) return false
      talk = []
      before = undefined
      enter(next)
      return true
    },
    leave() {
      if (isOn()) return finish()
      line?.say({ leave: true })
      line?.close()
      line = told = reason = after = lost = loads = before = undefined
      options = NOTHING
      code = ''
      talk = []
      state = 'none'
      goTo('')
      change()
    },
    again() {
      if (after) {
        talk = []
        before = undefined
        // He can be the first one there. Who has watched does not take the place of a player
        return enter(after, { fresh: true, ...(watches && { place: { watch: true } }) })
      }
      if (state !== 'ended') return
      if (watches && !winners) return enter(code)
      if (!options.next) return
      before = options
      // The others see that he goes, and may wonder where to
      line?.say({ chat: ONCE_MORE })
      const { you, host } = told!
      // All pages count the teams alike, and the next room gives other numbers to new ones
      const team = teamsOf(told!.seats).findIndex(all => all.includes(you))
      const place: RoomPlace = team < 0 ? { watch: true } : { seat: you, team }
      enter(options.next, { fresh: true, host: you === host, place })
    },
    name(name) {
      const short = name.trim().slice(0, LETTERS)
      settings.set(NAME, short)
      if (short) line?.say({ name: short })
    },
    move: (to, who) => line?.say(who === told?.you ? to : { ...to, who: numberOf(who) }),
    ready: on => line?.say({ ready: on ? seen() : 0 }),
    choose,
    kick: who => line?.say({ kick: numberOf(who) }),
    // Not before: who is no host any more must not be ready without his word
    start: () => line?.say({ ready: seen(), start: true }),
    say(text, toTeam = false) {
      if (!text.trim()) return true
      // A line can be dead for seconds before it is known
      if (!line?.open || lost !== undefined || notice === LOST) return false
      unheard.push({ text, toTeam })
      line.say(toTeam ? { ally: text } : { chat: text })
      return true
    },
    get allies() {
      return allies()
    },
    get beacons() {
      return beacons
    },
    show(x, y) {
      if (state === 'plays' && allies().length) line?.say({ beacon: [x & 0xffff, y & 0xffff] })
    },

    updates(on) {
      line?.say({ updates: on })
      keepTalk(code, on ? talk : [], on ? draft : '')
    },
    time: milliseconds => match?.time(milliseconds) ?? milliseconds,
    on(one) {
      listeners.add(one)
      return () => void listeners.delete(one)
    },

    failed: words => watched?.failed(words, code),
    stop() {
      match?.end()
      match = undefined
      endPresses?.()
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
      begun = undefined
      flies = watches
      shown = previous = 0
      change()
    },
    turn() {
      if (!match) return
      previous = match.turn === shown ? shown : match.turn - 1
      shown = match.turn
    },
    tick() {
      ticked = now()
      begun ??= ticked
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
      if (loaded() !== wasLoaded || noticeOf() !== notice || !isSame(updateOf(), update)) change()
    },
    draw({ turnPart }) {
      if (!match) return
      watched?.picture(now(), match.behind > GAP)
      if (now() - toldHealth > HEALTH) tellHealth()
      // The picture stands still until it has caught up
      if (match.behind > GAP) return work()
      const { seat } = match.plan
      if (told?.cameras && !watches && !match.out[seat] && !isOpening())
        teller.look(timeAt(turnPart), needs.look(), bytes => line?.send(bytes))
    },
  }
}

/** The oldest lines go of whoever has the most, so nobody can push out what the others have said. */
function shortened(lines: readonly Said[]): Said[] {
  const left = [...lines]
  while (left.length > LINES) {
    const all = Map.groupBy(left, ({ number }) => number)
    const most = Math.max(...[...all.values()].map(({ length }) => length))
    left.splice(
      left.findIndex(({ number }) => all.get(number)!.length === most),
      1
    )
  }
  return left
}
function lastBegun() {
  try {
    return localStorage.getItem(BEGAN)
  } catch {
    return null
  }
}
function keepBegun(code: string) {
  try {
    localStorage.setItem(BEGAN, code)
  } catch {}
}
const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const NOBODY: Room['seats'] = [null, null, null, null]
/** Nobody plays any more. */
const isEmpty = ({ seats }: Told) => seats.every(one => !one || one.out)
const isMixed = ({ seats, watching }: Told) => [...seats, ...watching].some(one => one?.old)
const namesOf = ({ seats, watching }: Told) =>
  [...seats, ...watching].flatMap(one => (one ? [one.name] : []))
