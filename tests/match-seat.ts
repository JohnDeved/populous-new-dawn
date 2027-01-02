/**
 * A match from the records once more, as the page of one of its players saw it: with his orders, over a line like
 * his. It says of each minute the same as the records do, so one can see whether a complaint can be found here, and
 * whether a change makes it better. No browser, and a minute of a match takes half a second.
 *
 *     node server/matches.ts replay ID
 *     node tests/match-seat.ts work/match-ID.json.gz SEAT [--trip 275] [--jitter 10] [--cost 0.7]
 *
 * Without --trip the line is that of the records, with its holes, or 100 ms. A real one is more uneven, so less happens
 * here than he has seen: compare two versions of ours with each other. --cost: milliseconds of a turn there.
 * After a change of the engine the same orders make another match, but of the same kind.
 */
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import { Match } from '../bridge/match.ts'
import type { MatchFile } from '../bridge/match-file.ts'
import { isMinute, tellMinute } from '../bridge/match-minute.ts'
import { dice } from './match-bot.ts'
import { booted } from './match-play.ts'
import { record } from './match-table.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    trip: { type: 'string' },
    jitter: { type: 'string', default: '10' },
    cost: { type: 'string', default: '0.7' },
  },
})
const file = JSON.parse(gunzipSync(readFileSync(positionals[0]!)).toString()) as MatchFile
const seat = Number(positionals[1])
if (!file.plan.names?.[seat]) throw new Error(`Nobody has the seat ${positionals[1]}`)
/** Turns of a minute and its milliseconds, a picture, a turn, and a hole in the line that is none. */
const [MINUTE, MINUTE_LONG, PICTURE, TURN, SHORT] = [720, 60_000, 1000 / 60, 1000 / 12, 250]
const seen = (file.minutes ?? []).filter(one => one.seat === seat && isMinute(one))
const [jitter, cost] = [Number(values.jitter), Number(values.cost)]
const tripAt = (time: number) =>
  Number(
    values.trip ?? seen.at(Math.floor(time / MINUTE_LONG))?.trip[0] ?? seen.at(-1)?.trip[0] ?? 100
  )
/** When nothing came to him. */
const holes = values.trip
  ? []
  : seen.flatMap(({ turn, quiet }) =>
      quiet.flatMap((long, second) => {
        const end = turn * TURN + 1000 * second + 500
        return long > SHORT ? [[end - long, end] as const] : []
      })
    )

const game = await booted(file.plan.map)
const random = dice(7)
let [now, worked] = [0, 0]
const line = (isDown: boolean) => {
  const waiting: { at: number; bytes: Uint8Array }[] = []
  let last = 0
  return {
    send(bytes: Uint8Array) {
      const late = jitter * -Math.log(1 - random(1 << 20) / (1 << 20))
      last = Math.max(last, now + tripAt(now) / 2 + late)
      const hole = isDown && holes.find(([from, to]) => last > from && last < to)
      if (hole) last = hole[1]
      waiting.push({ at: last, bytes })
    },
    *come() {
      while (waiting[0] && waiting[0].at <= now) yield waiting.shift()!.bytes
    },
  }
}
const [up, down] = [line(false), line(true)]
// How far a better guess gets must not hang on this computer
performance.now = () => now + worked
game.mod('cost').hook('main_loop_inner', { before: () => void (worked += cost) })
const match = new Match(
  game,
  { ...file.plan, seat },
  { now: () => now, send: bytes => void (bytes.length === 15 && up.send(bytes)) }
)
match.measured(tripAt(0))
const orders = file.orders.map(([turn, who, ...packet]) => ({
  turn: turn!,
  who: who!,
  packet: Uint8Array.from(packet),
}))
const theirs = orders.filter(({ who }) => who !== seat)
/** His own begin with the turn that he wanted. The server can have given them a later one, and may do so here too. */
const own = orders
  .filter(({ who }) => who === seat)
  .map(one => ({ ...one, turn: new DataView(one.packet.buffer).getUint32(0, true) }))
const clock = new Clock()
let closed = 0
/** The server closes a turn, or tells an order at once. */
const tell = (...records: Uint8Array[]) =>
  down.send(
    Uint8Array.from([
      ...new Uint8Array(Uint32Array.of(closed).buffer),
      ...records.flatMap(one => [...one]),
    ])
  )

function say(): void {
  const one = match.log.minute.take()
  if (!one) return
  const was = seen.find(({ turn }) => Math.abs(turn - one.turn) < MINUTE / 2)
  if (was) console.log(`was   ${tellMinute(was)}`)
  console.log(`here  ${tellMinute(one)}`)
}

console.log(
  `${file.plan.names[seat]}, map ${file.plan.map}, ${Math.round(file.turns / MINUTE)} minutes`
)
for (let next = MINUTE; closed < file.turns; now += PICTURE) {
  for (const packet of up.come()) {
    const wanted = new DataView(packet.buffer, packet.byteOffset).getUint32(0, true)
    tell(record(Math.max(wanted, closed + 1), seat, packet))
  }
  for (; now >= (closed + 1) * TURN; tell()) closed++
  // The others are near, so theirs comes about a turn before it counts
  while (theirs[0] && now >= (theirs[0].turn - 1) * TURN + 20) {
    const { turn, who, packet } = theirs.shift()!
    tell(record(Math.max(turn, closed + 1), who, packet))
  }
  for (const bytes of down.come()) match.hear(bytes)
  for (const due of clock.advance(match.time(now), () => game.tickLength)) {
    if (due === SHOW_TURN) continue
    game.tick({
      ...due,
      controls() {
        while (own[0] && own[0].turn <= match.turn + 1) {
          game.engine.bytes.set(own.shift()!.packet, game.waitingOrder.address)
          match.give()
        }
      },
    })
  }
  if (match.turn < next) continue
  say()
  next += MINUTE
}
say()
