/**
 * Asks the real server, without a game: who gets in, and how long an order takes from here.
 *   node server/probe.ts [seconds]
 */
import { setTimeout as sleep } from 'node:timers/promises'

const HOST = 'match.stonehead.app'
const code = () => `probe${crypto.randomUUID().replaceAll('-', '').slice(0, 15)}`

interface Seen {
  turn: number
  command: number
  at: number
  /** When its turn was closed. */
  counted?: number
}
class Line {
  readonly said: Record<string, unknown>[] = []
  readonly orders: Seen[] = []
  /** When each turn was closed. */
  readonly turns: number[] = []
  readonly open: Promise<boolean>
  turn = 0
  pong = 0
  readonly socket: WebSocket
  constructor(room: string, name: string, more = {}, Origin = 'https://stonehead.app') {
    const about = { id: name.padEnd(20, '-'), name, version: 'probe', ...more }
    // Only Node takes headers here
    const how = { headers: { Origin } } as unknown as string[]
    this.socket = new WebSocket(`wss://${HOST}/match/${room}?${new URLSearchParams(about)}`, how)
    this.socket.binaryType = 'arraybuffer'
    this.open = new Promise(done => {
      this.socket.addEventListener('open', () => done(true))
      this.socket.addEventListener('error', () => done(false))
    })
    this.socket.addEventListener('message', ({ data }) => this.hear(data))
  }
  private hear(data: string | ArrayBuffer) {
    const at = performance.now()
    if (data === 'pong') return void (this.pong = at)
    if (typeof data === 'string') return void this.said.push(JSON.parse(data))
    const view = new DataView(data)
    const turn = view.getUint32(0, true)
    if (turn > this.turn) this.turns.push(at)
    this.turn = turn
    for (let i = 4; i < data.byteLength; i += 20)
      this.orders.push({ turn: view.getUint32(i, true), command: view.getUint8(i + 17), at })
    for (const order of this.orders) if (order.turn <= turn) order.counted ??= at
  }
  order(command: number) {
    const packet = new Uint8Array(15)
    packet[12] = command
    this.socket.send(packet)
  }
  async ping() {
    const at = performance.now()
    this.pong = 0
    this.socket.send('ping')
    // 3 s means that there was no answer
    while (!this.pong && performance.now() - at < 3000) await sleep(1)
    return (this.pong || performance.now()) - at
  }
}

function show(what: string, all: number[]) {
  const sorted = all.toSorted((a, b) => a - b)
  const [middle, most] = [0.5, 0.95].map(part => sorted[Math.floor(sorted.length * part)])
  console.log(
    `${what}: ${middle?.toFixed(1)} ms, 95 % under ${most?.toFixed(1)}, ${all.length} times`
  )
}

for (const path of ['/', '/match/abc', `/match/${code()}`])
  console.log('GET', path, (await fetch(`https://${HOST}${path}`)).status)
for (const origin of [
  'https://stonehead.app',
  'https://example.com',
  'https://stonehead.app.example.com',
])
  console.log(origin, (await new Line(code(), 'ann', { new: '1' }, origin).open) ? 'in' : 'refused')

const room = code()
const ann = new Line(room, 'ann', { new: '1' })
await ann.open
const bob = new Line(room, 'bob')
await bob.open
await sleep(500)
for (const line of [ann, bob]) {
  const { choice } = line.said.findLast(one => one.seats)!
  line.socket.send(JSON.stringify({ ready: choice }))
}
await sleep(500)
ann.socket.send('{"start":true}')
await sleep(500)
if (!ann.turn) throw new Error('The match does not start')
const [ways, own, others, counted]: number[][] = [[], [], [], []]
for (
  const end = performance.now() + Number(process.argv[2] ?? 30) * 1000;
  performance.now() < end;
) {
  for (const line of [ann, bob]) line.socket.send('here')
  ways!.push(await ann.ping())
  await sleep(100 + Math.random() * 400)
  const [at, next] = [performance.now(), ann.orders.length]
  ann.order(0x31) // a cheat, which must not come back
  ann.order(0x57)
  while (!(ann.orders[next]?.counted && bob.orders[next]) && performance.now() - at < 3000)
    await sleep(1)
  const [mine, his] = [ann.orders[next], bob.orders[next]]
  if (!mine?.counted || !his) continue
  own!.push(mine.at - at)
  others!.push(his.at - at)
  counted!.push(mine.counted - at)
}
show('there and back', ways!)
show('an order until its turn is known', own!)
show('an order until the other one has it', others!)
show('an order until it counts', counted!)
show(
  'between two turns',
  ann.turns.slice(1).map((at, i) => at - ann.turns[i]!)
)
console.log(
  'commands:',
  [...new Set(ann.orders.map(({ command }) => command.toString(16)))].join(' ')
)
const again = new Line(room, 'bob', { have: '0' })
await sleep(1000)
const list = (line: Line) => line.orders.map(({ turn, command }) => `${turn} ${command}`).join()
const hasAll = ann.orders.length > 0 && list(again) === list(ann)
console.log('who comes back has all orders:', hasAll, again.orders.length)
process.exit()
