import { TURN_RIGHT } from '../app/controls/hands.ts'
import { LOST, NO_PLACE } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, SWARM, ERODE, LAND_BRIDGE, CONVERT] = [2, 5, 10, 12, 17]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [BUILDING, VEHICLE, SCENERY, PLAN] = [2, 4, 5, 9]
const [BLUE, DAKINI, CHUMARA, MATAK] = [0, 1, 2, 3]
const [TOWER, TEMPLE, SCHOOL, BOAT_HOUSE] = [4, 5, 8, 13]
const LOG = 11
/** State of a boat that lies still. */
const RESTS = 1
const FINISHED = 2
type Point = [x: number, y: number]
const [SWIMS, DYING, HOUSED, LISTENS, PANICS, ABOARD, BLOCKED] = [2, 3, 21, 23, 26, 30, 33]
/** Scan codes. */
const [SPACE, CTRL, BUILDINGS, TURN_KEY] = [0x39, 0x1d, 0xd2, 0xcd]
/** Bit of `assignment`: this Preacher has listeners. */
const TEACHES = 0x40
/** The Shaman crosses with this many Firewarriors and shots of Swarm, or at this turn. */
const [SHOOTERS, SWARMS, LAST] = [5, 2, 7200]
/** So many turns she waits for one who is missing. */
const STRAGGLER = 130
/** The ambush in row -12: columns of the bait, the Firewarriors and the Shaman. */
const [LURE, LINE, LADY] = [2, 7.5, 9.3]
/** The attack starts when fewer Dakini than this can fight. */
const STORM = 15
/** So many turns later the Braves sail south, and then everyone attacks. */
const [RETURN, ATTACK] = [800, 900]
/** If it has not started so many turns after the bridge, the others come over too. */
const PATIENCE = 700
/** The way through the land of the Dakini, out of range of their towers at first. */
const POSTS: Point[] = [
  [-2, -13.5],
  [-5.5, -16.5],
  [-8, -13.5],
  [-12.5, -12.5],
  [-17, -12.5],
  [-21, -11],
  [-25.5, -13],
  [-29, -9],
  [-28, -17],
  [-17, -22],
  [-14, -30],
]
/** Give up here. */
const END = 20000

const spot = ({ x, y }: Place) => `${(x / 512).toFixed(1)},${(y / 512).toFixed(1)}`
const short = (v: number) => (v << 16) >> 16
const side = (a: number, b: number) => Math.abs(short(a - b))
/** A coordinate in cells from the centre of the map. */
const wrap = (v: number) => ((((v / 512 + 64) % 128) + 128) % 128) - 64
/** A new plan can get the number of one that has just gone, so compare the places too. */
const mark = (o: Thing) => `${o.id} ${o.x} ${o.y}`

/** How many of them stand around this one. */
const around = (o: Place, all: Place[]) => all.filter(q => apart(q, o) < 4 * 512).length

/** An Easy Target. */
export function winTwelve(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 9000) && playing()
  const look = (x: number, y: number, close = 1300) => {
    const at = cell(x, y)
    p.go(at, close)
    return at
  }
  /** Turn the camera with the arrow key. 0 looks towards rising rows, 1024 back. */
  const face = (heading: number) => {
    const { player } = p.game
    p['key'](TURN_KEY, true)
    p['moves'] = TURN_RIGHT
    p.until(() => {
      const left = (player.camera_angle - heading) & 2047
      return left < 60 || left > 1988
    }, 300)
    p['key'](TURN_KEY, false)
    p['moves'] = 0
    p.wait(20)
    say(`Facing ${player.camera_angle}`)
  }
  const walk = (...path: Point[]) => {
    for (const [i, point] of path.entries())
      p.order(p.at(look(...point), 470), 7, i < path.length - 1)
    p.drop()
  }
  /** Convert reaches five by five cells. Take the fullest square around here. */
  const convert = (x: number, y: number, radius = 5) => {
    const here = look(x, y)
    const wild = p.people(-1, WILD).filter(o => p.visible(o))
    let [best, most] = [here, 0]
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) {
        const to = cell(Math.floor(x) + i + 0.5, Math.floor(y) + j + 0.5)
        const inside = wild.filter(o => side(o.x, to.x) < 1280 && side(o.y, to.y) < 1280)
        const value = inside.length - apart(to, here) / 20000
        if (value > most && p.at(to, 300)()) [best, most] = [to, value]
      }
    say(`Convert ${most.toFixed(1)} at ${spot(best)}`)
    p.cast(CONVERT, p.at(best, 300), 6)
    p.drop()
    return most
  }
  const plans = () => p.things(PLAN, undefined, BLUE)
  const ready = (model: number) => p.things(BUILDING, model, BLUE).find(o => o.state === FINISHED)
  const newest = (put: () => void) => {
    const before = new Set(plans().map(mark))
    put()
    const site = () => plans().find(o => !before.has(mark(o)))
    p.until(site, 30)
    return site()
  }
  const place = (model: number, x: number, y: number) => newest(() => p.build(model, cell(x, y)))
  const heightAt = (x: number, y: number) =>
    p.game.rules.data.getInt16(
      p.game.state.cells + 16 * ((Math.floor(y) & 127) * 128 + (Math.floor(x) & 127)) + 4,
      true
    )
  /** Where a building has burnt down nobody can build for a long time. */
  const burnt = (x: number, y: number) =>
    (p.game.rules.data.getUint32(
      p.game.state.cells + 16 * ((Math.floor(y) & 127) * 128 + (Math.floor(x) & 127)),
      true
    ) &
      0x4000000) !==
    0
  /** The flattest place for a school in a ring around a building of our own. */
  const flattest = (model: number, x: number, y: number, least = 4, most = 8) =>
    newest(() => {
      const spots: { at: Point; work: number }[] = []
      for (let j = -most; j <= most; j++)
        for (let i = -most; i <= most; i++) {
          const heights = [-1, 0, 1, 2].flatMap(v =>
            [-1, 0, 1, 2].map(u => heightAt(x + i + u, y + j + v))
          )
          if (Math.max(Math.abs(i), Math.abs(j)) < least || Math.min(...heights) < 1) continue
          if ([-1, 0, 1].some(v => [-1, 0, 1].some(u => burnt(x + i + u, y + j + v)))) continue
          const goal = 64 * Math.round(heights.reduce((sum, h) => sum + h, 0) / 16 / 64)
          const moved = heights.reduce((sum, h) => sum + Math.abs(h - goal), 0)
          spots.push({ at: [Math.floor(x + i) + 0.5, Math.floor(y + j) + 0.5], work: moved })
        }
      p.drop()
      p['press'](BUILDINGS)
      p.wait(6)
      p['button']('click_building_button', model)
      for (const { at } of spots.toSorted((a, b) => a.work - b.work).slice(0, 70)) {
        const to = look(...at, 1500)
        p['aim'](p.at(to, 200))
        p.wait(2)
        if (p.game.globals.session_flags & NO_PLACE || !p.at(to, 200)()) continue
        p.click(p.at(to, 200), 5)
        say(`Plan at ${at}`)
        return
      }
    })
  /** Turn the plan of the Boat House with Space until its dock faces the water. */
  const dock = (x: number, y: number, quarters: number) =>
    newest(() => {
      p.drop()
      p['press'](BUILDINGS)
      p.wait(6)
      p['button']('click_building_button', BOAT_HOUSE)
      const at = look(x, y, 900)
      for (let i = 0; i < quarters; i++) p['press'](SPACE)
      p['aim'](p.at(at, 300))
      p.wait(3)
      if (p.game.globals.session_flags & NO_PLACE) say('No place for the dock')
      p.click(p.at(at, 300), 5)
    })
  const wood = (x: number, y: number) => {
    const at = look(x, y, 1200)
    const [tree] = near(
      p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
      at
    )
    if (tree) p.order(p.on(tree), 8, true)
  }
  const work = (...sites: (Thing | undefined)[]) => {
    const left = sites.filter(o => !!o)
    for (const [i, site] of left.entries()) {
      p.go(site, 1200)
      p.order(p.at(site, 600), 8, i < left.length - 1)
    }
    p.drop()
  }
  const teaches = (o: Someone) => o.model === PREACHER && (o.assignment & TEACHES) !== 0
  /** Click them one by one, so nobody else comes along. In a fight there is no time to try again. */
  const each = (list: Someone[], hurry = false) => {
    p.drop()
    if (!list.length) return false
    p.go(list[0]!, 1200)
    for (const o of list) {
      for (let tries = hurry ? 2 : 0; tries < 3 && !p.isSelected(o); tries++) {
        if (tries && !hurry) p.go(o, 600)
        if (!p.click(p.on(o), hurry ? 2 : 4, p.selected().length ? CTRL : undefined) && hurry)
          continue
        p.until(() => p.isSelected(o), hurry ? 7 : 9)
      }
    }
    return p.selected().length > 0
  }
  /** A box first. Click them one by one if it would pull a Preacher off his sermon. */
  let hurried = false
  const take = (list: Someone[]) => {
    p.drop()
    if (!list.length) return false
    p.go(list[0]!, 1200)
    const seen = list.filter(o => p.visible(o))
    if (!seen.length) return false
    if (seen.length > 1 && p.box(() => seen)) {
      const got = p.selected()
      if (2 * got.length >= seen.length && !got.some(o => teaches(o) || o.model === SHAMAN))
        return true
      p.drop()
    }
    return each(seen.slice(0, 5), hurried)
  }

  if (!p.until(() => p.free)) return
  p.charge(BLAST, false)
  convert(125.75, 45.5)
  const temple = place(TEMPLE, 8.5, 38.5)
  const yard = dock(12.5, 37.5, 2)
  say(`Temple ${temple && spot(temple)}, dock ${yard && spot(yard)}`)
  p.kind(BRAVE)
  wood(5.5, 43.5)
  work(temple, yard)
  reach(100)
  const west = p.braves().filter(o => apart(o, cell(126, 45)) < 5 * 512)
  if (take(west)) {
    wood(124.5, 44.5)
    work(yard, temple)
  }
  p.until(() => p.shots(CONVERT), 2000)
  convert(13, 55)
  reach(p.turn + 70)
  if (take(p.braves().filter(o => apart(o, cell(14, 55)) < 6 * 512))) {
    wood(11.5, 52.5)
    work(yard, temple)
  }
  p.until(() => ready(TEMPLE), 4000)
  const school = ready(TEMPLE)!
  say('Temple ready')
  const recruit = (...path: Point[]) => {
    p.go(school, 1000)
    if (!p.things(VEHICLE, undefined, BLUE).length) p.kind(BRAVE, 'five')
    else {
      // The row on the panel would call the pilots off their boats.
      const free = p.braves().filter(o => !o.vehicle && o.y > 29.5 * 512 && !p.isSelected(o))
      if (!each(near(free, cell(13, 39)).slice(0, 4))) return
    }
    p.wait(5)
    say('pupils ' + p.selected().map(spot).join(' '))
    p.go(school, 1200)
    p.order(p.on(school), 8, true)
    for (const to of path) p.order(p.at(look(...to), 470), 7)
  }
  const logs = (x: number, y: number) => {
    const at = look(x, y, 1000)
    const pile = near(
      p.things(SCENERY, LOG).filter(o => p.visible(o)),
      at
    )
    let seen = 0
    const find = () => {
      for (const log of pile) {
        const found = p.on(log)()
        if (found) return (seen++, found)
      }
      return undefined
    }
    p.order(find, 6, true)
    say('logs ' + pile.length + ' seen ' + seen)
  }
  // Five go to school. The other builders of the Temple take the logs at its door to the dock.
  recruit([5.5, 32.5])
  const pupils = new Set(p.selected().map(o => o.id))
  p.drop()
  const porters = p
    .braves()
    .filter(o => !pupils.has(o.id) && apart(o, school) < 5 * 512 && apart(o, yard!) > 2 * 512)
  if (each(porters.slice(0, 6))) {
    say('porters ' + p.selected().length)
    logs(8.5, 35.9)
    walk([12.5, 39.8])
  }
  p.until(() => p.shots(CONVERT), 2000)
  convert(8, 33)
  p.charge(CONVERT, false)
  const harbour = () => ready(BOAT_HOUSE)
  if (!p.until(harbour, 4000)) return
  say('Dock ready')
  // Everyone who comes in with a log saves the workshop a trip.
  const crew = new Set<number>()
  const staff = (men: Someone[]) => {
    if (!men.length || !take(men)) return
    for (const o of p.selected()) crew.add(o.id)
    say('crew ' + p.selected().length)
    p.go(harbour()!, 1100)
    p.order(p.on(harbour()!), 8)
    p.drop()
  }
  staff(porters.filter(o => o.cargo))
  staff(p.braves().filter(o => !o.cargo && apart(o, cell(12.5, 39.1)) < 1000))
  const boats = () => p.things(VEHICLE, undefined, BLUE)
  p.until(() => boats().length, 3000)
  say('First boat')
  const bank = cell(5.5, 30.5)
  /** A boat finds the beach only from close by. Lead the pilot there over the open water. */
  const sail = (boat: Thing, ...path: Point[]) => {
    p.drop()
    p.go(boat, 1000)
    p.click(p.on(boat), 6)
    p.until(() => p.selected().length, 10)
    walk(...path)
  }
  p.drop()
  p.her()
  walk([4.5, 32.5])
  const board = (boat: Thing) => {
    p.wait(5)
    p.go(boat, 900)
    p.click(p.on(boat), 10)
    p.wait(8)
    p.drop()
  }
  const aboard = (boat: Thing) => p.people(BLUE).filter(o => o.vehicle === boat.id)

  // Every man fights on the island where he stands.
  const island = (o: Place) => {
    const [x, y] = [wrap(o.x), wrap(o.y)]
    if (y > 29.5) return BLUE
    if (y > -4 && (x > -20 || y > 8)) return CHUMARA
    return x > 5 ? MATAK : DAKINI
  }
  const ours = (where: number, model: number) =>
    p.people(BLUE, model).filter(o => !o.vehicle && island(o) === where)
  const foes = (tribe: number) =>
    p.people(tribe).filter(o => o.life > 0 && ![SWIMS, DYING].includes(o.state))
  const open = (o: Someone) => ![HOUSED, LISTENS, 30].includes(o.state)
  const immune = (o: Someone) => o.model === PREACHER || o.model === SHAMAN
  const told = new Map<number, number>()
  const send = (list: Someone[], to: Place, off = 700) => {
    if (!take(list)) return false
    p.go(to, 1300)
    p.order(p.at(to, off), 6)
    p.drop()
    return true
  }
  const strike = (spell: number, target: Someone) => {
    p.go(target, 1500)
    const same = () => target.life > 0 && p.visible(target)
    const done = same() && p.cast(spell, () => (same() ? p.on(target)() : undefined), 5)
    p.drop()
    return done
  }
  const last = {
    blast: 0,
    she: 0,
    convert: 0,
    school: 0,
    clear: 0,
    rescue: 0,
    unload: 0,
    settle: 0,
    beat: 0,
    back: 0,
    bring: 0,
    hunt: 0,
    swarm: 0,
    call: 0,
    attack: [0, 0, 0, 0],
    shoot: [0, 0, 0, 0],
  }
  /** Where the boats land. The Shaman steps back this way. */
  const SHORE = [cell(5.5, 32.5), cell(1, -12), cell(4, 24), cell(20, 105.5)]
  const call = (to: Place, off = 900) => {
    p.drop()
    p.her()
    p.go(to, 1300)
    p.order(p.at(to, off), 6)
    p.drop()
  }
  /** A place some cells from here on the way to there. */
  const towards = (from: Place, to: Place, cells: number): Place => {
    const part = Math.min(1, (cells * 512) / (apart(from, to) || 1))
    return {
      x: (from.x + short(to.x - from.x) * part) & 0xffff,
      y: (from.y + short(to.y - from.y) * part) & 0xffff,
    }
  }
  const wildNear = (from: Place) => {
    const wild = p.people(-1, WILD).filter(o => apart(o, from) < 8 * 512 && o.life > 0)
    return wild.find(o => wild.filter(q => apart(q, o) < 1100).length > 1)
  }
  /** Where the Preachers stand and wait for their listeners, one place after the other. */
  const LINES: Record<number, Place[]> = {
    [CHUMARA]: [],
    [MATAK]: [
      [15.5, 104],
      [14, 99],
      [13.5, 91.5],
      [16, 85],
      [25, 87],
      [27, 98],
    ].map(([x, y]) => cell(x!, y!)),
    // Out of range of the Firewarriors in their towers.
    [DAKINI]: POSTS.map(([x, y]) => cell(x, y)),
  }
  const step = [0, 0, 0, 0]
  /** Who goes for a Shaman, and until when. */
  const hunters = new Map<number, number>()
  /** Those who wait for a boat. */
  const booked = new Set<number>()
  const since = [0, 0, 0, 0]
  const workers = new Set<number>()
  const razed = { order: 0 }
  /** A shot from a tower hardly hurts a Warrior. Send them to one tower after the other. */
  const raze = () => {
    if (p.turn < razed.order + 60) return
    razed.order = p.turn
    const men = [...ours(DAKINI, WARRIOR), ...ours(MATAK, WARRIOR)].filter(
      o => ![25, 29, BLOCKED].includes(o.state)
    )
    const lead = men[0]
    if (!lead) return
    const inside = foes(DAKINI).filter(o => o.state === HOUSED)
    const houses = p
      .things(BUILDING, undefined, DAKINI)
      .filter(o => inside.some(q => apart(q, o) < 900))
    const rank = (o: Thing & { model: number }) =>
      apart(o, lead) + (o.model === TOWER ? 0 : 12 * 512)
    const goal = houses.toSorted((q, r) => rank(q) - rank(r))[0]
    const target = goal ?? near(foes(DAKINI), lead)[0]
    if (!target || !take(near(men, lead).slice(0, 12))) return
    p.go(target, 1400)
    if (p.visible(target)) p.insist(p.on(target), 6)
    p.drop()
    say(`${men.length} Warriors on ${target.class}/${target.model} at ${spot(target)}`)
  }
  const mopped = { [SHAMAN]: 0, blast: 0, guard: 0 }
  /** The land a boat lies next to. */
  const ashoreOf = (boat: Place): Place => {
    const [x, y] = [Math.floor(wrap(boat.x)), Math.floor(wrap(boat.y))]
    const land: Place[] = []
    for (let j = -5; j <= 5; j++)
      for (let i = -5; i <= 5; i++)
        if ([0, 1].every(u => [0, 1].every(v => heightAt(x + i + u, y + j + v) > 20)))
          land.push(cell(x + i + 0.5, y + j + 0.5))
    return near(land, boat)[0] ?? boat
  }
  /** Here the Shaman of the Dakini comes back. */
  const CIRCLE = cell(113.7, 107.3)
  /** Who is after whom, and until when. */
  const chase = new Map<number, { target: Someone; until: number }>()
  const served = { [FIREWARRIOR]: 0, [WARRIOR]: 0, [PREACHER]: 0 }
  /** Few are left. Every squad takes another one, on foot, at home or in a boat. */
  const mop = () => {
    const able = (o: Someone) => ![25, 29, 22, BLOCKED].includes(o.state) && !o.vehicle
    // Those on the rock in the south count too.
    const fit = (model: number) =>
      p.people(BLUE, model).filter(o => able(o) && wrap(o.y) < 6 && wrap(o.x) < 9)
    const left = foes(DAKINI)
    const chief = left.find(o => o.model === SHAMAN)
    // A lone listener would sit in his sermon for ever.
    const few = left.length < 6
    const fair = (o: Someone) => few || o.state !== LISTENS
    const she = p.shaman()
    if (she && able(she) && wrap(she.y) < 6) {
      // She goes to those in the boats first, for few others reach them.
      const seen = near(
        left.filter(o => o.state !== HOUSED && fair(o)),
        she
      )
      const [first] = seen
      const within = !!first && apart(first, she) < 5.5 * 512
      if (within && p.shots(BLAST) && p.turn > mopped.blast + 13) {
        const hit = strike(BLAST, first)
        // He may stand behind a hut. Then she walks on.
        mopped.blast = p.turn + (hit ? 0 : 50)
        say(`Blast ${first.model}/${first.state} at ${spot(first)}: ${hit}`)
        if (hit) return
      }
      const prey = seen.find(o => o.state === ABOARD) ?? first
      if (prey && (!within || p.turn < mopped.blast) && p.turn > mopped[SHAMAN] + 60) {
        mopped[SHAMAN] = p.turn
        const to = prey.state === ABOARD ? ashoreOf(prey) : towards(prey, she, 3)
        // The straight way west ends at the wall of a hut. Go round it.
        call(wrap(to.x) < -26 && wrap(she.x) > -20 ? cell(107, 118.7) : to, 400)
        return
      }
    }
    // One order at a time: nobody waits for his turn while the others get theirs.
    const busy = (o: Someone) => {
      const now = chase.get(o.id)
      return !!now && now.target.life > 0 && fair(now.target) && p.turn < now.until
    }
    const taken = new Set([...chase.values()].filter(o => p.turn < o.until).map(o => o.target.id))
    // One squad of Firewarriors goes to their boats early. Nobody else hits anyone aboard.
    const afloat = left.filter(o => o.state === ABOARD)
    const fetch = afloat.length > 2 && !afloat.some(o => taken.has(o.id))
    const water = (kind: number) => (kind !== FIREWARRIOR ? 20000 : fetch ? -15000 : 6000)
    const far = (o: Someone, from: Someone) =>
      apart(o, from) +
      (taken.has(o.id) ? 40000 : 0) +
      (o.state === ABOARD ? water(from.model) : 0) -
      (o.model === SHAMAN ? 12000 : 0)
    const kinds = [FIREWARRIOR, WARRIOR, PREACHER] as const
    for (const kind of kinds.toSorted((q, r) => served[q] - served[r])) {
      const rest = fit(kind).filter(o => !teaches(o) && !busy(o))
      const lead = rest.toSorted((q, r) => around(r, rest) - around(q, rest))[0]
      if (!lead) continue
      const men = near(rest, lead)
        .filter(o => apart(o, lead) < 5 * 512)
        .slice(0, kind === FIREWARRIOR ? 6 : 12)
      const remember = (target: Someone, turns: number) => {
        for (const o of men) chase.set(o.id, { target, until: p.turn + turns })
      }
      // Some wait where their Shaman comes back.
      if (
        kind === FIREWARRIOR &&
        !chief &&
        around(CIRCLE, fit(FIREWARRIOR)) < 3 &&
        p.turn > mopped.guard + 200
      ) {
        mopped.guard = p.turn
        send(men, CIRCLE, 1200)
        for (const o of men) chase.set(o.id, { target: men[0]!, until: p.turn + 200 })
        return
      }
      const target =
        kind === FIREWARRIOR && chief && !taken.has(chief.id)
          ? chief
          : left.filter(fair).toSorted((q, r) => far(q, lead) - far(r, lead))[0]
      if (!target) continue
      remember(target, 40)
      if (!take(men)) {
        remember(target, 150)
        say(`Nobody taken at ${spot(lead)}`)
        continue
      }
      // They do not shoot at a boat by themselves. Next to it, click on the man.
      if (target.state === ABOARD && apart(target, lead) > 4.5 * 512) {
        const to = ashoreOf(target)
        p.go(to, 1300)
        p.order(p.at(to, 400), 6)
      } else {
        const house =
          target.state === HOUSED
            ? near(p.things(BUILDING, undefined, DAKINI), target)[0]
            : undefined
        const goal = house ?? target
        p.go(goal, 1400)
        // A click on an empty boat would send them aboard.
        const wanted = () => (target.life > 0 ? p.on(goal)() : undefined)
        if (kind === FIREWARRIOR) p.order(wanted, 5)
        else p.insist(wanted, 5)
      }
      p.drop()
      remember(target, 60 + apart(target, lead) / 100)
      served[kind] = p.turn
      say(
        `${men.length} of ${kind} after ${target.model}/${target.state} at ${spot(target)}, ${left.length} left`
      )
      return
    }
  }
  let gunned = 0
  const START = cell(-3, -13)
  /** The Firewarrior with most of his friends around him. The army follows him. */
  const point = () => {
    const armed = ours(DAKINI, FIREWARRIOR)
    return armed.toSorted((q, r) => around(r, armed) - around(q, armed))[0]
  }
  /** All guns on the nearest enemy, then on the nearest house with people in it. */
  const guns = () => {
    const lead = point()
    if (!lead || p.turn < gunned + 55) return
    gunned = p.turn
    const all = foes(DAKINI)
    const outside = all.filter(o => open(o) && wrap(o.y) < 0)
    const inside = all.filter(o => o.state === HOUSED)
    const houses = p
      .things(BUILDING, undefined, DAKINI)
      .filter(o => inside.some(q => apart(q, o) < 900))
    const target = near(outside, lead)[0]
    const goal =
      target && apart(target, lead) < 12 * 512 ? target : (near(houses, lead)[0] ?? target)
    const group = ours(DAKINI, FIREWARRIOR)
      .filter(o => ![25, 29, BLOCKED].includes(o.state) && apart(o, lead) < 7 * 512)
      .slice(0, 14)
    if (!goal || !group.length) return
    // A Preacher among them would spoil a box. The row on the panel takes them all.
    p.kind(FIREWARRIOR)
    p.wait(3)
    p.go(goal, 1400)
    if (p.visible(goal)) p.order(p.on(goal), 5)
    p.drop()
    say(`${group.length} guns on ${goal.class}/${goal.model} at ${spot(goal)}`)
  }
  /** One look at an island: give orders to those who have nothing to do. */
  const press = (tribe: number) => {
    const all = foes(tribe).filter(o => island(o) === tribe)
    const outside = all.filter(open)
    const unbound = (o: Someone) => !booked.has(o.id) && !workers.has(o.id)
    const preachers = ours(tribe, PREACHER).filter(unbound)
    const men = [BRAVE, WARRIOR]
      .flatMap(model => ours(tribe, model))
      .filter(o => unbound(o) && !(attacking && o.model === WARRIOR))
    const shooters = ours(tribe, FIREWARRIOR).filter(
      o => unbound(o) && p.turn > (hunters.get(o.id) ?? 0)
    )
    const she = p.shaman()
    const here =
      she && !she.vehicle && !booked.has(she.id) && island(she) === tribe ? she : undefined
    if (!all.length || !(preachers.length + men.length + shooters.length)) return
    const few = all.length < 5
    const ahead = tribe === DAKINI && attacking ? point() : undefined
    const post = ahead ? towards(ahead, START, 1.5) : few ? undefined : LINES[tribe]![step[tribe]!]
    if (post && !ahead) {
      // Go on when nobody comes any more.
      const calm = !outside.some(o => apart(o, post) < 8 * 512)
      const there = preachers.filter(o => apart(o, post) < 3 * 512)
      if (!calm || there.length < Math.min(3, preachers.length)) since[tribe] = p.turn
      if (p.turn > since[tribe]! + 60) {
        since[tribe] = p.turn
        // Their inland waits until the towers by the shore are empty.
        const end = tribe !== DAKINI ? 99 : attacking ? POSTS.length - 1 : 1
        step[tribe] = Math.min(step[tribe]! + 1, end)
        say(`On to post ${step[tribe]} of ${tribe}, ${all.length} left`)
      }
    }
    const crowd = (o: Place) => outside.filter(a => !immune(a) && apart(a, o) < 900).length
    // Preachers with nobody to talk to walk to the post, or to the nearest crowd.
    const free = few
      ? []
      : preachers.filter(
          o =>
            !teaches(o) &&
            [10, 17, 19].includes(o.state) &&
            p.turn > (told.get(o.id) ?? 0) &&
            (!post || apart(o, post) > 2 * 512)
        )
    if (free.length) {
      const from = free[0]!
      const value = (o: Someone) => crowd(o) - apart(o, from) / 1200
      const to =
        post ??
        outside.filter(o => !immune(o)).toSorted((a, b) => value(b) - value(a))[0] ??
        near(all, from)[0]!
      const group = near(free, from)
        .filter(o => apart(o, from) < 4 * 512)
        .slice(0, post ? 5 : 3)
      const goal = { x: to.x, y: to.y }
      if (apart(goal, from) > 1.2 * 512) send(group, goal)
      for (const o of group) told.set(o.id, p.turn + 45 + apart(goal, o) / 55)
      say(`${group.length} Preachers ${spot(from)} to ${spot(goal)} for ${crowd(goal)}`)
    }
    // The Shaman stays behind the Preachers and hits those who hear no sermon.
    if (here && ![22, 25, 29].includes(here.state)) {
      const front = post ?? near(preachers, here)[0]
      const shore = SHORE[tribe]!
      const threat = near(
        outside.filter(o => !immune(o) || o.model === SHAMAN),
        here
      )[0]
      const target = near(
        outside.filter(
          o =>
            immune(o) ||
            o.model === FIREWARRIOR ||
            [25, 29].includes(o.state) ||
            crowd(o) > 2 ||
            (attacking && p.shots(BLAST) > 1)
        ),
        here
      )[0]
      const group = wildNear(here)
      const calm = outside.filter(o => o.state !== PANICS && apart(o, here) < 9 * 512)
      const least = attacking ? (p.shots(SWARM) > 2 ? 0 : 1) : 2
      const swarm = calm.find(o => calm.filter(q => apart(q, o) < 1200).length > least)
      if (tribe === DAKINI && swarm && p.shots(SWARM) && p.turn > last.swarm + 45) {
        if (strike(SWARM, swarm)) say(`Swarm at ${spot(swarm)}, ${calm.length} close`)
        last.swarm = p.turn
      } else if (
        target &&
        apart(target, here) < 5.5 * 512 &&
        p.shots(BLAST) &&
        p.turn > last.blast + 14
      ) {
        if (strike(BLAST, target)) say(`Blast ${target.model} at ${spot(target)}`)
        last.blast = p.turn
      } else if (threat && apart(threat, here) < 2.5 * 512 && p.turn > last.she + 20) {
        call(shore)
        last.she = p.turn
      } else if (group && p.shots(CONVERT) && p.turn > last.convert + 30) {
        const before = p.shots(CONVERT)
        convert(group.x / 512, group.y / 512, 2)
        last.convert = p.turn + (p.shots(CONVERT) < before ? 0 : 200)
      } else if (p.turn > last.she + 50 && front) {
        const to = towards(front, shore, 3.8)
        if (apart(here, to) > 2 * 512) call(to)
        last.she = p.turn
      }
    }
    // Firewarriors outrange everybody. They shoot by themselves from just behind the Preachers.
    if (ahead) guns()
    else if (shooters.length && p.turn > last.shoot[tribe]! + 60) {
      last.shoot[tribe] = p.turn
      const idle = shooters.filter(o => o.state !== 36 && ![25, 29].includes(o.state))
      const from = idle[0]
      if (from) {
        const target = near(outside, from)[0] ?? near(all, from)[0]!
        const behind = post && towards(post, SHORE[tribe]!, 1.8)
        const group = near(idle, from)
          .filter(o => apart(o, from) < 5 * 512)
          .slice(0, 8)
        const away = behind ? group.filter(o => apart(o, behind) > 2.5 * 512) : group
        if (behind && away.length) send(away, behind, 900)
        else if (!behind && apart(target, from) > 5 * 512) send(group, target, 900)
        else if (!behind && target.state === HOUSED) {
          const hut = near(p.things(BUILDING, undefined, tribe), target)[0]
          if (hut && take(group)) {
            p.go(hut, 1300)
            p.order(p.on(hut), 5)
            p.drop()
          }
        }
      }
    }
    // The last ones sit in a sermon for ever. With Shift the Preachers fight them too.
    if (few) {
      if (p.turn < last.attack[tribe]! + 45) return
      last.attack[tribe] = p.turn
      const everyone = [...men, ...shooters, ...preachers].filter(
        o => ![25, 29, BLOCKED].includes(o.state)
      )
      const target = near(outside, everyone[0] ?? all[0]!)[0] ?? all.find(o => o.state !== 30)
      if (!target || !everyone.length) return
      const squads = [near(everyone, target)[0]!, near(everyone, target).at(-1)!]
      for (const lead of squads) {
        const group = everyone.filter(o => apart(o, lead) < 4 * 512).slice(0, 12)
        const house =
          target.state === HOUSED
            ? near(p.things(BUILDING, undefined, tribe), target)[0]
            : undefined
        const goal = house ?? target
        p.drop()
        p.go(lead, 1200)
        if (!p.box(() => group.filter(o => p.visible(o)))) continue
        p.go(goal, 1300)
        if (p.visible(goal)) p.insist(p.on(goal), 5)
        say(
          `${p.selected().length} hunt the last ${all.length}, ${target.model} at ${spot(target)}`
        )
        p.drop()
        if (apart(squads[0], squads[1]) < 4 * 512) break
      }
      return
    }
    if (men.length && p.turn > last.attack[tribe]! + 70) {
      last.attack[tribe] = p.turn
      const from = near(men, preachers[0] ?? men[0]!)[0]!
      const group = near(men, from)
        .filter(o => apart(o, from) < 7 * 512 && ![25, 29].includes(o.state))
        .slice(0, 12)
      const houses = p
        .things(BUILDING, undefined, tribe)
        .filter(o => island(o) === tribe && o.model !== 18)
      const centre = post ?? from
      const target =
        !few && group.length < 4
          ? undefined
          : (near(
              outside.filter(o => immune(o) || few || !preachers.some(q => apart(q, o) < 3 * 512)),
              centre
            ).filter(o => apart(o, centre) < (post ? 6 : 12) * 512 || few)[0] ??
            (post ? undefined : near(houses, from)[0]))
      if (target && take(group)) {
        p.go(target, 1300)
        if (p.visible(target)) p.order(p.on(target), 5)
        say(`${p.selected().length} men attack ${target.class}/${target.model} at ${spot(target)}`)
        p.drop()
      } else if (apart(post ?? preachers[0] ?? from, from) > 3 * 512)
        send(group, (post ?? preachers[0])!)
    }
  }
  const embark = (boat: Thing, men: Someone[], lady = false) => {
    if (lady) {
      p.drop()
      p.her()
      board(boat)
    }
    if (each(men)) board(boat)
    const leader = lady ? p.shaman() : undefined
    const all = leader ? [...men, leader] : men
    p.until(() => all.every(o => o.vehicle === boat.id), 300)
    say('Aboard ' + aboard(boat).map(o => o.model))
  }
  /** A click on the boat selects everyone aboard. They stop to preach on the way. */
  const ashore = (boat: Thing, x: number, y: number) => {
    const men = aboard(boat)
    p.drop()
    p.go(boat, 1000)
    p.click(p.on(boat), 6)
    p.until(() => p.selected().length, 10)
    p.order(p.at(look(x, y), 470), 7)
    p.drop()
    for (const o of men) told.set(o.id, p.turn + 280)
  }
  const atBank = (o: Thing) => apart(o, bank) < 600
  const called = new Set<number>()
  let sailed = 0
  let besieging = false
  /** Everyone attacks. With full spells the Shaman need not wait for a crowd any more. */
  let attacking = false
  /** The siege takes long, so nobody waits for a full boat. */
  let reinforcing = false
  let mopping = false
  interface Voyage {
    boat: ReturnType<typeof boats>[number]
    legs: Point[]
    asked: number
    to: number
  }
  const voyages: Voyage[] = []
  const loading = new Set<number>()
  const EAST: Point[] = [
    [16, 22],
    [22.5, 8],
    [24.5, 0],
    [24.5, 118],
    [20, 116],
  ]
  /** Everyone aboard gets each leg anew: who has missed a point would steer the boat back to it. */
  const steer = () => {
    for (const boat of boats())
      if (
        island(boat) === CHUMARA &&
        boat.state === RESTS &&
        p.turn > last.unload + 40 &&
        !voyages.some(o => o.boat.id === boat.id) &&
        !loading.has(boat.id) &&
        aboard(boat).length
      ) {
        last.unload = p.turn
        ashore(boat, 2.5, 13)
      }
    for (const trip of voyages) {
      const { boat, legs } = trip
      if (boat.class !== VEHICLE || !legs.length) continue
      if (!aboard(boat).length) {
        legs.length = 0
        say('Landed')
        continue
      }
      const [x, y] = legs[0]!
      const close = apart(boat, cell(x, y)) < 2.5 * 512
      if (legs.length > 1 && close) {
        legs.shift()
        sail(boat, legs[0]!)
        trip.asked = p.turn
      } else if (legs.length === 1 && boat.state === RESTS && island(boat) === trip.to) {
        if (p.turn < trip.asked + 30) continue
        if (trip.to === MATAK) ashore(boat, 15, 104)
        else ashore(boat, 2.5, 13)
        trip.asked = p.turn
      } else if (boat.state === RESTS && p.turn > trip.asked + 60) {
        sail(boat, legs[0]!)
        trip.asked = p.turn
      }
    }
  }
  const BACK: Point[] = [
    [24.5, 118],
    [24.5, 0],
    [22.5, 8],
    [16, 22],
    [8, 28.5],
    [4.5, 25.2],
  ]
  const depart = (boat: Voyage['boat'], to = MATAK) => {
    const legs = to === MATAK ? [...EAST] : [...BACK]
    voyages.push({ boat, legs, asked: p.turn, to })
    sail(boat, legs[0]!)
  }
  /** Keep the schools busy and take everyone who has learned something across. */
  const home = () => {
    if (p.turn > last.school + 60) {
      last.school = p.turn
      const braves = p
        .braves()
        .filter(o => !o.vehicle && island(o) === BLUE && !crew.has(o.id) && o.state !== BLOCKED)
      const queue = braves.filter(o => apart(o, school) < 3 * 512 && o.state === 10)
      const free = braves.filter(o => !queue.includes(o) && p.turn > (told.get(o.id) ?? 0))
      const group = near(free, school).slice(0, 3)
      if (queue.length < 2 && group.length && each(group)) {
        p.go(school, 1200)
        p.order(p.on(school), 8, true)
        walk([5.5, 32.5])
        for (const o of group) told.set(o.id, p.turn + 400)
        say(`${group.length} to school`)
      }
    }
    steer()
    const waiting = boats().find(o => atBank(o) && o.state === RESTS)
    // The Shaman comes back at home. Get her to the boat at once.
    if (besieging && p.turn > last.back + 90) {
      const lady = p.shaman()
      last.back = p.turn
      if (lady && island(lady) === BLUE && apart(lady, bank) > 5 * 512) call(cell(5, 32))
    }
    const next = boats().find(o => aboard(o).length && !called.has(o.id))
    if (next && !boats().some(atBank)) {
      called.add(next.id)
      sail(next, [8, 28.5], [5.5, 28.5], [5.5, 31.5])
    }
    if (!waiting) return
    const trained = [...ours(BLUE, PREACHER), ...ours(BLUE, FIREWARRIOR)]
    const men = near(trained, bank).filter(o => apart(o, bank) < 5 * 512)
    const lady = p.shaman()
    const comes = !!lady && island(lady) === BLUE && apart(lady, bank) < 6 * 512
    const early = !voyages.length
    if (men.length < (early ? 3 : comes && besieging ? 0 : 2)) return
    const seats = 5 - aboard(waiting).length - (comes ? 1 : 0)
    embark(waiting, men.slice(0, seats), comes)
    if (sailed++ < 2 || besieging) depart(waiting)
    else ashore(waiting, 1.5, 10.5)
    p.charge(BLAST, true)
  }
  hurried = true
  const calls = new Map<number, number>()
  /** Who finds no way to the place he was sent to wastes away. Call him off. */
  const rescue = () => {
    // After three calls it is no use: leave him.
    const stuck = p
      .people(BLUE)
      .filter(o => o.state === BLOCKED && !o.vehicle && (calls.get(o.id) ?? 0) < 3)
    if (!stuck.length || p.turn < last.rescue + 25) return
    last.rescue = p.turn
    const [one] = stuck
    const group = near(stuck, one!).filter(o => apart(o, one!) < 4 * 512)
    if (one!.model === SHAMAN ? (p.drop(), p.her(), true) : take(group)) {
      p.go(one!, 1200)
      p.order(p.at(one!, 900), 5)
      if (mopping) for (const o of group) calls.set(o.id, (calls.get(o.id) ?? 0) + 1)
      say(`Call off ${group.length} at ${spot(one!)}`)
    }
    p.drop()
  }
  /** A Tower may stand anywhere, and gives the converts ground for a school of Firewarriors. */
  let site: ReturnType<typeof place>
  let raised = false
  let second: ReturnType<typeof place>
  let tries = 0
  const settle = () => {
    if (p.turn < last.settle + 45) return
    last.settle = p.turn
    const tower = ready(TOWER)
    const shooting = ready(SCHOOL)
    const free = ours(CHUMARA, BRAVE).filter(
      o => !workers.has(o.id) && ![25, 29, BLOCKED].includes(o.state) && !booked.has(o.id)
    )
    const schools = p.things(BUILDING, SCHOOL, BLUE).filter(o => o.state === FINISHED)
    if (shooting && !second && tries++ < 2) {
      second = flattest(SCHOOL, wrap(shooting.x), wrap(shooting.y))
      p.drop()
      say(`Second school at ${second && spot(second)}`)
      const men = near(ours(CHUMARA, BRAVE), shooting)
        .filter(o => ![25, 29, BLOCKED].includes(o.state))
        .slice(3, 11)
      if (second && take(men)) {
        for (const o of p.selected()) told.set(o.id, p.turn + 500)
        wood(2.5, 21.5)
        work(second)
      }
      return
    }
    if (shooting) {
      // All stand in line at once, half of them at each school.
      const lines = schools.map(at => ({
        at,
        men: ours(CHUMARA, BRAVE).filter(o => o.state === 10 && apart(o, at) < 2.5 * 512).length,
      }))
      const { at, men } = lines.toSorted((q, r) => q.men - r.men)[0]!
      const learners = ours(CHUMARA, BRAVE).filter(
        o => ![25, 29, BLOCKED].includes(o.state) && p.turn > (told.get(o.id) ?? 0)
      )
      const lead = near(learners, at)[0]
      if (men > 3 || !lead) return
      const group = near(
        learners.filter(o => apart(o, lead) < 5 * 512),
        lead
      ).slice(0, 6)
      if (!take(group)) return
      const chosen = p.selected()
      p.go(at, 1200)
      p.order(p.on(at), 8, true)
      walk([4.7, 24.8])
      for (const o of chosen) told.set(o.id, p.turn + 700)
      say(`${chosen.length} to the Firewarriors`)
      return
    }
    if (!site || site.class !== PLAN || (tower && !raised)) {
      if (free.length < 3 && !tower) return
      raised = !!tower
      site = tower ? flattest(SCHOOL, 5, 21) : place(TOWER, 5.5, 21)
      p.drop()
      say(`${tower ? 'School' : 'Tower'} at ${site && spot(site)}`)
      workers.clear()
      return
    }
    const group = near(free, free[0] ?? site)
      .filter(o => apart(o, free[0]!) < 5 * 512)
      .slice(0, 8)
    if (!group.length || !take(group)) return
    for (const o of p.selected()) workers.add(o.id)
    if (tower) wood(3.5, 19.5)
    else wood(5.5, 19.5)
    work(site)
    say(`${workers.size} settlers`)
  }
  let paused = false
  /** Look after the home and these islands until something happens. */
  const run = (until: () => unknown, limit: number, ...tribes: number[]) => {
    while (playing() && p.turn < limit && !until()) {
      const now = p.turn
      if (p.turn >= 3320 && !paused) {
        paused = true
        p.wait(20)
      }
      home()
      rescue()
      if (p.turn > 2100) settle()
      // The end of the Matak teaches Erode, which would eat the mana for the schools.
      p.charge(ERODE, false)
      // Blast comes first. What is left over goes into one Land Bridge.
      const bridging = p.shots(BLAST) > 2 && !p.shots(LAND_BRIDGE)
      if (besieging || p.shots(BLAST) < 2 || p.shots(LAND_BRIDGE)) p.charge(LAND_BRIDGE, false)
      else if (bridging) p.charge(LAND_BRIDGE, true)
      for (const tribe of tribes) press(tribe)
      if (p.turn < now + 6) p.wait(8)
    }
    return playing()
  }
  const move = (men: Someone[], ...path: Point[]) => {
    const left = [...men]
    while (left.length) {
      const group = near(left, left[0]!)
        .filter(o => apart(o, left[0]!) < 5 * 512)
        .slice(0, 12)
      for (const o of group) left.splice(left.indexOf(o), 1)
      if (take(group)) walk(...path)
    }
  }
  /** Bridge the channel to the eastern tip, out of reach of their towers. Let them come. */
  const siege = () => {
    const post = cell(LADY, -12)
    const line = cell(LINE, -12)
    const bait = cell(LURE, -12)
    let asked = 0
    let blast = 0
    let buzz = 0
    let drawn = 0
    look(2, -12)
    say('Bridge ' + p.cast(LAND_BRIDGE, p.at(cell(0.2, -12), 320), 6))
    p.drop()
    const bridge = p.turn
    besieging = true
    let storm = 0
    // The Preachers who stayed behind go to the boats.
    const muster = () => {
      const rest = ours(CHUMARA, PREACHER)
      for (const o of rest) booked.add(o.id)
      if (each(rest.slice(0, 5))) {
        p.go(beach, 1300)
        p.order(p.at(beach, 1200), 6)
      }
      p.drop()
    }
    p.charge(LAND_BRIDGE, false)
    while (playing() && p.turn < END) {
      const now = p.turn
      const theirs = foes(DAKINI)
      if (attacking && theirs.length < 14 && theirs.filter(o => o.model !== BRAVE).length < 5)
        mopping = true
      if (mopping) {
        rescue()
        mop()
        if (p.turn < now + 5) p.wait(6)
        continue
      }
      home()
      settle()
      ship()
      const she = p.shaman()
      const able = (o: Someone) => ![25, 29, BLOCKED].includes(o.state)
      const mine = (model: number) => [...ours(MATAK, model), ...ours(DAKINI, model)].filter(able)
      const shooters = mine(FIREWARRIOR)
      const close = near(
        foes(DAKINI).filter(o => open(o) && apart(o, line) < 11 * 512),
        line
      )
      const tough = foes(DAKINI).filter(o => o.model !== BRAVE).length
      if (!storm && p.turn > bridge + 250 && tough < STORM) {
        storm = p.turn
        booked.clear()
        muster()
        say(`Storm, ${foes(DAKINI).length} left and ${tough} of them tough`)
      }
      if (storm) {
        // Their Shaman stands alone on the rock south of the tip. Her death pays a quarter of their mana.
        if (p.turn > storm + ATTACK) rescue()
        const prey = foes(DAKINI).find(
          o =>
            o.model === SHAMAN &&
            wrap(o.y) > -5.5 &&
            wrap(o.y) < -1 &&
            wrap(o.x) > -7 &&
            wrap(o.x) < 1 &&
            open(o)
        )
        // Whoever followed her too far comes back.
        if (!prey && hunters.size && p.turn > storm + ATTACK && p.turn > last.hunt + 30) {
          last.hunt = p.turn
          const lost = [...ours(MATAK, FIREWARRIOR), ...ours(CHUMARA, FIREWARRIOR)].filter(
            o => hunters.has(o.id) && wrap(o.y) < 8
          )
          if (!lost.length) hunters.clear()
          say(`${lost.length} hunters to call back ${lost.map(spot).join(' ')}`)
          if (lost[0]) {
            // The ridge hides them. The row on the panel finds them anywhere.
            p.kind(FIREWARRIOR)
            p.go(cell(-2, -12.5), 1300)
            p.order(p.at(cell(-2, -12.5), 1100), 6)
            p.drop()
            say(`${lost.length} hunters come back`)
          }
        }
        if (prey && p.turn > last.hunt + 55) {
          last.hunt = p.turn
          const armed = [...ours(DAKINI, FIREWARRIOR), ...ours(MATAK, FIREWARRIOR)].filter(
            o => able(o) && o.state !== 36 && wrap(o.x) < 9
          )
          const group = near(armed, prey).slice(0, 5)
          if (each(group, true)) {
            p.go(prey, 1300)
            if (p.visible(prey)) p.order(p.on(prey), 6)
            p.drop()
            for (const o of group) hunters.set(o.id, p.turn + 90)
            say(`${group.length} hunt the Shaman at ${spot(prey)}, life ${prey.life}`)
          }
        }
        if (p.turn > storm + RETURN) {
          bring()
          south()
          if (ours(CHUMARA, BRAVE).length > 1) p.charge(SWARM, false)
        }
        if (p.turn > storm + ATTACK) attacking = true
        if (p.turn > asked + 60) {
          asked = p.turn
          const all = [
            ...ours(MATAK, PREACHER),
            ...ours(MATAK, FIREWARRIOR),
            ...(attacking ? [] : ours(MATAK, WARRIOR)),
          ]
          const late = all.filter(o => able(o) && p.turn > (hunters.get(o.id) ?? 0))
          const [lead] = late
          if (lead)
            send(
              near(late, lead)
                .filter(o => apart(o, lead) < 5 * 512)
                .slice(0, 12),
              cell(-2, -12.5),
              1100
            )
          if (she && island(she) === MATAK) call(cell(1.5, -12))
        }
        if (attacking) raze()
        press(DAKINI)
        if (p.turn < now + 5) p.wait(6)
        continue
      }
      // It drags on. Those in the south come over too.
      if (!reinforcing && p.turn > bridge + PATIENCE) {
        reinforcing = true
        muster()
        say('Reinforce the siege')
      }
      const safe = !close.some(o => apart(o, line) < 6 * 512)
      if (p.turn > bridge + 66 && p.turn > asked + 60) {
        asked = p.turn
        const late = shooters.filter(o => apart(o, line) > 1.7 * 512)
        const [lead] = late
        if (lead && (safe || apart(lead, line) > 4 * 512))
          send(
            near(late, lead)
              .filter(o => apart(o, lead) < 5 * 512)
              .slice(0, 10),
            line,
            900
          )
        if (she && apart(she, post) > 1.6 * 512 && island(she) !== BLUE) call(post)
      }
      const wild = close.filter(o => o.state !== PANICS && apart(o, line) < 9 * 512)
      const swarm = wild.find(o => wild.filter(q => apart(q, o) < 1200).length > 2)
      if (she && swarm && p.shots(SWARM) && p.turn > buzz + 45) {
        if (strike(SWARM, swarm)) say(`Swarm at ${spot(swarm)}, ${wild.length} close`)
        buzz = p.turn
      } else if (she && close.length && p.shots(BLAST) && p.turn > blast + 13) {
        const target =
          close.find(o => immune(o) && apart(o, she) < 5.6 * 512) ??
          close.find(o => apart(o, she) < 5.6 * 512)
        if (target) {
          strike(BLAST, target)
          blast = p.turn
        }
      }
      if (p.turn > bridge + 100 && p.turn > drawn + 90) {
        drawn = p.turn
        const teachers = mine(PREACHER).filter(o => !teaches(o))
        const out = mine(PREACHER).filter(o => apart(o, bait) < 2.5 * 512).length
        if (!out) send(near(teachers, bait).slice(0, 1), bait, 500)
      }
      if (p.turn < now + 5) p.wait(6)
    }
  }
  run(() => foes(MATAK).length + foes(CHUMARA).length < 4 && p.turn > 4250, 5000, CHUMARA, MATAK)
  say('Only the Dakini are left')
  // Swarm turns their counterattack into a rout.
  p.charge(SWARM, true)
  // A Brave on patrol earns almost four times the mana of an idle one.
  const beat = () => {
    if (p.turn < last.beat + 50) return
    last.beat = p.turn
    const idle = ours(MATAK, BRAVE).filter(o => o.state === 19 || o.state === 17)
    const [lead] = idle
    if (!lead || foes(MATAK).length > 1) return
    const group = near(idle, lead)
      .filter(o => apart(o, lead) < 5 * 512)
      .slice(0, 10)
    if (!take(group)) return
    for (const to of [cell(14.5, 101), cell(17.5, 101)])
      p.guard(p.at(look(wrap(to.x), wrap(to.y)), 600))
    p.drop()
    say(`${group.length} on patrol`)
  }
  const she = () => p.shaman()
  const there = (to: Place, cells = 1.8) => !!she() && apart(she()!, to) < cells * 512
  // The Firewarriors sail to the Shaman, five to a boat.
  const beach = cell(4.7, 24.8)
  const shore = cell(8.6, -12)
  // The Braves on patrol have earned enough. They sail back to the schools in the south.
  const quay = cell(20, 106)
  const bring = () => {
    if (p.turn < last.bring + 60) return
    const men = ours(MATAK, BRAVE).filter(o => ![25, 29, BLOCKED].includes(o.state))
    const boat = boats().find(
      o => island(o) === MATAK && o.state === RESTS && !aboard(o).length && p.game.object(o.id)
    )
    if (!boat || men.length < 3) return
    last.bring = p.turn
    say(`Bring ${men.map(o => o.state + '@' + spot(o)).join(' ')}`)
    const here = near(
      men.filter(o => apart(o, quay) < 4.5 * 512),
      quay
    ).slice(0, 5)
    if (here.length < Math.min(4, men.length)) {
      const [lead] = men.filter(o => apart(o, quay) > 4 * 512)
      if (lead && take(near(men, lead).slice(0, 10))) walk([20, 106])
      return
    }
    // The hill hides the shore. Look at it from the other side.
    face(1024)
    if (take(here)) board(boat)
    face(0)
    loading.add(boat.id)
    waiting = { boat, men: here, asked: p.turn }
  }
  let waiting: { boat: ReturnType<typeof boats>[number]; men: Someone[]; asked: number } | undefined
  const south = () => {
    if (!waiting) return
    const { boat, men, asked } = waiting
    if (!men.every(o => o.vehicle === boat.id || o.life < 1) && p.turn < asked + 130) return
    say('South go ' + aboard(boat).length)
    if (aboard(boat).length) depart(boat, CHUMARA)
    waiting = undefined
  }
  const ship = () => {
    const hurry = attacking || reinforcing
    const men = [...ours(CHUMARA, FIREWARRIOR), ...(hurry ? ours(CHUMARA, PREACHER) : [])].filter(
      o => apart(o, beach) < 3.5 * 512 && ![25, 29, BLOCKED].includes(o.state)
    )
    const load = (o: Thing) => aboard(o).length
    const boat = boats().find(
      o =>
        island(o) === CHUMARA && o.state === RESTS && load(o) <= (hurry ? 1 : 0) && wrap(o.y) > 22
    )
    // No boat is left on this side: call one over from home.
    const spare = boats().find(o => atBank(o) && o.state === RESTS && load(o) === 1)
    if (hurry && !boat && spare && men.length > 2 && p.turn > last.call + 150) {
      last.call = p.turn
      loading.add(spare.id)
      sail(spare, [5.5, 28.5], [4.7, 24.8])
      say('A boat for the last ones')
    }
    if (!boat || men.length < (hurry ? 3 : 5)) return
    loading.add(boat.id)
    if (take(men.slice(0, 5))) board(boat)
    run(() => men.slice(0, 5).every(o => o.vehicle || o.life < 1), p.turn + 90, CHUMARA)
    say('Sail with ' + aboard(boat).map(o => o.model))
    if (aboard(boat).length) depart(boat)
  }
  const shooters = () => ours(MATAK, FIREWARRIOR)
  if (she()) booked.add(she()!.id)
  let asked = 0
  let gathered = 0
  run(
    () => {
      ship()
      beat()
      if (p.turn > asked + 100) {
        asked = p.turn
        if (!there(shore)) call(shore)
        const late = [...shooters(), ...ours(MATAK, PREACHER)].filter(
          o => apart(o, cell(10.3, -10.5)) > 3.5 * 512 && ![25, 29].includes(o.state)
        )
        for (const o of late) booked.add(o.id)
        if (late.length) move(late, [10.3, -10.5])
      }
      // The Dakini grow with every turn. Do not wait long for the last one.
      const here = shooters().filter(o => apart(o, shore) < 5 * 512).length
      if (here < SHOOTERS - 1) gathered = p.turn
      return (
        (here >= SHOOTERS || (here === SHOOTERS - 1 && p.turn > gathered + STRAGGLER)) &&
        p.shots(LAND_BRIDGE) &&
        p.shots(SWARM) >= SWARMS &&
        there(shore)
      )
    },
    LAST,
    CHUMARA,
    MATAK
  )
  booked.clear()
  say(`Cross with ${shooters().length}`)
  p.wait(8)
  siege()
}
