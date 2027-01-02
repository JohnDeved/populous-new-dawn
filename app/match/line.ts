/**
 * One line to one room of the match server, see server/README.md. It pings, finds out by itself when nothing
 * comes any more, and comes back. It knows nothing of the game.
 *
 * What has to happen while the page is hidden hangs on what the server sends, and not on timers: browsers
 * let those of a hidden page run once a minute.
 */
import type { RoomPlace, RoomSeat, Watcher } from '../parts.ts'

const SERVER = 'wss://match.stonehead.app/match/'
/** Where the browser keeps the secret ids: with it a player gets his seat back. So many rooms, the newest. */
const [PLACE, ROOMS] = ['match', 4]
/** Where a tab keeps its place in the waiting room, so that a reload leads back there. */
const SEAT = 'match place'
/** The letters of a code: none that look like another one. */
const [LETTERS, LENGTH] = ['abcdefghjkmnpqrstuvwxyz23456789', 12]
/** Milliseconds from one look at the line to the next, and between pings in a match and in a room. */
const [LOOK, SOON, SELDOM] = [500, 900, 9500]
/**
 * So long nothing may come, in a match and otherwise, before a second look says that the line is dead. In a match a new
 * one should be there before the picture stands still, see `MOST_AHEAD` in bridge/match.ts. A line on which only two
 * packets in a row were lost is back before. To open one takes longer, above all on a bad way.
 */
const [QUIET, QUIET_ROOM, OPENS] = [2000, 7000, 4000]
/**
 * Milliseconds before each new try, the last one again and again, and how much they differ by chance. After a
 * minute it is a longer hole, so then there is more time.
 */
const [WAITS, CHANCE, MINUTE, LONG] = [[0, 500, 1000, 2000], 0.25, 60_000, 5000]
/** A line that has worked so long is a good one, and the tries begin anew. */
const LASTS = 6000
/** Then it gives up: in a match, where the seat stays for five minutes, and in a room. */
const [PATIENCE, PATIENCE_ROOM] = [10 * 60_000, 2 * 60_000]
/** The server wants a pause after too many messages. */
const FLOOD = 5000
/** Between two words about how long the way is, and how much it must have changed: a part, and milliseconds. */
const [TELLS, CHANGED, LEAST] = [10_000, 0.1, 5]
/** So many of the last ways are looked at. A new line measures them at once, because a page that loads is late. */
const WAYS = 5

/** The numbers of the spectators begin after the seats. */
export const SEATS = 4

const EVENTS = ['online', 'visibilitychange'] as const

/** What the server says of a room. */
export interface Told {
  seats: (RoomSeat | null)[]
  /** From 4 on he is a spectator. One whose seat is out can be a spectator too. */
  you: number
  host: number
  playing: boolean
  options: unknown
  choice: number
  watching: Watcher[]
  /** The match runs and somebody watches it, so the pages of the players say where they look. */
  cameras?: true
}
/**
 * The same from a server that knows no teams, and of the spectators only the names. And a page that was loaded before
 * there were teams in the seats has them in the options of its room: 2 to 4 are teams, 1 is alone. A host can say
 * anything there.
 */
function read({ seats, watching, watchers = [], ...rest }: Told & { watchers?: string[] }): Told {
  const { teams } = (rest.options ?? {}) as { teams?: unknown[] }
  return {
    ...rest,
    seats: seats.map((one, seat) => {
      const team = [2, 3, 4].find(number => number === teams?.[seat])
      return one && { ...one, team: team ? SEATS + team : teams ? seat : (one.team ?? seat) }
    }),
    watching: watching ?? watchers.map((name, i) => ({ who: SEATS + i, name })),
  }
}
export type Refused =
  | 'version'
  | 'over'
  | 'full'
  | 'again'
  | 'kicked'
  | 'gone'
  | 'limit'
  | 'id'
  | 'flood'

export interface LineTells {
  told(room: Told): void
  /** `isTeam`: only his own team hears it. */
  chat(from: number, text: string, isTeam: boolean): void
  /** A player of the own team shows a place of the map. */
  beacon(from: number, x: number, y: number): void
  bytes(message: Uint8Array): void
  /** Where a player has looked, for those who watch. */
  camera(from: number, message: Uint8Array): void
  /** The games of the players are not equal after this turn. */
  differs(turn: number): void
  /** The last way there and back in milliseconds, and what it usually is. */
  trip(last: number, usual: number): void
  /** The line is gone. Before each new try. */
  broken(): void
  /** There are no more tries. `next`: the code of the room where the players of a match that is over go on. */
  over(why: Refused | 'silent', next?: string): void
}

export interface Line {
  readonly open: boolean
  /** Without a line both are lost. */
  say(what: object): void
  send(bytes: Uint8Array): void
  close(): void
}

/** Who knows it can come in, so it must not be guessed. */
export function newCode(): string {
  let code = ''
  while (code.length < LENGTH)
    for (const byte of crypto.getRandomValues(new Uint8Array(LENGTH)))
      // Those above would make the first letters more likely
      if (byte < 8 * LETTERS.length && code.length < LENGTH) code += LETTERS[byte % LETTERS.length]
  return code
}

/** If the browser keeps nothing they last as long as the page. */
let ids: Record<string, string> = {}
/** This browser has been in the room, and may have a place there. */
export function knows(code: string): boolean {
  try {
    ids = Object(JSON.parse(localStorage.getItem(PLACE) ?? '{}'))
  } catch {
    // Broken, or the browser refuses
  }
  return code in ids
}
function idOf(code: string): string {
  const id =
    (knows(code) && ids[code]) ||
    Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
      byte.toString(16).padStart(2, '0')
    ).join('')
  delete ids[code]
  ids = Object.fromEntries([...Object.entries(ids), [code, id]].slice(-ROOMS))
  try {
    localStorage.setItem(PLACE, JSON.stringify(ids))
  } catch {}
  return id
}

/** The place of this tab in this room, or none. */
function placeIn(code: string): RoomPlace {
  try {
    const [room, place] = JSON.parse(sessionStorage.getItem(SEAT) ?? '[]')
    if (room === code) return place
  } catch {}
  return {}
}
/** What was said in the room, and what he was typing, for the page that an update loads. */
const TALK = 'match talk'
export function keepTalk(code: string, lines: readonly object[], draft: string) {
  try {
    sessionStorage.setItem(TALK, JSON.stringify([code, lines, draft]))
  } catch {}
}
/** Only once. */
export function takeTalk<T>(code: string): { lines: T[]; draft: string } {
  try {
    const [room, lines, draft] = JSON.parse(sessionStorage.getItem(TALK) ?? '[]')
    sessionStorage.removeItem(TALK)
    if (room === code) return { lines, draft }
  } catch {}
  return { lines: [], draft: '' }
}
function keepPlace(code: string, place?: RoomPlace) {
  try {
    if (place) sessionStorage.setItem(SEAT, JSON.stringify([code, place]))
    else sessionStorage.removeItem(SEAT)
  } catch {}
}

/**
 * `fresh`: the room is made if there is none, and with `host` he would like to be its host. `have` and `name` are
 * asked before each try: the last closed turn that the page has, and what he is called by then. `place`: where he
 * would like to be in the room. `own` is for tests.
 */
export function openLine(
  where: {
    code: string
    name(): string
    fresh: boolean
    host?: boolean
    have(): number
    place?: RoomPlace
  },
  tells: LineTells,
  { Socket = WebSocket, now = () => performance.now() } = {}
): Line {
  const { code, name, host, have } = where
  const id = idOf(code)
  /** With these the server lets a try that we have given up not take the place of a later one. */
  const page = newCode()
  let attempt = 0
  let { fresh } = where
  /** Before the match a seat is lost with the line. So a new line asks for the last place, also after a reload. */
  let place = where.place ?? placeIn(code)
  let socket: WebSocket | undefined
  let again: ReturnType<typeof setTimeout> | undefined
  let over = false
  /** The match runs, and we play in it or watch. So there is something to hear all the time. */
  let plays = false
  /** The server wants no word from a spectator. */
  let watches = false
  /** The match is over. Then a word would only wake the server, and cost it all orders of the match once more. */
  let ended = false
  /** This page has had a seat in the room. If its player is out later, the page goes on as it was. */
  let played = false
  let tries = 0
  /** Since when there is no good line. */
  let lost: number | undefined
  /** When the line was asked for, when something came last, and when we have said something last. */
  let [began, heard, spoke] = [0, 0, 0]
  /** When the last ping went out, and whether its answer is still to come. */
  let [pinged, asks] = [0, false]
  /** Looks in a row at which nothing had come. The page itself may have stood still before the first. */
  let doubts = 0
  let ways: number[] = []
  let told: { trip: number; at: number } | undefined

  function open() {
    clearTimeout(again)
    const about = new URLSearchParams({
      id,
      name: name(),
      version: import.meta.env?.VITE_MATCH ?? '',
      time: import.meta.env?.VITE_TIME ?? '',
      page,
      try: String(++attempt),
    })
    if (fresh) about.set('new', '1')
    if (fresh && host) about.set('host', '1')
    if (have()) about.set('have', String(have()))
    if (played) about.set('played', '1')
    for (const [what, value] of Object.entries(place)) about.set(what, String(Number(value)))
    const own = (socket = new Socket(`${SERVER}${code}?${about}`))
    own.binaryType = 'arraybuffer'
    // What an old one still brings is nothing to us
    own.addEventListener('open', () => {
      if (own !== socket) return
      heard = now()
      ping()
    })
    own.addEventListener('message', ({ data }) => own === socket && hear(data))
    own.addEventListener('close', () => own === socket && broke())
    began = heard = now()
    ;[doubts, asks, told, ways] = [0, false, undefined, []]
  }
  function drop() {
    const old = socket
    socket = undefined
    old?.close()
  }

  function broke(pause?: number) {
    drop()
    lost ??= now()
    const usual = now() - lost > MINUTE ? LONG : WAITS[Math.min(tries, WAITS.length - 1)]!
    const wait = pause ?? usual
    if (now() - lost > (plays ? PATIENCE : PATIENCE_ROOM)) return end('silent')
    tries++
    again = setTimeout(open, wait * (1 + CHANCE * (2 * Math.random() - 1)))
    tells.broken()
  }
  function close() {
    over = true
    // Who leaves comes anew
    keepPlace(code)
    drop()
    clearTimeout(again)
    clearInterval(looks)
    for (const event of EVENTS) removeEventListener(event, retry)
  }
  function end(why: Refused | 'silent', next?: string) {
    close()
    tells.over(why, next)
  }
  /** The network is back, or somebody looks at the page again. */
  function retry() {
    if (socket || over) return
    tries = 0
    open()
  }

  function works() {
    heard = now()
    doubts = 0
    if (heard - began > LASTS) [tries, lost] = [0, undefined]
  }
  function hear(data: string | ArrayBuffer) {
    if (data === 'pong') {
      measured(now() - pinged)
      // The platform gives it also for a match that stands still. For a spectator it may: without a player it does
      return plays && !watches ? undefined : works()
    }
    works()
    if (typeof data !== 'string') {
      if (heard - spoke >= 1000 && !watches) give('here')
      return tells.bytes(new Uint8Array(data))
    }
    const said = JSON.parse(data)
    if (said.refused === 'flood') broke(FLOOD)
    else if (said.refused) end(said.refused, said.next)
    else if (said.differs !== undefined) tells.differs(said.differs)
    else if (said.camera !== undefined)
      tells.camera(
        said.from,
        Uint8Array.from(atob(said.camera), letter => letter.charCodeAt(0))
      )
    else if (said.chat !== undefined) tells.chat(said.from, said.chat, said.team === true)
    else if (said.beacon !== undefined) tells.beacon(said.from, said.beacon[0], said.beacon[1])
    else if (said.seats) {
      const room = read(said)
      fresh = false
      const me = room.seats[room.you]
      if (!room.playing) {
        place = me ? { seat: room.you, team: me.team } : { watch: true }
        keepPlace(code, place)
      }
      const isIn = Boolean(me && !me.out)
      played ||= isIn
      const runs = room.playing && room.seats.some(one => one && !one.out)
      watches = runs && !isIn && !(me && played)
      ended = room.playing && !runs
      plays = runs && (isIn || watches)
      tells.told(room)
    }
  }

  function ping() {
    ;[pinged, asks] = [now(), true]
    socket!.send('ping')
  }
  function measured(trip: number) {
    asks = false
    ways = [...ways.slice(1 - WAYS), trip]
    const usual = ways.toSorted((a, b) => a - b)[ways.length >> 1]!
    const isNew = told
      ? Math.abs(usual - told.trip) > LEAST + CHANGED * told.trip
      : ways.length > WAYS / 2
    if (isNew && !watches && !ended && now() - (told?.at ?? -TELLS) >= TELLS) {
      told = { trip: usual, at: now() }
      line.say({ trip: Math.round(usual) })
    }
    tells.trip(trip, usual)
  }

  function look() {
    if (!socket) return
    const at = now()
    // In a room nothing is sure to come but the answer to a ping
    const since = plays || !line.open ? heard : asks ? pinged : at
    const most = plays ? (line.open ? QUIET : OPENS) : QUIET_ROOM
    doubts = at - since > most ? doubts + 1 : 0
    // The browser itself can take a minute until it says so
    if (doubts > 1) broke()
    else if (line.open && !asks && at - pinged >= (plays || ways.length < WAYS ? SOON : SELDOM))
      ping()
  }

  function give(message: string | Uint8Array<ArrayBuffer>) {
    if (!line.open) return
    spoke = now()
    socket!.send(message)
  }

  const line: Line = {
    get open() {
      return socket?.readyState === 1
    },
    say: what => give(JSON.stringify(what)),
    send: bytes => give(bytes as Uint8Array<ArrayBuffer>),
    close,
  }
  const looks = setInterval(look, LOOK)
  for (const event of EVENTS) addEventListener(event, retry)
  open()
  return line
}
