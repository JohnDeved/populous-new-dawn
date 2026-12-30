import { LOST } from '../../bridge/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, SWAMP, CONVERT] = [2, 3, 11, 17]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [BUILDING, SCENERY, EFFECT, PLAN] = [2, 5, 7, 9]
const [TOWER, TEMPLE, WARRIOR_HUT, FIRE_HUT] = [4, 5, 7, 8]
const [SWIMS, DYING, HOUSED, LISTENS, BLOCKED, STRUCK] = [2, 3, 21, 23, 33, 44]
/** Orders: train, build. */
const [TRAINS, BUILDS] = [8, 6]
const HIDDEN = 0x1000
const FINISHED = 2
const SWAMP_LIES = 18
/**
 * Turns: call Braves from their work to school, convert single people too, stop to convert and
 * save up a Swamp.
 */
const [DRAFT, SINGLE, SAVE] = [900, 1200, 1900]
/** From this turn on more people train. */
const MORE = 4400
/** Warriors, Firewarriors and Preachers then. */
const MEN = [10, 40, 20] as const
/** The Shaman goes for the other one with Lightning. After the last turn the army goes anyway. */
const [STRIKE, LATEST] = [3700, 5000]
/** With so few Dakini left everybody hunts. */
const FEW = 7
/**
 * Firewarriors and Preachers: count targets in so many cells, what one is worth in cells of way, and
 * how many turns they stay.
 */
const [REACH, WORTH, STAY] = [8, 2, 200]
/**
 * Warriors: turns until a squad gives up. A tower may be so many cells further than a hut, and a
 * building than somebody outside.
 */
const [PATIENCE, HUT, PREY] = [120, 4, 20]
/** Look at the outpost in the west when so few targets are left in the village. */
const REST = 4
/**
 * Turn and ticks. Short waits, found by a search. Every small change of timing changes the fights.
 */
const WAITS: [number, number][] = [
  [457, 17],
  [716, 15],
  [1402, 23],
  [1562, 5],
  [3969, 12],
  [4172, 22],
  [5000, 9],
  [5044, 5],
  [5369, 22],
  [5906, 22],
  [6162, 6],
]
type Point = [number, number]
type Phase = 'grow' | 'hold' | 'strike' | 'storm' | 'hunt'
type House = Thing & { model: number; state: number }

const close = (a: Thing, b: Thing) =>
  Math.abs((a.x >> 9) - (b.x >> 9)) <= 2 && Math.abs((a.y >> 9) - (b.y >> 9)) <= 2
const area = (t: Thing) => `${t.x >> 12},${t.y >> 12}`
/** The one with the most others around. */
const middle = (all: Someone[]) => {
  const size = (t: Thing) => all.filter(u => apart(t, u) < 6 * 512).length
  return all.toSorted((a, b) => size(b) - size(a))[0]
}
/** For the log. */
const spot = (t: { x: number; y: number }) => `${(t.x & 0xffff) >> 9},${(t.y & 0xffff) >> 9}`

/**
 * Fractured Earth. Train Warriors, Firewarriors and Preachers early. Close the road with a Swamp and
 * beat the Dakini behind it. Their army is gone then: the Shaman walks to the village alone and
 * strikes the other one with Lightning. Squads of Warriors empty towers and huts. Firewarriors and
 * Preachers stay together and go where most of the Dakini are.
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
      const last = { x: best.x, y: best.y }
      p.go(best, 1300)
      p.wait(2)
      p.visible(best)
      const find = () => p.on(best)() ?? p.at(last, 700)()
      if (find()) {
        const done = p.cast(CONVERT, find, 10)
        say(`Convert ${size(best)} at ${spot(best)} ${done}`)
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
    say(`Plan ${model} at ${site && spot(site)}`)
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
  /** Level ground. The builders lose no time on a slope. */
  const sites: { model: number; turn: number; at: Point; crew: number; wood: Point }[] = [
    { model: FIRE_HUT, turn: 30, at: [26.5, 89.5], crew: 5, wood: [29, 91] },
    { model: WARRIOR_HUT, turn: 640, at: [32, 91.5], crew: 10, wood: [35, 97] },
    { model: TEMPLE, turn: 660, at: [33, 86], crew: 5, wood: [33, 85] },
  ]
  const schools = () =>
    p.things(BUILDING, undefined, 0).filter(t => t.state === FINISHED && t.model > TOWER)
  const idle = () => p.braves().filter(t => t.state !== HOUSED && !t.order_state)
  const pool: Point = [54, 82]
  /** Turns of the last orders: a spell, the army, the Shaman, Firewarriors and Preachers. */
  let spelled = 0
  let ordered = 0
  let marched = 0
  let gathered = 0
  let arrived = 0
  let phase = 'grow' as Phase
  /** The Swamp lies on the road and the army stands behind it. */
  let closed = false
  const enemies = () => p.people(1).filter(t => ![SWIMS, DYING].includes(t.state))
  const foes = () =>
    enemies().filter(t => t.state !== HOUSED && t.state !== STRUCK && !(t.flags4 & HIDDEN))
  const strong = () => foes().filter(t => [WARRIOR, PREACHER, FIREWARRIOR].includes(t.model))
  const army = () => p.people(0).filter(t => t.model > BRAVE && t.model < SHAMAN)
  /** Those who are selected go for a target. */
  const charge = (to: Thing, offs: number[]) => {
    p.go(to, 1300)
    p.wait(2)
    p.visible(to)
    // Hidden behind a hill: go for the ground close to the target
    const find = [p.on(to), ...offs.map(off => p.at(to, off))].find(aim => aim())
    if (find) p.order(find, 2)
    p.drop()
  }
  const attack = (kind: number, to: Thing) => {
    if (!p.people(0, kind).length) return
    p.kind(kind)
    charge(to, [500, 1100])
  }
  const send = (kinds: number[], x: number, y: number) => {
    for (const kind of kinds) {
      if (!p.people(0, kind).length) continue
      p.kind(kind)
      walk(x, y)
    }
    p.drop()
  }
  /** Lightning also reaches who sits in a tower. */
  const strike = (at: Thing) => {
    const she = p.shaman()
    if (!she || !p.shots(LIGHTNING) || p.turn < spelled + 20) return false
    if (apart(she, at) > range() * 0.75 * 512) return false
    // It does not spare friends
    if (p.people(0).some(t => t.model !== SHAMAN && apart(t, at) < 2 * 512)) return false
    p.go(at, 1300)
    p.wait(2)
    p.visible(at)
    const find = [p.on(at), p.at(at, 500), p.at(at, 900)].find(aim => aim())
    if (find) p.cast(LIGHTNING, find, 4)
    p.drop()
    spelled = p.turn
    if (find) say(`Lightning at ${spot(at)}`)
    return !!find
  }
  /** The tower is easier to hit than the one on top. */
  const post = (t: Thing) =>
    p.things(BUILDING, TOWER, 1).find((b): b is typeof b => apart(b, t) < 400) ?? t

  /** Everybody who is idle builds. That earns as much as other work. */
  const build = () => {
    const site = sites[0]
    if (!site || p.turn < site.turn || idle().length < site.crew) return
    const plan = place(site.model, ...site.at)
    if (!plan) {
      site.turn = p.turn + 50
      return
    }
    sites.shift()
    for (let i = 0; i < site.crew; i += 5) {
      p.go(idle()[0] ?? plan, 1300)
      p.bravesByTask('idle')
      if (!p.selected().length) break
      raise(plan, site.wood)
    }
  }
  /** Select five Braves near a place, the idle ones first. */
  const five = (by: Thing) => {
    p.go(by, 1300)
    p.kind(BRAVE, 'five')
    p.wait(6)
    return p.selected().length
  }
  /** Whoever is idle trains, else he builds, else he goes on patrol. */
  const work = () => {
    // The next site needs its crew
    if (sites[0] && p.turn > sites[0].turn - 60) return
    const storms = p.turn > MORE
    const wanted = new Map([
      [WARRIOR_HUT, { kind: WARRIOR, so: storms ? MEN[0] : 10 }],
      [FIRE_HUT, { kind: FIREWARRIOR, so: storms ? MEN[1] : 14 }],
      [TEMPLE, { kind: PREACHER, so: storms ? MEN[2] : 8 }],
    ])
    const pupils = p.braves().filter(t => t.order_state === TRAINS)
    const most = [...wanted.values()].reduce((sum, { so }) => sum + so, 0)
    /** The part that is there, and who waits already. */
    const missing = (t: House) => {
      const { kind, so } = wanted.get(t.model)!
      const waits = pupils.filter(u => apart(u, t) < 5 * 512).length
      return p.people(0, kind).length / so + waits / 8
    }
    const to =
      army().length + pupils.length < most
        ? schools().toSorted((a, b) => missing(a) - missing(b))[0]
        : undefined
    if (idle().length) {
      p.go(to ?? idle()[0]!, 1300)
      p.bravesByTask('idle')
    } else if (to && pupils.length < 4 && p.turn > DRAFT) five(to)
    else return
    const first = p.selected()[0]
    if (!first) return
    if (to) {
      p.order(p.on(to), 8, true)
      walk(46, 84, true)
      walk(55, 80)
      return p.drop()
    }
    const crew = (t: Thing) =>
      p.braves().filter(u => u.order_state === BUILDS && apart(u, t) < 5 * 512).length
    const plan = plans()
      .filter(t => apart(t, first) < 25 * 512)
      .toSorted((a, b) => crew(a) - crew(b))[0]
    if (!plan || crew(plan) >= 12) return patrol(pool, [pool[0] + 2, pool[1] - 2])
    p.go(plan, 1300)
    p.order(p.at(plan, 600), 10)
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
      if (p.cast(BLAST, p.on(foe), 5)) say(`Blast at ${spot(foe)}`)
      p.drop()
      p.charge(BLAST, true)
    }
    if (p.turn > ordered + 60 && five(foe)) {
      p.go(foe, 1300)
      p.order(p.on(foe), 6)
      p.drop()
      ordered = p.turn
    }
  }
  /** Firewarriors shoot the Preachers first, or they stop to listen. Ours hold the Warriors. */
  const defend = (cells: number) => {
    const lead = middle(army())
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
  /**
   * The Dakini march along one line to throw intruders out. A Swamp closes it.
   * The army waits behind it as the bait.
   */
  const swamp: Point = [70, 62]
  const camp: Point = [56, 59]
  const outpost = cell(50, 49)
  const lies = () => p.things(EFFECT, SWAMP_LIES, 0).some(t => apart(t, cell(...swamp)) < 2 * 512)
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
      .filter(
        t =>
          t.x < 64 * 512 && t.y > 44 * 512 && apart(t, outpost) > 9 * 512 && apart(t, she) > 6 * 512
      )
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
  const hold = (fights: boolean) => {
    const she = p.shaman()
    p.charge(SWAMP, !closed && !p.shots(SWAMP))
    p.charge(LIGHTNING, closed)
    p.charge(BLAST, false)
    if (closed && !fights && strong().length < 13) roam()
    else if (!lay() && she && apart(she, cell(55, 59)) > 3 * 512 && p.turn > marched + 100) {
      march(55, 59)
      marched = p.turn
    }
    if (!closed && lies()) {
      closed = true
      ordered = 0
    }
    if (!fights && p.turn > ordered + 200) {
      send([WARRIOR, PREACHER, FIREWARRIOR], ...(closed ? camp : ([57, 72] as Point)))
      ordered = p.turn
    }
    if (closed && p.shots(LIGHTNING) && p.turn > STRIKE) phase = 'strike'
  }
  /** Their army is dead or away. Nobody stops her on the way to the tower of their Shaman. */
  const dash = (fights: boolean) => {
    const she = p.shaman()
    const queen = p.people(1, SHAMAN)[0]
    if (!queen || p.turn > LATEST) {
      say(`Storm the village, ${enemies().length} left`)
      phase = 'storm'
      ordered = 0
      return
    }
    if (!she) return
    if (!strike(post(queen)) && p.turn > marched + 40) {
      march(...(p.shots(LIGHTNING) ? ([95.5, 66.5] as Point) : ([80, 66] as Point)))
      marched = p.turn
    }
    if (!fights && she.x > 74 * 512 && p.turn > ordered + 60) {
      send([WARRIOR, PREACHER, FIREWARRIOR], 80, 65)
      ordered = p.turn
    }
  }

  /** People of a squad, their target, and when to give up. */
  const squads: { ids: number[]; on: number; until: number }[] = []
  /**
   * Shots from a tower hardly hurt a Warrior. Five of them pull the guard out and kill him in 30
   * turns, or knock a stage off a hut. Then everybody runs out of it and nobody is born there.
   */
  const raid = (inside: Set<number>, open: Someone[], priests: Someone[]) => {
    const houses = p.things(BUILDING, undefined, 1)
    const worth = (b: House) => (b.model < TOWER ? b.state === FINISHED : inside.has(b.id))
    // A Preacher would turn the whole squad
    const safe = (t: Thing) => !priests.some(u => apart(t, u) < 4.5 * 512)
    const busy = squads.filter(
      s =>
        p.turn <= s.until &&
        (open.some(t => t.id === s.on) || houses.some(b => b.id === s.on && worth(b)))
    )
    squads.splice(0, squads.length, ...busy)
    const first = p
      .people(0, WARRIOR)
      .find(t => t.state !== LISTENS && !squads.some(s => s.ids.includes(t.id)))
    if (!first || p.turn <= ordered + 8) return
    ordered = p.turn
    const cost = (b: House) => apart(b, first) + (b.model === TOWER ? 0 : HUT * 512)
    const house = houses
      .filter(b => worth(b) && safe(b) && !squads.some(s => s.on === b.id))
      .toSorted((a, b) => cost(a) - cost(b))[0]
    const prey = near(
      open.filter(t => t.model !== PREACHER && safe(t)),
      first
    )[0]
    const hunts = prey && (!house || apart(prey, first) + PREY * 512 < cost(house))
    const to = hunts ? prey : house
    if (!to) return
    p.go(first, 1300)
    p.kind(WARRIOR, 'five')
    p.until(() => p.selected().length, 8)
    const ids = p.selected().map(t => t.id)
    const until = p.turn + (hunts ? 50 : PATIENCE + (apart(to, first) / 512) * 10)
    charge(to, [400, 900])
    for (const s of squads) s.ids = s.ids.filter(id => !ids.includes(id))
    squads.push({ ids, on: to.id, until })
    say(`${ids.length} Warriors to ${spot(to)}`)
  }
  /** Firewarriors and Preachers stay together. */
  const follow = (lead: Someone, open: Someone[], priests: Someone[], houses: Thing[]) => {
    if (p.turn <= gathered + 30) return
    const both = [FIREWARRIOR, PREACHER]
    const holy = near(priests, lead)[0]
    if (holy && apart(holy, lead) < 20 * 512 && p.people(0, FIREWARRIOR).length) {
      const at = post(holy)
      attack(FIREWARRIOR, at)
      gathered = p.turn + (at === holy ? 20 : 60)
      return
    }
    // Whoever is idle shoots at all that is near, at buildings too. So stand where most of it is.
    // Nobody can shoot a listener. The outpost in the west comes last.
    const targets = [...open.filter(t => t.state !== LISTENS), ...houses]
    const east = targets.filter(t => (t.x & 0xffff) > 70 * 512)
    const all = east.length > REST ? east : targets
    const around = (t: Thing) => all.filter(u => apart(t, u) < REACH * 512).length
    const score = (t: Thing) => apart(t, lead) / 512 - WORTH * Math.min(around(t), 8)
    const to = all.toSorted((a, b) => score(a) - score(b))[0]
    if (!to) return
    if (around(lead) && p.turn < arrived + STAY) return
    say(`All to ${spot(to)}, ${around(to)} there`)
    const way = apart(to, lead) / 512
    send(both, to.x / 512, to.y / 512)
    gathered = p.turn
    arrived = p.turn + way * 9
  }
  const storm = () => {
    const all = enemies()
    const houses = p.things(BUILDING, undefined, 1)
    /** Towers and huts with people. */
    const inside = new Set<number>()
    const open: Someone[] = []
    for (const one of all) {
      const house = near(houses, one).find(b =>
        b.model === TOWER ? apart(b, one) < 300 : one.state === HOUSED && apart(b, one) < 900
      )
      if (house) inside.add(house.id)
      else open.push(one)
    }
    const priests = all.filter(t => t.model === PREACHER)
    const guards = houses.filter(
      b => b.model === TOWER && inside.has(b.id) && !priests.some(t => apart(t, b) < 300)
    )
    raid(inside, open, priests)
    const lead = middle([...p.people(0, FIREWARRIOR), ...p.people(0, PREACHER)])
    if (lead) {
      const left = houses.filter(b => (b.model < TOWER ? b.state === FINISHED : guards.includes(b)))
      follow(lead, open, priests, left)
    }
    const she = p.shaman()
    if (!she) return
    const crowd = (t: Thing) => all.filter(u => apart(t, u) < 500 && u.state !== LISTENS).length
    const crowds = all.filter(t => crowd(t) > 2).toSorted((a, b) => crowd(b) - crowd(a))
    // Their Shaman comes back after a while
    if (p.shots(LIGHTNING))
      [...p.people(1, SHAMAN), ...crowds.slice(0, 2), ...near(guards, she).slice(0, 1)].some(t =>
        strike(post(t))
      )
    const foe = near(foes(), she)[0]
    if (foe && apart(foe, she) < 5 * 512 && p.shots(BLAST) && p.turn > spelled + 20) {
      p.go(foe, 1300)
      p.cast(BLAST, p.on(foe), 6)
      p.drop()
      spelled = p.turn
    }
    if (lead && p.turn > marched + 80 && apart(she, lead) > 3 * 512) {
      march(lead.x / 512, lead.y / 512)
      marched = p.turn
    }
    if (all.length < FEW) phase = 'hunt'
  }

  /** Targets that a squad is after, and until when. The same for people with an order. */
  const chased = new Map<number, number>()
  const walks = new Map<number, number>()
  /** The last few are far apart. Fives of each kind take different ones. */
  const hunt = () => {
    const all = enemies()
    const houses = p.things(BUILDING, undefined, 1)
    const goals = all.map(one => {
      const near1 = near(houses, one).find(b => apart(b, one) < (b.model === TOWER ? 300 : 900))
      const housed = near1 && (one.state === HOUSED || near1.model === TOWER)
      return { on: housed ? near1 : one, housed }
    })
    const she = p.shaman()
    const next = she && near(all, she)[0]
    if (next && p.shots(LIGHTNING) && !strike(post(next)) && p.turn > marched + 60) {
      if (apart(next, she) > range() * 0.7 * 512) march(next.x / 512, next.y / 512)
      marched = p.turn
    }
    for (const kind of [WARRIOR, FIREWARRIOR, PREACHER]) {
      // A Preacher always has an order
      const free = p
        .people(0, kind)
        .filter(
          t =>
            p.turn > (walks.get(t.id) ?? 0) &&
            (kind === PREACHER ? !all.some(u => apart(u, t) < 5 * 512) : !t.order_state)
        )
      const from = middle(free)
      if (!from) continue
      const cost = (g: { on: Thing; housed?: boolean }) =>
        apart(g.on, from) / 512 +
        ((chased.get(g.on.id) ?? 0) > p.turn ? 30 : 0) +
        (kind === PREACHER && g.housed ? 60 : 0)
      const to = goals.toSorted((a, b) => cost(a) - cost(b))[0]
      if (!to) continue
      p.go(from, 1300)
      p.kind(kind, 'five')
      p.until(() => p.selected().length, 8)
      const way = (apart(to.on, from) / 512) * 9
      for (const one of p.selected())
        walks.set(one.id, p.turn + (kind === PREACHER ? 30 + way : 12))
      charge(to.on, [500, 1100])
      chased.set(to.on.id, p.turn + 60 + way)
      say(`${kind} to ${spot(to.on)}`)
    }
  }

  const waits = WAITS.map(([turn, ticks]) => ({ turn, ticks }))
  for (let turn = p.turn; turn < 20000 && playing(); turn += 25) {
    if (!reach(turn)) return
    if (waits[0] && p.turn >= waits[0].turn) p.wait(waits.shift()!.ticks)
    // No way was found. Go round by a place that everybody reaches.
    if (p.shaman()?.state === BLOCKED && goal && phase !== 'hold' && phase !== 'strike') {
      const [x, y] = goal
      p.drop()
      p.her()
      walk(46, 86, true)
      walk(x, y)
      p.drop()
    }
    if (phase === 'grow') {
      if (p.turn < SAVE) recruit(p.turn < 600 ? 3 : p.turn < SINGLE ? 2 : 1, range())
      else {
        p.charge(SWAMP, true)
        p.charge(CONVERT, false)
      }
      const next = tour[0]
      if (next && p.turn > next[0]) {
        tour.shift()
        march(next[1], next[2])
      }
    }
    build()
    const waiting = phase === 'grow' || phase === 'hold' || phase === 'strike'
    if (waiting) cover()
    const fights = waiting && defend(closed ? 7 : 12)
    if (phase === 'grow' && p.shots(BLAST) > 1) p.charge(BLAST, false)
    work()
    if (phase === 'grow' && p.shots(SWAMP)) {
      say('March to the west pass')
      phase = 'hold'
    }
    if (phase === 'hold') hold(fights)
    else if (phase === 'strike') dash(fights)
    else if (phase === 'storm') storm()
    else if (phase === 'hunt') hunt()
  }
}
