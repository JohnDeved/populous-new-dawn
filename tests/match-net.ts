/** WebSockets of a page to the real match server without a network. For tests, with a clock that they turn. */
import { mock } from 'node:test'
import { answers, pass, Place, type Socket } from '../server/place.ts'

mock.timers.reset()
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] })
Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} })

const places = new Map<string, Place>()
/** The object of a room. */
export function placeOf(code: string): Place {
  const place = places.get(code) ?? new Place()
  places.set(code, place)
  return place
}

export const net = {
  /** Nothing comes through, and no line says so. */
  isCut: false,
  /** The same for the page of one player. */
  cutFor: '',
  /** The server is one that knows of no teams, and does not name who watches. */
  isOld: false,
  /** What the next pages say of their version, `version` and `time`. */
  release: {} as Record<string, string>,
  /** Milliseconds one way. */
  delay: 10,
  /** The addresses that the pages have asked for. */
  asked: [] as URLSearchParams[],
  /** What the pages have sent as text. */
  said: [] as string[],
}
/** Its words, without what is new. */
const older = (text: string) =>
  JSON.stringify(JSON.parse(text), (name, value) =>
    ['team', 'number', 'wants', 'watching', 'watchers', 'cameras'].includes(name)
      ? undefined
      : value
  )

class PageSocket extends EventTarget {
  readyState = 0
  binaryType = ''
  private readonly place: Place
  private end: Socket | undefined
  private readonly name: string
  constructor(url: string) {
    super()
    const { pathname, searchParams } = new URL(url)
    for (const [name, value] of Object.entries(net.release)) searchParams.set(name, value)
    this.place = placeOf(pathname.split('/').at(-1)!)
    this.name = searchParams.get('name')!
    net.asked.push(searchParams)
    this.later(() => {
      if (this.readyState) return
      const { place } = this
      const bring = (data: unknown) =>
        this.later(() =>
          this.tell('message', net.isOld && typeof data === 'string' ? older(data) : data)
        )
      const { status } = place.full
        ? { status: 101 }
        : place.match.fetch(new Request(`http://x/?${searchParams}`))
      if (status === 503) return this.close(true)
      this.later(() => {
        this.readyState = 1
        this.tell('open')
      })
      // Then no object starts, and the Worker says so
      if (place.full) return bring(JSON.stringify({ refused: 'limit' }))
      const end = (this.end = place.sockets.at(-1)!)
      end.pinged = null
      const isRefused = end.readyState !== WebSocket.OPEN
      // What came before anybody listened
      for (const news of end.got.splice(0))
        bring(news instanceof Uint8Array ? news.buffer : JSON.stringify(news))
      end.heard = data => bring(typeof data === 'string' ? data : data.slice().buffer)
      end.closed = () => this.later(() => this.close(true))
      if (isRefused) end.closed()
    })
  }
  private later(what: () => void) {
    setTimeout(() => net.isCut || net.cutFor === this.name || what(), net.delay)
  }
  private tell(name: string, data?: unknown) {
    this.dispatchEvent(Object.assign(new Event(name), { data }))
  }
  send(data: string | Uint8Array) {
    if (typeof data === 'string' && data !== 'ping') net.said.push(data)
    this.later(() => {
      const { end } = this
      if (!end || end.readyState !== WebSocket.OPEN) return
      const answer = typeof data === 'string' && answers.get(data)
      if (answer) {
        end.pinged = new Date()
        this.later(() => this.tell('message', answer))
      } else
        this.place.match.webSocketMessage(
          end,
          typeof data === 'string' ? data : (data.slice().buffer as ArrayBuffer)
        )
    })
  }
  close(byServer = false) {
    if (this.readyState === 3) return
    this.readyState = 3
    this.tell('close')
    const { end } = this
    if (!end || byServer) return
    delete end.closed
    this.later(() => {
      end.close()
      this.place.match.webSocketClose(end)
    })
  }
}
export const own = { Socket: PageSocket as unknown as typeof WebSocket, now: () => Date.now() }
export { pass }
