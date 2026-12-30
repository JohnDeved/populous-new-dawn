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
 * The text `ping` is answered with `pong` by the platform, without us. Every other text is JSON, see `say`
 * and `fetch`.
 *
 * A page that hears of a turn answers once a second, with `here` if it has nothing else to say. It does so
 * even while it is hidden or catches up. Who says nothing for a minute is out, and pings do not count.
 *
 * Who comes while the match runs and does not play in it is a spectator. He gets all that the players get.
 * Of what he says only his sums are read, and the answer is for him alone.
 */
import {
  DurableObject,
  type Line,
  type Namespace,
  type RateLimit,
  type State,
} from 'cloudflare:workers'
import { ALLOWED } from '../bridge/match-orders.ts'

const SECOND = 12 // turns
const LENGTH = 1000 / SECOND // milliseconds of a turn
const [ORDER, RECORD, SUM] = [15, 20, 8] // bytes
/** What the original sends for a player who is gone. His people die. */
const GONE = Uint8Array.of(0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0x1c, 0, 0)
/** How many turns ahead a player may order, and orders of one player in a turn. */
const [AHEAD, MOST] = [2 * SECOND, 8]
/** Turns without a word until a player is out. Milliseconds that an empty room stays. */
const [PATIENCE, KEEP] = [60 * SECOND, 60 * 60_000]
/** Turns between two marks of the clock. More of them cost more of the free writes. */
const MARK = 10 * SECOND
const LONGEST = 4 * 60 * 60 * SECOND
/** Turns after a difference until the next one counts. */
const PAUSE = 10 * SECOND
/**
 * Messages of a player in a second, and at once. The fastest has 12 orders, a sum and a word in a second.
 * After a hole in his line all of them come together, and after a minute he is out. A longer one, such as a
 * line of chat, counts as one for each `PIECE` bytes.
 */
const [RATE, BURST, PIECE] = [30, 1000, 20]
/** Milliseconds in which new ways of several players come together, so that they make one message. */
const TOGETHER = 1000
/** Letters of a text, or bytes. Lines of one room, also those that are being closed, until nobody new gets in. */
const [LARGEST, LINES] = [2000, 16]
/** Spectators at once. With four players there is still room for lines that are being closed. */
const WATCHERS = 8
const OURS =
  /^https:\/\/(stonehead\.app|([a-z0-9-]+-)?stonehead\.webtorrent\.workers\.dev)$|^http:\/\/localhost(:\d+)?$/
/** What an error says when the free day is used up. Then no object starts, and those that run cannot write. */
const LIMIT = /free tier|daily/i
/** Where an object can be: developers.cloudflare.com/durable-objects/reference/data-location */
const PLACES = 'wnam enam sam weur eeur apac apac-ne apac-se oc afr me'.split(' ')

interface Player {
  id: string // only he and we know it. With it he gets his seat back
  name: string
  ready: boolean
  out: boolean
  heard: number // the turn of his last message
}
/** What a line keeps while we sleep. The way of its player there and back is never written down. */
interface Whose {
  id: string
  trip?: number
  watches?: string // the name of a spectator. A player has none
}
/** Until this turn sums are not compared, because a page begins anew from the log after a difference. */
interface Heals {
  until: number
  /** Turns until then. Each time twice as many, or one page with wrong sums keeps all others busy. */
  pause: number
}
interface Room {
  version: string
  host: string
  playing: boolean
  options: unknown
  choice: number // one more with each change of the options or of a seat
  seats: (Player | null)[]
}
/** What a page reads of the room. */
export interface Told {
  /** `trip`: the way to us and back in milliseconds, as his page has measured it. */
  seats: (null | { name: string; ready: boolean; out: boolean; here: boolean; trip?: number })[]
  you: number
  host: number
  playing: boolean
  options: unknown
  choice: number
  /** The names of the spectators. */
  watchers: string[]
}

export default {
  /** /match/CODE?near=PLACE and what `Match.fetch` takes. Who knows the code can come in, so it is a long one. */
  async fetch(request: Request, env: { JOINS: RateLimit }, ctx: { exports: { Match: Namespace } }) {
    const { pathname, searchParams } = new URL(request.url)
    const code = pathname.match(/^\/match\/([a-z0-9]{10,20})$/)?.[1]
    const origin = request.headers.get('Origin')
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

export class Match extends DurableObject<unknown> {
  private readonly store = this.ctx.storage.kv
  private room = this.store.get<Room>('room')
  /** Closed turns, and those that the players know of. */
  private turn = this.room?.playing ? this.resumed() : 0
  private told = this.turn
  /** All orders as they go to the players, in the order in which they came. */
  private readonly log = Array.from(this.store.list<Uint8Array>({ prefix: 'log' }), one => one[1])
  /** The turn of each player's last order, and how many he has in it. */
  private readonly last = [0, 1, 2, 3].map(() => ({ turn: 0, many: 0 }))
  private readonly sums = new Map<number, number>()
  /** All together after a difference between players, and each spectator after one of his own. */
  private readonly heals: Heals = { until: 0, pause: PAUSE }
  private readonly healing = new Map<string, Heals>()
  private began = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Somebody has a new way, and nobody knows it yet. */
  private trips: ReturnType<typeof setTimeout> | undefined
  /** How many messages each player may still send, and when that was so. */
  private readonly left = new Map<unknown, { many: number; at: number }>()

  constructor(ctx: State, env: unknown) {
    super(ctx, env)
    // Keeps the line of somebody who waits in a room, and tells a page how long its way is, without waking us
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    // After a restart everybody has his whole minute to come back
    for (const player of this.room?.seats ?? []) if (player) player.heard = this.turn
  }

  /**
   * The turn after a restart: where the match would be by now, but not further than one mark. The clock may
   * have been late by a second, and orders were announced for turns ahead. All of that has to be over, so no
   * turn gets orders twice, and nobody overtakes what he has ordered before.
   */
  private resumed() {
    const { turn, at } = this.store.get<{ turn: number; at: number }>('clock')!
    return turn + Math.min(Math.ceil((Date.now() - at) / LENGTH), MARK) + SECOND + AHEAD
  }

  /**
   * Somebody comes, or comes back: ?id=&name=&version=&have=turns that he has already. &new=1 makes the room.
   * &played=1 says that this page has played here, so it goes on as it was, also if its player is out by now.
   */
  fetch(request: Request): Response {
    const ask = Object.fromEntries(new URL(request.url).searchParams)
    const id = (ask.id ?? '').slice(0, 40)
    // Closed lines can count for a while, so they must not keep a player from his seat
    const known = this.room?.seats.some(player => player?.id === id)
    if (!known && this.ctx.getWebSockets().length >= LINES) return new Response('', { status: 503 })
    const { 0: theirs, 1: ours } = new WebSocketPair()
    this.ctx.acceptWebSocket(ours)
    const whose = this.enter(id, ask)
    if (typeof whose === 'string') refuse(ours, whose)
    else {
      for (const old of this.lines(id)) refuse(old, 'again')
      ours.serializeAttachment(whose)
      if (whose.watches) this.show()
      else this.tell()
      if (this.room!.playing) {
        ours.send(this.news(Number(ask.have) || 0))
        if (!whose.watches) this.run()
      }
    }
    return new Response(null, { status: 101, webSocket: theirs } as ResponseInit)
  }

  /** What his line keeps, or why he does not get in. */
  private enter(id: string, ask: Record<string, string>): Whose | string {
    const { version = '', new: fresh, played } = ask
    const name = clean(ask.name ?? '', 24) || 'Guest'
    if (id.length < 16) return 'id'
    // A match that has just been cleared is still in our memory
    if (!this.room && (!fresh || this.turn)) return 'gone'
    if (!this.room) void this.ctx.storage.setAlarm(Date.now() + KEEP)
    this.room ??= {
      version,
      host: id,
      playing: false,
      options: {},
      choice: 1,
      seats: [null, null, null, null],
    }
    const { seats, playing } = this.room
    if (!seats.some(Boolean)) this.room.version = version
    if (version !== this.room.version) return 'version'
    const runs = playing && seats.some(player => player && !player.out)
    const back = seats.find(player => player?.id === id)
    if (back && !(runs && back.out && !played)) {
      back.heard = this.turn
      return { id }
    }
    // A match is played once. After it the pages go on to another room
    if (playing && !runs) return 'over'
    if (playing) {
      const others = this.watchers().filter(one => one.id !== id)
      return others.length < WATCHERS ? { id, watches: name } : 'full'
    }
    const free = seats.indexOf(null)
    if (free < 0) return 'full'
    seats[free] = { id, name, ready: false, out: false, heard: 0 }
    return { id }
  }

  webSocketMessage(line: Line, message: string | ArrayBuffer) {
    const { id, watches } = whoseIs(line) ?? {}
    // A line that we have closed can still bring something. What counts there is what the new line says
    if (!id) return
    const size = typeof message === 'string' ? message.length : message.byteLength
    if (size > LARGEST || !this.may(id, Math.ceil((size + 1) / PIECE))) {
      refuse(line, 'flood')
      return watches ? this.show() : this.lost(id)
    }
    if (watches) {
      if (typeof message !== 'string' && size === SUM) this.compare(message, line, id)
      return
    }
    const seat = this.room?.seats.findIndex(player => player?.id === id) ?? -1
    if (seat < 0) return
    const player = this.room!.seats[seat]!
    player.heard = this.turn
    if (message === 'here') return
    if (typeof message === 'string') {
      const said = parsed(message)
      if (typeof said?.trip === 'number') this.measured(line, id, said.trip)
      else if (said) this.say(seat, player, said)
    } else if (size === ORDER) {
      const packet = new Uint8Array(message)
      if (!player.out && ALLOWED.has(packet[12]!)) this.order(seat, packet)
    } else if (size === SUM) {
      // The world of somebody who is out goes its own way
      if (!player.out) this.compare(message)
    }
  }

  /** The first player says what the sum of a turn is. If a spectator has another one, only he hears of it. */
  private compare(message: ArrayBuffer, watcher?: Line, id = '') {
    const [turn, sum] = new Uint32Array(message) as unknown as [number, number]
    if (turn > this.turn || turn < this.turn - PATIENCE || turn <= this.heals.until) return
    const first = this.sums.get(turn) ?? sum
    const heals = watcher ? (this.healing.get(id) ?? { until: 0, pause: PAUSE }) : this.heals
    if (!watcher) this.sums.set(turn, first)
    if (first !== sum && turn > heals.until) {
      heals.until = this.turn + heals.pause
      heals.pause *= 2
      const differs = JSON.stringify({ differs: turn })
      if (!watcher) this.send(differs)
      else {
        this.healing.set(id, heals)
        watcher.send(differs)
      }
    }
    if (this.sums.size > 64) this.sums.delete(this.sums.keys().next().value!)
  }

  /** Everybody hears of it with the room, but not if it is about the same as before. */
  private measured(line: Line, id: string, trip: number) {
    const rounded = Math.min(Math.max(Math.round(trip / 5) * 5, 0), 9995)
    if (whoseIs(line)?.trip === rounded) return
    line.serializeAttachment({ id, trip: rounded } satisfies Whose)
    this.trips ??= setTimeout(() => {
      this.trips = undefined
      if (this.room) this.show()
    }, TOGETHER)
  }

  private may(id: unknown, count: number) {
    const now = Date.now()
    const { many, at } = this.left.get(id) ?? { many: BURST, at: now }
    const left = Math.min(BURST, many + ((now - at) / 1000) * RATE)
    this.left.set(id, { many: Math.max(0, left - count), at: now })
    return left >= count
  }

  /** Gives an order its turn: the one that it asks for, but never before the player's last one or far ahead. */
  private order(seat: number, packet: Uint8Array) {
    const last = this.last[seat]!
    const latest = this.turn + AHEAD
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

  /** What a player says that is not an order. */
  private say(seat: number, player: Player, said: Record<string, unknown>) {
    const room = this.room!
    const { host, playing, seats } = room
    if (typeof said.chat === 'string')
      this.send(JSON.stringify({ chat: clean(said.chat, 200), from: seat }))
    if (said.leave) return this.leave(seat)
    if (playing) return
    if (typeof said.name === 'string') player.name = clean(said.name, 24) || player.name
    // Of what has changed meanwhile he knows nothing
    if ('ready' in said) player.ready = said.ready === room.choice
    const moves = typeof said.seat === 'number' && seats[said.seat] === null
    if (moves) {
      seats[said.seat as number] = player
      seats[seat] = null
    }
    const chooses = player.id === host && said.options
    if (chooses) room.options = said.options
    // The teams can go by seat
    if (moves || chooses) {
      room.choice++
      for (const one of seats) if (one) one.ready = false
    }
    const guest = typeof said.kick === 'number' && player.id === host && seats[said.kick]
    if (guest && guest !== player) {
      for (const line of this.lines(guest.id)) refuse(line, 'kicked')
      return this.leave(seats.indexOf(guest))
    }
    if (player.id === host && said.start) {
      // A restart in the waiting room loses all lines. Who did not come back does not hold up the others
      const here = seats.map(one => (one && this.players(one.id).length ? one : null))
      if (here.every(one => !one || one.ready)) {
        room.seats = here
        room.playing = true
        this.tell()
        return this.run()
      }
    }
    this.tell()
  }

  private leave(seat: number) {
    const { room } = this
    if (room!.playing) {
      if (room!.seats[seat]!.out) return
      this.order(seat, GONE)
      room!.seats[seat]!.out = true
    } else room!.seats[seat] = null
    this.tell()
  }

  webSocketClose(line: Line) {
    const { id, watches } = whoseIs(line) ?? {}
    line.close(1000)
    if (watches) return this.show()
    const others = this.players().filter(one => one !== line)
    // A line that was refused can be that of a spectator. Each alarm is a write
    if (id && !others.length && this.room) void this.ctx.storage.setAlarm(Date.now() + KEEP)
    if (id && !others.some(one => whoseIs(one)?.id === id)) this.lost(id)
  }
  /** Then no close follows. */
  webSocketError(line: Line) {
    this.webSocketClose(line)
  }
  /** A player without a line keeps his seat in a match, but not in the waiting room. */
  private lost(id: unknown) {
    if (!this.room) return
    const seat = this.room.seats.findIndex(player => player?.id === id)
    if (seat >= 0 && !this.room.playing) this.leave(seat)
    else this.tell()
  }

  /** Nobody has been here for a while. A restart can also leave the room empty, for a moment. */
  async alarm() {
    const { at } = this.store.get<{ at: number }>('clock') ?? { at: 0 }
    const next = (this.players().length ? Date.now() : at) + KEEP
    if (next > Date.now()) return this.ctx.storage.setAlarm(next)
    // Only spectators can still be here
    for (const line of this.lines()) refuse(line, 'gone')
    this.room = undefined
    await this.ctx.storage.deleteAll()
  }

  private run() {
    if (this.timer) return
    this.began = Date.now() - this.turn * LENGTH
    this.mark()
    this.wait()
  }
  private mark() {
    this.keep('clock', { turn: this.turn, at: Date.now() })
  }
  /** Each turn has its time since the beginning, so a late one does not move the next. */
  private wait() {
    this.timer = setTimeout(() => this.close(), this.began + (this.turn + 1) * LENGTH - Date.now())
  }

  /** The end of a turn. We never wait for anybody: who is late has his order in a later turn. */
  private close() {
    this.timer = undefined
    const { seats } = this.room!
    if (!this.players().length || !seats.some(one => one && !one.out) || this.turn >= LONGEST)
      return this.mark()
    const late = Date.now() - this.began - (this.turn + 1) * LENGTH
    if (late > 1000) this.began += late
    const turn = ++this.turn
    if (turn % MARK === 0) this.mark()
    // A turn counts for the players, so its orders have to be safe from a sudden end of this object
    void this.ctx.storage.sync().then(() => {
      this.told = turn
      this.send(this.closed())
    })
    seats.forEach((player, seat) => {
      if (player && turn - player.heard > PATIENCE) this.leave(seat)
    })
    this.wait()
  }

  private closed() {
    return new Uint8Array(Uint32Array.of(this.told).buffer)
  }
  /** The orders of all turns after the turn `have`, also of those that are not closed yet. */
  private news(have: number) {
    return joined([this.closed(), ...this.log.filter(record => turnOf(record) > have)])
  }

  /** Everybody hears how the room is, and it is written down. */
  private tell() {
    const room = this.room!
    const { seats, playing } = room
    const here = seats.filter(one => one && this.players(one.id).length)
    // A host who is not here cannot start the match
    if (!playing && here[0] && !here.some(one => one?.id === room.host)) room.host = here[0].id
    this.store.put('room', room)
    this.show()
  }
  private show() {
    const { seats, host, playing, options, choice } = this.room!
    const shown = seats.map(one => {
      if (!one) return null
      const [line] = this.players(one.id)
      const { name, ready, out } = one
      return { name, ready, out, here: Boolean(line), trip: line && whoseIs(line)?.trip }
    })
    const watchers = this.watchers().map(one => one.watches!)
    const seatOf = (id: unknown) => seats.findIndex(one => one?.id === id)
    for (const line of this.lines()) {
      const you = seatOf(whoseIs(line)?.id)
      const told = { seats: shown, you, host: seatOf(host), playing, options, choice, watchers }
      line.send(JSON.stringify(told satisfies Told))
    }
  }

  private send(message: string | Uint8Array) {
    for (const line of this.lines()) line.send(message)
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
  private watchers() {
    return this.lines()
      .map(line => whoseIs(line)!)
      .filter(whose => whose.watches)
  }
}

const whoseIs = (line: Line) => line.deserializeAttachment() as Whose | null

/** The message, because the event of the close comes late or never. */
function refuse(line: Line, refused: string) {
  line.serializeAttachment(null)
  line.send(JSON.stringify({ refused }))
  line.close(4000, refused)
}
function parsed(text: string): Record<string, unknown> | undefined {
  try {
    const said: unknown = JSON.parse(text)
    if (said && typeof said === 'object') return said as Record<string, unknown>
  } catch {} // not ours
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
