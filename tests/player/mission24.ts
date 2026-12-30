import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, SWARM, SWAMP, ANGEL, CONVERT] = [2, 3, 5, 11, 13, 17]
const [WILD, BRAVE, WARRIOR, PREACHER, SPY, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 5, 6, 7]
const [BUILDING, SCENERY, EFFECT, PLAN] = [2, 5, 7, 9]
const BOG = 18
const [HUT, TOWER, TEMPLE, CAMP, FIRE_HUT] = [1, 4, 5, 7, 8]
const [SWIMS, DYING, HOUSED, LISTENS, BLOCKED, STRUCK] = [2, 3, 21, 23, 33, 44]
const [WALK, ENTER, PREACH, HAS_LISTENERS] = [3, 8, 17, 0x40]
const FINISHED = 2
const [DAKINI, CHUMARA, MATAK] = [1, 2, 3]
type Point = [number, number]

/** Whoever stands about for 255 turns walks back to the nearest tower. Call him before that. */
const BORED = 170
/** At this many people there are enough huts, and more Braves can become fighters. */
const GROWN = 125
/** The first groups of Warriors march. The others look after the huts in the south. */
const MARCHING = 3
const HOME: Point = [25.5, 42.5]
/** The way in from the shallows. */
const GATE: Point = [22.6, 40.6]
/** Where the Preachers and the Warriors lure the Matak, and where the Shaman stands. */
const BEACH: Point = [31.5, 61.5]
const BEHIND: Point = [32.6, 56.5]
const SEAT: Point = [32.4, 58]
const SHOW: Point = [31, 65.5]
/** Through the village of the Matak. */
const VILLAGE: Point[] = [
  [31.5, 64],
  [28.5, 68],
  [27, 73],
  [29, 79],
  [32, 83],
  [38, 83],
  [44, 86],
  [46, 94],
  [51, 98],
  [44, 103],
  [38, 99],
  [34, 105],
  [29, 114],
  [24, 98],
  [25, 91],
]
/** The tribes in their order, the place where our groups form, and where the army gathers. */
interface Front {
  tribe: number
  rally: Point
  stops: Point[]
}
const FRONTS: Front[] = [
  { tribe: MATAK, rally: BEACH, stops: [] },
  { tribe: CHUMARA, rally: [1.2, 40], stops: [GATE, [1.5, 40]] },
  // Only over the eastern island. The short way leads past too many towers.
  { tribe: DAKINI, rally: [119.5, 9], stops: [GATE, [122, 24], [117, 13]] },
]

const xy = (o: Place) => `${(o.x / 512).toFixed(1)},${(o.y / 512).toFixed(1)}`
/** How many of them stand within reach of a place. */
const count = (some: Place[], at: Place, reach: number) =>
  some.filter(o => apart(o, at) < reach).length
/** A part of the way from a to b, over the edge of the map too. */
const between = (a: number, b: number, part: number) =>
  (a + (((b - a) << 16) >> 16) * part) & 0xffff

/** Journey's End. */
export function winTwentyFour(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const look = (at: Place, close = 1300) => {
    p.go(at, close)
    return at
  }
  const send = (to: Thing, queue = false) => {
    look(to)
    p.order(p.on(to), 8, queue)
  }
  /** The ground there, or beside it if something stands in the way. */
  const ground = (at: Place) => () => {
    for (const [x, y] of [
      [0, 0],
      [600, 0],
      [-600, 0],
      [0, 600],
      [0, -600],
      [1000, 1000],
      [-1000, -1000],
    ] as Point[]) {
      const found = p.at({ x: (at.x + x) & 0xffff, y: (at.y + y) & 0xffff }, 440)()
      if (found) return found
    }
  }
  const walk = (at: Place, queue = false) => p.order(ground(look(at)), 8, queue)
  const gone = [SWIMS, DYING, STRUCK]
  /** Without an order, or his way is blocked. Fighters who rest in a hut can be called out. */
  const idle = (one: Someone) =>
    !gone.includes(one.state) &&
    (one.state !== HOUSED || one.model !== BRAVE) &&
    (!one.order_state || one.state === BLOCKED)
  /** The Shaman can leave whatever she does, but let her finish a walk or a spell. */
  const waits = (she: Someone) => idle(she) || ![WALK, 0].includes(she.order_state)
  const people = (model: number) => p.people(0, model)
  const buildings = (model?: number) =>
    p.things(BUILDING, model, 0).filter(o => o.state === FINISHED)
  const plans = () => p.things(PLAN, undefined, 0)
  const shaman = () => {
    const she = p.shaman()
    return she && !gone.includes(she.state) ? she : undefined
  }
  const base = cell(34, 43)
  const foes = () =>
    [1, 2, 3].flatMap(tribe => p.people(tribe)).filter(o => !gone.includes(o.state))
  const standing = () => p.things(BUILDING).filter(o => o.tribe > 0 && o.tribe < 4 && o.state !== 3)
  const height = ({ x, y }: Place) => {
    const { state, engine } = p.game
    const { size } = engine.description.records.cell!
    return p.game.view('cell', state.cells + size * ((y >> 9) * 128 + (x >> 9))).height
  }
  /** Those who fight, wherever they are. */
  const fighters = (tribe: number) =>
    p.people(tribe).filter(o => ![BRAVE, SPY, SHAMAN].includes(o.model)).length

  /** Select up to so many people near a place, one click each. */
  const take = (some: Someone[], by: Place, many: number): Someone[] => {
    p.drop()
    for (const one of near(some, by).slice(0, many + 3)) {
      if (p.selected().length >= many) break
      p.go(one, 1700)
      if (!p.visible(one) || !p.on(one)()) continue
      if (p.selected().length) p.add(one)
      else if (p.click(p.on(one), 6)) p.until(() => p.isSelected(one), 8)
    }
    return p.selected()
  }

  /** Send the Shaman, and look whether she goes. */
  const bring = (at: Place) => {
    for (let i = 0; i < 5 && shaman(); i++) {
      p.drop()
      p.her()
      walk(at)
      p.drop()
      if (p.until(() => shaman()?.order_state || apart(shaman() ?? at, at) < 512, 9)) return
    }
  }

  // The village
  const place = (model: number, ...sites: Point[]) => {
    const before = plans().map(o => o.id)
    for (const [x, y] of sites) {
      if (!p.build(model, cell(x, y))) continue
      p.until(() => plans().some(o => !before.includes(o.id)), 15)
      return plans().find(o => !before.includes(o.id))
    }
  }
  /** Bring a log on the way to the first plan. */
  const work = (...sites: Thing[]) => {
    const tree = near(
      p.things(SCENERY).filter(o => o.model <= 6 && apart(o, sites[0]!) < 14 * 512),
      sites[0]!
    )[0]
    if (tree) send(tree, true)
    sites.forEach((site, i) => {
      p.go(site, 1250)
      p.order(p.at(site, 480), 8, i < sites.length - 1)
    })
    p.drop()
  }
  const room = () =>
    6 +
    buildings()
      .filter(o => o.model <= 3)
      .reduce((sum, o) => sum + 2 * o.model + 1, 0)
  const wishes: [number, ...Point[]][] = [
    [HUT, [33.5, 29.5]],
    [HUT, [33.5, 48.5]],
    [HUT, [41.5, 39.5]],
    [TEMPLE, [29.5, 35]],
    [CAMP, [38.5, 34.5]],
    [HUT, [24.5, 39.5]],
    [HUT, [35.5, 25.5]],
    [HUT, [44.5, 43.5], [44.5, 44.5]],
    [HUT, [38.5, 49.5]],
    [FIRE_HUT, [44, 47]],
    [CAMP, [34.5, 21.5]],
    [HUT, [44.5, 44.5]],
    [HUT, [43, 50], [47.5, 49.5]],
    [HUT, [28.5, 25.5]],
    [HUT, [39.5, 22.5]],
    [HUT, [47.5, 49.5], [48, 47]],
  ]
  const village = [...wishes]
  /** The land of the Matak. The first Tower makes it ours, then every hut the ground around it. */
  const colony: typeof wishes = [
    [TOWER, [33, 90], [36, 93]],
    [HUT, [33, 86], [29, 90]],
    [HUT, [37, 90], [33, 95]],
    [HUT, [29, 90], [29, 94]],
    [HUT, [33, 95], [37, 95]],
    [FIRE_HUT, [38, 96], [28, 98]],
    [HUT, [29, 86], [25, 90]],
    [HUT, [37, 97], [41, 90]],
    [HUT, [25, 90], [25, 94]],
    [HUT, [41, 90], [41, 86]],
    [FIRE_HUT, [28, 100], [40, 88]],
    [HUT, [29, 98], [33, 99]],
    [HUT, [41, 86], [44, 90]],
    [HUT, [25, 98], [24, 102]],
    [HUT, [37, 101], [33, 103]],
    [HUT, [29, 102], [29, 106]],
    [HUT, [24, 94], [28, 82]],
    [HUT, [28, 82], [32, 80]],
  ]
  const land = [...village, ...colony]
  let nextSurvey = 0
  /** Put up again what raiders have burnt. */
  const survey = () => {
    if (!stage || wishes.length || p.turn < nextSurvey) return
    nextSurvey = p.turn + 300
    if (colony.length) {
      wishes.push(...colony.splice(0))
      return
    }
    if (p.turn < 16000) return
    const mine = [...p.things(BUILDING, undefined, 0), ...plans()]
    for (const wish of land) {
      const [, ...sites] = wish
      if (
        (failed.get(wish) ?? 0) < 2 &&
        sites.every(([x, y]) => !mine.some(o => apart(o, cell(x, y)) < 1300))
      )
        wishes.push(wish)
    }
  }
  /** Raiders have washed some of the ground away. */
  const failed = new Map<(typeof wishes)[number], number>()
  /** Nobody goes back home until then: they are on their way to a new site. */
  let called = 0
  let retries = 5
  const build = () => {
    survey()
    const braves = people(BRAVE).length
    if (!wishes.length || p.turn < 90) return false
    if (plans().length >= (p.turn < 600 ? 3 : stage ? 7 : 5)) return false
    if (!stage && braves <= 8 && braves + 8 <= room()) return false
    const wish = wishes[0]!
    const [kind, ...sites] = wish
    const crew = kind === HUT || stage ? 2 : 4
    const by = p.braves().filter(o => idle(o) && apart(o, cell(...sites[0]!)) < 24 * 512)
    if (by.length >= crew) {
      wishes.shift()
      const site = place(kind, ...sites)
      if (!site) {
        say(`No place for ${kind} at ${sites}`)
        // The first huts have to stand before there is ground for more.
        failed.set(wish, (failed.get(wish) ?? 0) + 1)
        if (stage && retries-- > 0) wishes.push(wish)
        return true
      }
      take(by, site, crew)
      say(`Team of ${p.selected().length} for ${kind} at ${xy(site)}`)
      if (p.selected().length) work(site)
      return true
    }
    if (p.turn < called || p.braves().filter(o => o.state === HOUSED).length < (stage ? 2 : 5))
      return false
    p.bravesByTask('housed')
    if (!p.selected().length) return false
    called = p.turn + (stage ? 700 : 160)
    walk(cell(...sites[0]!))
    p.drop()
    return true
  }
  /** Raiders burn huts down to their plans. Send somebody to each that nobody works on. */
  let nextRepair = 0
  const repair = () => {
    if (!stage || p.turn < nextRepair) return
    nextRepair = p.turn + 90
    const site = near(
      plans().filter(
        o =>
          !p.game.view('building_plan', o.address).worker_count &&
          (sent.get(o.id) ?? 0) < p.turn &&
          !foes().some(t => t.state !== LISTENS && t.state !== HOUSED && apart(t, o) < 9 * 512)
      ),
      cell(33, 90)
    )[0]
    if (!site) return
    const by = p.braves().filter(o => idle(o) && apart(o, site) < 20 * 512)
    if (by.length > 1) take(by, site, 3)
    else p.bravesByTask('housed')
    if (!p.selected().length) return
    say(`${p.selected().length} repair ${xy(site)}`)
    sent.set(site.id, p.turn + 900)
    work(site)
  }
  const sent = new Map<number, number>()
  /** Send people who stand about into the largest huts, where they breed. */
  const bound = new Map<number, number>()
  const settle = () => {
    const stray = p.braves().filter(idle)
    if (!stray.length) return
    const lodgers = (home: Thing) =>
      p
        .braves()
        .filter(
          o =>
            (o.state === HOUSED && apart(o, home) < 800) ||
            (o.order_state && bound.get(o.id) === home.id)
        ).length
    const at = near(stray, stage ? cell(33, 90) : base)[0]!
    const free = buildings()
      .filter(o => o.model <= 3)
      .map(home => ({ home, room: home.model + 2 - lodgers(home) }))
      .filter(h => h.room > 0)
      .toSorted((a, b) =>
        stage
          ? apart(a.home, at) - apart(b.home, at)
          : b.home.model - a.home.model || apart(a.home, at) - apart(b.home, at)
      )[0]
    if (!free) return
    const team = take(stray, free.home, free.room)
    if (!team.length) return
    for (const one of team) bound.set(one.id, free.home.id)
    send(free.home)
    p.drop()
  }

  // Convert
  const wild = () => {
    const she = shaman()
    return she ? p.people(-1, WILD).filter(o => apart(o, she) < 13 * 512) : []
  }
  const recruit = () => {
    if (!p.shots(CONVERT)) return
    const row = wild()
    const rank = (one: Someone) =>
      row.filter(
        o => Math.abs((o.x >> 9) - (one.x >> 9)) <= 2 && Math.abs((o.y >> 9) - (one.y >> 9)) <= 2
      ).length
    const target = row.toSorted((a, b) => rank(b) - rank(a))[0]
    if (!target) return
    look(target)
    say(`Convert ${rank(target)} at ${xy(target)}`)
    p.cast(CONVERT, p.on(target), 6)
    p.drop()
  }
  /** The other tribes walk in over the shallows in the west. Close them. */
  const shallows: Point[] = [
    [14.7, 40.5],
    [11, 38.3],
  ]
  let laid = 0
  /** How many tribes are beaten. */
  let stage = 0
  let held = false
  let assault = false
  let hunting = false
  /** Charge what helps next, one spell at a time. */
  const charge = () => {
    const fences = shallows.length * 2
    const ways: [number, number][] = [
      [CONVERT, wild().length ? 2 : 0],
      ...(held
        ? ([
            // The second raid is the larger one.
            [SWAMP, p.turn > 5000 && p.turn < 6000 && bare() ? 1 : 0],
            [BLAST, 2],
            [SWAMP, p.turn < 5800 && laid < fences ? 1 : 0],
            [BLAST, 4],
            [LIGHTNING, assault || stage ? 2 : 0],
            [SWARM, assault || stage ? 4 : 0],
            [LIGHTNING, assault || stage ? 4 : 0],
            [ANGEL, stage ? 1 : 0],
          ] as [number, number][])
        : ([
            [BLAST, 1],
            [LIGHTNING, 1],
            [BLAST, 4],
          ] as [number, number][])),
    ]
    // With nothing to charge the schools get all the mana.
    const want = ways.find(([spell, many]) => p.shots(spell) < many)?.[0]
    for (const spell of [CONVERT, BLAST, LIGHTNING, SWARM, SWAMP, ANGEL])
      p.charge(spell, spell === want)
  }

  // Training
  let post = cell(33.5, 47)
  const kinds: [number, number][] = [
    [CAMP, WARRIOR],
    [TEMPLE, PREACHER],
    [FIRE_HUT, FIREWARRIOR],
  ]
  let nextTraining = 0
  /** The people have grown enough to give up Braves. */
  let ripe = false
  /** Who walks to which school. Some have a long way. */
  const drafted = new Map<number, number>()
  const train = () => {
    if (p.turn < nextTraining) return
    ripe ||= p.people(0).length >= GROWN
    nextTraining = p.turn + 50
    const growing = p.turn < 4200
    if (p.turn < 1200) return
    for (const id of drafted.keys())
      if (!p.braves().some(o => o.id === id && o.order_state)) drafted.delete(id)
    const coming = (kind: number) => [...drafted.values()].filter(k => k === kind).length
    // Warriors, Preachers and Firewarriors, and how many Braves have to stay.
    const [wanted, least] = growing
      ? [[8, 14, 2], 12]
      : !stage
        ? [assault ? [34, 14, 14] : [24, 10, 10], 24]
        : stage > 1
          ? [[36, 10, 110], 32]
          : [people(BRAVE).length > 10 ? [36, 8, 60] : [25, 9, 28], ripe ? 48 : 75]
    kinds.forEach(([school, kind], i) => {
      const want = wanted[i]!
      for (const at of buildings(school)) {
        const queue = p
          .braves()
          .filter(o => o.order_state && o.assignment & 0x804 && apart(o, at) < 5 * 512).length
        const due = stage ? Math.max(queue, coming(kind)) : queue
        if (queue > 1 || people(kind).length + due >= want) continue
        if (people(BRAVE).length - (stage ? drafted.size : 0) <= least) continue
        const free = p.braves().filter(idle)
        if (free.length) take(free, at, 3)
        else p.bravesByTask('housed')
        if (!p.selected().length) continue
        for (const one of p.selected()) drafted.set(one.id, kind)
        send(at, true)
        walk(cell(33.5, 47))
        p.drop()
      }
    })
  }

  const bare = () => {
    const bogs = p.things(EFFECT, BOG)
    return shallows.map(([x, y]) => cell(x, y)).find(o => !bogs.some(b => apart(b, o) < 1100))
  }
  const fence = () => {
    const she = shaman()
    const target = bare()
    if (!she || !target || !p.shots(SWAMP) || p.turn < 3000 || p.turn > 5800) return false
    if (foes().some(o => o.state !== LISTENS && apart(o, target) < 8 * 512)) return false
    const stand = { x: (target.x + 5.6 * 512) & 0xffff, y: 41.3 * 512 }
    if (apart(she, stand) > 700) {
      if (waits(she) || apart(she, stand) > 6 * 512) bring(stand)
      return true
    }
    look(target)
    if (p.cast(SWAMP, p.at(target, 500), 8)) {
      laid++
      say(`Swamp at ${xy(target)}`)
    }
    p.drop()
    return true
  }
  /** The first Matak come over their own bridge in one crowd. Blast them into the sea. */
  const holdBridge = () => {
    held = true
    bring(cell(34, 50.4))
    const party = () =>
      p
        .people(3)
        .filter(o => !gone.includes(o.state) && o.y >> 9 < 62 && apart(o, cell(34, 54)) < 4608)
    /** They gather in one cell on their shore. */
    const crowded = () => {
      const row = party()
      return row.find(
        o => row.filter(t => t.x >> 9 === o.x >> 9 && t.y >> 9 === o.y >> 9).length >= 7
      )
    }
    look(cell(33, 57))
    // Their Shaman has to begin the bridge first. We need it too.
    const rising = () => height(cell(33, 56)) > 0
    p.until(
      () => (p.shots(LIGHTNING) && crowded() && rising()) || party().some(o => o.y >> 9 < 56),
      2500
    )
    const cluster = crowded()
    if (cluster && p.shots(LIGHTNING)) {
      look(cluster)
      const done = p.cast(LIGHTNING, p.on(cluster), 6)
      say(`Lightning at ${xy(cluster)} ${done}, she ${xy(shaman() ?? cluster)}`)
      p.drop()
    }
    if (!p.until(() => !party().length || party().some(o => o.y >> 9 < 56), 1500)) return
    say(`${party().length} on the bridge`)
    for (let i = 0; i < 20 && party().length && playing(); i++) {
      const she = shaman()
      if (!she || !p.shots(BLAST)) break
      const row = party()
      const crowd = (o: Place) => row.filter(t => apart(t, o) < 700).length
      const target = near(
        row.filter(o => apart(o, she) < 5 * 512),
        she
      ).toSorted((a, b) => crowd(b) - crowd(a))[0]
      if (target) {
        look(cell(34, 53))
        p.cast(BLAST, p.on(target), 3)
        p.drop()
      }
      p.wait(12)
    }
    say(`Left: ${party().map(o => `${o.model}:${o.state}`)}`)
  }

  /** The Shaman helps against the largest group in range. */
  let nextSpell = 0
  /** Turn and place of the last Swarms. */
  const swarms: (Place & { turn: number })[] = []
  const help = () => {
    const she = shaman()
    if (!she || p.turn < nextSpell) return false
    const row = foes().filter(
      o => apart(o, she) < (stage ? 10 : 9) * 512 && o.state !== HOUSED && o.state !== LISTENS
    )
    // An Angel finds the nearest enemy by herself, however far away he is.
    if (stage && p.shots(ANGEL) && she.state !== HOUSED) {
      const at = { x: she.x, y: (she.y - 1200) & 65535 }
      look(at)
      const done = p.cast(ANGEL, ground(at), 6)
      say(`Angel at ${xy(at)}: ${done}`)
      if (done) nextSpell = p.turn + 12
      p.drop()
      if (done) return true
    }
    if (!row.length && !assault) return false
    // Nothing is too dear for the last ones.
    const tribe = fronts[0]?.tribe ?? DAKINI
    const last = hunting && p.people(tribe).length <= 16
    const friends = p.people(0).filter(o => o.model !== SHAMAN)
    const best = (range: number, score: (one: Someone) => number) =>
      row
        .filter(o => apart(o, she) < range * 512)
        .map(o => ({ o, score: score(o) }))
        .toSorted((a, b) => b.score - a.score)[0] ?? { o: undefined, score: -1 }
    const cast = (spell: number, target: Someone | undefined, score = 0) => {
      if (!target) return false
      look(target)
      const { id } = target
      say(`Spell ${spell} at ${xy(target)}, ${score} of ${row.length}`)
      const done = p.cast(spell, () => (target.id === id ? p.on(target)() : undefined), 4)
      if (done) nextSpell = p.turn + 12
      p.drop()
      return done
    }
    // Lightning also takes the guard out of a tower.
    const tower = assault
      ? near(
          standing().filter(
            o =>
              o.model === TOWER &&
              apart(o, she) < 8 * 512 &&
              foes().some(t => t.state === HOUSED && apart(t, o) < 400)
          ),
          she
        )[0]
      : undefined
    if (stage && p.shots(LIGHTNING)) {
      // Their Shaman would panic the whole army with one Swarm.
      const rival = near(
        foes().filter(o => o.model === SHAMAN && apart(o, she) < 9.4 * 512),
        she
      )[0]
      const house =
        rival?.state === HOUSED ? near(standing(), rival).find(o => apart(o, rival) < 900) : rival
      if (house) {
        look(house)
        say(`Lightning at their Shaman ${xy(house)}`)
        const done = p.cast(LIGHTNING, p.on(house), 4)
        if (done) nextSpell = p.turn + 12
        p.drop()
        if (done) return true
      }
    }
    if (p.shots(LIGHTNING)) {
      const clump = best(stage ? 9.4 : 8, one => {
        const here = (o: Place) => o.x >> 9 === one.x >> 9 && o.y >> 9 === one.y >> 9
        return row.filter(here).length - friends.filter(here).length
      })
      if (clump.score >= (last ? 1 : 3)) return cast(LIGHTNING, clump.o, clump.score)
      const home = last
        ? near(
            standing().filter(
              o =>
                o.tribe === tribe &&
                apart(o, she) < 8 * 512 &&
                p.people(tribe).some(t => t.state === HOUSED && apart(t, o) < 700)
            ),
            she
          )[0]
        : tower
      if (home) {
        look(home)
        say(`Lightning at the building ${xy(home)}`)
        if (p.cast(LIGHTNING, p.on(home), 4)) nextSpell = p.turn + 12
        p.drop()
        return true
      }
    }
    if (p.shots(SWARM)) {
      const crowd = best(8, one =>
        swarms.some(o => p.turn < o.turn + 160 && apart(o, one) < 4 * 512)
          ? 0
          : count(row, one, 1100)
      )
      if (crowd.o && crowd.score >= 4 && cast(SWARM, crowd.o, crowd.score)) {
        swarms.push({ x: crowd.o.x, y: crowd.o.y, turn: p.turn })
        return true
      }
    }
    if (p.shots(BLAST)) {
      const close = best(4.8, one => count(row, one, 900) - count(friends, one, 900) / 3)
      if (close.score >= 0.7) return cast(BLAST, close.o, close.score)
    }
    return false
  }
  /** The Shaman stands in a fight. The village can wait. */
  const hot = () => {
    const she = shaman()
    return (
      she !== undefined &&
      foes().filter(o => o.state !== LISTENS && o.state !== HOUSED && apart(o, she) < 9 * 512)
        .length >= 3
    )
  }

  // The army
  /** An enemy Preacher holds some of ours. Our Preachers go for him, and the Shaman throws him. */
  let nextRescue = 0
  const rescue = () => {
    const caught = p.people(0).filter(o => o.state === LISTENS)
    if (!caught.length) return false
    const speaker = foes()
      .filter(o => o.model === PREACHER && o.state !== HOUSED)
      .map(o => ({ o, flock: caught.filter(t => apart(t, o) < 1800).length }))
      .toSorted((a, b) => b.flock - a.flock)[0]
    if (!speaker?.flock) return false
    const he = speaker.o
    let acted = false
    const she = shaman()
    if (she && p.shots(BLAST) && p.turn >= nextSpell && apart(she, he) < 7 * 512) {
      look(he)
      const { id } = he
      const cast = p.cast(BLAST, () => (he.id === id ? p.on(he)() : undefined), 4)
      if (cast) {
        nextSpell = p.turn + 12
        acted = true
      }
      say(`Blast the Preacher at ${xy(he)} with ${speaker.flock} listeners: ${cast}`)
      p.drop()
    } else if (she && waits(she) && apart(she, he) < 14 * 512) bring(he)
    if (p.turn < nextRescue) return acted
    nextRescue = p.turn + 40
    const helpers = people(PREACHER).filter(
      o => o.state !== LISTENS && apart(o, he) < 12 * 512 && !(o.assignment & HAS_LISTENERS)
    )
    if (helpers.length) {
      take(helpers, he, 3)
      look(he)
      p.order(p.on(he), 4)
      p.drop()
    }
    return acted
  }
  const fronts = [...FRONTS]
  let leg = 0
  /** Two or three fights go on at once. They are many against few, so nobody waits for orders long. */
  let nextMove = 0

  /** Few are left. Groups of Warriors spread out over the village, each after its own prey. */
  const KEYS = [1, 2, 3, 4, 5, 6]
  const squads = new Map<number, Set<number>>()
  const prey = new Map<number, number>()
  const alive = (key: number) => {
    const ids = squads.get(key)
    return ids ? people(WARRIOR).filter(o => ids.has(o.id) && o.state !== LISTENS) : []
  }
  /** The Warriors of the main army, in one or several groups. */
  const bands = (): { row: Someone[]; pick: () => void; key?: number }[] =>
    squads.size
      ? KEYS.filter(key => alive(key).length).map(key => ({
          key,
          row: alive(key),
          pick: () => {
            const one = alive(key)[0]
            if (one) p.group(key, one)
          },
        }))
      : [{ row: people(WARRIOR), pick: () => p.kind(WARRIOR) }]
  const muster = (at: (o: Place) => boolean) => {
    const taken = new Set(KEYS.flatMap(key => alive(key).map(o => o.id)))
    const key = KEYS.find(n => alive(n).length < 3)
    if (!key) return
    const loose = people(WARRIOR).filter(o => !taken.has(o.id) && o.state !== LISTENS && at(o))
    for (const first of loose) {
      const row = near(loose, first).filter(o => apart(o, first) < 6 * 512)
      if (row.length < 4) continue
      look(first)
      const seen = row.filter(o => p.visible(o) && p.on(o)()).slice(0, 7)
      if (seen.length < 3) continue
      p.store(key, seen)
      squads.set(key, new Set(p.selected().map(o => o.id)))
      p.drop()
      return
    }
  }
  /** What dies leaves its number to somebody else, anywhere on the map. */
  const strike = (target: Thing, was: Place = target) => {
    const lost = () => p.turn > 6600 && apart(target, was) > 5 * 512
    if (!lost()) look(target)
    if (!lost()) {
      if (p.on(target)()) p.order(p.on(target), 4)
      else walk(target)
    }
    p.drop()
  }
  /**
   * Stand at the edge of their land. They send whoever can fight, in one crowd after the other, and
   * each shot hits everybody in a cell. Orders would only break up our line.
   */
  let siege = false
  let lastSeen = 0
  /** The first land from here towards a place. */
  const dry = (from: Place, to: Place): Place => {
    for (let n = 0; n < 12; n++) {
      const x = between(from.x, to.x, n / 12)
      const y = between(from.y, to.y, n / 12)
      if (height({ x, y }) > 60) return { x, y }
    }
    return to
  }
  /** The line goes into the village in short steps, always to the next thing of theirs. */
  let spot: Place | undefined
  let stands = 0
  const south = cell(28, 98)
  const thieves = () =>
    foes().filter(
      o => o.state !== HOUSED && o.state !== LISTENS && !o.vehicle && apart(o, south) < 16 * 512
    )
  const watchSouth = (row: Someone[], pick: () => void) => {
    if (row.filter(idle).length * 2 < row.length) return
    const [thief] = near(thieves(), row[row.length >> 1]!)
    if (thief) {
      pick()
      strike(thief, { x: thief.x, y: thief.y })
    } else if (row.some(o => apart(o, south) > 7 * 512 || o.idle_turns > BORED)) {
      pick()
      p.insist(ground(look(south)), 8)
      p.drop()
    }
  }
  let moved = 0
  const besiege = (front: Front) => {
    const at = (spot ??= cell(...front.stops.at(-1)!))
    const tribe = front.tribe
    const theirs = p
      .people(tribe)
      .filter(o => !gone.includes(o.state) && o.state !== LISTENS && !o.vehicle)
    const outside = theirs.filter(o => o.state !== HOUSED)
    const houses = standing().filter(o => o.tribe === tribe)
    const armed = foes().filter(
      o =>
        ![BRAVE, SPY].includes(o.model) &&
        o.state !== HOUSED &&
        o.state !== LISTENS &&
        apart(o, at) < 10 * 512
    )
    if (armed.length > 1) lastSeen = p.turn
    const guns = people(FIREWARRIOR)
    const reach = 7 * 512
    const marks = near([...outside, ...houses], at)
    // Too few are left. The next ones gather at home first.
    if (stage > 1 && guns.length < 25) {
      say('Retreat')
      siege = hunting = assault = false
      stop = 0
      return
    }
    const together = guns.filter(o => apart(o, at) < 6 * 512).length > guns.length * 0.7
    // Some places cannot be reached or clicked. Then gather where the first ones stand.
    if (!together && p.turn > moved + 400) {
      const lead = near(guns, at)[0]
      moved = p.turn
      if (lead && apart(lead, at) < 9 * 512 && guns.filter(idle).length * 3 > guns.length) {
        spot = { x: lead.x, y: lead.y }
        say(`Gather at ${xy(spot)}`)
        return
      }
    }
    const superior = stage < 2 || fighters(tribe) <= guns.length * 0.8
    if (p.turn > lastSeen + (stands ? 60 : 100) && together && superior) {
      const next = marks[0]
      if (next && apart(next, at) > reach) {
        const far = apart(next, at)
        const by = Math.min(6 * 512, far - 3 * 512) / far
        const x = between(at.x, next.x, by)
        const y = between(at.y, next.y, by)
        spot = dry({ x, y }, next)
        stands++
        moved = lastSeen = p.turn
        say(`The line goes to ${xy(spot)}`)
        return
      }
    }
    const stray = (o: Someone) => apart(o, at) > 4 * 512
    const bored = guns.filter(o => o.idle_turns > BORED && apart(o, at) < 4 * 512).length
    const lost = guns.filter(o => (idle(o) || o.order_state === PREACH) && stray(o)).length
    if (armed.length < 2 ? lost + bored : lost && lost * 3 >= guns.length) {
      p.kind(FIREWARRIOR)
      p.insist(ground(look(at)), 8)
      p.drop()
      help()
    }
    const calm = armed.length < 3
    for (const { row, pick, key } of bands()) {
      if (key && key > MARCHING) {
        watchSouth(row, pick)
        continue
      }
      if (!row.length || row.filter(idle).length * 2 < row.length) continue
      const me = row[row.length >> 1]!
      const mark = !stands
        ? undefined
        : calm
          ? near(
              [
                ...outside.filter(o => o.model !== PREACHER),
                ...houses.filter(o => o.model === TOWER || p.turn > lastSeen + 50),
              ].filter(o => apart(o, at) < reach),
              me
            )[0]
          : near(
              armed.filter(o => o.model !== PREACHER && apart(o, at) < 5 * 512),
              me
            )[0]
      if (mark) {
        pick()
        strike(mark, { x: mark.x, y: mark.y })
        help()
      } else if (row.some(o => o.idle_turns > BORED) || row.filter(stray).length * 3 > row.length) {
        pick()
        walk(at)
        p.drop()
      }
    }
    const she = shaman()
    if (she && waits(she) && apart(she, at) > 2.5 * 512) bring(at)
  }
  /** Few are left. Groups of Warriors spread out over the village, each after its own prey. */
  const hunt = (tribe: number) => {
    const left = p.people(tribe).filter(o => !gone.includes(o.state) && o.state !== LISTENS)
    const outside = left.filter(o => o.state !== HOUSED && !o.vehicle)
    const houses = standing().filter(o => o.tribe === tribe)
    const there = (o: Place) => [...left, ...houses].some(t => apart(t, o) < 12 * 512)
    // At the very end nobody has to stay behind.
    const finale = stage > 1 && left.length <= 30
    muster(o => finale || there(o))
    const lodgers = (o: Place) => left.filter(t => t.state === HOUSED && apart(t, o) < 900).length
    const queens = new Set(outside.filter(o => o.model === SHAMAN).map(o => o.id))
    const cost = (at: Place, o: Thing, key: number) =>
      apart(at, o) -
      // Her Blasts hit everybody who stands around.
      (stage && queens.has(o.id) ? 10 * 512 : 0) +
      ([...prey].some(([k, id]) => k !== key && id === o.id) ? 5 * 512 : 0)
    for (const key of squads.keys()) {
      const row = alive(key)
      if (stage && key > MARCHING && !finale) {
        if (row.length) watchSouth(row, () => p.group(key, row[0]!))
        continue
      }
      if (!row.length || row.filter(idle).length * 2 < row.length) continue
      const at = row[row.length >> 1]!
      const goals: Thing[] = [
        ...outside.filter(o => o.model !== PREACHER || people(FIREWARRIOR).length < 2),
        ...houses.filter(lodgers),
      ]
      const target =
        goals.toSorted((a, b) => cost(at, a, key) - cost(at, b, key))[0] ?? near(houses, at)[0]
      if (!target) continue
      prey.set(key, target.id)
      const was = { x: target.x, y: target.y }
      p.group(key, row[0]!)
      if (p.selected().length) strike(target, was)
      help()
    }
    // Later the Preachers stay at home.
    for (const kind of stage ? [FIREWARRIOR] : [FIREWARRIOR, PREACHER]) {
      const row = people(kind).filter(
        o => o.state !== LISTENS && there(o) && !(o.assignment & HAS_LISTENERS)
      )
      const free = row.filter(o => idle(o) || o.order_state === PREACH)
      if (!free.length || free.length * 3 < row.length) continue
      const at = row[row.length >> 1]!
      // Only shots and spells reach those who wait in boats.
      const afloat = near(
        left.filter(o => o.vehicle),
        at
      )
      const target =
        (stage && kind === FIREWARRIOR
          ? near(
              outside.filter(o => o.model === SHAMAN && apart(o, at) < 10 * 512),
              at
            )[0]
          : undefined) ??
        near(
          outside.filter(o => o.model === PREACHER),
          at
        )[0] ??
        (kind === FIREWARRIOR ? near([...afloat, ...outside], at)[0] : near(outside, at)[0])
      if (!target || apart(target, at) < 2 * 512) continue
      if (kind === PREACHER && p.turn > 6600 && apart(target, at) > 20 * 512) continue
      const was = { x: target.x, y: target.y }
      p.kind(kind)
      strike(target, was)
      help()
    }
    const she = shaman()
    const afloat = left.filter(o => o.vehicle)
    const lead = near(afloat.length ? afloat : left.length <= 16 ? left : outside, she ?? base)[0]
    if (she && lead && waits(she) && apart(she, lead) > (lead.vehicle ? 4 : 5) * 512) bring(lead)
  }

  /**
   * Preachers hold Warriors, and Firewarriors in towers kill Preachers. So Firewarriors shoot at the
   * Preachers and their towers, and Warriors storm the others.
   */
  /** Who sits in a tower. */
  const guard = (tower: Thing) =>
    foes().find(o => o.state === HOUSED && apart(o, tower) < 400)?.model
  const choose = (kind: number, outside: Someone[], houses: ReturnType<typeof standing>) => {
    const towers = near(
      houses.filter(o => o.model === TOWER),
      post
    )
    if (kind === FIREWARRIOR)
      return (
        outside.find(o => o.model === PREACHER) ??
        towers.find(o => guard(o) === PREACHER) ??
        outside[0] ??
        near(houses, post)[0]
      )
    const holy = [
      ...foes().filter(o => o.model === PREACHER && o.state !== HOUSED),
      ...towers.filter(o => guard(o) === PREACHER),
    ]
    const safe = (o: Place) => !holy.some(t => apart(t, o) < 3 * 512)
    const calm = outside.filter(safe)
    return (
      calm.find(o => o.model === FIREWARRIOR) ??
      towers.find(o => safe(o) && guard(o) === FIREWARRIOR) ??
      calm[0] ??
      near(houses.filter(safe), post)[0] ??
      outside[0] ??
      houses[0]
    )
  }

  /**
   * The Matak send only a few more than the intruders they see. Some Warriors show themselves and run
   * back past our Preachers. Those who follow stop to listen.
   */
  let lured = 0
  let out = false
  /** The Shaman stands between the Preachers and the Warriors. */
  const escort = () => {
    const she = shaman()
    const seat = cell(...SEAT)
    if (!she || p.turn <= visit || !waits(she) || (bare() && p.shots(SWAMP))) return
    if (apart(she, seat) < 700) return
    if (apart(she, seat) > 24 * 512) {
      p.drop()
      p.her()
      walk(seat)
      p.drop()
    } else bring(seat)
  }
  /** The army crosses the shallows in one body. Nobody goes on before the others are there. */
  let stop = 0
  let since = 0
  const gather = (front: Front, invaders: Someone[]) => {
    const stops: Point[] = front.stops
    const to = stops[stop]!
    const at = cell(...to)
    post = at
    const parts = [
      ...bands(),
      { row: people(FIREWARRIOR), pick: () => p.kind(FIREWARRIOR) },
    ].filter(part => part.row.length)
    const guest = stop === 0 && stage > 1 && invaders.length > 1 ? near(invaders, at)[0] : undefined
    // Go when we are clearly more than those who can fight there.
    const armed = fighters(front.tribe)
    const guns = people(FIREWARRIOR).length
    const strong = guns >= 28 && guns + people(WARRIOR).length / 2 >= 1.2 * armed
    const enough = stage < 2 ? 45 : armed <= 65 ? 48 : 64
    const ready = p.turn >= 15000 && (guns >= enough || strong)
    for (const { row, pick } of parts) {
      // Until then the Warriors look after the huts in the south.
      if (stop === 0 && row[0]!.model === WARRIOR && (!ready || thieves().length > 2)) {
        watchSouth(row, pick)
        continue
      }
      if (guest) {
        if (row.filter(idle).length * 3 < row.length) continue
        pick()
        strike(guest)
        help()
        continue
      }
      // Call them off whatever they are doing.
      const far = row.filter(
        o =>
          (idle(o) || ![WALK, ENTER].includes(o.order_state)) &&
          o.state !== LISTENS &&
          apart(o, at) > 5 * 512
      )
      const bored = !invaders.length && row.some(o => o.idle_turns > BORED)
      if (!bored && (far.length * 4 < row.length || !far[0])) continue
      pick()
      // Else the Firewarriors stop for every tower on the way.
      p.insist(ground(look(at)), 8)
      p.drop()
      help()
    }
    const she = shaman()
    if (she && waits(she) && apart(she, at) > 3 * 512) {
      p.drop()
      p.her()
      p.insist(ground(look(at)), 8)
      p.drop()
    }
    const all = parts.flatMap(part => part.row)
    const here = all.filter(o => apart(o, at) < 7 * 512).length
    since ||= p.turn
    if (stop === 0 && (invaders.length > 4 || !ready)) return
    // At their door the line has to stand and shoot at once.
    const there = people(FIREWARRIOR).filter(o => apart(o, at) < 7 * 512).length
    const atDoor = stop === stops.length - 1 && there > guns * 0.5
    if (!atDoor && here < all.length * (p.turn > since + 500 ? 0.6 : 0.85)) return
    since = 0
    if (++stop < stops.length) return
    stop = 0
    siege = true
    spot = undefined
    stands = 0
    lastSeen = p.turn
    assault = true
    leg = 0
    say(`${all.length} march against ${front.tribe}`)
  }
  const ambush = () => {
    const at = cell(...BEACH)
    const home = cell(...BEHIND)
    post = at
    const foe = foes().filter(
      o => o.state !== LISTENS && o.state !== HOUSED && apart(o, at) < 11 * 512
    )
    // Bring them, everybody of a kind, and later those who stay behind.
    const call = (kind: number, to: Place, reach: number) => {
      const row = people(kind)
      const lost = row.filter(
        o =>
          (idle(o) || o.order_state === PREACH) &&
          !(o.assignment & HAS_LISTENERS) &&
          apart(o, to) > reach * 512
      )
      if (!lost.length) return
      if (kind === WARRIOR || lost.length === row.length || lost.some(o => o.state === HOUSED))
        p.kind(kind)
      else take(lost, to, 4)
      if (p.selected().length) walk(to)
      p.drop()
    }
    call(PREACHER, at, 3)
    const all = bands()
    const bait = all.flatMap(band => band.row)
    const ready = people(PREACHER).filter(o => apart(o, at) < 4 * 512).length
    if (!bait.length) return
    const seen = foe.some(
      o => o.model !== PREACHER && bait.some(t => apart(t, o) < 6 * 512 && apart(t, at) < 9 * 512)
    )
    if (out && (seen || p.turn > lured + 200)) {
      p.kind(WARRIOR)
      walk(home)
      p.drop()
      out = false
      lured = p.turn
      say(`Back with ${foe.length} behind`)
    } else if (!out && !foe.some(o => apart(o, at) < 5 * 512) && ready > 3 && p.turn > lured + 60) {
      p.kind(WARRIOR)
      walk(cell(...SHOW))
      p.drop()
      out = true
      lured = p.turn
      say('Bait')
    } else if (!out) call(WARRIOR, home, 3)
    escort()
  }
  /** The Preachers stay at home and win over whoever comes. */
  let nextRound = 0
  const keepHouse = () => {
    if (p.turn < nextRound) return
    nextRound = p.turn + 50
    const row = people(PREACHER)
    const busy = row.filter(o => o.assignment & HAS_LISTENERS).length
    if (!row.length || busy * 3 > row.length) return
    const raid = near(
      foes().filter(
        o =>
          o.state !== HOUSED &&
          o.state !== LISTENS &&
          !o.vehicle &&
          (apart(o, base) < 17 * 512 || apart(o, cell(32, 93)) < 15 * 512)
      ),
      row[row.length >> 1]!
    )[0]
    const at = raid ?? cell(24.6, 41)
    const free = row.filter(o => idle(o) || o.order_state === PREACH)
    if (
      free.filter(o => apart(o, at) > 4 * 512).length * 3 > row.length ||
      (!raid && row.some(o => o.idle_turns > BORED))
    ) {
      p.kind(PREACHER)
      p.insist(ground(look(at)), 8)
      p.drop()
    }
  }
  const command = () => {
    const front = fronts[0]
    const troops = bands()
    const army = [...troops.flatMap(band => band.row), ...people(FIREWARRIOR), ...people(PREACHER)]
    if (!rescue()) help()
    if (!army.length || p.turn < 1700 || p.turn < nextMove) return
    nextMove = p.turn + 25
    if (!front) return
    if (stage) keepHouse()
    if (squads.size && (stage || !hunting))
      muster(o => [HOME, front.rally].some(at => apart(o, cell(...at)) < 9 * 512))
    const left = p.people(front.tribe).length
    if (!left) {
      say(`Tribe ${front.tribe} is gone`)
      fronts.shift()
      stage++
      hunting = false
      assault = false
      leg = 0
      return
    }
    const invaders = foes().filter(
      o =>
        o.state !== LISTENS &&
        o.y >> 9 < 53 &&
        apart(o, base) < 20 * 512 &&
        o.x >> 9 > (stage ? 17 : 21)
    )
    if (assault && (stage || left <= 36)) hunting = true
    // A tribe without fighters is hunted down.
    if (hunting && siege && !(stands && fighters(front.tribe) <= 5)) {
      besiege(front)
      return
    }
    if (hunting) {
      hunt(front.tribe)
      return
    }
    if (stage) {
      gather(front, invaders)
      return
    }
    // Without Preachers they cannot stop the Warriors.
    const strong =
      army.length >= 38 ||
      (people(WARRIOR).length + people(FIREWARRIOR).length >= 34 &&
        p.people(MATAK, PREACHER).length <= 3)
    if (
      !assault &&
      p.turn > 1900 &&
      people(PREACHER).length > 3 &&
      !strong &&
      invaders.length < 3
    ) {
      ambush()
      return
    }
    if (!assault && strong && invaders.length < 3) {
      assault = true
      leg = 0
      say(`March against ${front.tribe}`)
    }
    if (assault && army.length < 7) {
      assault = false
      say('Retreat')
    }
    if (assault) post = cell(...VILLAGE[leg]!)
    else {
      const { x, y } = near(invaders, post)[0] ?? cell(...HOME)
      post = { x, y }
    }
    const within = (reach: number) => (o: Place) => apart(o, post) < reach * 512
    const gathered = army.filter(within(5)).length
    if (assault && gathered > army.length * 0.5) {
      const busy = [...foes().filter(o => o.state !== LISTENS), ...standing()].some(within(6))
      if (!busy) {
        leg = (leg + 1) % VILLAGE.length
        post = cell(...VILLAGE[leg]!)
        say(`On to ${xy(post)}`)
      }
    }
    const close = near(foes().filter(within(14)), post)
    const reach = assault ? 6 + (leg ? 1.5 : 0) : 6
    const outside = close.filter(o => o.state !== LISTENS && o.state !== HOUSED && within(reach)(o))
    const attack = (kind: number, row: Someone[], pick: () => void) => {
      if (!row.length) return
      const mark = choose(kind, outside, standing().filter(within(reach)))
      const free = row.filter(idle)
      const here = row.filter(within(reach)).length * 2 > row.length
      if (mark && here && free.length * 3 >= row.length) {
        pick()
        strike(mark)
      } else if ((!mark || !here) && free.filter(o => !within(5)(o)).length * 3 > row.length) {
        pick()
        walk(post)
      }
    }
    attack(FIREWARRIOR, people(FIREWARRIOR), () => p.kind(FIREWARRIOR))
    help()
    for (const { row, pick } of troops) attack(WARRIOR, row, pick)
    help()
    const away = people(PREACHER).filter(
      o => (idle(o) || o.order_state === PREACH) && !(o.assignment & HAS_LISTENERS) && !within(4)(o)
    )
    if (away.length) {
      if (
        away.some(o => o.state === HOUSED) ||
        (away.length > 3 && !people(PREACHER).some(o => o.assignment & HAS_LISTENERS))
      )
        p.kind(PREACHER)
      else take(away, post, 4)
      if (p.selected().length) walk(post)
    }
    p.drop()
    help()
    // The Shaman stays behind them, where one of ours stands already.
    const she = shaman()
    const threat = close[0]
    const rear = threat
      ? army
          .filter(o => o.state !== HOUSED && within(5)(o))
          .toSorted((a, b) => apart(b, threat) - apart(a, threat))[0]
      : undefined
    const back = rear ? { x: rear.x, y: rear.y } : post
    const fencing = p.turn >= 3000 && !assault && bare() && p.shots(SWAMP)
    if (she && p.turn > visit && !fencing && waits(she) && apart(she, back) > 2.5 * 512) bring(back)
  }

  let nextVillage = 0
  let visit = 0
  let log = 0
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  while (playing()) {
    p.wait(6)
    if (p.turn >= log) {
      log += 250
      const ours = [BRAVE, WARRIOR, PREACHER, FIREWARRIOR].map(kind => people(kind).length)
      say(`Blue ${ours.join(' ')}, enemies ${[1, 2, 3].map(t => p.people(t).length).join(' ')}`)
    }
    const chase = stage && hunting && p.people(fronts[0]?.tribe ?? DAKINI).length <= 28
    if ((hot() || chase) && p.turn < nextVillage) {
      command()
      continue
    }
    nextVillage = p.turn + (chase ? 260 : 120)
    recruit()
    charge()
    train()
    repair()
    if (build() && !chase) continue
    if (p.turn >= called) settle()
    if (held) fence()
    if (p.turn >= 1400 && !held) {
      holdBridge()
      // More wild people live on the other shore.
      bring(cell(33, 61))
      visit = p.turn + 500
    }
    command()
  }
}
