/**
 * What the report of a player says he saw of a match. The match goes over a bad line, and the log has to say the
 * same as somebody who looks at the game from outside.
 */
import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import type { Match } from '../bridge/match.ts'
import { fileOf } from '../bridge/match-file.ts'
import { gameVersion } from '../bridge/built.ts'
import { SELECTED, SPELL_IN_HAND } from '../bridge/situation.ts'
import { type DuelPlan, playDuels } from './duel-play.ts'
import type { Seen } from '../bridge/match-log.ts'
import { playMatch, type Plan, skip } from './match-play.ts'
import { tellMatch } from './original/match-report.ts'

/** So far nobody walks in a turn. */
const STEP = 112
/** In the state: what an object does, and its place. */
const [STATE, DOES, PLACE] = [0x89d178, 0x2c, 0x3d]
const [WILDMAN, SHAMAN] = [1, 7]
const CAST = 0x51
/** State of somebody whom Lightning has struck, and bit of `substate` while that is a guess. In the others he drowns or dies. */
const [DIES, STRUCK, STANDS] = [3, 0x2c, 0x80]
const DYING = new Set([2, DIES, STRUCK])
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

type Place = { x: number; y: number }
/** Somebody on the screen: his place in the game, and where he is drawn. */
interface Man extends Place {
  who: number
  drawn: Place
}
/** Everybody on the screen, from the game itself. */
function peopleOf(game: Game) {
  const all = new Map<number, Man>()
  game.each(({ id, model, tribe, x, y }) => {
    const aside = game.asides?.get(id) ?? { x: 0, y: 0 }
    const drawn = { x: x + aside.x, y: y + aside.y }
    if (id < 1840) all.set(id, { who: 16 * tribe + model, x, y, drawn })
  }, 1)
  return all
}
/** The Shaman of each tribe, and her life, or 0 if the picture shows her death. */
const shamansOf = (match: Match) =>
  [0, 1, 2, 3].map(seat => {
    const game = match['game']
    const { shaman } = game.tribe(seat)
    if (!shaman) return undefined
    const { id, life, state, substate } = game.view('person', shaman)
    const isDead = DYING.has(state) && !(state === STRUCK && substate & STANDS)
    return { id, life: isDead ? 0 : Math.max(life, 1) }
  })
const short = (way: number) => (way << 16) >> 16
const wayOf = (a: Place, b: Place) => Math.hypot(short(a.x - b.x), short(a.y - b.y))

/** The picture: its turn, all people, the Shamans, and the numbers of those who should have died. */
const pictureOf = (match: Match) => {
  const { held } = match['shown']
  return { turn: match.turn, people: peopleOf(match['game']), shamans: shamansOf(match), held }
}

/** Looks at the picture before and after each work behind it, and hears what goes to the server. */
function look(match: Match) {
  const seen = {
    corrections: [] as object[],
    sums: [] as number[][],
    sent: [] as number[][],
    glided: 0,
    deaths: 0,
  }
  const { tells } = match as unknown as { tells: { send(bytes: Uint8Array): void } }
  const { send } = tells
  tells.send = bytes => {
    if (bytes.length === 8) seen.sums.push([...new Uint32Array(bytes.slice().buffer)])
    else seen.sent.push([...bytes])
    send(bytes)
  }
  let before = pictureOf(match)
  // The better guess is on the screen, and the orders after it have not changed it
  const { choice } = match as unknown as {
    choice: { replaced(old: Uint8Array, waits: boolean): void }
  }
  const replaced = choice.replaced.bind(choice)
  choice.replaced = (seenBefore, waits) => {
    replaced(seenBefore, waits)
    const after = pictureOf(match)
    const step = STEP * (1 + Math.abs(after.turn - before.turn))
    /** From where he was drawn. Who only glides on has not moved again. */
    const farOf = (id: number) => {
      const [old, now] = [before.people.get(id)!, after.people.get(id)!]
      const way = wayOf(old.drawn, now)
      return wayOf(old, now) > step && way > step ? Math.round(way) : 0
    }
    const isDeath = (id: number, seat: number) => before.held.has(id) && !after.shamans[seat]?.life
    let [moved, jumped, changed, far] = [0, 0, 0, 0]
    for (const [id, { who, drawn, x }] of after.people) {
      if (isDeath(id, who >> 4)) continue
      if (before.people.get(id)?.who !== who) changed++
      else if (farOf(id)) {
        moved++
        if (drawn.x === x && drawn.y === after.people.get(id)!.y) jumped++
        else seen.glided++
        // They are born elsewhere in a better guess, and that is no jump
        if ((who & 15) !== WILDMAN) far = Math.max(far, farOf(id))
      }
    }
    for (const [id, { who }] of before.people)
      if (!after.people.has(id) && !isDeath(id, who >> 4)) changed++
    const shamans = [0, 1, 2, 3].flatMap(seat => {
      const [old, now] = [before.shamans[seat], after.shamans[seat]]
      const life: [number, number] = [old?.life ?? 0, now?.life ?? 0]
      if (old && isDeath(old.id, seat)) {
        seen.deaths++
        return []
      }
      const way = old && now?.id === old.id ? farOf(old.id) : 0
      return way || life[0] !== life[1] ? [{ seat, far: way, life }] : []
    })
    if (Math.abs(after.turn - before.turn) > 24) return
    if (!moved && !changed && !shamans.length) return
    const { turn, closed } = match
    seen.corrections.push({ turn, ahead: turn - closed, moved, jumped, changed, far, shamans })
  }
  const work = match.work.bind(match)
  match.work = (...given) => {
    before = pictureOf(match)
    work(...given)
  }
  return seen
}

const correctionsOf = ({ corrections }: Seen) =>
  corrections.map(({ most, shamans = [], ...one }) => ({
    ...one,
    far: most?.far ?? 0,
    shamans: shamans.map(({ seat, far, life }) => ({ seat, far, life })),
  }))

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
  let [lost, glided] = [0, 0]
  const corrections: number[] = []
  for (const { match, seen } of [ann!, bob!, again!]) {
    const file = JSON.parse(JSON.stringify(fileOf(match, 'x'))) as ReturnType<typeof fileOf>
    const log = file.seen!
    assert.deepEqual(correctionsOf(log), seen.corrections)
    corrections.push(log.corrections.length)
    glided += seen.glided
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
  assert.ok(
    lost > 0 && glided > 5 && Math.min(...corrections) > 5,
    `${lost} ${glided} ${corrections}`
  )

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

test(
  'a death that was held back is no mistake, and an order that waits says so',
  { skip },
  async () => {
    const all: { match: Match; seen: ReturnType<typeof look>; waits: number[] }[] = []
    // Blasts throw them into the water, and over such a line some orders have to wait
    const plan: DuelPlan = {
      name: 'log',
      scene: 'water',
      mode: 'match',
      pings: [60, 250],
      jitter: 15,
      spikes: 0.05,
      holes: 6,
      skills: ['top'],
      seconds: 70,
      seed: 9,
    }
    await playDuels(plan, ({ match }) => {
      const waits: number[] = []
      all.push({ match, seen: look(match), waits })
      const { tells } = match as unknown as { tells: { send(bytes: Uint8Array): void } }
      const { send } = tells
      tells.send = bytes => {
        send(bytes)
        if (bytes.length === 8) return
        match.log.pressed('KeyG', { ms: 0 })
        waits.push(new DataView(bytes.buffer).getUint32(0, true) - match.turn - 1)
      }
    })
    for (const { match, seen, waits } of all) {
      const { presses } = match.log.seen
      const corrections = correctionsOf(match.log.seen)
      assert.deepEqual(corrections, seen.corrections)
      assert.ok(seen.deaths > 0 && waits.some(turns => turns > 0))
      const lives = corrections.flatMap(({ shamans }) => shamans.map(({ life }) => life))
      assert.ok(lives.length > 5 && lives.every(([before, after]) => before && after))
      assert.deepEqual(
        presses.flatMap(({ orders }) => orders!.map(([, , waited = 0]) => waited)),
        waits
      )
    }
  }
)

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
  // A cast waits for a hit, see `carryOut`, and he turns the camera before it goes out
  ann!.log.pressed('left', { place: [1, 2], hand: SPELL_IN_HAND })
  ann!.log.clicked('left', { onWorld: true })
  ann!.log.released('left', [1, 2])
  ann!.log.pressed('ArrowLeft', { ms: 0 })
  ann!.log.given(ann!.turn, CAST)
  const [cast, turns] = ann!.log.seen.presses.slice(-2)
  assert.deepEqual([cast!.orders, turns!.orders], [[[ann!.turn, CAST]], undefined])
  // An order of his that has to wait for three turns
  const [turn, , ...packet] = fileOf(ann!, '').orders.find(([, seat]) => !seat)!
  ann!.log.pressed('KeyG', { ms: 0 })
  ann!.log.given(turn!, packet[12]!, 3)
  // A guess was wrong: his own Shaman was dead on the screen, and the other one stood somewhere else
  const screen = ann!['copies'].shown.image[0]!.content
  screen.set(ann!['game'].engine.bytes.subarray(STATE, STATE + screen.length))
  const was = new DataView(screen.buffer, screen.byteOffset)
  const [own, enemy] = [0, 1].map(seat => ann!['game'].tribe(seat).shaman - STATE)
  const { life } = ann!['game'].view('person', own! + STATE)
  was.setUint8(own! + DOES, DIES)
  was.setUint16(enemy! + PLACE, was.getUint16(enemy! + PLACE, true) + 3000, true)
  // Two Wildmen are born in the other's place
  const wild: number[] = []
  ann!['game'].each(({ id, model }) => void (model === WILDMAN && wild.push(id)), 1)
  const placeOf = (id: number) => ann!['game'].object(id)!.address - STATE + PLACE
  was.setUint16(placeOf(wild[0]!), was.getUint16(placeOf(wild[0]!), true) + 0x7000, true)
  const { asides } = ann!['game']
  const before = { turn: ann!.turn, held: new Set<number>(), asides: new Map(asides) }
  ann!.log.corrected(screen, before)
  const { most, shamans, moved, jumped, changed } = ann!.log.seen.corrections.at(-1)!
  assert.deepEqual([moved, jumped, changed], [2, 2, 0])
  assert.deepEqual(most, { seat: 1, far: 3000, id: most!.id, model: SHAMAN, jumps: true })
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
    /1 of his last 3 clicks.*:\n.* 3 people selected: the game got the click, but no order/
  )
  assert.match(
    hers.text,
    /his own Shaman was dead on his screen, and lived; .* Shaman jumped 5.9 cells/
  )
  assert.match(
    hers.text,
    /2 had to be elsewhere and 2 of them jumped, the farthest .* by 5.9 cells/
  )
  assert.match(hers.text, /1 order of his last presses had to wait .*:\n.*, 3 turns \(0.3 s\)/)
  assert.ok(his.different)
  // A sum every five seconds, and the server tells him to play it again
  assert.match(his.text, /BAD .* between 0:(15|20) and 0:(20|25) .* right again at 0:/)
  assert.match(his.text, /The server said that games differ: 0:2/)

  // More than the log keeps
  for (let i = 0; i < 4000; i++) ann!.log.corrected(screen, before)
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
