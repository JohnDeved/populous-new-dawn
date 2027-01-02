/** A place for the match server without a network: lines, storage and time are stand-ins. For tests. */
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock } from 'node:test'
import type { Database, Line, Namespace, State } from 'cloudflare:workers'
import type { Told } from './server.ts'

/** What a line has brought to a page. */
type News = Partial<Told> & {
  refused?: string
  differs?: number
  chat?: string
  from?: number
  /** The chat of a team. */
  team?: boolean
  beacon?: [number, number]
  camera?: string
}

export class Socket implements Line {
  readyState: number = WebSocket.OPEN
  accept() {}
  got: (News | Uint8Array)[] = []
  /** The page at the other end. Without one everything stays in `got`. */
  heard?: (data: string | Uint8Array) => void
  closed?: () => void
  /** When its page has pinged. Without a word about that it does so all the time. */
  pinged?: Date | null
  /** Holds back what is sent while a write is not safe, as the platform does. */
  gate = (send: () => void) => send()
  private note: unknown = null
  send(data: string | Uint8Array) {
    if (this.readyState !== WebSocket.OPEN) throw new TypeError('closed')
    const sent = typeof data === 'string' ? data : data.slice()
    this.gate(() => {
      if (this.heard) this.heard(sent)
      else this.got.push(typeof sent === 'string' ? (JSON.parse(sent) as News) : sent)
    })
  }
  close() {
    if (this.readyState === WebSocket.CLOSED) return
    this.readyState = WebSocket.CLOSED
    this.closed?.()
  }
  serializeAttachment(note: unknown) {
    this.note = note
  }
  deserializeAttachment() {
    return this.note
  }
}

/** What the platform was told to answer by itself. */
export const answers = new Map<string, string>()
Object.assign(globalThis, {
  WebSocketPair: class {
    // Both ends in one
    0 = new Socket()
    1 = this[0]
  },
  WebSocketRequestResponsePair: function (request: string, response: string) {
    answers.set(request, response)
  },
  Response: class extends Response {
    readonly webSocket: Socket | undefined
    constructor(body?: BodyInit | null, how: ResponseInit & { webSocket?: Socket } = {}) {
      // Node knows no 101
      super(body, how.status === 101 ? {} : how)
      this.webSocket = how.webSocket
    }
  },
})
const base =
  'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env } }'
registerHooks({
  resolve: (name, context, next) =>
    name === 'cloudflare:workers' ? { url: base, shortCircuit: true } : next(name, context),
})
const { default: worker, Match } = await import('./server.ts')

/**
 * Asks the Worker for a line, and gives its status, where the object should be, and what the line says if it
 * ends in the Worker. `error`: why the object does not start.
 */
export async function ask(
  path: string,
  headers: Record<string, string> = {},
  success = true,
  error?: string
) {
  let near: string | undefined
  const matches: Namespace = {
    getByName(_, { locationHint }) {
      near = locationHint
      return {
        async fetch() {
          if (error) throw new Error(error)
          return new Response('in')
        },
      }
    },
  }
  const request = {
    url: `https://x/match/${path}`,
    // `Request` drops these headers
    headers: new Headers({ Upgrade: 'websocket', ...headers }),
  }
  const env = { JOINS: { limit: async () => ({ success }) } }
  const answer = await worker.fetch(request as Request, env, { exports: { Match: matches } })
  const { status, webSocket } = answer as Response & { webSocket?: Socket }
  return { status, near, said: webSocket?.got }
}

/** Asks the Worker for a match of the records, as a page does. */
export async function askReplay(RECORDS: Database, room: string, Origin: string, success = true) {
  const env = { RECORDS, JOINS: { limit: async () => ({ success }) } }
  const request = { url: `https://x/replay/${room}`, headers: new Headers({ Origin }) }
  const nowhere = { getByName: () => assert.fail('it needs no object') }
  return worker.fetch(request as Request, env, { exports: { Match: nowhere } })
}

/** One place in the cloud. `restart` ends the object and its lines, and keeps what is safe. */
export class Place {
  sockets: Socket[] = []
  kept = new Map<string, unknown>()
  /** How often something was written. */
  writes = 0
  alarm = 0
  /** Milliseconds until a write is safe. */
  slow = 0
  /** The free day is used up: no write works any more. */
  full = false
  /** What goes on beside the match, such as a write to the records. */
  readonly works: Promise<unknown>[] = []
  /** Where the records go, if anywhere. */
  readonly env: { RECORDS?: Database }
  match: InstanceType<typeof Match>

  constructor(records?: Database) {
    this.env = records ? { RECORDS: records } : {}
    this.match = new Match(this.state(), this.env)
  }

  restart() {
    for (const socket of this.sockets.splice(0)) socket.close()
    this.match = new Match(this.state(), this.env)
  }
  /** The object is built anew, and its lines stay open, as after a sleep. */
  wake() {
    this.match = new Match(this.state([...this.sockets]), this.env)
  }

  /** The object does nothing for so long. What comes meanwhile waits, also behind a timer that was due. */
  freeze(ms: number) {
    const { match } = this
    const waiting: (() => void)[] = []
    const later =
      <Given extends unknown[]>(what: (...given: Given) => void) =>
      (...given: Given) =>
        void waiting.push(() => what(...given))
    const own = {
      webSocketMessage: later(match.webSocketMessage.bind(match)),
      close: later(match['close'].bind(match)),
    }
    Object.assign(match, own)
    setTimeout(() => {
      for (const name of Object.keys(own)) Reflect.deleteProperty(match, name)
      for (const one of waiting) one()
    }, ms)
  }

  /** What one object has. Once the next one is there it does nothing any more. */
  private state(sockets: Socket[] = []): State {
    this.sockets = sockets
    const lives = () => this.sockets === sockets
    let writes = 0
    let gates = 0
    /** When the last write is safe. No later one is safe before it. */
    let last = 0
    const held: (() => void)[] = []
    const write = (what: () => void, gate: number) => {
      const safe = () => {
        if (!lives()) return
        what()
        writes--
        gates -= gate
        if (!gates) for (const send of held.splice(0)) send()
      }
      writes++
      this.writes++
      gates += gate
      if (this.full) return
      last = Math.max(last, Date.now() + this.slow)
      if (last > Date.now()) setTimeout(safe, last - Date.now())
      else safe()
    }
    const guard = (socket: Socket) => {
      socket.gate = send => void (gates ? held.push(send) : send())
    }
    sockets.forEach(guard)
    const put = (key: string, value: unknown, gate: number) => {
      const copy: unknown = structuredClone(value)
      write(() => this.kept.set(key, copy), gate)
    }
    return {
      setWebSocketAutoResponse() {},
      waitUntil: work => void this.works.push(work),
      getWebSocketAutoResponseTimestamp: line => {
        const { pinged = new Date() } = line as Socket
        return pinged
      },
      acceptWebSocket(line) {
        guard(line as Socket)
        sockets.push(line as Socket)
      },
      getWebSockets: () =>
        lives() ? sockets.filter(one => one.readyState === WebSocket.OPEN) : [],
      storage: {
        kv: {
          get: <T>(key: string) => structuredClone(this.kept.get(key)) as T | undefined,
          put: (key, value) => put(key, value, 1),
          list: <T>({ prefix }: { prefix: string }) =>
            [...this.kept].filter(([key]) => key.startsWith(prefix)).toSorted() as [string, T][],
        },
        put: async (key, value, { allowUnconfirmed }) => put(key, value, allowUnconfirmed ? 0 : 1),
        sync: () => ({
          // At once if nothing waits, so that a test needs no turns of the event loop
          // oxlint-disable-next-line unicorn/no-thenable
          then: (done: () => void) =>
            this.full || (writes ? setTimeout(() => lives() && done(), last - Date.now()) : done()),
        }),
        setAlarm: async time => {
          this.alarm = time
          this.writes++
        },
        deleteAll: async () => write(() => this.kept.clear(), 1),
      },
    }
  }

  join(name: string, more: Record<string, string> = {}, country?: string) {
    const about = { id: name.padEnd(20, '-'), name, version: '1', ...more }
    const headers = country ? { 'CF-IPCountry': country } : undefined
    this.match.fetch(new Request(`http://x/?${new URLSearchParams(about)}`, { headers }))
    return new Page(this, this.sockets.at(-1)!)
  }
}

/** A page with one line. */
export class Page {
  private readonly place: Place
  readonly socket: Socket
  constructor(place: Place, socket: Socket) {
    this.place = place
    this.socket = socket
  }
  bytes(message: ArrayBuffer) {
    this.place.match.webSocketMessage(this.socket, message)
  }
  say(what: object | string) {
    const text = typeof what === 'string' ? what : JSON.stringify(what)
    this.place.match.webSocketMessage(this.socket, text)
  }
  /** Of the room as he has seen it. */
  ready() {
    this.say({ ready: this.room().choice })
  }
  order(command: number, wanted = 0) {
    const packet = new DataView(new ArrayBuffer(15))
    packet.setUint32(0, wanted, true)
    packet.setUint8(12, command)
    this.bytes(packet.buffer)
  }
  sum(turn: number, sum: number) {
    this.bytes(Uint32Array.of(turn, sum).buffer)
  }
  gone() {
    this.socket.close()
    this.place.match.webSocketClose(this.socket)
  }

  get said() {
    return this.socket.got.filter(news => !(news instanceof Uint8Array)) as News[]
  }
  room() {
    return this.said.findLast(news => news.seats) as Told
  }
  private get news() {
    return this.socket.got
      .filter(news => news instanceof Uint8Array)
      .map(news => new DataView(news.buffer))
  }
  /** Turn, seat and command of all orders. */
  orders() {
    return this.news.flatMap(news =>
      Array.from({ length: (news.byteLength - 4) / 20 }, (_, i): [number, number, number] => [
        news.getUint32(4 + 20 * i, true),
        news.getUint8(8 + 20 * i),
        news.getUint8(21 + 20 * i),
      ])
    )
  }
  /** Closed turns. */
  turn() {
    return this.news.at(-1)?.getUint32(0, true) ?? 0
  }
}

export function playing() {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  for (const one of [a, b]) one.ready()
  a.say({ start: true })
  return { place, a, b }
}
export function pass(ms: number) {
  for (let i = 0; i < ms; i += 5) mock.timers.tick(5)
}
mock.timers.enable({ apis: ['setTimeout', 'Date'] })
