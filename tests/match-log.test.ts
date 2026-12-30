/**
 * What the report of a player says he saw of a match. The match goes over a bad line, and the log has to say the
 * same as somebody who looks at the game from outside.
 */
import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import type { Match } from '../bridge/match.ts'
import { fileOf } from '../bridge/match-file.ts'
import { gameVersion } from '../bridge/built.ts'
import { SELECTED } from '../bridge/situation.ts'
import { playMatch, type Plan, skip } from './match-play.ts'
import { tellMatch } from './original/match-report.ts'

/** So far nobody walks in a turn. */
const STEP = 112
/** In the state: the place and the life of an object. */
const [STATE, PLACE, LIFE] = [0x89d178, 0x3d, 0x6e]
const [WILDMAN, SHAMAN] = [1, 7]
const PLAN: Plan = {
  name: 'log',
  map: 80,
  players: 2,
  seconds: 40,
  delay: [30, 110],
  jitter: 25,
}

/** Four players, and spells everywhere. */
const LARGE = { map: 133, players: 4, people: 60, storm: true, delay: [30, 110, 60, 90] }

// Each look at the clock is a quarter of a millisecond of work. So a match goes the same way on a busy computer
beforeEach(() => {
  let time = 0
  mock.method(performance, 'now', () => (time += 0.25))
})

/** Everybody on the screen, from the game itself. */
function peopleOf(match: Match) {
  const all = new Map<number, { who: number; x: number; y: number }>()
  match['game'].each(({ id, model, tribe, x, y }) => {
    if (id < 1840) all.set(id, { who: 16 * tribe + model, x, y })
  }, 1)
  return all
}
/** Where the Shaman of each tribe is, and her life. */
const shamansOf = (match: Match) =>
  [0, 1, 2, 3].map(seat => {
    const { shaman } = match['game'].tribe(seat)
    if (!shaman) return undefined
    const { life, x, y } = match['game'].view('person', shaman)
    return { life: Math.max(life, 0), x, y }
  })
type Place = { x: number; y: number }
const short = (way: number) => (way << 16) >> 16

/** Looks at the picture before and after each work behind it, and hears what goes to the server. */
function look(match: Match) {
  const seen = { corrections: [] as object[], sums: [] as number[][], sent: [] as number[][] }
  const { tells } = match as unknown as { tells: { send(bytes: Uint8Array): void } }
  const { send } = tells
  tells.send = bytes => {
    if (bytes.length === 8) seen.sums.push([...new Uint32Array(bytes.slice().buffer)])
    else seen.sent.push([...bytes])
    send(bytes)
  }
  const correct = match['replace'].bind(match)
  let before = { turn: 0, people: peopleOf(match), shamans: shamansOf(match) }
  match['replace'] = () => {
    const [after, shamansAfter] = [peopleOf(match), shamansOf(match)]
    correct()
    const step = STEP * (1 + Math.abs(match.turn - before.turn))
    const wayOf = (a: Place, b: Place) => Math.round(Math.hypot(short(a.x - b.x), short(a.y - b.y)))
    let [moved, changed, far] = [0, 0, 0]
    for (const [id, { who, x, y }] of after) {
      const old = before.people.get(id)
      if (old?.who !== who) changed++
      else {
        const way = wayOf({ x, y }, old)
        if (way > step) moved++
        // They are born elsewhere in a better guess, and that is no jump
        if (way > step && (who & 15) !== WILDMAN) far = Math.max(far, way)
      }
    }
    for (const id of before.people.keys()) if (!after.has(id)) changed++
    const shamans = [0, 1, 2, 3].flatMap(seat => {
      const [old, now] = [before.shamans[seat], shamansAfter[seat]]
      const way = old && now ? wayOf(old, now) : 0
      const life: [number, number] = [old?.life ?? 0, now?.life ?? 0]
      return way > step || life[0] !== life[1] ? [{ seat, far: way, life }] : []
    })
    if (Math.abs(match.turn - before.turn) > 24) return
    if (!moved && !changed && !shamans.length) return
    const { turn, closed } = match
    seen.corrections.push({ turn, ahead: turn - closed, moved, changed, far, shamans })
  }
  const work = match.work.bind(match)
  match.work = (...given) => {
    before = { turn: match.turn, people: peopleOf(match), shamans: shamansOf(match) }
    work(...given)
  }
  return seen
}

test('the log of a match says what a bad line did to the picture', { skip }, async () => {
  const matches: { match: Match; seen: ReturnType<typeof look> }[] = []
  const troubles: Plan['troubles'] = [
    { at: 0, who: 2, what: 'hide', seconds: 5 },
    { at: 6, who: 1, what: 'cut' },
    { at: 11, who: 1, what: 'stall', seconds: 4 },
    { at: 18, who: 0, what: 'reload' },
  ]
  await playMatch({ ...PLAN, ...LARGE, seconds: 30, troubles }, match =>
    matches.push({ match, seen: look(match) })
  )
  const [ann, bob, again] = [0, 1, 0].map((seat, i) =>
    matches.filter(one => one.match.plan.seat === seat).at(i === 2 ? -1 : 0)
  )
  const late = matches.find(({ match }) => match.plan.seat === 2)!.match.log.seen
  // His page has played nothing for so long, but it was there
  assert.equal(late.from, 0)
  assert.ok(late.troubles[0]!.turn === 0 && late.troubles[0]!.ms! > 4000)
  let lost = 0
  const corrections: number[] = []
  for (const { match, seen } of [ann!, bob!, again!]) {
    const file = JSON.parse(JSON.stringify(fileOf(match, 'x'))) as ReturnType<typeof fileOf>
    const log = file.seen!
    assert.deepEqual(
      log.corrections.map(({ most, shamans = [], ...one }) => ({
        ...one,
        far: most?.far ?? 0,
        shamans,
      })),
      seen.corrections
    )
    corrections.push(log.corrections.length)
    assert.equal(log.corrected, seen.corrections.length)
    assert.deepEqual(log.sums, seen.sums)

    // The orders that went out and that no turn has. The last ones are still on their way
    const got = new Set(file.orders.map(([, , ...packet]) => `${packet}`))
    const gone = seen.sent.filter(packet => !got.has(`${packet}`)).map(packet => `${packet}`)
    const said = log.lost.filter(({ sent }) => sent).map(({ packet }) => `${packet}`)
    assert.ok(said.every(packet => gone.includes(packet)))
    const old = file.turns - 5 * 12
    const settled = seen.sent.filter(packet => {
      const [turn] = new Uint32Array(Uint8Array.from(packet.slice(0, 4)).buffer)
      return turn! < old && gone.includes(`${packet}`)
    })
    assert.ok(settled.every(packet => said.includes(`${packet}`)))
    lost += said.length
  }
  assert.ok(lost > 0 && Math.min(...corrections) > 5, `${lost} ${corrections}`)

  const breaks = bob!.match.log.seen.troubles.filter(({ ms = 0 }) => ms > 100)
  const [cut, stall] = [
    breaks.find(({ what }) => what === 'line')!,
    breaks.find(({ what }) => what === 'stood')!,
  ]
  assert.ok(Math.abs(cut.turn / 12 - 6) < 1 && cut.ms! >= 700 && cut.ms! < 1500, `${cut.ms}`)
  assert.ok(Math.abs(stall.turn / 12 - 11) < 1 && Math.abs(stall.ms! - 4000) < 200, `${stall.ms}`)
  // Only an order that comes back measures the way here
  assert.ok(bob!.match.log.seen.ways.filter(way => way).length > 15)

  // After loading the page again he knows only the rest
  assert.equal(ann!.match.log.seen.from, 0)
  const { from, ways } = again!.match.log.seen
  assert.ok(from > 18 * 12 && from < 24 * 12, `${from}`)
  assert.equal(JSON.parse(JSON.stringify(ways))[5], null)
})

async function tell(match: Match, version = gameVersion()) {
  const { lines, different } = await tellMatch(fileOf(match, version), {})
  return { different, text: lines.join('\n') }
}

test('a report says when the game of a player went another way', { skip }, async () => {
  const matches: Match[] = []
  const broken = { at: 20, who: 1, what: 'break' } as const
  await playMatch({ ...PLAN, bare: true, troubles: [broken] }, match => matches.push(match))
  const [ann, bob] = [0, 1].map(seat => matches.find(({ plan }) => plan.seat === seat)!)
  // Two clicks for an order, and only one gave it
  for (const isLost of [false, true]) {
    ann!.log.pressed('left', { place: [1, 2], hand: SELECTED, selected: isLost ? 3 : 4 })
    ann!.log.clicked('left', { onWorld: true })
    if (!isLost) ann!.log.given(ann!.turn, 0x57)
    ann!.log.released('left', [1, 2])
  }
  // A guess was wrong: his own Shaman was dead on the screen, and the other one stood somewhere else
  const screen = ann!['copies'].shown.image[0]!.content
  screen.set(ann!['game'].engine.bytes.subarray(STATE, STATE + screen.length))
  const was = new DataView(screen.buffer, screen.byteOffset)
  const [own, enemy] = [0, 1].map(seat => ann!['game'].tribe(seat).shaman - STATE)
  const { life } = ann!['game'].view('person', own! + STATE)
  was.setInt16(own! + LIFE, 0, true)
  was.setUint16(enemy! + PLACE, was.getUint16(enemy! + PLACE, true) + 3000, true)
  // Two Wildmen are born in the other's place
  const wild: number[] = []
  ann!['game'].each(({ id, model }) => void (model === WILDMAN && wild.push(id)), 1)
  const placeOf = (id: number) => ann!['game'].object(id)!.address - STATE + PLACE
  was.setUint16(placeOf(wild[0]!), was.getUint16(placeOf(wild[0]!), true) + 0x7000, true)
  ann!.log.corrected(screen, ann!.turn)
  const { most, shamans, moved, changed } = ann!.log.seen.corrections.at(-1)!
  assert.deepEqual([moved, changed, most!.seat, most!.far, most!.model], [2, 0, 1, 3000, SHAMAN])
  assert.deepEqual(
    shamans!.slice(0, 2).map(({ seat, far }) => [seat, far]),
    [
      [0, 0],
      [1, 3000],
    ]
  )
  assert.deepEqual(shamans![0]!.life, [0, life])
  const [hers, his] = [await tell(ann!), await tell(bob!)]
  assert.ok(!hers.different && !hers.text.includes('BAD'), hers.text)
  assert.match(hers.text, /the same game, at all \d+ sums/)
  assert.match(
    hers.text,
    /1 of his last 2 clicks.*:\n.* 3 people selected: the game got the click, but no order/
  )
  assert.ok(his.different)
  // A sum every five seconds, and the server tells him to play it again
  assert.match(his.text, /BAD .* between 0:(15|20) and 0:(20|25) .* right again at 0:/)
  assert.match(his.text, /The server said that games differ: 0:2/)

  // More than the log keeps
  for (let i = 0; i < 4000; i++) ann!.log.corrected(screen, ann!.turn)
  const { corrected, corrections } = ann!.log.seen
  assert.ok(corrected > 4000 && corrections.length < 4000)
  const words = `guessed wrong ${corrected} times. The ${corrections.length} largest are in the file`
  assert.ok((await tell(ann!)).text.includes(words))

  // A file from before the log, and one of another version, where a difference says nothing
  const old = fileOf(ann!, gameVersion())
  delete old.seen
  const { lines, different } = await tellMatch(old, {})
  assert.ok(!different && lines.some(line => line.includes('older file')))
  const other = await tell(bob!, '0123')
  assert.match(other.text, /ANOTHER VERSION[^]*another game: his went[^]*That says nothing/)
  assert.ok(!other.different && !other.text.includes('BAD'))
})
