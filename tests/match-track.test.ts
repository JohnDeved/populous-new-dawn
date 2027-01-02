// What the records have of a player's page must show what he has really seen, mistakes and all. So bots play over bad
// lines, and each page is played once more from its track.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../bridge/game.ts'
import type { Match } from '../bridge/match.ts'
import { Again } from '../bridge/match-again.ts'
import { BETTER, CLOSED, GIVEN, OTHER, readPart, Track } from '../bridge/match-track.ts'
import { booted, type Plan, playMatch, skip, stage } from './match-play.ts'

/** The objects, those that live long, and in one of them: class and model, state, place. */
const [OBJECTS, OBJECT, SHORT_LIVED] = [0x89d178 + 0x432b0, 179, 1840]
const [KIND, DOES, X, Y] = [0x2a, 0x2c, 0x3d, 0x3f]
const PERSON = 1
/** So far he may be drawn from where he was: the time of a track has steps, and the way to the server hangs on it. */
const NEAR = 6
/** After a way to the middle of it nobody knows who was still gliding. 512 is a cell. */
const STILL_GLIDES = 40

/** Everybody, and where he is drawn. */
function pictureOf({
  engine: { data },
  asides,
}: Game): Map<number, [what: number, x: number, y: number]> {
  const all = new Map<number, [number, number, number]>()
  for (let id = 1; id < SHORT_LIVED; id++) {
    const at = OBJECTS + id * OBJECT
    if (data.getUint8(at + KIND) !== PERSON) continue
    const { x = 0, y = 0 } = asides?.get(id) ?? {}
    const what = data.getUint16(at + KIND, true) | (data.getUint8(at + DOES) << 16)
    all.set(id, [what, data.getUint16(at + X, true) + x, data.getUint16(at + Y, true) + y])
  }
  return all
}
type Picture = ReturnType<typeof pictureOf>
const short = (way: number) => ((Math.round(way) + 0x8000) & 0xffff) - 0x8000
const isSame = (a: Picture, b: Picture, near = NEAR) =>
  a.size === b.size &&
  [...a].every(([id, [what, x, y]]) => {
    const other = b.get(id)
    return other?.[0] === what && Math.hypot(short(x - other[1]), short(y - other[2])) < near
  })

/** All pictures of a page. */
function film(match: Match): { turn: number; picture: Picture }[] {
  const all: { turn: number; picture: Picture }[] = []
  const next = match['playNext'].bind(match)
  match['playNext'] = () => {
    next()
    all.push({ turn: match.turn, picture: pictureOf(match['game']) })
  }
  return all
}

const PLANS: Plan[] = [
  { name: 'far away', map: 80, players: 2, seconds: 60, delay: [30, 140], jitter: 20 },
  {
    name: 'cuts, freezes of a page, and a server that stands still',
    map: 133,
    players: 3,
    seconds: 60,
    delay: [20, 130, 200],
    jitter: 40,
    troubles: [
      { at: 10, who: 1, what: 'cut' },
      { at: 18, who: 2, what: 'stall', seconds: 1 },
      { at: 25, who: 1, what: 'stall', seconds: 4 },
      { at: 34, what: 'freeze', seconds: 2 },
      { at: 42, who: 2, what: 'cut' },
    ],
  },
]
for (const plan of PLANS)
  test(`a track shows what a player has seen: ${plan.name}`, { skip }, async () => {
    const pages: { match: Match; seen: ReturnType<typeof film>; parts: string[] }[] = []
    const { came } = await playMatch(plan, match => {
      const page = { match, seen: film(match), parts: [] as string[] }
      pages.push(page)
      // The page sends it again and again
      const sends = match['playCertain'].bind(match)
      match['playCertain'] = () => {
        sends()
        if (match.certainTurn % 200 === 0) page.parts.push(...match.track!.take())
      }
    })
    for (const { match, seen, parts } of pages) {
      parts.push(...match.track!.take())
      assert.ok(parts.length > 2 && parts.every(part => part.length <= 1900))
      const game = await booted(plan.map)
      const again = new Again(game, match.plan, came, parts, match.closed)
      stage(game, plan)
      const shown = film(again.match)
      // Without a stop: a part that goes on where the last one ends begins nothing anew
      const begin = again['begin']
      again['begin'] = () => assert.fail('It begins anew')
      assert.ok(again.play())
      assert.deepEqual(
        shown.map(({ turn }) => turn),
        seen.map(({ turn }) => turn)
      )
      assert.equal(again.pages.length, 1)
      assert.equal(again.pages[0]!.turns.length, seen.length)
      const wrong = seen.filter(({ picture }, i) => !isSame(picture, shown[i]!.picture)).length
      assert.ok(
        wrong < seen.length / 20,
        `${wrong} of ${seen.length} pictures of ${match.plan.seat}`
      )
      // Back and forward in it
      again['begin'] = begin
      const begun = again.pages[0]!.turns[0]![1]
      const ways = [300, 620, 45, 210, 500, 505, 660, 130, 400, 90]
      for (const turn of ways) {
        const part = again.show(begun + turn + 0.5, () => {})
        assert.ok(part !== undefined && part >= 0 && part <= 1)
        assert.ok(Math.abs(again.match.turn - begun - turn) < 45, `${again.match.turn}: ${turn}`)
        const now = pictureOf(game)
        const same = seen.filter(one => one.turn === again.match.turn)
        assert.ok(
          same.some(({ picture }) => isSame(picture, now, STILL_GLIDES)),
          `${turn}`
        )
      }
      // And it is not simply the match without any mistake
      if (match.plan.seat) assert.ok(match.log.seen.corrected > 5)
      if (plan.troubles) continue
      // One part has not come to the server, a long one. It goes on with the next one
      again.match.end()
      const begins = parts.map(part => readPart(part)!.turn)
      const longs = begins.map((turn, i) => (i ? (begins[i + 1] ?? turn) - turn : 0))
      const gone = longs.indexOf(Math.max(...longs))
      const less = new Again(game, match.plan, came, parts.toSpliced(gone, 1), match.closed)
      const rest = film(less.match)
      assert.ok(less.play())
      assert.ok(rest.length < seen.length - 50)
      // For three seconds nobody knows who was still gliding
      const [from, to] = [begins[gone]!, begins[gone + 1]!]
      const late = seen.filter(({ turn }) => turn > to + 36).length
      const now = rest.slice(-late)
      const off = seen
        .slice(-late)
        .filter(({ picture }, i) => !isSame(picture, now[i]!.picture)).length
      assert.ok(late > 50)
      assert.ok(off < 4, `${off} without a part`)
      // While nobody knows what he saw, it shows nothing
      const shows = (turn: number) => less.show(turn, () => {}) !== undefined
      assert.deepEqual([from - 30, (from + to) / 2, to + 30].map(shows), [true, false, true])
      // Somebody else can have made the file. A turn that the match never had would take for ever
      const far = btoa(String.fromCharCode(0, ...Array(5).fill(255), 1, 0, 0))
      assert.ok(readPart(far)!.turn > 2 ** 30)
      assert.equal(new Again(game, match.plan, came, [far], match.closed).pages.length, 0)
    }
  })

test('a part of a track begins anew, so that none needs the one before', () => {
  let now = 1000
  const track = new Track(() => now)
  now += 400
  track.news(1, 0, 0)
  now += 80
  track.next()
  track.given(4)
  assert.equal(track.take().length, 1)
  assert.deepEqual(track.take(), [])
  now += 100_000
  track.news(3, 2, 2)
  track.better(1)
  track.next()
  now += 84
  track.better(7)
  track.next()
  const [text] = track.take() as [string]
  const part = readPart(text)!
  assert.deepEqual([part.at, part.turn, part.closed, part.known], [480, 1, 1, 0])
  assert.deepEqual(
    part.events.map(({ at, kind, more }) => [at, kind, ...more]),
    [
      [100_480, OTHER, 0, 2, 2],
      [100_480, BETTER],
      [100_564, OTHER, 4, 7],
      [100_564, 1],
    ]
  )
  // The records have what a page has sent
  for (const bad of ['', '*', 'AAA', btoa('\xff\xff'), btoa('\0\0\0\0\x03\x09')])
    assert.equal(readPart(bad), undefined, bad)
  assert.deepEqual([CLOSED, GIVEN], [0, 2])
  // However long nobody takes it, the server gets no part that is too long
  for (let i = 0; i < 9000; i++, now += 40) track.news(4 + i, 1, 3 + i)
  const long = track.take()
  assert.ok(long.length > 10 && long.every(one => one.length <= 1900))
  assert.equal(
    long.reduce((sum, one) => sum + readPart(one)!.events.length, 0),
    9000
  )
})
