import type { Records } from '../game/names.ts'
import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, CONVERT] = [2, 17]
const [WILD, BRAVE, WARRIOR, PREACHER, SHAMAN] = [1, 2, 3, 4, 7]
const [BUILDING, VEHICLE, SCENERY, PLAN] = [2, 4, 5, 9]
const [CAMP, BOAT_HOUSE] = [7, 13]
const [SWIMS, DYING, HOUSED, LISTENS, FIGHTS, MEETS, STRUCK] = [2, 3, 21, 23, 25, 29, 44]
const [ENTERS, AREA, DEFENDS] = [8, 19, 21]
const INVISIBLE = 0x1000
/** Scan codes. */
const [ONE, SHIFT, Z] = [0x02, 0x2a, 0x2c]
const [MOORED, FINISHED] = [1, 2]

/** A corner of the control panel. A pointer on a boat opens its panel, which touches the rules. */
const CORNER = { screen: { x: 60, y: 470 } }

type Target = Records['object'] | Someone

/** How many people for each job, when, and where. */
const T = {
  camp: 5,
  dock: 6,
  first: 3,
  second: 4,
  third: 4,
  more: 3,
  herd: 2,
  late: 12,
  empty: 8,
  few: 4,
  shots: 1,
  pause: 0,
  campX: 38,
  campY: 31,
  camp2: 5,
  queue: 2,
  shift: 5,
  crew: 4,
  boats: 2,
  tilt: 12,
  pals: 3,
  until: 1500,
  foot: 1700,
  walk: 3,
  her: 0,
  roam: 250,
  range: 45,
  price: 12,
  south: 76,
  march: 850,
  leash: 0,
  orders: 4,
  secondX: 28,
  secondY: 36,
  dockX: 36,
  dockY: 39,
}

const HEAD = cell(30, 84)
const short = (way: number) => (way << 16) >> 16
const c = (o: Place) => (o.x / 512).toFixed(0) + ',' + (o.y / 512).toFixed(0)
/** The Chumara have an island of their own. Everybody else can walk to each other. */
const isle = (o: Place) => o.x > 60 * 512 && o.x < 117 * 512 && o.y > 6 * 512 && o.y < 61 * 512

/** Inferno. Warriors sail to each village before the enemies have anybody but Braves. */
export function winTwentyThree(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  let casting = 0
  const dry = (at: Place) => {
    const { rules, state } = p.game
    return rules.bytes[state.cells + 16 * ((at.y >> 9) * 128 + (at.x >> 9)) + 0xa]! > 0
  }
  const walk = (to: Place, more = false) => {
    p.go(to, 1300)
    p.order(p.at(to, 450), 8, more)
  }
  const plans = () => p.things(PLAN, undefined, 0)
  const place = (model: number, by: Place) => {
    const before = new Set(plans().map(o => o.id))
    if (!p.build(model, by)) return
    const site = () => plans().find(o => !before.has(o.id))
    p.until(site, 15)
    return site()
  }
  const ready = (model: number) => p.things(BUILDING, model, 0).filter(o => o.state === FINISHED)
  const wood = (by: Place) => {
    p.go(by, 1300)
    const [tree] = near(
      p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
      by
    )
    if (tree) p.order(p.on(tree), 8, true)
  }
  const supply = (site: Thing | undefined, grove: Place) => {
    if (!site || !p.selected().length) return
    wood(grove)
    p.go(site, 1300)
    p.order(p.at(site, 480), 8)
    p.drop()
  }
  const front = (o: Place) =>
    isle(o) ? 2 : o.x > 46 * 512 && o.x < 90 * 512 && o.y > 60 * 512 && o.y < 108 * 512 ? 3 : 1
  /** Z, X, C and V bring the camera back to a place. With Shift they keep it. */
  const views = new Map<number, Place>()
  const jump = (n: number, to: Place) => {
    const { player } = p.game
    const here = () => ({ x: player.camera_x & 0xffff, y: player.camera_y & 0xffff })
    if (apart(here(), to) < 12 * 512) return
    const kept = views.get(n)
    if (!kept || apart(kept, to) > 14 * 512) {
      p.go(to, 1300)
      p['press'](Z + n, SHIFT)
      views.set(n, here())
      return
    }
    p['press'](Z + n)
    p.until(() => apart(here(), kept) < 600, 40)
  }
  /** The five by five cells with the most wild people. A long walk counts against them. */
  const cluster = (reach: number, price: number) => {
    const she = p.shaman()
    if (!she) return
    // Everybody counts for each of the 25 cells from which the spell would find him.
    const found = new Map<number, number>()
    for (const one of p.people(-1, WILD)) {
      if (apart(one, she) > (reach + 2) * 512 || isle(one) !== isle(she)) continue
      for (let i = 0; i < 25; i++) {
        const x = ((one.x >> 9) + (i % 5) - 2) & 127
        const y = ((one.y >> 9) + Math.floor(i / 5) - 2) & 127
        found.set(y * 128 + x, (found.get(y * 128 + x) ?? 0) + 1)
      }
    }
    let best: { to: Place; many: number; far: number; worth: number } | undefined
    for (const [at, many] of found) {
      const to = cell((at & 127) + 0.5, (at >> 7) + 0.5)
      const far = apart(to, she) / 512
      if (far > reach || !dry(to)) continue
      const worth = many - far * price
      if (!best || worth > best.worth) best = { to, many, far, worth }
    }
    return best
  }
  const recruit = () => {
    const she = p.shaman()
    if (!she || she.vehicle || !p.shots(CONVERT) || p.turn < casting || p.turn > T.until)
      return false
    const home = atHome(she)
    const least = p.turn < 400 || p.shots(CONVERT) > 2 ? 2 : T.herd
    const best = cluster(13, 1 / 40)
    if (!best || best.many < least) return false
    const { to } = best
    jump(home ? 0 : front(she), to)
    p.go(to, 1300)
    const cast = p.cast(CONVERT, p.at(to, 360), 8)
    say(`Convert ${best.many} at ${c(to)} ${cast}`)
    casting = p.turn + 25
    p.drop()
    return cast
  }

  /** Select him, alone or as one more. A hill or a wall can hide him, so do not wait for long. */
  const grab = (one: Thing, more = false) => {
    if (!p.visible(one) || !p.on(one)()) return false
    if (more) p.add(one)
    else
      for (let i = 0; i < 3 && !p.isSelected(one); i++) {
        if (!p.click(p.on(one), 5)) return false
        p.until(() => p.isSelected(one), 8)
      }
    return p.isSelected(one)
  }
  /** From the north coast to the hills in the south. */
  const atHome = (o: Place) =>
    o.x > 12 * 512 && o.x < 44 * 512 && o.y > 22 * 512 && o.y < T.south * 512
  const idle = () =>
    p.braves().filter(o => !o.order_state && o.state !== HOUSED && !o.vehicle && atHome(o))
  const boats = () => p.things(VEHICLE, undefined, 0)
  const aboard = (boat: Thing) => p.people(0).filter(o => o.vehicle === boat.id)
  const fighters = () => [WARRIOR, PREACHER].flatMap(kind => p.people(0, kind))
  let told = 0
  const status = () => {
    if (!show || p.turn < told + 150) return
    told = p.turn
    const she = p.shaman()
    say(
      `idle ${idle().length} she ${she && c(she)} plans ${plans().map(o => o.model + '/' + o.state)} boats ${boats().map(o => c(o) + ':' + aboard(o).length)} w ${p
        .people(0, WARRIOR)
        .map(o => c(o) + (o.order_state ? 'o' + o.order_state : ''))
        .join(' ')} p ${p.people(0, PREACHER).map(o => c(o) + 's' + o.state)}`
    )
  }

  const exposed = (o: Someone) =>
    o.class === 1 &&
    o.tribe > 0 &&
    ![SWIMS, DYING, HOUSED, LISTENS, STRUCK].includes(o.state) &&
    !(o.flags4 & INVISIBLE)
  const goals = new Map<number, Target>()
  const seen = new Map<number, number>()
  const asked = new Map<number, number>()
  const alive = (o: Target, tribe: number) =>
    o.tribe === tribe &&
    (o.class === BUILDING ? o.state > 0 : o.class === 1 && exposed(o as Someone))
  const beach = cell(32.5, 42.5)
  const landed = (o: Someone) => !o.vehicle && !atHome(o)
  /** Give the fighters without work at one front the nearest enemies, or a building. */
  const hunt = () => {
    const troop = [...fighters(), ...p.braves()].filter(landed)
    const foes = [1, 2, 3].flatMap(tribe => p.people(tribe)).filter(exposed)
    const inside = [1, 2, 3].flatMap(tribe => p.people(tribe)).filter(o => o.state === HOUSED)
    const homes = p
      .things(BUILDING)
      .filter(o => o.tribe > 0 && o.state > 0 && p.people(o.tribe).length)
      .map(o => ({ o, full: inside.some(m => m.tribe === o.tribe && apart(m, o) < 800) }))
    const taken = new Map<number, number>()
    for (const one of troop) {
      const goal = one.order_state && goals.get(one.id)
      if (goal) taken.set(goal.id, (taken.get(goal.id) ?? 0) + 1)
    }
    const choose = (man: Someone): Target | undefined => {
      if ([FIGHTS, MEETS, SWIMS, DYING, HOUSED].includes(man.state)) return
      if (p.turn < (asked.get(man.id) ?? 0)) return
      const here = foes.filter(o => isle(o) === isle(man))
      const few = here.filter(o => front(o) === front(man)).length < T.few
      const [foe] = near(
        here.filter(
          o =>
            (taken.get(o.id) ?? 0) < (man.model === BRAVE || o.model === SHAMAN ? 3 : few ? 2 : 1)
        ),
        man
      )
      // A man at a building leaves it for a person nearby.
      const razes = man.order_state === AREA || man.order_state === DEFENDS
      if (man.order_state && !(razes && foe && apart(foe, man) < T.leash * 512)) return
      // Somebody sits in it, so it comes first.
      const way = (h: (typeof homes)[number]) => apart(h.o, man) + (h.full ? 0 : T.empty * 512)
      const [home] = homes.filter(h => isle(h.o) === isle(man)).toSorted((a, b) => way(a) - way(b))
      const goal =
        foe && (few || !home || apart(foe, man) < way(home) + T.late * 512) ? foe : home?.o
      return goal?.class === BUILDING && apart(goal, man) > 20 * 512 ? undefined : goal
    }
    /** Too far for the camera to go back and forth. Send everybody from here together. */
    const march = (man: Someone, goal: Target) => {
      const party = near(
        troop.filter(o => {
          const to = apart(o, man) < 8 * 512 && choose(o)
          return to && apart(to, o) > 20 * 512
        }),
        man
      ).slice(0, 8)
      p.go(man, 1500)
      p.drop()
      for (const one of party) grab(one, p.selected().length > 0)
      const many = p.selected()
      if (!many.length) return false
      const to = { x: goal.x, y: goal.y }
      jump(front(to), to)
      p.go(to, 1300)
      p.order(p.at(to, 500), 8)
      for (const one of many) asked.set(one.id, p.turn + 90)
      say(`${many.length} march from ${c(man)} to ${c(to)}`)
      p.drop()
      return true
    }
    const free = troop.filter(o => {
      const to = choose(o)
      // A lone Brave stays where he is. The camera is too slow to lead him.
      return to && (o.model !== BRAVE || apart(to, o) < 16 * 512)
    })
    // Look after the fronts in turn.
    const [group] = [1, 2, 3]
      .toSorted((a, b) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0))
      .map(n => free.filter(o => front(o) === n))
      .filter(o => o.length)
    if (!group?.[0]) return false
    seen.set(front(group[0]), p.turn)
    jump(front(group[0]), group[0])
    let last: Place = group[0]
    let given = 0
    const left = new Set(group)
    while (left.size && given < T.orders) {
      const [man] = near([...left], last)
      if (!man) break
      left.delete(man)
      last = man
      const goal = man.class === 1 && choose(man)
      if (!goal) continue
      if (apart(goal, man) > 20 * 512) {
        if (given) continue
        return march(man, goal)
      }
      const { tribe } = goal
      p.go(man, 1700)
      if (!grab(man)) {
        asked.set(man.id, p.turn + 40)
        continue
      }
      p.go(goal, 1700)
      p.order(() => (alive(goal, tribe) && p.visible(goal) ? p.on(goal)() : undefined), 6)
      taken.set(goal.id, (taken.get(goal.id) ?? 0) + 1)
      goals.set(man.id, goal)
      asked.set(man.id, p.turn + 45)
      given++
    }
    say(`${given} orders at front ${front(last)} to ${group.length}`)
    return given > 0
  }

  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  recruit()
  const camp = place(CAMP, cell(T.campX, T.campY))
  if (!camp) return
  p.kind(BRAVE)
  const team = new Map(p.selected().map(o => [o.id, camp.id]))
  supply(camp, cell(38.5, 31.5))
  const dock = place(BOAT_HOUSE, cell(T.dockX, T.dockY))
  if (!dock) return
  say(`Camp ${c(camp)} dock ${c(dock)}`)
  const timber = [cell(37.5, 36.5), cell(29.5, 36.5), cell(36.5, 28.5), cell(38.5, 27.5)]
  const sites: [Thing, Place, number][] = [
    [camp, cell(36.5, 28.5), T.camp],
    [dock, cell(29.5, 36.5), T.dock],
  ]
  if (T.camp2) {
    const second = place(CAMP, cell(T.secondX, T.secondY))
    if (second) sites.push([second, second, T.camp2])
    if (second) say(`Second camp ${c(second)}`)
  }
  const used = new Set<number>()
  let load = 0
  let hired = 0
  /** Select the nearest Braves who do not train or sail yet. */
  const take = (many: number, by: Thing, off = 600, queued = false) => {
    p.go(by, 1100)
    const crowd = near(
      p.braves().filter(o => {
        const site = team.get(o.id)
        return (
          !o.vehicle &&
          atHome(o) &&
          (o.order_state !== ENTERS || (queued && o.substate < 8)) &&
          o.state !== HOUSED &&
          !(site && opened.has(site) && off > 1000)
        )
      }),
      by
    )
    p.drop()
    let n = 0
    for (const one of crowd) {
      if (n >= many) break
      if (grab(one, n > 0)) n++
    }
    return p.selected().length
  }
  /** Select up to five Braves without work at home. */
  const gather = () => {
    p.drop()
    const crowd = idle()
    const [first] = crowd
    if (!first) return
    jump(0, first)
    for (const one of near(crowd, first).slice(0, 5)) {
      if (apart(one, first) > 9 * 512) break
      if (!p.visible(one)) p.go(one, 1500)
      grab(one, p.selected().length > 0)
    }
  }
  /** Fetch wood and work in the Boat House. */
  const staff = (yard: Thing) => {
    if (!p.selected().length) return
    say(`${p.selected().length} to the dock`)
    for (const one of p.selected()) team.set(one.id, yard.id)
    wood(timber[load++ % timber.length]!)
    p.go(yard, 1300)
    p.order(p.on(yard), 10)
    p.drop()
  }
  const unfinished = (site: Thing) =>
    plans().some(o => o.id === site.id) &&
    !p.things(BUILDING, undefined, 0).some(o => o.state === FINISHED && apart(o, site) < 700)
  const opened = new Set<number>()
  const enlist = (hut: Thing) => {
    if (!p.selected().length) return false
    say(`Train ${p.selected().length} at ${c(hut)}`)
    p.go(hut, 1300)
    p.order(p.on(hut), 8, true)
    walk(beach)
    p.drop()
    return true
  }
  const work = () => {
    // The builders would tidy up for a hundred turns. Call them as soon as a building opens.
    const fresh = [...ready(CAMP), ...ready(BOAT_HOUSE)].find(o => !opened.has(o.id))
    if (fresh) {
      opened.add(fresh.id)
      const isDock = fresh.model === BOAT_HOUSE
      if (isDock) {
        take(T.crew, fresh)
        staff(fresh)
        return true
      }
      const next = sites.find(([site]) => unfinished(site))
      if (next) {
        const [site, grove] = next
        const many = take(T.shift, fresh, 1800)
        for (const one of p.selected()) team.set(one.id, site.id)
        say(`${many} move on to ${c(site)}`)
        supply(site, grove)
      }
      take(T.queue, fresh)
      return enlist(fresh)
    }
    const [yard] = ready(BOAT_HOUSE)
    if (yard && boats().filter(o => !used.has(o.id)).length < T.boats && p.turn > hired + 60) {
      const busy = p.braves().filter(o => o.order_state && team.get(o.id) === yard.id).length
      if (busy < 2) {
        hired = p.turn
        take(T.crew - busy, yard, 600, true)
        staff(yard)
        return true
      }
    }
    const rest = idle()
    if (!rest.length) return false
    for (const [site, grove, most] of sites) {
      if (!unfinished(site)) continue
      const busy = p.braves().filter(o => o.order_state && team.get(o.id) === site.id).length
      if (busy >= most) continue
      gather()
      const crowd = p.selected()
      if (!crowd.length) return false
      for (const one of crowd) team.set(one.id, site.id)
      say(`${crowd.length} join ${busy} at ${c(site)}`)
      supply(site, grove)
      return true
    }
    const queue = (o: Thing) =>
      p.braves().filter(b => b.order_state === ENTERS && apart(b, o) < 5 * 512).length
    const [hut] = ready(CAMP).toSorted((a, b) => queue(a) - queue(b))
    if (!hut) return false
    if (queue(hut) >= 5) return false
    gather()
    return enlist(hut)
  }
  const berths = new Map<number, Place>()
  let pier = 0
  /** The workshop leaves its boats out at sea. Bring each driver to his own piece of the coast. */
  const moor = () => {
    const boat = boats().find(
      o => !used.has(o.id) && !berths.has(o.id) && o.state === MOORED && apart(o, beach) < 9 * 512
    )
    if (!boat) return false
    const berth = cell(33, 43.5 + 1.5 * (pier++ % 3))
    berths.set(boat.id, berth)
    p.drop()
    p.go(boat, 1000)
    const [driver] = aboard(boat)
    const n = driver && grab(driver) ? p.selected().length : 0
    p.go(berth, 1000)
    p.order(p.at(berth, 250), 8)
    p.drop()
    say(`Moor ${n} at ${c(berth)}`)
    return true
  }
  let trip = 0
  const fronts = [
    { tribe: 1, legs: [cell(43, 20), cell(31, 3)] },
    { tribe: 2, legs: [cell(88, 40)] },
    { tribe: 3, legs: [cell(52.5, 58), cell(66, 84)] },
  ]
  const voyages: {
    group: number
    boat: Thing
    tribe: number
    party: number[]
    to: Place[]
    by: number
  }[] = []
  const embark = (boat: Thing, party: Thing[], goal: (typeof fronts)[number], wait: number) => {
    p.go(boat, 1000)
    p.order(p.on(boat), 20)
    // Keep the crew as a group, so that nobody has to click on the boat again.
    p['pointed'] = CORNER
    const group = 1 + (voyage++ % 6)
    p['press'](ONE + group - 1, SHIFT)
    p.wait(4)
    voyages.push({
      group,
      boat,
      tribe: goal.tribe,
      party: party.map(o => o.id),
      to: [...goal.legs],
      by: p.turn + wait,
    })
    p.drop()
  }
  let voyage = 0
  /** Give each full boat its next leg. Shift takes the crew ashore on the last one. */
  const leave = () => {
    for (const trek of voyages) {
      const { boat, to, party } = trek
      const crew = aboard(boat).filter(o => party.includes(o.id))
      if (p.turn < trek.by) {
        if (crew.length < party.length) continue
        trek.by = 0
      }
      if (!crew.length) {
        voyages.splice(voyages.indexOf(trek), 1)
        // Nobody got in. Bring the boat closer and try again.
        if (aboard(boat).length && apart(boat, beach) < 9 * 512) {
          berths.delete(boat.id)
          used.delete(boat.id)
        }
        return false
      }
      if (crew.some(o => o.order_state)) continue
      p.group(trek.group, crew[0]!)
      if (!p.isSelected(crew[0]!)) continue
      const leg = to.length > 1 ? to.shift()! : to[0]!
      p.go(leg, 1300)
      if (to.length > 1 || leg !== to[0]) p.order(p.at(leg, 450), 8)
      else p.insist(p.at(leg, 450), 8)
      say(`${crew.length} of ${p.selected().length} sail to ${c(leg)}`)
      p.drop()
      return true
    }
    return false
  }
  const need = (tribe: number) =>
    p.people(tribe).length +
    (tribe === 2 ? T.tilt : 0) -
    5 *
      (fighters().filter(o => landed(o) && front(o) === tribe).length +
        voyages.filter(o => o.tribe === tribe).reduce((n, o) => n + o.party.length, 0))
  /** Without a boat they walk to the Matak or the Dakini. */
  const onFoot = () => {
    const troop = near(
      fighters().filter(o => !o.vehicle && !o.order_state && apart(o, beach) < 8 * 512),
      beach
    )
    if (p.turn < T.foot || troop.length < T.walk) return false
    // Some Dakini pray for Firestorm at the head on the way south.
    const praying = [1, 2, 3].flatMap(n => p.people(n)).filter(o => apart(o, HEAD) < 6 * 512)
    const tribe = praying.length ? 0 : need(3) >= need(1) ? 3 : 1
    if (tribe && !p.people(tribe).length) return false
    jump(0, beach)
    p.go(beach, 1000)
    p.drop()
    for (const one of troop.slice(0, 6)) grab(one, p.selected().length > 0)
    const many = p.selected().length
    if (!many) return false
    walk(tribe === 3 ? cell(66, 84) : tribe ? cell(30, 122) : cell(27.5, 81))
    say(`${many} walk to tribe ${tribe}`)
    p.drop()
    return true
  }
  const sail = () => {
    const [boat] = near(
      boats().filter(o => berths.has(o.id) && !used.has(o.id) && o.state === MOORED),
      beach
    )
    if (!boat) return onFoot()
    const troop = near(
      fighters().filter(
        o => !o.vehicle && !o.order_state && o.state !== HOUSED && apart(o, beach) < 8 * 512
      ),
      boat
    )
    const least = [T.first, T.second, T.third][trip] ?? T.more
    const seats = 5 - aboard(boat).length
    const she = p.shaman()
    const leads = !trip && T.her && she && apart(she, beach) < 9 * 512
    if (leads ? p.shots(CONVERT) < T.shots : troop.length < least) return false
    const party = leads ? [...troop.slice(0, seats - 1), she] : troop.slice(0, seats)
    const [goal] = trip ? fronts.toSorted((a, b) => need(b.tribe) - need(a.tribe)) : fronts
    if (!goal) return false
    trip++
    p.go(beach, 1000)
    p.drop()
    for (const one of party) grab(one, p.selected().length > 0)
    if (!p.selected().length) return false
    embark(boat, party, goal, 130)
    used.add(boat.id)
    say(`${party.length} board for tribe ${goal.tribe}`)
    return true
  }
  /** Whoever has beaten all enemies on his side of the sea takes the nearest boat across. */
  const cross = () => {
    const foes = [1, 2, 3].flatMap(tribe => p.people(tribe))
    const spare = fighters().filter(
      o =>
        landed(o) &&
        !o.order_state &&
        ![FIGHTS, MEETS, SWIMS, DYING].includes(o.state) &&
        !foes.some(foe => isle(foe) === isle(o))
    )
    if (!spare.length || !foes.length || p.turn < called) return false
    called = p.turn + 60
    const craft = boats().filter(
      o => o.state === MOORED && !atHome(o) && !voyages.some(v => v.boat.id === o.id)
    )
    const [pair] = craft
      .flatMap(boat => spare.map(man => ({ boat, man, far: apart(boat, man) })))
      .filter(
        o =>
          isle(o.boat) === isle(o.man) &&
          spare.filter(m => apart(m, o.man) < 12 * 512).length >= Math.min(T.pals, spare.length)
      )
      .toSorted((a, b) => a.far - b.far)
    if (!pair) return false
    const { boat, man } = pair
    const party = near(spare, man)
      .filter(o => apart(o, man) < 12 * 512)
      .slice(0, 5 - aboard(boat).length)
    const goal = fronts.toSorted((a, b) => need(b.tribe) - need(a.tribe))[0]!
    jump(front(man), man)
    p.go(man, 1300)
    p.drop()
    for (const one of party) grab(one, p.selected().length > 0)
    const chosen = p.selected()
    if (!chosen.length) return false
    embark(boat, chosen, goal, 200 + pair.far / 40)
    return true
  }
  let called = 0
  let marched = 0
  const lead = () => {
    const she = p.shaman()
    if (!she || she.vehicle || she.order_state || p.turn < marched) return false
    if (T.her && atHome(she)) {
      if (trip || p.turn < T.march || apart(she, beach) < 6 * 512) return false
      p.drop()
      p.her()
      walk(beach)
    } else {
      // Go where the most wild people are. Convert reaches twelve cells ahead of her.
      if (p.turn < T.roam || p.turn > T.until) return false
      const best = cluster(T.range, 1 / T.price)
      if (!best || best.far < 11) return false
      const part = Math.max(0.3, 1 - 9 / best.far)
      const to = {
        x: (she.x + short(best.to.x - she.x) * part) & 0xffff,
        y: (she.y + short(best.to.y - she.y) * part) & 0xffff,
      }
      if (!dry(to)) return false
      p.drop()
      p.her()
      jump(atHome(she) ? 0 : front(she), she)
      walk(to)
      say(`She walks to ${c(to)} for ${best.many}`)
    }
    p.drop()
    marched = p.turn + 60
    return true
  }
  while (playing() && p.turn < 9000) {
    status()
    const ashore = p.shaman() && !atHome(p.shaman()!) && p.shots(CONVERT) < 2
    if (ready(CAMP).length && p.turn >= T.pause)
      p.charge(CONVERT, p.turn < T.until && (!!ashore || p.shots(CONVERT) < T.shots))
    // Every second turn of the hands goes to the fighters.
    const busy = recruit() || moor() || leave() || sail() || work() || lead() || cross()
    if (!hunt() && !busy) p.wait(12)
  }
}
