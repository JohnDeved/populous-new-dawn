/**
 * The match server. One Durable Object is one match: a room first, then the clock of its turns.
 * It knows nothing of the engine. Every browser plays the whole game and gets the same orders here.
 *
 * Bytes to the players:  u32 number of closed turns, then 20 bytes for each order: u32 turn, u8 seat, packet.
 * An order goes to everybody the moment it comes, with the turn that it will be in. A page may show it before
 * that turn is closed, but only then it counts. Orders of one turn are carried out as they came, also
 * several of one player. A page that lost its line forgets the orders of turns that are not closed: it gets
 * them again, or they are gone for everybody.
 * Bytes from a player:   15 = an order. Its first u32 is the turn in which his own screen has shown it, 0 is as
 *                        soon as possible. It comes back as it was, so he knows it again.
 *                        8 = u32 turn and u32 sum of his game after it, each 5 seconds.
 *                        76 = where he looks, see `app/match/cameras.ts`. Only the spectators get it, as text.
 * The text `ping` is answered with `pong` by the platform, without us. Every other text is JSON, see `say`
 * and `fetch`.
 *
 * A page that hears of a turn answers once a second, with `here` if it has nothing else to say. It does so
 * even while it is hidden or catches up. Who says nothing for five minutes is out. Once the match is decided he
 * has one more minute. Pings do not count.
 *
 * Who does not play is a spectator, from the room on or from when he comes. He gets all that the players get.
 * In a match only his sums are read of what he says, and the answer is for him alone.
 */
import {
  type Database,
  DurableObject,
  type Line,
  type Namespace,
  type RateLimit,
  type State,
} from 'cloudflare:workers'
import { ALLOWED } from '../bridge/match-orders.ts'
import type { Health } from '../app/match/health.ts'
import {
  forget,
  healthOf,
  isTrack,
  keepMinute,
  keepTrack,
  minuteOf,
  type How,
  keep,
  keyOf,
  type Lines,
  measure,
  type Person,
  replayOf,
  type State as Stage,
  write,
} from './records.ts'

const SECOND = 12 // turns
const LENGTH = 1000 / SECOND // milliseconds of a turn
const [ORDER, RECORD, SUM, CAMERA] = [15, 20, 8, 76] // bytes
/** What the original sends for a player who is gone. His people die. */
const GONE = Uint8Array.of(0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0x1c, 0, 0)
/** How many turns ahead a player may order, and orders of one player in a turn. */
const [AHEAD, MOST] = [2 * SECOND, 8]
/**
 * After we have stood still, the turns of up to so many milliseconds come all at once. The pages play on by themselves
 * for most of that time, so they only go back if our clock does. First the orders that have waited meanwhile get
 * their turns, for so long.
 */
const [CATCHES_UP, LISTENS] = [5000, 50]
/** More than that is no usual delay of a turn. */
const STOOD = 250
/**
 * Turns without a word until a player is out, and those he has once the match is decided. Milliseconds that an
 * empty room stays.
 */
const [PATIENCE, DECIDED, KEEP] = [5 * 60 * SECOND, 60 * SECOND, 60 * 60_000]
/** The sum of a turn that is longer ago is not compared any more. */
const COMPARED = 60 * SECOND
/** Turns without a word until the others read that a player is not here, and until the clock stands if that is so of all. */
const [QUIET, ALONE] = [5 * SECOND, 15 * SECOND]
/** A line without a ping for so long is dead, in milliseconds. A hidden page can ping once a minute. */
const SILENT = 90_000
/** So long the place in the waiting room waits for somebody whose line broke, or who updates his page. Milliseconds. */
const [BREAKS, UPDATES] = [10_000, 60_000]
/** A release can be from so far ahead of our clock, in milliseconds. A later one is none. */
const EARLY = 24 * 60 * 60_000
/** Turns between two marks of the clock. More of them cost more of the free writes. */
const MARK = 10 * SECOND
const LONGEST = 4 * 60 * 60 * SECOND
/** Turns after a difference until the next one counts. */
const PAUSE = 10 * SECOND
/**
 * Messages of a player in a second, and at once. A hand that clicks 20 times
 * in a second sends about 18 orders, a sum and a word in it. Only a program that clicks reaches the limit.
 * After a hole in his line all of them come together. A longer one, such as a line of chat, counts as one for
 * each `PIECE` bytes.
 */
const [RATE, BURST, PIECE] = [30, 1000, 20]
/** Where he looks has a limit of its own, so it never costs him an order. What comes over it counts like all else. */
const [CAMERAS, CAMERAS_BURST] = [6, 300]
/** Moves of a guest in the waiting room in a second, and at once. Each of them takes Ready from everybody. */
const [MOVES, MOVES_BURST] = [1 / 3, 4]
/** Places that a player shows his team in a second, and at once. As in version 1.5 it is one in 18 turns. */
const [BEACONS, BEACONS_BURST] = [1000 / (18 * LENGTH), 2]
/** Milliseconds in which new ways of several players come together, so that they make one message. */
const TOGETHER = 1000
/** Turns between two entries of a match in the records, and milliseconds between two when people come and go. */
const [MINUTE, SOON] = [60 * SECOND, 3000]
/** What a page says of its last minute: so often in a second, and at once. At the end comes a short one. */
const [MINUTES, MINUTES_BURST] = [1 / 40, 4]
/** And parts of his track: one is a minute at most, and often less than half. */
const [TRACKS, TRACKS_BURST] = [1 / 6, 12]
/** Letters of a text, or bytes. Lines of one room, also those that are being closed, until nobody new gets in. */
const [LARGEST, LINES] = [2000, 64]
/** People of a room, those who play and those who watch. There is still room for lines that are being closed. */
const PEOPLE = 12
/** Seats, one for each tribe. The numbers of the spectators begin after them. */
const SEATS = 4
/** Of a room, in its address. */
const CODE = /^[a-z0-9]{10,20}$/
const OURS =
  /^https:\/\/(stonehead\.app|([a-z0-9-]+-)?stonehead\.webtorrent\.workers\.dev)$|^http:\/\/localhost(:\d+)?$/
/** What an error says when the free day is used up. Then no object starts, and those that run cannot write. */
const LIMIT = /free tier|daily/i
/** Where an object can be: developers.cloudflare.com/durable-objects/reference/data-location */
const PLACES = 'wnam enam sam weur eeur apac apac-ne apac-se oc afr me'.split(' ')

/** The version of the game that a page has. `time`: when it was released, in seconds. An older page does not say it. */
interface Release {
  version: string
  time?: number | undefined
}
interface Player extends Release {
  id: string // only he and we know it. With it he gets his seat back
  number: number // everybody may know it. Nobody who is here has the same
  name: string
  ready: boolean
  out: boolean
  heard: number // the turn of his last message
  team: number // those with the same number are allies
  wants?: number // the seat that he would like to change with
}
/** What a line keeps while we sleep. The way of its player there and back is never written down. */
interface Whose extends Partial<Release> {
  id: string
  trip?: number
  country?: string // from Cloudflare. Nobody here reads it, see records.ts
  watches?: string // the name of a spectator. A player has none
  number?: number // and his, as that of a player. With it stands his release
  since?: number // when the line was made
  page?: string // a name that his page has made up, and which of its tries this line is
  attempt?: number
}
/** Somebody who loads a new version, or whose line broke. Then a spectator has here what was in it. */
interface Away extends Whose {
  until: number
  /** Only the line broke. */
  breaks?: boolean
}
/** Until this turn sums are not compared, because a page begins anew from the log after a difference. */
interface Heals {
  until: number
  /** Turns until then. Each time twice as many, or one page with wrong sums keeps all others busy. */
  pause: number
}
interface Room {
  version: string // of the match. In the waiting room each has his own
  host: string
  owner?: string // who has made the room. While he is not here, another one is the host
  playing: boolean
  options: unknown
  places: number // the map has so many of the seats
  teams: number // the highest number of a team until now. None is given twice
  choice: number // one more with each change of the options, or of who plays where and with whom
  seats: (Player | null)[]
  away?: Away[] // who has the least time left is the first
  kicked?: string[] // the ids of those whom the host has taken out
  /** Its number in the records, and when it was made and began. */
  record?: { id: string; made: number; began?: number }
}
/** What stands at a name in the waiting room. */
interface Page {
  /** His version of the game is another one than that of the newest page here. */
  old?: true | undefined
  /** He loads a new one, and his place waits for him. */
  updates?: true | undefined
}
/** What a page reads of the room. A number of somebody is his seat, or that of a spectator, or -1. */
export interface Told {
  /** `trip`: the way to us and back in milliseconds, as his page has measured it. */
  seats: (
    | null
    | (Pick<Player, 'number' | 'name' | 'ready' | 'out' | 'team' | 'wants'> & {
        here: boolean
        trip?: number
      } & Page)
  )[]
  you: number
  host: number
  playing: boolean
  options: unknown
  choice: number
  /** Somebody watches the match, so the pages of the players say where they look. */
  cameras?: true | undefined
  watching: ({ who: number; name: string; trip?: number } & Page)[]
  /** Their names alone, for pages that do not know `watching`. */
  watchers: string[]
}

export default {
  /** Once a day. */
  async scheduled(_: unknown, env: Env) {
    if (env.RECORDS) await forget(env.RECORDS)
  },

  /** /match/CODE?near=PLACE and what `Match.fetch` takes. Who knows the code can come in, so it is a long one. */
  async fetch(
    request: Request,
    env: Env & { JOINS: RateLimit },
    ctx: { exports: { Match: Namespace } }
  ) {
    const { pathname, searchParams } = new URL(request.url)
    const code = pathname.match(/^\/match\/([a-z0-9]{10,20})$/)?.[1]
    const origin = request.headers.get('Origin')
    const replay = pathname.match(/^\/replay\/([\da-f-]{36})$/)?.[1]
    if (replay) return answer(request, env, replay, origin ?? '')
    if (!code || request.headers.get('Upgrade') !== 'websocket')
      return new Response('Stonehead match server', { status: code ? 426 : 404 })
    if (origin && !OURS.test(origin)) return new Response('', { status: 403 })
    const from = request.headers.get('CF-Connecting-IP') ?? ''
    if (!(await env.JOINS.limit({ key: from })).success) return new Response('', { status: 429 })
    // Only the first call for a room has a say in it. Without a hint the room is near who makes it
    const locationHint = PLACES.find(place => place === searchParams.get('near'))
    try {
      return await ctx.exports.Match.getByName(code, { locationHint }).fetch(request)
    } catch (error) {
      if (!LIMIT.test(String(error))) throw error
      // A browser tells a page nothing of an answer that is no line
      const { 0: theirs, 1: ours } = new WebSocketPair()
      ours.accept()
      ours.send(JSON.stringify({ refused: 'limit' }))
      ours.close(4000, 'limit')
      return new Response(null, { status: 101, webSocket: theirs } as ResponseInit)
    }
  },
}

/** A match of the records for a page of ours, see `replayOf`. */
async function answer(
  request: Request,
  { JOINS, RECORDS }: Env & { JOINS: RateLimit },
  room: string,
  origin: string
): Promise<Response> {
  if (!OURS.test(origin)) return new Response('', { status: 403 })
  const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
  const from = request.headers.get('CF-Connecting-IP') ?? ''
  if (!(await JOINS.limit({ key: from })).success) return new Response('', { status: 429, headers })
  const found = RECORDS && (await replayOf(RECORDS, room))
  return found ? Response.json(found, { headers }) : new Response('', { status: 404, headers })
}

/** Of somebody, for the records. `out`: the turn. */
interface About extends Lines {
  out?: number
  how?: How
  health?: Health
}
/** `RECORDS`: without it nothing is written down. */
interface Env {
  RECORDS?: Database
}

export class Match extends DurableObject<Env> {
  private readonly store = this.ctx.storage.kv
  /** All orders as they go to the players, in the order in which they came. */
  private readonly log = Array.from(this.store.list<Uint8Array>({ prefix: 'log' }), one => one[1])
  private room = this.store.get<Room>('room')
  /** Closed turns, and those that the players know of. */
  private turn = this.room?.playing ? this.resumed() : 0
  private told = this.turn
  /** Since then only one team is left. 0 before. */
  private decided = 0
  /** The turn of each player's last order, and how many he has in it. */
  private readonly last = [0, 1, 2, 3].map(() => ({ turn: 0, many: 0 }))
  private readonly sums = new Map<number, number>()
  /** The same for the replay, and none of them goes. */
  private readonly allSums = new Map<number, number>()
  /** All together after a difference between players, and each spectator after one of his own. */
  private readonly heals: Heals = { until: 0, pause: PAUSE }
  private readonly healing = new Map<string, Heals>()
  private began = 0
  /** Of the end of this turn. There is none while the clock stands. */
  private timer: ReturnType<typeof setTimeout> | undefined
  /** It has stood still, and those who have waited are heard. */
  private listened = false
  /** Somebody has a new way, and nobody knows it yet. */
  private trips: ReturnType<typeof setTimeout> | undefined
  /** Until the time of somebody who is away is over. */
  private waits: ReturnType<typeof setTimeout> | undefined
  /** What everybody knows, and what is written. Only what is new goes out, and costs a write. */
  private shown = ''
  private stored = JSON.stringify(this.room)
  /** The highest number of anybody until now, above the seats. After a sleep it is that of those who are here. */
  private number = SEATS - 1
  /** Who has had which one, so that he is the same after a break. */
  private readonly numbers = new Map<string, number>()
  /** How many messages each player may still send, and moves of a guest, and when that was so. */
  private readonly left = new Map<string, { many: number; at: number }>()

  /** For the records: what we know of the line of each one, by his secret id, and when he was out. */
  private readonly about = new Map<string, About>()
  private differs = 0
  /** The number of the last part of a track. */
  private part = 0
  /** One team is left, or a page says that it has won. The match itself only knows `decided`. */
  private isWon = false
  /** When that was, or when the last one had gone. */
  private ended = 0
  /** What is written down there, and when that was. Later: something new comes too soon after that. */
  private noted = { what: '', urgent: '', at: 0 }
  private later: ReturnType<typeof setTimeout> | undefined

  constructor(ctx: State, env: Env) {
    super(ctx, env)
    // Keeps the line of somebody who waits in a room, and tells a page how long its way is, without waking us
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    if (!this.room) return
    // A room that was stored before there were teams
    this.room.places ??= SEATS
    this.room.teams ??= SEATS - 1
    for (const [seat, player] of this.room.seats.entries()) {
      if (!player) continue
      const hasLine = this.lines(player.id).length > 0
      // A restart breaks all lines, and everybody has his whole time to come back. A match with lines only sleeps
      // when no player is heard, and the pages know that. After its end all may still read the result
      const wasQuiet = this.room.playing && !player.out && hasLine
      player.heard = this.turn - (wasQuiet ? QUIET + 1 : 0)
      player.team ??= seat
      player.number ??= this.newNumber()
      player.version ??= this.room.version
      if (!this.room.playing && !hasLine) this.waitFor(player.id, BREAKS)
    }
    this.watchAway()
    if (!env.RECORDS || !this.room.record) return
    try {
      // All of that was written down before the sleep
      this.noted = { ...this.newsOf(this.everybody(), this.stateOf()), at: 0 }
    } catch {}
  }

  /**
   * The turn after a restart: where the match would be by now, but not further than one mark. The clock may have
   * been a little early, and orders were announced for turns ahead. All of that has to be over, so no turn gets
   * orders twice, and nobody overtakes what he has ordered before. After a stop an order can be even later.
   */
  private resumed() {
    const { turn, at } = this.store.get<{ turn: number; at: number }>('clock')!
    const usual = turn + Math.min(Math.ceil((Date.now() - at) / LENGTH), MARK) + SECOND + AHEAD
    return this.log.reduce((last, record) => Math.max(last, turnOf(record)), usual)
  }

  /**
   * Somebody comes, or comes back: ?id=&name=&version=&time=&have=turns that he has already. &new=1 makes the room.
   * &played=1 says that this page has played here, so it goes on as it was, also if its player is out by now.
   * In the room &seat= and &team= say where he would like to be, and &watch=1 that he does not want to play.
   * &host=1 comes from who makes the room, or was the host of the last match. The first one gets it.
   * &page=&try= are a name for this page and the number of its try, see `isOld`.
   */
  fetch(request: Request): Response {
    const ask = Object.fromEntries(new URL(request.url).searchParams)
    const id = (ask.id ?? '').slice(0, 40)
    this.sweep(id)
    // Closed lines can count for a while, so they must not keep a player from his seat
    const known = this.room?.seats.some(player => player?.id === id)
    if (!known && this.ctx.getWebSockets().length >= LINES) return new Response('', { status: 503 })
    const { 0: theirs, 1: ours } = new WebSocketPair()
    this.ctx.acceptWebSocket(ours)
    const [page, attempt] = [(ask.page ?? '').slice(0, 20), Number(ask.try) || 0]
    const whose = this.isOld(id, page, attempt) ? 'again' : this.enter(id, ask)
    if (typeof whose === 'string') this.refuse(ours, whose)
    else {
      // The new line can be here before the old one is known to be gone
      const back = this.room!.seats[this.seatOf(id)]
      if (back && this.lines(id).length) this.broke(back)
      for (const old of this.lines(id)) this.refuse(old, 'again')
      const country = request.headers.get('CF-IPCountry')?.slice(0, 2)
      ours.serializeAttachment({
        ...whose,
        ...(country && { country }),
        ...(page && { page, attempt }),
        since: Date.now(),
      } satisfies Whose)
      this.shown = ''
      const { playing } = this.room!
      if (whose.watches && playing) this.show()
      else this.tell()
      if (playing) {
        ours.send(this.news(Number(ask.have) || 0))
        if (!whose.watches) this.run()
      }
    }
    return new Response(null, { status: 101, webSocket: theirs } as ResponseInit)
  }

  /**
   * A page gives up a try that takes too long, and begins the next one. The old one can still come, even after it. It
   * must not take the place of the good line: the page would read that it is open in another tab.
   */
  private isOld(id: string, page: string, attempt: number): boolean {
    return this.lines(id).some(line => {
      const whose = whoseIs(line)!
      return page !== '' && whose.page === page && whose.attempt! > attempt
    })
  }

  /** What his line keeps, or why he does not get in. */
  private enter(id: string, ask: Record<string, string>): Whose | string {
    const { new: fresh, played, watch, host } = ask
    const release = releaseOf(ask)
    const name = clean(ask.name ?? '', 24)
    if (id.length < 16) return 'id'
    // A match that has just been cleared is still in our memory
    if (!this.room && (!fresh || this.turn)) return 'gone'
    if (!this.room) void this.ctx.storage.setAlarm(Date.now() + KEEP)
    this.room ??= {
      version: release.version,
      // Who has watched the last match can be the first here. Then the first player is the host, see `tell`
      host: watch ? '' : id,
      playing: false,
      options: {},
      places: SEATS,
      teams: SEATS - 1,
      choice: 1,
      seats: Array(SEATS).fill(null),
      ...(this.env.RECORDS && { record: { id: crypto.randomUUID(), made: Date.now() } }),
    }
    const { seats, playing } = this.room
    if (this.turn >= LONGEST) return 'over'
    if (this.room.kicked?.includes(id)) return 'kicked'
    const runs = playing && seats.some(player => player && !player.out)
    const back = seats.find(player => player?.id === id)
    // A match is played once. After it the pages go on to another room
    if (playing && !runs && !back) return 'over'
    if (playing ? release.version !== this.room.version : !this.fits(id, release)) return 'version'
    if (host) this.room.owner ??= id
    const away = this.forget(id)
    if (back && !(runs && back.out && !played)) {
      back.heard = this.due()
      // Ready was the page that he had before
      if (back.version !== release.version) back.ready = false
      if (name && !playing) back.name = name
      Object.assign(back, release)
      return { id }
    }
    const others = this.watchers().filter(one => one.id !== id)
    if (seats.filter(Boolean).length + others.length >= PEOPLE) return 'full'
    const number = away?.number ?? this.numbers.get(id) ?? this.newNumber()
    this.numbers.set(id, number)
    // After a sleep he can be the only one who knows it, and nobody else may get it
    this.number = Math.max(this.number, number)
    const who = { id, number, ...release }
    // Several can come without a name, and the others have to tell them apart
    const called = name || `Guest ${number}`
    // The host can have moved him while his page was away
    const watches = watch || away?.watches
    if (
      !playing &&
      !watches &&
      this.sit({ ...who, name: called }, Number(ask.seat), Number(ask.team))
    ) {
      this.changed()
      return { id }
    }
    return { ...who, watches: called }
  }

  /**
   * Those who wait may have several versions of the game, and all but the newest read that they have to update. A page
   * that does not say its time knows nothing of this. So it only meets others like it, with its own version.
   */
  private fits(id: string, { version, time }: Release) {
    const others = [...this.room!.seats, ...this.watchers()].filter(one => one && one.id !== id)
    return others.every(one => (time ? one!.time : !one!.time && one!.version === version))
  }

  webSocketMessage(line: Line, message: string | ArrayBuffer) {
    const whose = whoseIs(line)
    // A line that we have closed can still bring something. What counts there is what the new line says
    if (!whose) return
    const { id, watches } = whose
    const onlyWatches = watches && this.room?.playing
    const size = typeof message === 'string' ? message.length : message.byteLength
    const isCamera = typeof message !== 'string' && size === CAMERA
    const isFree = isCamera && this.may(`camera of ${id}`, 1, CAMERAS, CAMERAS_BURST)
    if (size > LARGEST || !(isFree || this.may(id, Math.ceil((size + 1) / PIECE)))) {
      this.refuse(line, 'flood')
      return onlyWatches ? this.show() : this.lost(id, whose)
    }
    if (onlyWatches) {
      if (typeof message !== 'string' && size === SUM) this.compare(message, line, id)
      return
    }
    if (!this.room?.playing) this.sweep(id)
    const seat = this.seatOf(id)
    const player = this.room?.seats[seat]
    if (!player && !watches) return
    if (player) this.hears(player)
    if (message === 'here') return
    if (typeof message === 'string') {
      const said = parsed(message)
      if (typeof said?.trip === 'number') this.measured(line, said.trip)
      else if (said) this.say(id, said)
    } else if (!player) return
    else if (size === ORDER) {
      const packet = new Uint8Array(message)
      if (!player.out && ALLOWED.has(packet[12]!)) this.order(seat, packet)
    } else if (size === SUM) {
      // The world of somebody who is out goes its own way
      if (!player.out) this.compare(message)
    } else if (isFree && !player.out) this.showCamera(seat, message)
  }

  /** A word of him, whatever it is. The clock may have stood because nobody was heard. */
  private hears(player: Player) {
    const wasQuiet = this.turn - player.heard > QUIET
    // After a stop that is later than the last turn
    player.heard = this.due()
    if (!this.room!.playing) return
    if (wasQuiet) this.show()
    if (!player.out) this.run()
  }

  /**
   * To the spectators alone, or a player would see where another one looks. It is no part of the match, and nothing
   * is kept. As text, because an older page takes bytes for orders.
   */
  private showCamera(seat: number, message: ArrayBuffer) {
    if (!this.room!.playing) return
    const camera = btoa(String.fromCharCode(...new Uint8Array(message)))
    const text = JSON.stringify({ camera, from: seat })
    for (const line of this.lines()) if (whoseIs(line)!.watches) line.send(text)
  }

  /** The first player says what the sum of a turn is. If a spectator has another one, only he hears of it. */
  private compare(message: ArrayBuffer, watcher?: Line, id = '') {
    const [turn, sum] = new Uint32Array(message) as unknown as [number, number]
    if (turn > this.turn || turn < this.turn - COMPARED || turn <= this.heals.until) return
    const first = this.sums.get(turn) ?? sum
    const heals = watcher ? (this.healing.get(id) ?? { until: 0, pause: PAUSE }) : this.heals
    if (!watcher) this.sums.set(turn, first)
    if (!watcher && this.room!.record) this.allSums.set(turn, first)
    if (first !== sum && turn > heals.until) {
      heals.until = this.turn + heals.pause
      heals.pause *= 2
      const differs = JSON.stringify({ differs: turn })
      if (!watcher) {
        this.differs++
        this.send(differs)
      } else {
        this.healing.set(id, heals)
        watcher.send(differs)
      }
    }
    if (this.sums.size > 64) this.sums.delete(this.sums.keys().next().value!)
  }

  /** Everybody hears of it with the room, but not if it is about the same as before. */
  private measured(line: Line, trip: number) {
    const whose = whoseIs(line)!
    const rounded = Math.min(Math.max(Math.round(trip / 5) * 5, 0), 9995)
    if (this.room?.record) measure(this.aboutOf(whose.id), rounded)
    if (whose.trip === rounded) return
    line.serializeAttachment({ ...whose, trip: rounded } satisfies Whose)
    this.trips ??= setTimeout(() => {
      this.trips = undefined
      if (this.room) this.show()
    }, TOGETHER)
  }

  private may(what: string, count: number, rate = RATE, burst = BURST) {
    const now = Date.now()
    const { many, at } = this.left.get(what) ?? { many: burst, at: now }
    const left = Math.min(burst, many + ((now - at) / 1000) * rate)
    if (left < count) return false
    this.left.set(what, { many: left - count, at: now })
    return true
  }

  /** Gives an order its turn: the one that it asks for, but never before the player's last one or far ahead. */
  private order(seat: number, packet: Uint8Array) {
    const last = this.last[seat]!
    // While we stood still the page went on
    const latest = this.due() + AHEAD
    let turn = Math.max(this.turn + 1, last.turn, Math.min(turnOf(packet), latest))
    if (turn === last.turn && last.many === MOST) turn++
    if (!this.room!.playing || (turn > latest && packet !== GONE)) return
    this.last[seat] = { turn, many: turn === last.turn ? last.many + 1 : 1 }
    const record = new Uint8Array(RECORD)
    new DataView(record.buffer).setUint32(0, turn, true)
    record[4] = seat
    record.set(packet, 5)
    this.send(joined([this.closed(), record]))
    this.keep(`log${String(this.log.push(record)).padStart(7, '0')}`, record)
  }
  /** Writes at once, but without holding back what we send until it is safe, as `store.put` does. */
  private keep(key: string, value: unknown) {
    void this.ctx.storage.put(key, value, { allowUnconfirmed: true })
  }

  /** What somebody says that is not an order. In a match that is only a player. */
  private say(id: string, said: Record<string, unknown>) {
    const room = this.room!
    const { playing, seats } = room
    const isHost = id === room.host
    const seat = this.seatOf(id)
    const player = seats[seat]
    if (typeof said.chat === 'string')
      this.send(JSON.stringify({ chat: clean(said.chat, 200), from: this.numberOf(id) }))
    // A word of its own, so that a server of before tells nobody instead of everybody
    if (typeof said.ally === 'string' && player)
      this.sendTeam(player, { chat: clean(said.ally, 200), from: seat, team: true })
    const shows = isPlace(said.beacon) && playing && player && !player.out
    if (shows && this.may(`beacon of ${id}`, 1, BEACONS, BEACONS_BURST))
      this.sendTeam(player, { beacon: said.beacon, from: seat })
    if (said.leave) {
      this.forget(id)
      if (seat >= 0) return this.leave(seat, 'gave up')
      for (const line of this.lines(id)) line.serializeAttachment({ id } satisfies Whose)
      return this.tell()
    }
    if (playing && player && said.health !== undefined && room.record) {
      const [health, about] = [healthOf(said.health), this.aboutOf(id)]
      // What he says first counts, also after a reload
      const result = about.health?.result ?? health?.result
      if (health) about.health = { ...health, ...(result && { result }) }
      // Only for the records. All can leave in the turn of the end, and then nothing else tells of it
      if (health?.result === 'won' && !player.out && !this.isWon) {
        this.finish()
        this.keepReplay()
      }
      return this.note()
    }
    if (playing && player && said.minute !== undefined) return this.keepMinute(seat, said.minute)
    if (playing && player && said.track !== undefined) return this.keepTrack(seat, said.track)
    if (playing) return
    if ('updates' in said) this.update(id, said.updates === true)
    if (typeof said.name === 'string') this.rename(id, clean(said.name, 24))
    // Of what has changed meanwhile he knows nothing
    if (player && 'ready' in said) player.ready = said.ready === room.choice
    // Everybody moves himself, and the host all
    const whom = said.who === undefined ? id : isHost ? this.idOf(said.who) : undefined
    let changes = whom !== undefined && this.move(whom, said, isHost)
    if (isHost && said.options) {
      room.options = said.options
      this.fit(said.places)
      changes = true
    }
    if (changes) this.changed()
    const guest = isHost ? this.idOf(said.kick) : undefined
    if (guest && guest !== id) {
      const from = this.seatOf(guest)
      this.forget(guest)
      room.kicked = [...(room.kicked ?? []), guest]
      for (const line of this.lines(guest)) this.refuse(line, 'kicked')
      if (from >= 0) return this.leave(from)
    }
    if (isHost && said.start) {
      // Who has just lost his line is not ready, so the match waits for him if he plays
      const all = seats.flatMap(one => one ?? [])
      const versions = new Set([...all, ...this.watchers()].map(one => one.version))
      const isSame = versions.size === 1 && !room.away?.some(one => !one.breaks)
      const isFight = new Set(all.map(({ team }) => team)).size > 1
      if (isSame && isFight && all.every(({ ready }) => ready)) {
        delete room.away
        room.version = all[0]!.version
        room.playing = true
        if (room.record) room.record.began = Date.now()
        this.tell()
        return this.run()
      }
    }
    this.tell()
  }

  /** He says it before his page loads a new version, or that it does not. */
  private update(id: string, updates: boolean) {
    this.forget(id)
    if (updates) this.waitFor(id, UPDATES)
  }
  /** His place stays, if it does not already. Who comes back may be a new page, so he is not ready. */
  private waitFor(id: string, time: number) {
    const room = this.room!
    if (this.awayOf(id)) return
    const player = room.seats[this.seatOf(id)]
    if (player) player.ready = false
    const one: Away = { id, until: Date.now() + time, breaks: time === BREAKS }
    room.away = [...(room.away ?? []), one].toSorted((a, b) => a.until - b.until)
    this.watchAway()
  }
  private awayOf(id: string) {
    return this.room!.away?.find(one => one.id === id)
  }
  /** He is back, or gone for good. */
  private forget(id: string) {
    const found = this.awayOf(id)
    if (found) this.room!.away = this.room!.away!.filter(one => one !== found)
    return found
  }
  /** Who is not back in time has left. */
  private watchAway() {
    clearTimeout(this.waits)
    const [next] = this.room!.away ?? []
    if (!next) return
    this.waits = setTimeout(() => {
      this.waits = undefined
      // Meanwhile he can be back, or the room gone
      const [first] = this.room?.away ?? []
      if (!first) return
      if (first.until <= Date.now()) {
        this.forget(first.id)
        if (this.lines(first.id).length) this.tell()
        else this.gone(first.id)
      }
      this.watchAway()
    }, next.until - Date.now())
  }

  /** Who plays, where or with whom is not what they have seen, so nobody is ready for it. */
  private changed() {
    this.room!.choice++
    for (const one of this.room!.seats) {
      if (!one) continue
      one.ready = false
      delete one.wants
    }
  }

  /**
   * Another place in the waiting room: `{watch}`, `{seat}`, `{team}`, a number that no team has had for a new one.
   * Two change their seats when both want that, or by the host at once. False: nothing has changed. A guest can do
   * it only a few times in a row, but saying yes to another one is always free.
   */
  private move(id: string, { watch, seat, team }: Record<string, unknown>, byHost: boolean) {
    const { seats, places } = this.room!
    const from = this.seatOf(id)
    const player = seats[from]
    const [to, side] = [seat, team].map(one => (typeof one === 'number' ? one : NaN)) as [
      number,
      number,
    ]
    const may = () => byHost || this.may(`moves of ${id}`, 1, MOVES, MOVES_BURST)
    if (watch) return player && may() ? this.stand(player) : false
    if (Number.isNaN(to) && Number.isNaN(side)) return false
    if (!player) {
      const [line] = this.lines(id)
      // He updates
      if (!line || !seats.slice(0, places).includes(null) || !may()) return false
      const { watches: name, number, trip, version, time, since, country } = whoseIs(line)!
      const who = { id, number: number!, version: version ?? this.room!.version, time }
      if (!name || !this.sit({ ...who, name }, to, side)) return false
      line.serializeAttachment({ id, trip, since, country } satisfies Whose)
      return true
    }
    const isAlone = seats.every(one => one === player || one?.team !== player.team)
    const changes = !Number.isNaN(side) && side !== player.team && (this.isTeam(side) || !isAlone)
    const other = to < places ? seats[to] : undefined
    const stays = other === undefined || other === player
    const agrees = other?.wants === from
    if ((changes || !(stays || agrees || player.wants === to)) && !may()) return false
    delete player.wants
    if (changes) player.team = this.isTeam(side) ? side : ++this.room!.teams
    if (stays) return changes
    if (other && !byHost && !agrees) {
      player.wants = to
      return changes
    }
    seats[to] = player
    seats[from] = other
    return true
  }
  /** A seat for somebody who has none: this one, or the first that is free. */
  private sit(
    who: Pick<Player, 'id' | 'name' | 'number' | keyof Release>,
    wish: number,
    side: number
  ) {
    const { seats, places } = this.room!
    const seat = wish < places && seats[wish] === null ? wish : seats.indexOf(null)
    if (seat < 0 || seat >= places) return false
    const team = this.isTeam(side) ? side : ++this.room!.teams
    seats[seat] = { ...who, ready: false, out: false, heard: this.turn, team }
    return true
  }
  /** From now on he watches. */
  private stand({ id, number, name: watches, version, time }: Player) {
    const { seats } = this.room!
    seats[this.seatOf(id)] = null
    const lines = this.lines(id)
    const who = { watches, number, version, time }
    for (const line of lines)
      line.serializeAttachment({ ...whoseIs(line)!, ...who } satisfies Whose)
    if (!lines.length) Object.assign(this.awayOf(id) ?? {}, who)
    return true
  }
  /** Another map. Whose seat it does not have gets another one, or he watches. An older page does not say `places`. */
  private fit(places: unknown) {
    const { seats } = this.room!
    const count = [2, 3, 4].find(one => one === places) ?? SEATS
    this.room!.places = count
    for (const [seat, player] of seats.entries()) {
      if (!player || seat < count) continue
      const free = seats.indexOf(null)
      if (free < 0 || free >= count) this.stand(player)
      else [seats[free], seats[seat]] = [player, null]
    }
  }
  private rename(id: string, name: string) {
    const player = this.room!.seats[this.seatOf(id)]
    if (!name) return
    if (player) player.name = name
    else
      for (const line of this.lines(id))
        line.serializeAttachment({ ...whoseIs(line)!, watches: name } satisfies Whose)
  }

  private leave(seat: number, how: How = 'gone') {
    const { room } = this
    if (room!.playing) {
      if (room!.seats[seat]!.out) return
      this.order(seat, GONE)
      room!.seats[seat]!.out = true
      const { id, team } = room!.seats[seat]!
      const about = this.aboutOf(id)
      about.out ??= this.turn
      const others = room!.seats.flatMap(one => (one && !one.out && one.team !== team ? one : []))
      const isGone = (one: Player) => !this.players(one.id).length && this.turn - one.heard > ALONE
      const isAlone = others.length > 0 && others.every(isGone)
      // The last ones only close the page of a match that is over. Who has nobody to play against does not give up
      if (!this.isWon && how === 'gave up' && isAlone)
        for (const one of others) this.aboutOf(one.id).how ??= 'gone'
      else if (!this.isWon) about.how = how
    } else {
      room!.seats[seat] = null
      this.changed()
    }
    this.tell()
  }

  /** He is not here any more. In a match his seat stays. */
  private gone(id: string) {
    const seat = this.seatOf(id)
    if (seat >= 0 && !this.room!.playing) this.leave(seat)
    else this.tell()
  }

  webSocketClose(line: Line) {
    const whose = whoseIs(line)
    const { id, watches } = whose ?? {}
    line.close(1000)
    if (watches && this.room?.playing) return this.show()
    const others = this.keepers().filter(one => one !== line)
    // A line that was refused can be that of a spectator. Each alarm is a write
    if (id && !others.length && this.room) void this.ctx.storage.setAlarm(Date.now() + KEEP)
    if (id && !others.some(one => whoseIs(one)?.id === id)) this.lost(id, whose!)
  }
  /** Then no close follows. */
  webSocketError(line: Line) {
    this.webSocketClose(line)
  }
  /**
   * A player without a line keeps his seat in a match. In the waiting room everybody keeps his place for a moment, so
   * a short break or a reload changes nothing for the others.
   */
  private lost(id: string, whose?: Whose) {
    if (!this.room) return
    const player = this.room.seats[this.seatOf(id)]
    if (player) this.broke(player)
    if (!this.room.playing && (whose?.watches || this.seatOf(id) >= 0)) {
      this.waitFor(id, BREAKS)
      if (whose?.watches) Object.assign(this.awayOf(id)!, whose)
    }
    this.tell()
  }

  /**
   * A phone that sleeps can leave its line open without a word. We close it, so its page comes again when it wakes up.
   * Nothing wakes us for this, so it is looked at when somebody else comes or speaks. `but`: he does so just now.
   */
  private sweep(but?: string) {
    for (const line of this.lines()) {
      const { id, since = Infinity } = whoseIs(line)!
      const heard = this.ctx.getWebSocketAutoResponseTimestamp(line)?.getTime() ?? since
      if (id === but || Date.now() - heard <= SILENT) continue
      line.serializeAttachment(null)
      line.close(1000)
      this.forget(id)
      this.gone(id)
    }
  }

  /** Nobody has been here for a while. A restart can also leave the room empty, for a moment. */
  async alarm() {
    const { at } = this.store.get<{ at: number }>('clock') ?? { at: 0 }
    const next = (this.keepers().length ? Date.now() : at) + KEEP
    this.sweep()
    if (next > Date.now()) return this.ctx.storage.setAlarm(next)
    // Only spectators can still be here
    for (const line of this.lines()) this.refuse(line, 'gone')
    this.ended ||= at || Date.now()
    this.note(true, true)
    this.keepReplay()
    this.room = undefined
    await this.ctx.storage.deleteAll()
  }

  private run() {
    if (this.timer) return
    this.began = Date.now() - this.turn * LENGTH
    this.mark()
    this.wait()
  }
  /** When this turn had its time. It can come later, and then the next ones catch up. */
  private mark() {
    const at = this.timer ? this.began + this.turn * LENGTH : Date.now()
    this.keep('clock', { turn: this.turn, at })
  }
  /** The turn that it should be by now. After a stop that is too long to catch up, this one: the clock goes on from it. */
  private due(): number {
    const late = Date.now() - this.began - this.turn * LENGTH
    const catches = this.timer && late < CATCHES_UP
    return this.turn + (catches ? Math.max(Math.floor(late / LENGTH), 0) : 0)
  }
  /** Each turn has its time since the beginning, so a late one does not move the next. */
  private wait(time = this.began + (this.turn + 1) * LENGTH - Date.now()) {
    this.timer = setTimeout(() => this.close(), time)
  }

  /** The end of a turn, and after a stop of all that are due. */
  private close() {
    const late = Date.now() - this.began - (this.turn + 1) * LENGTH
    if (late > STOOD && !this.listened) {
      this.listened = true
      return this.wait(LISTENS)
    }
    this.listened = false
    if (late >= CATCHES_UP) this.began += late
    do if (!this.closeTurn()) return
    while (this.turn < this.due())
    this.wait()
  }
  /**
   * The end of a turn. We never wait for somebody: who is late has his order in a later turn. But if no player is
   * heard, for example because the net of one house is gone, the clock stands, or all of them would be out. Once one
   * team is left it is decided, and goes on to its end. False: the clock stands.
   */
  private closeTurn(): boolean {
    const { seats } = this.room!
    const left = seats.flatMap(one => (one && !one.out ? one : []))
    const isDecided = left.every(({ team }) => team === left[0]!.team)
    const isHeard = left.some(({ heard }) => this.turn - heard < ALONE)
    if (this.turn >= LONGEST) for (const line of this.lines()) this.refuse(line, 'over')
    if (!this.players().length || !left.length || !(isHeard || isDecided)) {
      this.timer = undefined
      this.mark()
      // Maybe for good, and a place where nobody is forgets the sums
      this.keepReplay()
      return false
    }
    const turn = ++this.turn
    if (isDecided && !this.decided) {
      this.decided = turn
      this.finish()
      this.note()
      this.keepReplay()
    }
    if (turn % MINUTE === 0) this.note(true)
    if (turn % MARK === 0) this.mark()
    // A turn counts for the players, so its orders have to be safe from a sudden end of this object
    void this.ctx.storage.sync().then(() => {
      this.told = turn
      this.send(this.closed())
    })
    seats.forEach((player, seat) => {
      const quiet = player ? turn - player.heard : 0
      if (this.decided ? Math.min(quiet, turn - this.decided) > DECIDED : quiet > PATIENCE)
        this.leave(seat)
      else if (quiet === QUIET + 1) this.show()
    })
    return true
  }

  private closed() {
    return new Uint8Array(Uint32Array.of(this.told).buffer)
  }
  /** The orders of all turns after the turn `have`, also of those that are not closed yet. */
  private news(have: number) {
    return joined([this.closed(), ...this.log.filter(record => turnOf(record) > have)])
  }

  /** Everybody hears how the room is, and it is written down, if that is new. */
  private tell() {
    const room = this.room!
    const { playing } = room
    const players = room.seats.flatMap(one => one ?? [])
    // A host who is not here cannot start the match. One who watches can
    const isHere = (id?: string) => [...players, ...this.watchers()].some(one => one.id === id)
    if (!playing && isHere(room.owner)) room.host = room.owner!
    else if (!playing && players[0] && !isHere(room.host)) room.host = players[0].id
    const text = JSON.stringify(room)
    if (text !== this.stored) this.store.put('room', room)
    this.stored = text
    this.show()
  }
  private show() {
    const { seats, host, playing, options, choice } = this.room!
    const watchers = this.watchers()
    const all = [...seats.flatMap(one => one ?? []), ...watchers]
    const newest = all.toSorted((a, b) => (b.time ?? 0) - (a.time ?? 0))[0]
    const pageOf = ({ id, version }: Player | (typeof watchers)[0]): Page => {
      const away = this.awayOf(id)
      return {
        old: version !== newest!.version || undefined,
        updates: (away && !away.breaks) || undefined,
      }
    }
    const shown = seats.map(one => {
      if (!one) return null
      const [line] = this.players(one.id)
      const { number, name, ready, out, team, wants } = one
      const trip = line && whoseIs(line)?.trip
      // A short break is no news. He is not ready, and that is what the others wait for
      const here = playing
        ? Boolean(line) && this.turn - one.heard <= QUIET
        : Boolean(line || this.awayOf(one.id)?.breaks)
      return { number, name, ready, out, team, wants, here, trip, ...pageOf(one) }
    })
    const watching = watchers.map(one => ({
      who: one.number!,
      name: one.watches!,
      trip: one.trip,
      ...pageOf(one),
    }))
    const told = {
      seats: shown,
      host: this.numberOf(host),
      playing,
      options,
      choice,
      cameras: (playing && watching.length > 0) || undefined,
      watching,
      watchers: watching.map(({ name }) => name),
    }
    this.note()
    const text = JSON.stringify(told)
    if (text === this.shown) return
    this.shown = text
    for (const line of this.lines()) {
      const you = this.numberOf(whoseIs(line)!.id)
      line.send(JSON.stringify({ ...told, you } satisfies Told))
    }
  }

  private aboutOf(id: string) {
    const found = this.about.get(id) ?? { trips: [], breaks: 0 }
    this.about.set(id, found)
    return found
  }
  private finish() {
    this.isWon = true
    this.ended ||= Date.now()
  }
  /** His line has ended while he plays. */
  private broke({ id, out }: Player) {
    if (this.room!.playing && !out && !this.isWon) this.aboutOf(id).breaks++
  }
  /**
   * So that the match can be played again. When it is won or decided, when its clock stops, and when the room goes:
   * each can be the last one. Nothing of it can reach the match, as in `note`.
   */
  private keepReplay() {
    const { room, env } = this
    if (!env.RECORDS || !room?.record?.began || !this.log.length) return
    try {
      const { map, seed } = room.options as { map?: unknown; seed?: unknown }
      const { seats, places } = room
      // As app/match/plan.ts makes it on each page
      const teams = [...new Set(seats.flatMap(one => one?.team ?? []))].toSorted((a, b) => a - b)
      const plan = {
        map,
        seed,
        seat: -1,
        teams: seats.map(one => (one ? 2 + teams.indexOf(one.team) : 1)),
        empty: seats.flatMap((one, seat) => (one || seat >= places ? [] : [seat])),
        names: seats.map(one => one?.name),
        version: room.version,
        out: seats.map(one => one?.out ?? false),
      }
      const time = seats.find(Boolean)?.time
      // An object that is built again stands at a turn that nobody has played
      const turns = this.began
        ? this.turn
        : this.log.reduce(
            (last, order) => Math.max(last, turnOf(order)),
            this.store.get<{ turn: number }>('clock')!.turn
          )
      const all = { room: room.record.id, turns, time, plan, orders: this.log, sums: this.allSums }
      this.ctx.waitUntil(keep(env.RECORDS, all).catch(() => {}))
    } catch {}
  }
  /** A match never waits for it, as in `note`. */
  private keepMinute(seat: number, said: unknown) {
    const { room, env } = this
    const minute = minuteOf(said)
    if (!env.RECORDS || !room?.record?.began || !minute) return
    if (!this.may(`minutes of ${seat}`, 1, MINUTES, MINUTES_BURST)) return
    this.ctx.waitUntil(keepMinute(env.RECORDS, room.record.id, seat, minute).catch(() => {}))
  }
  private keepTrack(seat: number, track: unknown) {
    const { room, env } = this
    if (!env.RECORDS || !room?.record?.began || !isTrack(track)) return
    if (!this.may(`tracks of ${seat}`, 1, TRACKS, TRACKS_BURST)) return
    // In the order in which they come, also after a restart
    this.part = Math.max(Date.now(), this.part + 1)
    this.ctx.waitUntil(
      keepTrack(env.RECORDS, room.record.id, seat, this.part, track).catch(() => {})
    )
  }
  /** All who are here or have a seat, as the records have them. */
  private everybody(isOver = false): Person[] {
    const { seats, record } = this.room!
    const person = (id: string, name: string, team?: number) => {
      const [line] = this.lines(id)
      const { out, how, health, ...lines } = this.aboutOf(id)
      const here = line !== undefined && !isOver
      const country = line && whoseIs(line)!.country
      const key = keyOf(record!.id, id)
      return { key, name, team, country, here, out, how: health?.result ?? how, lines, health }
    }
    return [
      ...seats.flatMap(one => (one ? person(one.id, one.name, one.team) : [])),
      ...this.watchers().map(one => person(one.id, one.watches!)),
    ]
  }
  /** What makes a new entry, and what of it at once. */
  private newsOf(people: Person[], state: Stage) {
    const { map } = this.room!.options as { map?: unknown }
    const who = people.map(({ key, name, team, here, out, how }) => [
      key,
      name,
      team,
      here,
      out,
      how,
    ])
    return { what: JSON.stringify([state, map, who]), urgent: state }
  }
  private stateOf(isOver = false): Stage {
    if (this.isWon) return 'over'
    return isOver ? 'left' : this.room!.playing ? 'plays' : 'waits'
  }
  /**
   * For the records, when somebody comes or goes, when a match begins or is decided, and once in a minute. `isOver`:
   * nobody is here any more. A match never waits for it, and never hears that it did not work.
   */
  private note(always = false, isOver = false) {
    try {
      this.writeDown(always, isOver)
    } catch {}
  }
  private writeDown(always: boolean, isOver: boolean) {
    const { room, env } = this
    if (!env.RECORDS || !room?.record) return
    const [people, state] = [this.everybody(isOver), this.stateOf(isOver)]
    const news = this.newsOf(people, state)
    if (!always && news.what === this.noted.what) return
    const wait = this.noted.at + SOON - Date.now()
    if (!always && wait > 0 && news.urgent === this.noted.urgent) {
      this.later ??= setTimeout(() => {
        this.later = undefined
        if (this.room) this.note()
      }, wait)
      return
    }
    clearTimeout(this.later)
    this.later = undefined
    this.noted = { ...news, at: Date.now() }
    const { map } = room.options as { map?: unknown }
    const { id, made, began } = room.record
    const begins = state === 'plays' && this.turn === 0
    const entry = {
      id,
      made,
      began,
      state,
      begins,
      people,
      ended: this.ended || undefined,
      // A match whose clock stands is not seen, whoever looks at it
      isSeen: state === 'waits' || begins || this.timer !== undefined,
      map: typeof map === 'number' ? map : undefined,
      // An object that is built again stands at a turn that nobody has played
      turns: this.began ? this.turn : 0,
      differs: this.differs,
      version: room.version,
    }
    this.ctx.waitUntil(write(env.RECORDS, entry).catch(() => {}))
    // Those are in there now, and the next ones are added to them
    this.differs = 0
    for (const one of this.about.values()) one.breaks = 0
  }

  private seatOf(id: unknown) {
    return this.room?.seats.findIndex(player => player?.id === id) ?? -1
  }
  /** What the others call him by, and back. */
  private numberOf(id: string) {
    const seat = this.seatOf(id)
    return seat < 0 ? (this.watchers().find(one => one.id === id)?.number ?? -1) : seat
  }
  /** By his number. An older page names a seat, where another one can be by now. */
  private idOf(who: unknown) {
    if (typeof who !== 'number') return undefined
    const { seats } = this.room!
    return (seats[who] ?? [...seats, ...this.watchers()].find(one => one?.number === who))?.id
  }
  private newNumber() {
    const taken = [...this.room!.seats, ...this.watchers()].map(one => one?.number ?? 0)
    return (this.number = Math.max(this.number, ...taken) + 1)
  }
  /** Somebody has it or had it, or it is one of the last match. New ones come after those. */
  private isTeam(team: number) {
    return Number.isInteger(team) && team >= 0 && team <= this.room!.teams
  }

  /** With a message, because the event of the close comes late or never. After a match the page can go on to `next`. */
  private refuse(line: Line, refused: string) {
    const { next } = (this.room?.options ?? {}) as { next?: unknown }
    const isKnown = refused === 'over' && typeof next === 'string' && CODE.test(next)
    line.serializeAttachment(null)
    line.send(JSON.stringify({ refused, next: isKnown ? next : undefined }))
    line.close(4000, refused)
  }
  private send(message: string | Uint8Array) {
    for (const line of this.lines()) line.send(message)
  }
  /** To himself, and to those who still play in his team. Who is out may watch the others, and sees too much. */
  private sendTeam(from: Player, news: object) {
    const text = JSON.stringify(news)
    for (const one of this.room!.seats) {
      const isAlly = one?.team === from.team && !one.out && !from.out
      if (one && (one === from || isAlly)) for (const line of this.lines(one.id)) line.send(text)
    }
  }
  /** Open lines, or that of one. Those that we refuse have no id. */
  private lines(id?: string) {
    return this.ctx.getWebSockets().filter(line => {
      const whose = whoseIs(line)?.id
      return line.readyState === WebSocket.OPEN && whose && (!id || whose === id)
    })
  }
  /** Without the spectators, who keep nothing running. */
  private players(id?: string) {
    return this.lines(id).filter(line => !whoseIs(line)!.watches)
  }
  /** While they have a line the room stays. */
  private keepers() {
    return this.room?.playing ? this.players() : this.lines()
  }
  /** Those who watch, also while they are away for a moment. A line from before a page said its version has that of the room. */
  private watchers() {
    const away = this.room!.away?.filter(({ id }) => !this.lines(id).length) ?? []
    return [...this.lines().map(line => whoseIs(line)!), ...away]
      .filter(whose => whose.watches)
      .map(whose => ({ ...whose, version: whose.version ?? this.room!.version }))
      .toSorted((a, b) => a.number! - b.number!)
  }
}

/** Two numbers of the map. */
const isPlace = (place: unknown): place is [number, number] =>
  Array.isArray(place) &&
  place.length === 2 &&
  place.every(one => Number.isInteger(one) && one >= 0 && one < 0x10000)
const whoseIs = (line: Line) => line.deserializeAttachment() as Whose | null

function parsed(text: string): Record<string, unknown> | undefined {
  try {
    const said: unknown = JSON.parse(text)
    if (said && typeof said === 'object') return said as Record<string, unknown>
  } catch {} // not ours
}
/** What a page says of its version. A time that cannot be is none. */
function releaseOf({ version = '', time }: Record<string, string>): Release {
  const at = Number(time)
  const isTime = Number.isInteger(at) && at > 0 && at * 1000 < Date.now() + EARLY
  return { version: version.slice(0, 40), time: isTime ? at : undefined }
}
const clean = (text: string, most: number) => text.replace(/\p{C}/gu, '').trim().slice(0, most)
/** The turn stands first, in an order as in a record. */
const turnOf = (bytes: Uint8Array) =>
  new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
function joined(parts: Uint8Array[]) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}
