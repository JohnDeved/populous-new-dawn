import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, SWAMP, CONVERT] = [2, 3, 11, 17]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [BUILDING, SCENERY, EFFECT, PLAN] = [2, 5, 7, 9]
const [TOWER, TEMPLE, SCHOOL] = [4, 5, 8]
const [SWIMS, DYING, HOUSED, BLOCKED, STRUCK] = [2, 3, 21, 33, 44]
const HIDDEN = 0x1000
const FINISHED = 2
const SWAMP_LIES = 18
/** Turns: train more, save up Lightning, stop training, leave for the village. */
const [TRAIN, SAVE, STOP, LEAVE] = [4400, 5000, 5400, 5700]
/** With so few Dakini left the army splits up. */
const FEW = 20
/** Scan code. */
const CTRL = 0x1d
type Point = [number, number]
type Phase = 'grow' | 'hold' | 'march' | 'siege' | 'storm' | 'clean'

const close = (a: Thing, b: Thing) =>
  Math.abs((a.x >> 9) - (b.x >> 9)) <= 2 && Math.abs((a.y >> 9) - (b.y >> 9)) <= 2
const area = (t: Thing) => `${t.x >> 12},${t.y >> 12}`

/**
 * Fractured Earth. Close the road with a Swamp, wear the Dakini down behind it, then kill their
 * Shaman with Lightning before the army goes into the village. At the end split up.
 */
export function winTwentyOne(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 15000) && playing()
  const look = (x: number, y: number) => {
    const at = cell(x, y)
    p.go(at, 1300)
    return at
  }
  let converted = 0
  /** Convert the largest group of wild people in reach. A hill can hide the first choice. */
  const recruit = (least: number, far: number) => {
    const she = p.shaman()
    if (!she || !p.shots(CONVERT) || p.turn < converted + 20) return
    const wild = p.people(-1, WILD).filter(t => apart(t, she) < far * 512)
    const left = new Set(wild)
    for (let i = 0; i < 3; i++) {
      const size = (t: Someone) => [...left].filter(u => close(t, u)).length
      const best = [...left].toSorted((a, b) => size(b) - size(a))[0]
      if (!best || size(best) < least) return
      const spot = { x: best.x, y: best.y }
      p.go(best, 1300)
      p.wait(2)
      p.visible(best)
      const find = () => p.on(best)() ?? p.at(spot, 700)()
      if (find()) {
        const done = p.cast(CONVERT, find, 10)
        say(`Convert ${size(best)} at ${best.x >> 9},${best.y >> 9} ${done}`)
        p.drop()
        converted = p.turn
        return
      }
      for (const one of left) if (close(one, best)) left.delete(one)
    }
  }
  const patrol = (...path: Point[]) => {
    for (const to of path) p.guard(p.at(look(...to), 390))
    p.drop()
    p.wait(4)
  }
  /** How many cells Convert reaches from where she stands, a little less to be sure. */
  const range = () => {
    const height = p.shaman()?.height ?? 0
    return Math.min(24, 16 * (0.8 + 0.7 * (height / 896)) * 0.95)
  }
  const walk = (x: number, y: number, more = false) => {
    const to = look(x, y)
    p.wait(2)
    p.visible({ id: 0, ...to })
    const find = [470, 1000].map(off => p.at(to, off)).find(aim => aim())
    if (find) p.order(find, 2, more)
  }
  let goal: Point | undefined
  const march = (x: number, y: number) => {
    goal = [x, y]
    p.drop()
    p.her()
    walk(x, y)
    p.drop()
  }
  const plans = () => p.things(PLAN, undefined, 0)
  const place = (model: number, x: number, y: number) => {
    const before = plans().map(t => t.id)
    p.build(model, cell(x, y))
    p.until(() => plans().length > before.length, 12)
    const site = plans().find(t => !before.includes(t.id))
    say(`Plan ${model} at ${site && site.x / 512},${site && site.y / 512}`)
    return site
  }
  const trees = (by: { x: number; y: number }) =>
    near(
      p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
      by
    )
  /** Those who are selected fetch wood from the trees near a place and build. */
  const raise = (site: Thing, wood: Point) => {
    const tree = trees(look(...wood))[0]
    if (tree) p.order(p.on(tree), 8, true)
    p.go(site, 1300)
    p.order(p.at(site, 600), 10)
    p.drop()
  }
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  /** Turn and place: her way past the groups of wild people. */
  const tour: [number, number, number][] = [
    [592, 29, 91],
    [700, 34, 65],
    [950, 40, 62],
    [1135, 57, 72],
    [1469, 55, 85],
    [1800, 50, 88],
    [2000, 34, 95],
    [2350, 49, 77],
    [2600, 58, 78],
    [2750, 63, 67],
    [2950, 66, 50],
  ]
  const sites: { model: number; turn: number; at: Point; crew: number; wood: Point }[] = [
    { model: SCHOOL, turn: 30, at: [21, 76], crew: 2, wood: [18, 76] },
    { model: TEMPLE, turn: 850, at: [26, 82], crew: 1, wood: [23, 79] },
    { model: SCHOOL, turn: 1100, at: [29, 86], crew: 1, wood: [31, 83] },
    { model: TOWER, turn: 1500, at: [58, 83], crew: 1, wood: [57, 84] },
    { model: TEMPLE, turn: 1900, at: [60, 81], crew: 1, wood: [53, 80] },
  ]
  /** Ctrl-click the Braves of the strip: five of the nearest, the idle ones first. */
  const crew = (by: { x: number; y: number }, fives: number) => {
    p.go(by, 1300)
    p.kind(BRAVE, 'five')
    for (let i = 1; i < fives; i++) p.click(() => ({ screen: { x: 24, y: 165 } }), 4, CTRL)
    p.wait(6)
    return p.selected().length
  }
  const schools = () =>
    p.things(BUILDING, undefined, 0).filter(t => t.state === FINISHED && t.model > TOWER)
  const idle = () => p.braves().filter(t => t.state !== HOUSED && !t.order_state)
  const rally: Point[] = [
    [46, 84],
    [55, 80],
  ]
  const pool: Point = [54, 82]
  let spelled = 0
  let ordered = 0
  let target: Thing | undefined
  let marched = 0
  let phase: Phase = 'grow'
  let since = 0
  let quiet = 0
  /** The Swamp lies on the road and the army stands behind it. */
  let closed = false
  /** She runs for the tower of their Shaman. */
  let dash = false
  let struck = false
  const foes = () =>
    p
      .people(1)
      .filter(t => ![SWIMS, DYING, HOUSED, STRUCK].includes(t.state) && !(t.flags4 & HIDDEN))
  const army = () => p.people(0).filter(t => t.model > BRAVE && t.model < SHAMAN)
  /** The soldier with the most others around. */
  const middle = () => {
    const all = army()
    const size = (t: Thing) => all.filter(u => apart(t, u) < 6 * 512).length
    return all.toSorted((a, b) => size(b) - size(a))[0]
  }
  const sent = new Map<number, number>()
  /** The last few hide in huts far apart. Groups of five each take another place. */
  const clean = () => {
    const she = p.shaman()
    const people = p.people(1)
    const homes = p.things(BUILDING, undefined, 1).filter(t => t.model < TOWER)
    if (she && p.shots(LIGHTNING) && people[0] && p.turn > spelled + 20) {
      const aim = near(people, she)[0]!
      const house = p.things(BUILDING, undefined, 1).find(t => apart(t, aim) < 700)
      if (strike(aim.state === HOUSED ? (house ?? aim) : aim)) say('Lightning at the last')
    }
    if (she && people[0] && p.turn > marched + 90) {
      const to = near(people, she)[0]!
      if (she.state === BLOCKED) march(100, 65)
      else march(to.x / 512, to.y / 512)
      marched = p.turn
    }
    const lead = middle() ?? she
    if (!lead) return
    // Whoever sits in a hut or a school comes out when it is hit. Empty huts still breed.
    const all = p.things(BUILDING, undefined, 1)
    const goals: Thing[] = near(people, lead).map(
      t => near(all, t).find(u => apart(t, u) < 700) ?? t
    )
    const seen = new Set<number>()
    for (const next of [...goals, ...near(homes, lead).slice(0, 3)]) {
      if (seen.has(next.id) || p.turn < (sent.get(next.id) ?? 0)) continue
      seen.add(next.id)
      if (seen.size > 3) break
      sent.set(next.id, p.turn + 200)
      // The strip takes those next to where the camera looks
      for (const kind of [WARRIOR, FIREWARRIOR, PREACHER]) {
        p.go(next, 1300)
        attack(kind, next, 'five')
      }
    }
  }
  const all = (x: number, y: number) => {
    for (const kind of [WARRIOR, PREACHER, FIREWARRIOR]) {
      if (!p.people(0, kind).length) continue
      p.kind(kind)
      walk(x, y)
    }
  }
  /** Firewarriors and Preachers. */
  let wanted: Point = [18, 10]
  /** Whoever is idle waits in the shortest queue. That earns as much as other work. */
  const school = () => {
    const waits = (t: Thing) =>
      p.braves().filter(u => u.order_state === 8 && apart(u, t) < 5 * 512).length
    // Count those on the way too. Whoever is not needed keeps earning mana on patrol.
    const queue = p.braves().filter(t => t.order_state === 8).length
    const full =
      (p.turn > STOP && phase !== 'storm' && phase !== 'clean') ||
      army().length + queue >= wanted[0] + wanted[1]
    const missing = (t: Thing & { model: number }) =>
      t.model === TEMPLE
        ? p.people(0, PREACHER).length / wanted[1]
        : p.people(0, FIREWARRIOR).length / wanted[0]
    const to = full
      ? undefined
      : schools().toSorted((a, b) => missing(a) + waits(a) / 8 - missing(b) - waits(b) / 8)[0]
    if (idle().length) {
      p.go(to ?? idle()[0]!, 1300)
      p.bravesByTask('idle')
    } else if (to && queue < 6 && p.turn > TRAIN) crew(to, 1)
    else return
    if (!p.selected().length) return
    if (!to) return patrol(pool, [pool[0] + 2, pool[1] - 2])
    p.order(p.on(to), 8, true)
    walk(...rally[0]!, true)
    walk(...rally[1]!)
    p.drop()
  }
  /** A single Warrior on patrol can kill her. Throw him back and call the nearest Braves. */
  const cover = () => {
    const she = p.shaman()
    if (!she) return
    const foe = near(foes(), she)[0]
    if (!foe || apart(foe, she) > 7 * 512) return
    if (p.shots(BLAST) && apart(foe, she) < 5.5 * 512) {
      p.go(foe, 1300)
      if (p.cast(BLAST, p.on(foe), 5)) say(`Blast at ${foe.x >> 9},${foe.y >> 9}`)
      p.drop()
      p.charge(BLAST, true)
    }
    if (p.turn > ordered + 60 && crew(foe, 1)) {
      p.go(foe, 1300)
      p.order(p.on(foe), 6)
      p.drop()
      ordered = p.turn
    }
  }
  const attack = (kind: number, to: Thing, many: 'all' | 'five' = 'all') => {
    if (!p.people(0, kind).length) return
    p.kind(kind, many)
    p.go(to, 1300)
    p.wait(2)
    p.visible(to)
    // Hidden behind a hill: go for the ground close to the target
    const find = [p.on(to), p.at(to, 500), p.at(to, 1100)].find(aim => aim())
    if (find) p.order(find, 2)
    p.drop()
  }
  /** Firewarriors shoot the Preachers first, or they stop to listen. Ours hold the Warriors. */
  const defend = (cells: number) => {
    const lead = middle()
    if (!lead) return false
    const seen = near(strong(), lead).filter(t => apart(t, lead) < cells * 512)
    const first = seen[0]
    if (!first) return false
    if (p.turn > ordered + 45) {
      attack(FIREWARRIOR, seen.find(t => t.model === PREACHER) ?? first)
      attack(PREACHER, seen.find(t => t.model !== PREACHER) ?? first)
      ordered = p.turn
    }
    return true
  }
  /** Lightning also reaches who sits in a tower. */
  const strike = (at: Thing) => {
    const she = p.shaman()
    if (!she || !p.shots(LIGHTNING) || p.turn < spelled + 20) return false
    if (apart(she, at) > range() * 0.75 * 512) return false
    p.go(at, 1300)
    p.wait(2)
    p.visible(at)
    const find = [p.on(at), p.at(at, 500), p.at(at, 900)].find(aim => aim())
    if (find) p.cast(LIGHTNING, find, 4)
    p.drop()
    spelled = p.turn
    return !!find
  }
  const fight = (only: (t: Thing) => boolean = () => true) => {
    const lead = middle()
    if (!lead) return
    const seen = near(foes(), lead).filter(only)
    const homes = near(p.things(BUILDING, undefined, 1), lead).filter(only)
    const to =
      seen[0] && (!homes[0] || apart(seen[0], lead) < apart(homes[0], lead) + 2048)
        ? seen[0]
        : homes[0]
    if (!to) return
    const wait = target?.id === to.id ? 90 : 40
    if (p.turn > ordered + wait) {
      attack(WARRIOR, to)
      attack(PREACHER, to)
      // Only Firewarriors can kill a Preacher without listening to him
      const holy = seen.find(t => t.model === PREACHER && apart(t, lead) < apart(to, lead) + 3072)
      attack(FIREWARRIOR, holy ?? to)
      target = to
      ordered = p.turn
    }
    const she = p.shaman()
    if (!she) return
    if (phase === 'storm' && p.shots(LIGHTNING)) {
      const towers = p.things(BUILDING, TOWER, 1)
      const above = (t: Thing) => towers.find(u => apart(t, u) < 400)
      // Their Shaman comes back after a while
      const queen = p.people(1, SHAMAN)[0]
      const aims = near(p.people(1, FIREWARRIOR).filter(above), she)
      for (const aim of queen ? [queen, ...aims.slice(0, 2)] : aims.slice(0, 3))
        if (strike(above(aim) ?? aim)) {
          say(`Lightning at ${aim.model}`)
          break
        }
    }
    const foe = near(
      foes().filter(t => apart(t, she) < 5 * 512),
      she
    )[0]
    if (foe && p.shots(BLAST) && p.turn > spelled + 20) {
      p.go(foe, 1300)
      if (p.cast(BLAST, p.on(foe), 6)) say('Blast')
      p.drop()
      spelled = p.turn
    }
    if (!dash && p.turn > marched + 60 && apart(she, lead) > 3 * 512) {
      march(lead.x / 512, lead.y / 512)
      marched = p.turn
    }
  }
  /**
   * The Dakini march along one line to throw intruders out. A Swamp closes it.
   * The army waits behind it as the bait.
   */
  const swamp: Point = [70, 62]
  const camp: Point = [56, 59]
  const outpost = cell(50, 49)
  const lies = () => p.things(EFFECT, SWAMP_LIES, 0).some(t => apart(t, cell(...swamp)) < 2 * 512)
  const byVault = (t: Thing) => apart(t, outpost) < 9 * 512
  /** Round the south side of the Swamp, everybody together. */
  const road: Point[] = [
    [58, 63],
    [66, 65],
    [73, 66],
    [78, 67],
  ]
  /** The whole way in one queue of orders. */
  const stream = () => {
    const lead = middle()
    if (!lead) return
    const rest = road.filter(([x]) => x > lead.x / 512 + 1)
    for (const kind of [WARRIOR, PREACHER, FIREWARRIOR]) {
      if (!p.people(0, kind).length) continue
      p.kind(kind)
      for (const [i, [x, y]] of rest.entries()) walk(x, y, i < rest.length - 1)
    }
  }
  const lay = () => {
    const she = p.shaman()
    if (!she || lies() || !p.shots(SWAMP)) return false
    if (foes().some(t => apart(t, she) < 9 * 512 && t.model !== BRAVE)) return false
    if (apart(she, cell(64, 61)) > 1.5 * 512) {
      if (p.turn > marched + 60) {
        march(64, 61)
        marched = p.turn
      }
      return true
    }
    if (p.cast(SWAMP, p.at(look(...swamp), 400), 10)) say('Swamp on the road')
    p.drop()
    return true
  }
  const avoid = new Map<string, number>()
  /** She walks from group to group in the west and leaves the pass to the army. */
  const roam = () => {
    const she = p.shaman()
    if (!she) return
    const before = converted
    recruit(1, range())
    if (converted !== before || p.turn < marched + 90) return
    const wild = p
      .people(-1, WILD)
      .filter(t => t.x < 64 * 512 && t.y > 44 * 512 && !byVault(t) && apart(t, she) > 6 * 512)
    if (she.state === BLOCKED && goal) avoid.set(`${goal[0] >> 3},${goal[1] >> 3}`, p.turn + 900)
    const score = (t: Thing) =>
      wild.filter(u => apart(t, u) < 6 * 512).length - apart(t, she) / (10 * 512)
    const to = wild
      .filter(t => (avoid.get(area(t)) ?? 0) < p.turn)
      .toSorted((a, b) => score(b) - score(a))[0]
    if (!to) return
    march(to.x / 512, to.y / 512)
    marched = p.turn
  }
  const strong = () => foes().filter(t => [WARRIOR, PREACHER, FIREWARRIOR].includes(t.model))
  for (let turn = p.turn; turn < 20000 && playing(); turn += 25) {
    if (!reach(turn)) return
    // No way was found. Go round by a place that everybody reaches.
    const lost = p.shaman()
    if (lost?.state === BLOCKED && goal && phase !== 'hold') {
      const [x, y] = goal
      p.drop()
      p.her()
      walk(46, 86, true)
      walk(x, y)
      p.drop()
    }
    if (phase === 'grow') {
      recruit(turn < 600 ? 3 : turn < 1200 ? 2 : 1, range())
      if (turn > 1700) {
        p.charge(SWAMP, p.shots(SWAMP) < 3)
        p.charge(CONVERT, p.shots(CONVERT) < 2)
      }
    }
    // Wait for the last crew nearby, or the new site takes its builders away
    const site = sites[0]
    const taken = site && plans().some(t => apart(t, cell(...site.at)) < 20 * 512)
    if (site && !taken && p.turn >= site.turn && p.braves().length >= 6) {
      const plan = place(site.model, ...site.at)
      if (plan) {
        sites.shift()
        say(`Crew of ${crew(plan, site.crew)}`)
        raise(plan, site.wood)
      } else site.turn = p.turn + 50
    }
    if (phase === 'grow' && tour[0] && p.turn > tour[0][0]) {
      const [, x, y] = tour.shift()!
      march(x, y)
    }
    const early = phase === 'grow' || phase === 'hold'
    if (early) cover()
    const fights = early && defend(closed ? 7 : 12)
    if (phase === 'grow' && p.shots(BLAST) > 1) p.charge(BLAST, false)
    school()
    if (phase === 'grow' && p.shots(SWAMP)) {
      say('March to the west pass')
      phase = 'hold'
      since = p.turn
      p.charge(CONVERT, false)
    }
    if (phase === 'hold') {
      p.charge(SWAMP, !closed)
      p.charge(CONVERT, closed && p.shots(CONVERT) < 2 && p.turn < SAVE)
      p.charge(BLAST, p.shots(BLAST) < 3)
      const she = p.shaman()
      if (strong().some(t => apart(t, cell(...camp)) < 13 * 512 && !byVault(t))) quiet = p.turn
      if (closed && !fights && strong().length < 13) roam()
      else if (!lay() && she && apart(she, cell(55, 59)) > 3 * 512) {
        if (p.turn > marched + 100) {
          march(55, 59)
          marched = p.turn
        }
      }
      if (!closed && lies()) {
        closed = true
        since = p.turn
        ordered = 0
      }
      if (!fights && closed && p.turn > since + 900 && p.turn > quiet + 100) fight(byVault)
      if (!fights && p.turn > ordered + 200) {
        all(...(closed ? camp : ([57, 72] as Point)))
        ordered = p.turn
      }
      if (p.turn > TRAIN) wanted = [40, 20]
      if (p.turn > LEAVE) {
        phase = 'march'
        since = p.turn
        say(`Leave for the village, ${strong().length} fighters left`)
        ordered = 0
      }
      if (p.turn > SAVE) {
        p.charge(LIGHTNING, true)
        p.charge(CONVERT, false)
      }
    }
    if (phase === 'march') {
      const she = p.shaman()
      const lead = middle()
      if (!lead) return
      if (!defend(6) && p.turn > ordered + 200) {
        stream()
        ordered = p.turn
      }
      if (she && p.turn > marched + 60) {
        march(lead.x / 512, lead.y / 512)
        marched = p.turn
      }
      const there = army().filter(t => apart(t, cell(78, 67)) < 7 * 512).length
      if (there > army().length * 0.5) phase = 'siege'
    } else if (phase === 'siege') {
      const she = p.shaman()
      // Their Shaman sits in a tower and throws Swarms, but not this far. Lightning reaches her.
      const queen = p.people(1, SHAMAN)[0]
      if (!defend(6) && p.turn > ordered + 200) {
        all(78, 67)
        ordered = p.turn
      }
      const gate = p.things(BUILDING, TOWER, 1).find(t => apart(t, cell(87.5, 62.6)) < 1024)
      if (p.shots(LIGHTNING) >= (gate && !dash ? 2 : 1)) dash = true
      if (dash && she && queen) {
        // The tower is easier to hit than the one on top
        const post = p.things(BUILDING, TOWER, 1).find(t => apart(t, queen) < 400)
        const first = gate && !struck ? gate : (post ?? queen)
        if (strike(first)) {
          say(`Lightning at ${first.x >> 9},${first.y >> 9}`)
          struck = true
        } else if (p.turn > marched + 50) {
          if (p.shots(LIGHTNING))
            march(...(first === gate ? ([79, 65] as Point) : ([94, 67] as Point)))
          else march(80, 67)
          marched = p.turn
        }
      }
      if (!queen || p.turn > since + 2500) {
        say('Storm the village')
        phase = 'storm'
        dash = false
        ordered = 0
      }
    } else if (phase === 'storm') {
      fight()
      if (p.people(1).length < FEW) phase = 'clean'
    } else if (phase === 'clean') clean()
  }
}
