import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [BLUE, CHUMARA, MATAK] = [0, 2, 3]
const [WILD, BRAVE, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 4, 6, 7]
const [FIREWARRIOR_BUTTON, PREACHER_BUTTON] = [4, 5]
const [BUILDING, VEHICLE, SCENERY, PLAN] = [2, 4, 5, 9]
const [TOWER, TEMPLE, FINISHED] = [4, 5, 2]
const [BLAST, SWARM, LAND_BRIDGE, EARTHQUAKE, CONVERT] = [2, 5, 12, 14, 17]
const [SWIMS, DYING, HOUSED, CASTS, LISTENS, ABOARD, BURNING, STRUCK] = [
  2, 3, 21, 22, 23, 30, 31, 44,
]
const INVISIBLE = 0x1000
const CTRL = 0x1d
const spread = (a: number, b: number) => Math.abs(((a - b) << 16) >> 16)

/** Aerial Bombardment. Take the Matak coast, then cross to the Chumara via the shoal. */
export function winThirteen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const done = () => p.won || !!(p.game.globals.session_flags & LOST)
  const by = (turn: number) => p.until(() => p.turn >= turn || done(), 4500)
  const look = (to: Place) => p.go(to, 1200)
  const move = (to: Place, more = false) => {
    look(to)
    p.click(p.at(to, 440), 5, more ? CTRL : undefined)
    p.wait(4)
  }
  const send = (kind: number, ...points: Place[]) => {
    p.drop()
    if (kind === SHAMAN) p.her()
    else p.kind(kind === PREACHER ? PREACHER_BUTTON : kind)
    points.forEach((point, i) => move(point, i < points.length - 1))
    p.drop()
  }

  // Convert works in a five by five square. On the march, aim at the tightest
  // group in view, favouring the near side if several squares catch as many.
  const group = (here: Place, radius: number) => {
    const she = p.shaman()
    if (!she || !radius) return here
    const wild = p.people(-1, WILD).filter(o => p.visible(o) && apart(o, here) < radius * 512)
    let best = here
    let score = -Infinity
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const to = cell((here.x >> 9) + x + 0.5, (here.y >> 9) + y + 0.5)
        const close = wild.filter(o => spread(o.x, to.x) < 1280 && spread(o.y, to.y) < 1280)
        const distance = close.reduce((sum, o) => sum + apart(o, to), 0)
        const value = 100 * close.length - (apart(to, she) + apart(to, here) + 2 * distance) / 512
        if (value > score) {
          score = value
          best = to
        }
      }
    }
    return best
  }
  const cast = (spell: number, point: Place) => {
    look(point)
    const bridge = spell === LAND_BRIDGE
    p.cast(spell, p.at(point, bridge ? 250 : 230), bridge ? 8 : 7)
    p.drop()
    const start = p.turn
    p.until(() => p.shaman()?.state === CASTS || p.turn > start + 95)
    say(bridge ? 'Cast Land Bridge' : 'Convert the wild people')
    by(p.turn + (bridge ? 70 : 12))
  }
  const convert = (here: Place, radius = 0) => {
    look(here)
    cast(CONVERT, group(here, radius))
  }

  // Start the Temple between two trees. Queue the first tree for all builders,
  // then use Ctrl on the Brave row to send five for the other four logs.
  if (!p.until(() => p.free)) return
  p.charge(BLAST, false)
  by(18)
  convert(cell(122.5, 35.5))
  if (!p.build(TEMPLE, cell(118.5, 31))) return
  const plan = () => p.things(PLAN, undefined, BLUE)[0]
  if (!p.until(plan, 50)) return
  const site = plan()!
  const build = (grove: Place, many: 'all' | 'five') => {
    look(grove)
    const [tree] = near(
      p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
      grove
    )
    p.kind(BRAVE, many)
    p.wait(4)
    if (tree) p.order(p.on(tree), 12, true)
    p.go(site, 1000)
    p.order(p.at(site, 420), 8)
    p.wait(4)
    p.drop()
  }
  build(cell(118.5, 30.5), 'all')
  build(cell(118.5, 26.5), 'five')
  by(135)
  p.until(() => p.shots(CONVERT), 220)
  convert(cell(1.5, 33.5))

  // Going straight to the village can strand the whole party on the cliff.
  const pass = cell(126.5, 81)
  send(SHAMAN, pass)
  by(277)
  p.until(() => p.shots(CONVERT), 290)
  convert(cell(118, 60), 10)
  send(SHAMAN, pass)
  const temple = () => p.things(BUILDING, TEMPLE, BLUE).find(o => o.state === FINISHED)
  if (!p.until(temple, 2000)) return
  say('Queue training and the walk around the cliff')
  const school = temple()!
  look(school)
  p.kind(BRAVE)
  p.order(p.on(school), 12, true)
  move(pass, true)
  move(cell(99, 88))
  convert(cell(117, 80), 11)
  send(SHAMAN, cell(113, 86))
  p.until(() => p.shots(CONVERT), 750)
  // Save the last Convert for the Matak coast. Give both bridges a head start.
  p.charge(LAND_BRIDGE, true)
  p.charge(CONVERT, false)
  by(727)
  if (p.shots(CONVERT)) convert(cell(101, 80), 8)
  send(SHAMAN, cell(109, 85))
  p.until(() => p.people(BLUE, PREACHER).length >= 2 || p.turn >= 1060)
  say(`March with ${p.braves().length} Braves`)
  send(BRAVE, pass, cell(96.5, 91.5))
  look(cell(98, 90))

  // Take both huts and send the Preachers to the builders at the southern one.
  const hut = (at: Place, tribe: number) =>
    near(
      p
        .things(BUILDING, undefined, tribe)
        .filter(o => p.visible(o) && o.model <= TOWER && o.state === FINISHED),
      at
    )[0]
  const attack = (at: Place, select: boolean, more = false) => {
    look(at)
    const target = hut(at, MATAK)
    if (select) p.kind(BRAVE)
    if (target && p.visible(target)) p.order(p.on(target), 6, more)
    else move(at, more)
  }
  const north = cell(98, 86)
  const south = cell(95, 98)
  by(1500)
  attack(north, true, true)
  attack(south, false)
  send(PREACHER, cell(95.5, 97.5))
  send(SHAMAN, cell(87.5, 93.5))
  by(1720)
  attack(south, true)

  // The strait is wider than one cast. Walk onto the shoal before aiming again.
  p.until(() => p.shots(LAND_BRIDGE) || p.turn > 2000)
  by(1800)
  cast(LAND_BRIDGE, cell(80.5, 96.5))
  const shoal = cell(79.5, 96)
  send(SHAMAN, shoal)
  look(north)
  by(2020)
  look(south)
  by(2070)
  // Defeating the Matak starts charging Earthquake. If it is still locked,
  // circle their village for any last defenders before crossing the strait.
  const delayed = !p.charge(EARTHQUAKE, false)
  const exposed = (tribe: number) =>
    p
      .people(tribe)
      .filter(
        o =>
          ![SWIMS, DYING, HOUSED, LISTENS, BURNING, STRUCK].includes(o.state) &&
          !(o.flags4 & INVISIBLE) &&
          p.visible(o)
      )
  const preaching = (tribe: number) =>
    p.people(tribe).some(o => o.state === LISTENS && p.visible(o))
  if (delayed) {
    const village = [
      cell(99, 90),
      cell(95, 99),
      cell(89, 93),
      cell(103, 87),
      cell(105, 93),
      cell(97, 94),
      cell(92, 88),
    ]
    let next = 0
    while (!done() && p.turn < 3150 && !p.charge(EARTHQUAKE, false)) {
      if (p.shots(LAND_BRIDGE)) {
        p.charge(SWARM, true)
        p.charge(LAND_BRIDGE, false)
      }
      const point = village[next++ % village.length]!
      look(point)
      const troops = exposed(MATAK)
      const target =
        troops.find(o => o.model === SHAMAN) ?? hut(point, MATAK) ?? near(troops, point)[0]
      if (!target) {
        by(p.turn + 10)
        continue
      }
      say('Clear the last Matak defenders')
      p.kind(BRAVE)
      if (p.visible(target)) p.order(p.on(target), 6)
      const she = p.shaman()
      if (
        she &&
        target.model === SHAMAN &&
        apart(she, target) < 12 * 512 &&
        p.shots(BLAST) &&
        p.visible(target)
      ) {
        p.cast(BLAST, p.on(target), 5)
        p.drop()
      }
      if (!preaching(MATAK)) {
        p.kind(PREACHER_BUTTON)
        if (p.visible(target)) p.order(p.on(target), 6)
      }
      by(p.turn + 82)
    }
    send(SHAMAN, shoal)
  }
  // Keep the new Braves marching while the second Land Bridge charges
  // or they turn for home.
  send(PREACHER, shoal)
  send(BRAVE, cell(93, 87), shoal)
  while (!p.shots(LAND_BRIDGE) && p.turn < 3700 && !done()) {
    p.charge(EARTHQUAKE, false)
    const next = p.turn + 41
    p.until(() => p.shots(LAND_BRIDGE) || p.turn >= next || done())
  }
  if (!p.shots(LAND_BRIDGE)) return
  p.charge(SWARM, true)
  p.charge(LAND_BRIDGE, false)
  if (delayed) {
    const t = p.turn
    p.until(
      () => p.turn >= t + 150 || p.people(BLUE, PREACHER).some(o => apart(o, shoal) < 3 * 512)
    )
  }
  cast(LAND_BRIDGE, cell(73.5, 92.5))
  const gate = cell(68.5, 90.5)
  send(PREACHER, gate)
  send(BRAVE, gate)
  send(SHAMAN, cell(70, 92))
  look(gate)

  // Avoid the listeners. Blast Firewarriors before they reach the Preachers,
  // then use Swarm to drive the last few defenders out of their huts.
  const foes = () => exposed(CHUMARA)
  const strike = (spell: number, target: Thing) => {
    if (!p.shots(spell) || !p.visible(target)) return
    p.cast(spell, p.on(target), 5)
    p.drop()
    say(spell === BLAST ? 'Blast a defender' : 'Swarm the hut')
  }
  const places = [
    cell(62, 91),
    cell(59, 85),
    cell(61, 95),
    cell(53, 84),
    cell(58, 92),
    cell(65, 90),
    cell(68, 86),
    cell(65, 96),
    cell(53, 90),
    cell(51, 98),
  ]
  const busy = () => delayed && preaching(CHUMARA)
  const start = p.turn
  for (let i = 0; start + i * 48 < (delayed ? 6600 : 4400); i++) {
    by(start + i * 48)
    if (done()) return
    if (delayed) p.charge(EARTHQUAKE, false)
    if (p.shots(BLAST) < 2) p.charge(BLAST, true)
    if (p.shots(BLAST) >= 3) p.charge(BLAST, false)
    if (i === 2 && !busy()) send(PREACHER, cell(63, 90))
    if (i === 4) send(SHAMAN, cell(65, 91))
    if (i === 7) {
      if (!busy()) send(PREACHER, cell(60, 89))
      send(BRAVE, cell(58, 91))
    }
    const point = places[Math.max(0, i - 7) % places.length]!
    look(point)
    const she = p.shaman()
    // A longer battle with the Matak gives the Chumara time to fill
    // balloons. Hit them with Blast and let the Braves finish each hut.
    const siege = delayed && i >= 10
    const passenger = siege && foes().find(o => o.state === ABOARD)
    const balloon =
      passenger && p.things(VEHICLE).find(o => o.id === passenger.vehicle && p.visible(o))
    const defender = foes().find(o => o.model === SHAMAN || o.model === FIREWARRIOR)
    const house = hut(point, CHUMARA)
    if (she) {
      if (passenger && p.shots(BLAST)) strike(BLAST, balloon || passenger)
      else if (defender && apart(she, defender) < 11 * 512) strike(BLAST, defender)
      else if (house) strike(SWARM, house)
    }
    if (i < 9 || (siege && i % 5 !== 0)) continue
    const target = siege
      ? (house ??
        near(
          foes().filter(o => o.state !== ABOARD),
          she ?? point
        )[0])
      : (defender ?? house ?? near(foes(), she ?? point)[0])
    if (!target || !p.visible(target)) continue
    p.kind(BRAVE)
    p.order(p.on(target), 6)
    if (delayed && p.people(BLUE, FIREWARRIOR).length) {
      p.kind(FIREWARRIOR_BUTTON)
      if (p.visible(target)) p.order(p.on(target), 6)
    }
    if (i >= 11 && !busy() && (!delayed || i % 4 === 0)) {
      p.kind(PREACHER_BUTTON)
      p.order(p.on(target), 6)
    }
  }
}
