import { BUILDING_IN_HAND, LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, SWARM, ANGEL, EARTHQUAKE, CONVERT] = [2, 5, 13, 14, 17]
const [WILD, BRAVE] = [1, 2]
const [BUILDING, VEHICLE, SCENERY, PLAN] = [2, 4, 5, 9]
const [BOAT_HOUSE, VAULT] = [13, 18]
/** What somebody is told to do inside the Vault. */
const VISIT = 33
const [SITE, TRIGGER] = [6, 6]
const [FINISHED, SWIMS, DYING, HOUSED, CASTS, STRUCK] = [2, 2, 3, 21, 22, 44]
const [INDOORS, INVISIBLE] = [0x800000, 0x1000]
const [CTRL, SPACE, BUILDINGS] = [0x1d, 0x39, 0xd2]
/** Where the Boat House stands on the Buildings panel. */
const BOAT_BUTTON = { x: 25, y: 394 }
/** Convert reaches so far from sea level. */
const REACH = 12.3 * 512
type Point = [number, number]
/** Places on the rim of the bowl from where she reaches the town. */
const STANDS: Point[] = [
  [87.5, 109.5],
  [82, 118],
]
/** Something that goes on beside the others. It hands back what it waits for. */
type Job = Generator<() => unknown, void>
const way = (a: number, b: number) => ((a - b) << 16) >> 16
const spread = (a: number, b: number) => Math.abs(way(a, b))
/** The middle of the round map on the panel, how far to click from it, and units per pixel. */
const MAP = { x: 48.7, y: 48.6, reach: 42, scale: 1.06 * 512 }

/**
 * Archipelago. **This route does not win yet.** The Shaman converts two islands from a boat
 * and takes the Vault on her own. The Angel and Earthquakes wear the Dakini down. They grow
 * back faster than the mana lasts, and their Shaman raids the home island.
 */
export function winTwenty(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  /** A click on the round map takes the camera to the other end of the world at once. */
  const go = (to: Place, close: number) => {
    const { player } = p.game
    for (let i = 0; i < 4; i++) {
      const x = way(to.x, player.camera_x)
      const y = way(to.y, player.camera_y)
      const far = Math.hypot(x, y)
      if (far < 9 * 512) break
      const angle = (player.camera_angle * Math.PI) / 1024
      const right = x * Math.cos(angle) - y * Math.sin(angle)
      const ahead = x * Math.sin(angle) + y * Math.cos(angle)
      const part = Math.min(1, (MAP.reach * MAP.scale) / far) / MAP.scale
      const screen = { x: Math.round(MAP.x + right * part), y: Math.round(MAP.y - ahead * part) }
      p.click(() => ({ screen }), 4)
      p.wait(2)
    }
    p.go(to, close)
  }
  const look = (x: number, y: number) => {
    const at = cell(x, y)
    go(at, 1300)
    return at
  }
  const walk = (...path: Point[]) => {
    for (const [i, point] of path.entries())
      p.order(p.at(look(...point), 470), 7, i < path.length - 1)
  }
  const her = () => {
    p.drop()
    p.wait(3)
    p.her()
    p.until(() => p.selected().length, 12)
  }
  const march = (...path: Point[]) => {
    her()
    walk(...path)
    p.drop()
  }
  const plans = () => p.things(PLAN, undefined, 0)
  const treeBy = (x: number, y: number) => {
    const at = look(x, y)
    return near(
      p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
      at
    )[0]
  }
  const press = (code: number) => {
    p.game.key(code, true)
    p.wait()
    p.game.key(code, false)
    p.wait()
  }
  /** The shore only takes a Boat House with its door turned. Space turns the plan. */
  const placeDock = (x: number, y: number) => {
    p.drop()
    press(BUILDINGS)
    p.wait(6)
    p.click(() => ({ screen: BOAT_BUTTON }), 4)
    if (!p.until(() => p.game.globals.pointer_tool === BUILDING_IN_HAND, 8)) return
    const at = look(x, y)
    press(SPACE)
    p.wait(4)
    p.click(p.at(at, 400), 8)
    p.until(() => plans().length, 12)
    return plans()[0]
  }

  // People
  /** Whom to leave alone: on the way to a head or in the dock. */
  const taken = new Set<number>()
  const idle = (o: Someone) => !o.order_state && o.state !== HOUSED && !o.vehicle
  const select = (group: Thing[], right = (o: Someone) => group.some(one => one.id === o.id)) => {
    p.drop()
    for (const one of group) {
      if (!p.visible(one)) continue
      // Do not wait long for somebody who walked behind a hill
      if (p.click(p.on(one), 6, p.selected().length ? CTRL : undefined))
        p.until(() => p.isSelected(one), 8)
    }
    const all = p.selected()
    // An order for somebody on another island would block and kill him
    const good = all.length > 0 && all.every(right)
    if (!good) p.drop()
    return good
  }
  /** Those without work near a place walk between two others. It earns nearly four times the mana. */
  const patrol = (at: Point, a: Point, b: Point, range = 9) => {
    const from = cell(...at)
    const free = () =>
      p.braves().filter(o => idle(o) && !taken.has(o.id) && apart(o, from) < range * 512)
    if (!free().length) return
    look(...at)
    const group = near(
      free().filter(o => p.visible(o) && p.on(o)()),
      from
    )
    const local = (o: Someone) => !taken.has(o.id) && apart(o, from) < (range + 3) * 512
    if (!select(group.slice(0, 7), local)) return
    p.guard(p.at(look(...a), 470))
    p.guard(p.at(look(...b), 470))
    p.drop()
    p.wait(4)
  }
  /** Where new people walk up and down: the place, and the ends of the way. */
  const beats: [Point, Point, Point][] = [
    [
      [1, 5],
      [1, 4],
      [1, 8],
    ],
    [
      [2, 14],
      [1, 8],
      [2, 13],
    ],
    [
      [122, 13],
      [1, 4],
      [1, 8],
    ],
    [
      [2, 125],
      [1, 4],
      [2, 0],
    ],
  ]

  // Convert
  /** The five by five cells near a place with most wild people, within reach of the Shaman. */
  const crowd = (by: Place, range: number) => {
    const wild = p.people(-1, WILD).filter(o => p.visible(o) && apart(o, by) < (range + 3) * 512)
    let best: { to: Place; count: number } | undefined
    let score = 0
    const she = p.shaman()
    for (let y = -range; y <= range; y++)
      for (let x = -range; x <= range; x++) {
        const to = cell((by.x >> 9) + x + 0.5, (by.y >> 9) + y + 0.5)
        if (she && apart(to, she) > REACH) continue
        const close = wild.filter(o => spread(o.x, to.x) < 1280 && spread(o.y, to.y) < 1280)
        const value = close.length - close.reduce((sum, o) => sum + apart(o, to), 0) / 512 / 100
        if (value > score) {
          score = value
          best = { to, count: close.length }
        }
      }
    return best
  }
  const convert = (x: number, y: number, range = 6, least = 1) => {
    const best = crowd(look(x, y), range)
    if (!best || best.count < least) return false
    go(best.to, 1300)
    const done = p.cast(CONVERT, p.at(best.to, 400), 6)
    say(`Convert ${best.count} at ${best.to.x / 512},${best.to.y / 512} ${done}`)
    p.drop()
    return true
  }

  // Boats
  const ready = (model: number) => p.things(BUILDING, model, 0).find(t => t.state === FINISHED)
  const boats = () => p.things(VEHICLE, 1, 0)
  const aboard = (one: Thing) => p.people(0).filter(o => o.vehicle === one.id)
  /** Select the crew by a click on their boat. */
  const crew = (one: Thing) => {
    for (let i = 0; i < 4; i++) {
      p.drop()
      go(one, 1000)
      p.click(p.on(one), 6)
      p.until(() => p.selected().length, 10)
      const who = p.selected()
      if (who.length && who.every(o => o.vehicle === one.id)) return true
    }
    p.drop()
    return false
  }
  const sail = (one: Thing, to: Point) => {
    if (crew(one)) walk(to)
    p.drop()
  }
  const board = (one: Thing) => {
    go(one, 1000)
    p.order(p.on(one), 8)
    p.drop()
  }
  /** Until this is true, or so many turns have passed. */
  const within = (turns: number, right: () => unknown) => {
    const end = p.turn + turns
    return () => p.turn >= end || right()
  }
  const pause = (turns: number) => within(turns, () => false)
  /** One leg at a time. With a longer list the pilot and the others lose step and turn around. */
  function* voyage(one: Thing, ...path: Point[]): Job {
    for (const [i, to] of path.entries()) {
      sail(one, to)
      const close = (i < path.length - 1 ? 3 : 1.6) * 512
      const goal = cell(...to)
      yield pause(20)
      // It can also come to rest at a better place close by
      let last = { x: 0, y: 0, turn: p.turn }
      yield within(500, () => {
        if (apart(one, last) > 128) last = { x: one.x, y: one.y, turn: p.turn }
        return apart(one, goal) < close || p.turn > last.turn + 20
      })
    }
    say(`Boat at ${(one.x / 512).toFixed(1)},${(one.y / 512).toFixed(1)}`)
  }
  const used = new Set<number>()
  const nextBoat = () => boats().find(o => !used.has(o.id) && apart(o, cell(9, 11)) < 12 * 512)
  /** Bring the next new boat to the bank. */
  function* moor(): Generator<() => unknown, Thing | undefined> {
    yield () => nextBoat()
    const boat = nextBoat()!
    used.add(boat.id)
    yield pause(20)
    sail(boat, [5.5, 17.6])
    yield pause(45)
    for (const one of aboard(boat)) taken.add(one.id)
    say(
      `Moored at ${(boat.x / 512).toFixed(1)},${(boat.y / 512).toFixed(1)} crew ${aboard(boat).length} state ${boat.state}`
    )
    return boat
  }
  /** The Vault here still holds its gift. */
  const open = (at: Point) =>
    p.things(SITE, TRIGGER).some(o => o.state !== 0 && apart(o, cell(...at)) < 2 * 512)
  /** Convert from the boat as long as somebody shows up at one of these places. */
  function* recruit(turns: number, ...from: Point[]): Job {
    const stop = p.turn + turns
    let empty = 0
    for (let i = 0; p.turn < stop && empty < from.length; i++) {
      if (!p.shots(CONVERT)) {
        yield within(stop - p.turn, () => p.shots(CONVERT))
        if (!p.shots(CONVERT)) return
      }
      if (convert(...from[i % from.length]!, 6, 2)) {
        empty = 0
        yield pause(9)
      } else empty++
    }
  }

  // The jobs
  function* build(): Job {
    yield () => ready(BOAT_HOUSE)
    const yard = ready(BOAT_HOUSE)!
    yield pause(30)
    look(yard.x / 512 - 1, yard.y / 512)
    const five = near(
      p.braves().filter(o => p.visible(o) && p.on(o)()),
      yard
    ).slice(0, 5)
    taken.clear()
    if (!select(five)) return
    for (const one of five) taken.add(one.id)
    say(`${five.length} make boats`)
    const wood = treeBy(126.5, 12.5)
    if (wood) p.order(p.on(wood), 8, true)
    go(yard, 1300)
    p.order(p.on(yard), 8)
    p.drop()
    yield () => used.size >= 3 && nextBoat()
    for (const one of five) taken.delete(one.id)
    say('Four boats will do')
    look(yard.x / 512, yard.y / 512)
    if (select(five.filter(o => o.tribe === 0 && p.visible(o) && p.on(o)()))) walk([4, 15])
    p.drop()
  }
  /**
   * Nobody may stand still for long. After about 300 turns new people set out for home, even if there
   * is no way, and die.
   */
  function* work(): Job {
    while (true) {
      yield pause(8)
      const lazy = p.braves().filter(o => idle(o) && !taken.has(o.id))
      const one = lazy.toSorted((a, b) => b.idle_turns - a.idle_turns)[0]
      if (!one) continue
      const [beat] = beats.toSorted((a, b) => apart(cell(...a[1]), one) - apart(cell(...b[1]), one))
      if (beat) patrol([one.x / 512, one.y / 512], beat[1], beat[2])
    }
  }
  function* tour(): Job {
    const spots: Point[] = [
      [1, 125],
      [122, 14],
      [2, 14],
      [6, 2],
      [121, 10],
      [120, 1],
    ]
    for (const at of spots) {
      yield () => p.shots(CONVERT)
      convert(...at, 4)
      yield pause(14)
    }
    march([5.5, 17.6])
    const boat = yield* moor()
    if (!boat) return
    for (let i = 0; i < 6 && !p.shaman()?.vehicle; i++) {
      her()
      board(boat)
      yield pause(12)
      say(`she ${p.shaman()?.state} ${p.shaman()?.order_state}`)
      yield within(120, () => p.shaman()?.vehicle)
    }
    yield* voyage(boat, [9, 20])
    beats.push([
      [13, 26],
      [12, 27],
      [14, 30],
    ])
    yield* recruit(200, [13, 26], [12, 30], [14, 22])
    yield* voyage(boat, [113, 21.5], [104.5, 24], [89, 33.3])
    beats.push([
      [91, 38],
      [91, 39],
      [94, 38],
    ])
    beats.push([
      [97, 38],
      [96, 39],
      [98, 37],
    ])
    yield* recruit(350, [99, 37], [93, 36], [94, 43], [99, 42], [86, 35], [86, 41], [80, 37])
    p.charge(SWARM, true)
    p.charge(CONVERT, false)
    yield* voyage(boat, [104.5, 24], [113, 14], [113, 112])
    yield* takeVault(boat)
    yield* again()
  }
  const exposed = (o: Someone) =>
    o.tribe === 1 &&
    ![SWIMS, DYING, HOUSED, STRUCK].includes(o.state) &&
    !(o.flags2 & INDOORS) &&
    !(o.flags4 & INVISIBLE) &&
    p.visible(o)
  const spell = (kind: number, x: number, y: number) => {
    const at = look(x, y)
    const before = p.shots(kind)
    p.cast(kind, p.at(at, 400), 8)
    p.drop()
    const done = p.shots(kind) < before
    say(`Spell ${kind} at ${x},${y} ${done}`)
    return done
  }
  let swarmed = 0
  /** Swarm against a group, Blast against whoever comes too close to the Shaman. */
  const defend = (range = 5) => {
    const she = p.shaman()
    if (!she || she.state === CASTS || !(p.shots(BLAST) || p.shots(SWARM))) return false
    go(she, 1200)
    const foes = near(
      p.people(1).filter(o => exposed(o) && apart(o, she) < (range + 2) * 512),
      she
    )
    const foe = foes.find(o => p.on(o)())
    if (!foe) return false
    const group = foes.length > 1 && p.shots(SWARM) > 0 && p.turn > swarmed + 150
    if (!group && (!p.shots(BLAST) || apart(foe, she) > range * 512)) return false
    const kind = group ? SWARM : BLAST
    const before = p.shots(kind)
    p.cast(kind, () => (exposed(foe) ? p.on(foe)() : undefined), 4)
    p.drop()
    const done = p.shots(kind) < before
    if (group && done) swarmed = p.turn
    say(`${group ? 'Swarm' : 'Blast'} ${foe.model} ${foe.life} of ${foes.length} ${done}`)
    return done
  }
  /** Swarm drives the Firewarriors out of the towers on both sides of the Vault. */
  function* takeVault(boat: Thing): Job {
    p.charge(BLAST, true)
    p.charge(SWARM, true)
    yield () => p.shots(SWARM) >= 3 && p.shots(BLAST) >= 3
    sail(boat, [106.5, 112.5])
    yield within(200, () => apart(boat, cell(108.5, 112.5)) < 1.5 * 512)
    for (let i = 0; i < 5 && !spell(SWARM, 100.3, 112); i++) yield pause(5)
    yield pause(70)
    sail(boat, [103.6, 113])
    yield within(300, () => !p.shaman()?.vehicle)
    march([102, 113.5])
    // The second Swarm leaves from where the other tower cannot see her
    for (let i = 0; i < 40; i++) {
      const she = p.shaman()
      if (!she) return
      if (!defend(4) && she.x < 103.3 * 512 && spell(SWARM, 92.3, 112)) break
      yield pause(5)
    }
    swarmed = p.turn
    for (let i = 0; i < 10; i++) {
      defend()
      yield pause(8)
    }
    const vault = p.things(BUILDING, VAULT)[0]
    if (!vault) return
    // A fight interrupts the prayer. Send her back as soon as nobody is close.
    while (p.shaman() && !p.shots(ANGEL) && open([94.5, 116.5])) {
      const she = p.shaman()!
      if (!defend() && she.order_state !== VISIT) {
        her()
        go(vault, 1300)
        p.order(p.on(vault), 8)
        p.drop()
      }
      yield pause(10)
    }
    yield within(200, () => p.shots(ANGEL))
    say(`Vault ${p.shots(ANGEL)}`)
    p.charge(ANGEL, false)
    p.charge(EARTHQUAKE, true)
  }
  /** From the rim of the bowl she sinks the low town with Earthquakes. Ends with her life. */
  function* strike(): Job {
    const back: Point = [95, 119]
    let stand: Point | undefined
    while (true) {
      yield pause(10)
      const she = p.shaman()
      if (!she || she.state === SWIMS || she.state === DYING) return
      if (she.x < 60 * 512 || she.x > 112 * 512) return
      if (p.shots(ANGEL) && !p.people(0, 8).length && spell(ANGEL, 93, 118)) continue
      if (defend()) continue
      const loaded = p.shots(EARTHQUAKE) > 0
      if (loaded && !stand && p.shots(BLAST) >= 2) {
        // Of the places she can cast from, the one with most houses in reach
        const houses = p.things(BUILDING, undefined, 1).filter(o => o.state === FINISHED)
        const near8 = ([x, y]: Point) => houses.filter(o => apart(o, cell(x, y)) < 9 * 512).length
        stand = STANDS.toSorted((a, b) => near8(b) - near8(a))[0]!
        march(stand)
        const [x, y] = stand
        yield within(260, () => apart(p.shaman() ?? she, cell(x, y)) < 2 * 512)
      } else if (loaded && stand) {
        const from = p.shaman()
        if (!from) return
        const houses = p.things(BUILDING, undefined, 1).filter(o => o.state === FINISHED)
        const aims: [number, Point][] = []
        for (let x = 50; x <= 90; x++)
          for (let y = 92; y <= 126; y++) {
            const to = cell(x, y)
            if (apart(to, from) > 7.3 * 512) continue
            aims.push([houses.filter(o => apart(o, to) < 4.5 * 512).length, [x, y]])
          }
        aims.sort((a, b) => b[0] - a[0])
        const found = aims.slice(0, 40).find(([, [x, y]]) => {
          look(x, y)
          return p.at(cell(x, y), 400)()
        })
        if (found) {
          say(`Aim at ${found[0]} buildings`)
          spell(EARTHQUAKE, ...found[1])
          yield pause(20)
        }
      } else if (stand) {
        march(back)
        stand = undefined
        yield pause(50)
      }
    }
  }
  /** A new Shaman goes back to the bowl. */
  function* again(): Job {
    while (true) {
      yield* strike()
      say('She is gone')
      yield () => p.shaman() && p.shaman()!.state !== DYING && p.shaman()!.x > 120 * 512
      p.charge(SWARM, true)
      yield () => p.shots(BLAST) >= 3 && p.shots(SWARM) >= 1
      march([5.5, 17.6])
      const boat = yield* moor()
      if (!boat) return
      for (let i = 0; i < 6 && !p.shaman()?.vehicle; i++) {
        her()
        board(boat)
        yield within(120, () => p.shaman()?.vehicle)
      }
      yield* voyage(boat, [10, 0], [8, 122], [113, 118], [113, 112])
      sail(boat, [106.5, 112.5])
      yield within(200, () => apart(boat, cell(108.5, 112.5)) < 1.5 * 512)
      if (p.shots(SWARM)) spell(SWARM, 100.3, 112)
      yield pause(75)
      sail(boat, [103.6, 113])
      yield within(300, () => !p.shaman()?.vehicle)
      march([95, 119])
      for (let i = 0; i < 20; i++) {
        defend()
        yield pause(8)
      }
    }
  }
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  convert(3, 14)
  const dock = placeDock(3.5, 10.5)
  if (!dock) return
  // All six carry a first log.
  p.kind(BRAVE)
  p.wait(4)
  for (const one of p.selected()) taken.add(one.id)
  const tree = treeBy(2.5, 10.5)
  if (tree) p.order(p.on(tree), 8, true)
  go(dock, 1300)
  p.order(p.at(dock, 480), 8)
  p.drop()

  // The first in the list that has something to do goes on. Patrols come last.
  const main = tour()
  const jobs = [main, build(), work()].map(job => ({ job, ready: (): unknown => true }))
  while (playing() && p.turn < 9000) {
    const next = jobs.find(one => one.ready())
    if (!next) {
      p.wait(2)
      continue
    }
    const { done, value } = next.job.next()
    if (done) jobs.splice(jobs.indexOf(next), 1)
    else next.ready = value
  }
}
