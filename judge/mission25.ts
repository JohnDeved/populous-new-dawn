import { TURN_RIGHT } from '../app/controls/hands.ts'
import { LOST } from '../game/situation.ts'
import type { Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, TORNADO, SWARM, HYPNOTISE, FIRESTORM, SWAMP, CONVERT] = [
  2, 3, 4, 5, 7, 8, 11, 17,
]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [BUILDING, SCENERY, PLANS] = [2, 5, 9]
const KEY = { ctrl: 0x1d, shift: 0x2a, right: 0xcd, followers: 0xc9, buildings: 0xd2 }
const HUT = 1
const [TEMPLE, WARRIOR_HUT, FIRE_HUT] = [5, 7, 8]
const RESTS = 19
const [DYING, HOUSED, FIGHTS, MEETS] = [3, 21, 25, 29]
const [WAITS, LISTENS, STRANDED] = [17, 23, 33]
/** In the order of the panel. */
const FOLLOWERS = [BRAVE, WARRIOR, FIREWARRIOR, PREACHER]
const ARMY = [WARRIOR, FIREWARRIOR, PREACHER]
const FINISHED = 2
/** Order of people who walk to a building. */
const ENTERS = 8
const [PREACHES, REACTS] = [17, 21]
const ENEMIES = [1, 2, 3]

/** The middle of the round map on the panel, its reach in pixels and cells per pixel. */
const MAP = { x: 49.7, y: 46.2, reach: 36, across: 1.045, ahead: 1.13 }
const short = (way: number) => (way << 16) >> 16
/** Cells between two places along the longer axis. */
const far = (a: Place, b: Place) =>
  Math.max(Math.abs(short(a.x - b.x)), Math.abs(short(a.y - b.y))) / 512

/** Plain points are much faster to compare than views of the memory. */
const spots = (people: Someone[]) => people.map(one => ({ one, x: one.x, y: one.y }))

export const PLAN = {
  calm: 1300,
  train: 500,
  workers: 25,
  queue: 999,
  pupils: 1,
  build: [
    [16, WARRIOR_HUT, 121, 7, 2],
    [16, WARRIOR_HUT, 115, 108, 2],
    [16, FIRE_HUT, 125, 7, 2],
    [16, WARRIOR_HUT, 121, 108, 2],
  ] as [number, number, number, number, number][],
  rally: [121, 3] as [number, number],
  schools: [WARRIOR_HUT, FIRE_HUT, TEMPLE],
  recruit: 800,
  march: 1000,
  few: 10,
  near: 12,
  reach: 60,
  stragglers: 4,
  risen: 12,
  army: 90,
  levy: 105,
  fives: 5,
  last: 12,
  weak: 14,
  end_game: 30,
  enough: 70,
  crowded: 8,
  order: [1, 3, 2],
  crowd: 18,
  charge: [LIGHTNING],
  shots: [
    [SWAMP, 1, 25],
    [FIRESTORM, 3, 45],
    [LIGHTNING, 0.5, 9],
    [HYPNOTISE, 1.5, 10],
    [TORNADO, 1, 7],
    [SWARM, 1.5, 7],
    [BLAST, 1, 6],
  ] as [number, number, number][],
  end: 13000,
}

/** The Beginning. */
export function winTwentyFive(p: Quick, show = false): void {
  const { game } = p
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(game.globals.session_flags & LOST)
  const tribe = () => game.view('tribe', game.player.address)

  /** Jump there with clicks on the round map of the panel. */
  const look = (to: Place) => {
    for (let i = 0; i < 4; i++) {
      const { camera_x, camera_y, camera_angle } = game.player
      const x = short(to.x - camera_x) / 512
      const y = short(to.y - camera_y) / 512
      if (Math.abs(x) < 3 && Math.abs(y) < 3) break
      const angle = (camera_angle * Math.PI) / 1024
      const right = (x * Math.cos(angle) - y * Math.sin(angle)) / MAP.across
      const ahead = (x * Math.sin(angle) + y * Math.cos(angle)) / MAP.ahead
      const part = Math.min(1, MAP.reach / Math.hypot(right, ahead))
      p['pointed'] = {
        screen: { x: Math.round(MAP.x + right * part), y: Math.round(MAP.y - ahead * part) },
      }
      p.wait()
      p['mouse'](true)
      p['mouse'](false)
      p.wait()
    }
    p.go(to, 2100)
  }
  /** Him, or the ground next to him if the first look does not find him. */
  const onOrBy = (at: Thing, off: number) => {
    const [him, ground] = [p.on(at), p.at(at, off)]
    let by = false
    return () => {
      const found = by ? undefined : him()
      by = !found
      return found ?? ground()
    }
  }
  const ready = () => !tribe().cast_cooldown
  /** Turn the camera by a quarter. */
  const quarter = () => {
    const from = game.player.camera_angle
    p['key'](KEY.right, true)
    p['moves'] = TURN_RIGHT
    p.until(() => ((game.player.camera_angle - from) & 2047) > 440, 60)
    p['key'](KEY.right, false)
    p['moves'] = 0
    p.wait(2)
  }
  /** Places hidden behind a hill, and until when nobody looks there again. */
  let hidden: { at: Place; until: number }[] = []
  const inSight = (at: Place) => !hidden.some(t => far(t.at, at) < 1.5)
  /** Cast at somebody. In a crowd or behind a hill the ground next to him will do. */
  const strike = (spell: number, at: Someone) => {
    look(at)
    p.until(ready, 60)
    const place = { x: at.x, y: at.y }
    const ground = p.at(at, [FIRESTORM, CONVERT].includes(spell) ? 800 : 400)
    const him = p.on(at)
    const find =
      spell === LIGHTNING && at.state !== HOUSED
        ? him
        : spell === CONVERT
          ? ground
          : () => ground() ?? him()
    const ok = p.cast(spell, find, 3)
    if (!ok) {
      // Look from another side next time
      hidden.push({ at: place, until: p.turn + 60 })
      quarter()
    }
    return ok
  }
  /** Recruit the largest group of wild people. */
  const convert = () => {
    const wild = p.people(-1, WILD)
    let best: Someone | undefined
    let most = 1
    for (const one of wild) {
      const guards = ENEMIES.flatMap(t => p.people(t)).filter(t => far(t, one) < 7).length
      const count = wild.filter(t => far(t, one) <= 2.4).length - guards / 5
      if (count > most) [best, most] = [one, count]
    }
    if (!best) return false
    const ok = strike(CONVERT, best)
    say(`Convert ${most} at ${best.x >> 9},${best.y >> 9} ${ok}`)
    return ok
  }

  /** Shift-click or Ctrl-click the idle Braves on the Followers panel. */
  const idle = (many: 'all' | 'five') => {
    p.drop()
    p['press'](0xc9)
    p.wait(8)
    p['panel']({ x: 22, y: 265 }, many === 'all' ? 0x2a : 0x1d)
  }
  /** Those who are on the way to this school or wait there. */
  const pupils = (at: Place) =>
    p.braves().filter(t => t.order_state === ENTERS && far({ x: t.goal_x, y: t.goal_y }, at) < 3)
      .length
  /** Keep a few Braves waiting at each school. They come from the huts next to it. */
  const train = () => {
    const schools = PLAN.schools.flatMap(kind =>
      p.things(BUILDING, kind, 0).filter(t => t.state === FINISHED)
    )
    for (const to of schools) {
      if (pupils(to) > PLAN.pupils) continue
      p.drop()
      look(to)
      p.kind(BRAVE, 'five')
      if (p.braves().length > PLAN.queue) p['panel'](button(BRAVE), KEY.ctrl)
      p.until(() => p.selected().length, 12)
      const chosen = p.selected()
      if (!chosen.length || chosen.some(t => t.order_state === ENTERS)) continue
      p.order(p.on(to), 8, true)
      const rally = cell(...PLAN.rally)
      look(rally)
      p.order(p.at(rally, 900), 8)
      p.drop()
    }
  }
  /** Put up another school and give it two groups of builders. */
  const found = (kind: number, x: number, y: number, groups: number) => {
    const before = p.things(PLANS, undefined, 0).map(t => t.id)
    look(cell(x, y))
    const ok = p.build(kind, cell(x, y))
    p.until(() => p.things(PLANS, undefined, 0).length > before.length, 12)
    const plan = p.things(PLANS, undefined, 0).find(t => !before.includes(t.id))
    say(`plan ${kind} ${ok} ${plan && plan.x >> 9},${plan && plan.y >> 9}`)
    if (!plan) return
    for (let i = 0; i < groups; i++) {
      look(plan)
      idle('five')
      if (!p.selected().length) return
      const tree = near(
        p.things(SCENERY).filter(t => t.model <= 6),
        plan
      )[i]
      if (tree) {
        look(tree)
        p.order(p.on(tree), 8, true)
      }
      look(plan)
      p.order(p.at(plan, 700), 8)
      p.drop()
    }
  }
  /** Shift-click the hut on the Buildings panel. Those who are selected spread over all the huts. */
  const goHome = () => {
    p['press'](KEY.buildings)
    p.wait(6)
    p['key'](KEY.shift, true)
    p.wait()
    p['button']('click_building_button', HUT)
    p['key'](KEY.shift, false)
    p.wait(6)
    p.drop()
  }
  const soldiers = () => p.people(0).filter(t => t.model > BRAVE && t.model < SHAMAN)
  const outside = (t: Someone) => t.state !== HOUSED
  const enemies = () => ENEMIES.flatMap(t => p.people(t))
  const middle = (group: Someone[]): Someone | undefined => {
    // The one with most friends around
    let best: Someone | undefined
    let most = 0
    for (const one of group) {
      const count = group.filter(t => far(t, one) < 6).length
      if (count > most) [best, most] = [one, count]
    }
    return best
  }
  /** The button of a kind of people below the portrait. */
  const button = (kind: number) => ({ x: 24 + 16 * FOLLOWERS.indexOf(kind), y: 165 })
  /** Everybody attacks the enemy of this tribe who is nearest to the army. */
  const attack = (foe: number, kinds: number[]) => {
    const army = middle(soldiers())
    if (!army) return
    const people = p.people(foe).filter(t => outside(t) && ![DYING, STRANDED].includes(t.state))
    const person = near(people, army)[0]
    const house = near(p.things(BUILDING, undefined, foe), army)[0]
    const goal =
      person && (!house || far(person, army) < far(house, army) + 6) ? person : (house as Thing)
    if (!goal) return
    say(`attack ${goal.x >> 9},${goal.y >> 9} from ${army.x >> 9},${army.y >> 9}`)
    p.drop()
    for (const kind of kinds) p['panel'](button(kind), KEY.shift)
    look(goal)
    p.order(onOrBy(goal, 900), 5)
    p.drop()
  }
  /** Where each of the last enemies was first seen, and when. */
  const seen = new Map<number, Place & { turn: number }>()
  /** He has not moved for a while, whatever he is doing. */
  const still = (one: Someone) => {
    const last = seen.get(one.id)
    if (!last || far(last, one) > 0.3) {
      seen.set(one.id, { x: one.x, y: one.y, turn: p.turn })
      return false
    }
    return p.turn - last.turn > 30
  }
  /** Turn of the last group sent there, and how many went. */
  const sent = new Map<number, { turn: number; groups: number }>()
  /** Send idle soldiers by fives, each group to another enemy or to a house with enemies in it. */
  const advance = (tribes: number[], kinds: number[]) => {
    // Left alone they hammer on the next empty house, and Preachers preach to nobody
    const foes = enemies().filter(t => outside(t) && t.state !== DYING)
    const free = soldiers().filter(
      t =>
        kinds.includes(t.model) &&
        (!t.order_state ||
          (t.order_state === (t.model === PREACHER ? PREACHES : REACTS) &&
            !foes.some(o => far(o, t) < 3))) &&
        ![FIGHTS, MEETS, LISTENS].includes(t.state)
    )
    const people = tribes
      .flatMap(t => p.people(t))
      .filter(t => outside(t) && ![DYING, STRANDED].includes(t.state))
      .map(at => ({ at: at as Thing, extra: 0 }))
    const houses = tribes
      .flatMap(t => p.things(BUILDING, undefined, t))
      .filter(t => game.view('building', t.address).inside > 0)
      .map(at => ({ at: at as Thing, extra: 2 }))
    const places = free.map(one => ({ one, x: one.x, y: one.y }))
    let best: { at: Thing; by: Someone; way: number } | undefined
    let least = Infinity
    for (const { at, extra } of [...people, ...houses]) {
      const to = { x: at.x, y: at.y }
      const last = sent.get(at.id)
      const busy = last && p.turn - last.turn < 150 ? 12 * last.groups : 0
      for (const { one, x, y } of places) {
        const way = far(to, { x, y })
        const cost = way + extra + busy + (one.model === PREACHER ? 6 : 0)
        if (cost < least) [least, best] = [cost, { at, by: one, way }]
      }
    }
    if (!best || best.way > PLAN.reach) return false
    const { at, by, way } = best
    const { model } = by
    const last = sent.get(at.id)
    const fresh = last && p.turn - last.turn < 150
    sent.set(at.id, { turn: p.turn, groups: fresh ? last.groups + 1 : 1 })
    p.drop()
    look(by)
    const alike = free.filter(t => t.model === model && far(t, by) < 7).length
    p.kind(model, alike > 2 ? 'five' : 'one')
    if (!p.until(() => p.selected().length, 8)) return false
    look(at)
    p.order(onOrBy(at, 900), 3)
    say(
      `${free.length} free, ${p.selected().length} go ${Math.round(way)} to ${at.x >> 9},${at.y >> 9}`
    )
    p.drop()
    return true
  }

  let calm = true
  /** Spend a shot on the thickest group of enemies anywhere. Each spell has a reach and a least number. */
  const barrage = (spells: [number, number, number][]) => {
    if (p.turn >= PLAN.calm) calm = false
    hidden = hidden.filter(t => t.until > p.turn)
    if (!calm) {
      // A Preacher can hold five Warriors for minutes, and a Shaman kills them
      const mine = soldiers()
      const caught = mine.filter(t => t.state === LISTENS)
      const preacher = enemies().find(
        t => t.model === PREACHER && outside(t) && caught.filter(o => far(o, t) < 2.5).length > 1
      )
      const her = ENEMIES.flatMap(t => p.people(t, SHAMAN)).find(
        t => t.state === RESTS && mine.filter(o => far(o, t) < 9).length > 3
      )
      // Nobody can walk to those without a route. The last of a tribe hide in their huts
      const few = ENEMIES.map(t => p.people(t))
        .filter(t => t.length <= PLAN.last)
        .flat()
        .filter(t => (still(t) || [RESTS, HOUSED, WAITS].includes(t.state)) && inSight(t))
      const crowd = (at: Place) => few.filter(t => far(t, at) < 0.5).length
      const last = few.toSorted((x, y) => crowd(y) - crowd(x))[0]
      const stranded = enemies().find(t => t.state === STRANDED)
      const [spell, victim] = (
        [
          [LIGHTNING, last],
          [LIGHTNING, stranded],
          [BLAST, preacher],
          [LIGHTNING, p.shots(LIGHTNING) > 1 ? (preacher ?? her) : undefined],
        ] as [number, Someone | undefined][]
      ).find(([which, whom]) => whom && p.shots(which) && inSight(whom)) ?? [0, undefined]
      if (victim && p.shots(spell)) {
        const ok = strike(spell, victim)
        say(`spell ${spell} on model ${victim.model} at ${victim.x >> 9},${victim.y >> 9} ${ok}`)
        if (ok) return true
      }
    }
    if (!spells.some(([spell]) => p.shots(spell))) return false
    const foes = spots(enemies().filter(t => outside(t) && t.state !== DYING && inSight(t)))
    const ours = spots(p.people(0).filter(outside))
    const weak = ENEMIES.map(t => p.people(t)).filter(t => t.length <= PLAN.weak)
    if (!calm && p.shots(FIRESTORM)) {
      const rest = spots(weak.flat().filter(inSight))
      const [best] = rest
        .map(({ one }) => ({ one, near: rest.filter(t => far(t, one) <= 3).length }))
        .filter(t => t.near >= 3 && !ours.some(o => far(o, t.one) <= 4))
        .toSorted((x, y) => y.near - x.near)
      if (best) {
        const ok = strike(FIRESTORM, best.one)
        say(`Firestorm on the last ${best.near} at ${best.one.x >> 9},${best.one.y >> 9} ${ok}`)
        if (ok) return true
      }
    }
    for (const [spell, reach, least] of spells) {
      // Smaller shots would scatter the crowd that the two Firestorms wait for
      if (spell !== FIRESTORM && spell !== SWAMP && calm) continue
      if (!p.shots(spell)) continue
      let best: (typeof foes)[number] | undefined
      let most = (spell === FIRESTORM && !calm ? PLAN.crowd : least) - 0.1
      for (const one of foes) {
        const count = foes.filter(t => far(t, one) <= reach).length
        if (count <= most) continue
        const worth = count - ours.filter(t => far(t, one) <= reach).length
        if (worth > most) [best, most] = [one, worth]
      }
      if (!best) continue
      const ok = strike(spell, best.one)
      if (spell === FIRESTORM && p.shots(spell) === 0) calm = false
      say(`spell ${spell} on ${most} at ${best.x >> 9},${best.y >> 9} ${ok}`)
      return true
    }
    return false
  }

  if (!p.until(() => p.turn >= 16 && p.free)) return
  for (let spell = 2; spell < 20; spell++) if (spell !== CONVERT) p.charge(spell, false)
  const plans = [...PLAN.build]
  for (const t of ENEMIES) {
    const her = p.people(t, SHAMAN)[0]
    if (her) strike(LIGHTNING, her)
  }
  say('Lightning on the three Shamans')
  while (plans.length && p.turn >= plans[0]![0]) {
    const [, kind, x, y, groups] = plans.shift()!
    found(kind, x, y, groups)
  }
  const { recruit, march } = PLAN
  let nextOrders = 0
  let nextShot = 0
  let nextRecruit = 0
  let charging = false
  let nextAttack = march
  let nextMarch = 0
  let nextLevy = 0
  const beaten = new Set<number>()
  while (playing() && p.turn < PLAN.end) {
    if (
      p.shots(CONVERT) &&
      ready() &&
      (p.turn < recruit || p.turn >= nextRecruit) &&
      p.people(0).length < 110
    ) {
      nextRecruit = p.turn + 20
      if (convert()) continue
    }
    if (plans.length && p.turn >= plans[0]![0]) {
      const [, kind, x, y, groups] = plans.shift()!
      found(kind, x, y, groups)
      continue
    }
    if (!charging && (enemies().length <= PLAN.end_game || soldiers().length >= PLAN.enough)) {
      charging = true
      for (const spell of PLAN.charge) p.charge(spell, true)
    }
    if (p.turn >= nextOrders) {
      nextOrders = p.turn + 60
      if (p.turn >= nextLevy - 700 && p.turn < nextLevy && nextLevy) {
        // The Braves at the front must not walk home
      } else if (p.braves().some(t => !t.order_state && t.state !== HOUSED)) {
        idle('all')
        if (p.selected().length && !p.selected().some(t => t.order_state)) goHome()
      }
      if (p.turn >= PLAN.train && p.braves().length > PLAN.workers && soldiers().length < PLAN.army)
        train()
      continue
    }
    if (p.turn >= nextLevy && p.people(0).length >= PLAN.levy && p.braves().length > 45) {
      const foe = PLAN.order.find(t => p.people(t).length > PLAN.few)
      const goal = foe && middle(p.people(foe).filter(outside))
      const body = middle(soldiers())
      if (goal && body) {
        nextLevy = p.turn + 800
        // Births stop at the housing limit, so the people of five huts are free to fight
        p.drop()
        look(cell(119, 121))
        for (let i = 0; i < PLAN.fives; i++) p['panel'](button(BRAVE), KEY.ctrl)
        say(`${p.selected().length} Braves follow to ${goal.x >> 9},${goal.y >> 9}`)
        look(body)
        p.order(p.at(body, 900), 6, true)
        look(goal)
        p.order(onOrBy(goal, 900), 6)
        p.drop()
        continue
      }
    }
    if (p.turn >= march) {
      if (p.turn >= nextAttack) {
        // One tribe after the other. The Firewarriors stay for the last of a beaten tribe
        for (const t of ENEMIES) {
          const count = p.people(t).length
          if (count <= PLAN.stragglers) beaten.add(t)
          else if (count > PLAN.risen) beaten.delete(t)
        }
        const left = PLAN.order.filter(t => p.people(t).length)
        const foe = left.find(t => !beaten.has(t))
        const rest = left.filter(t => beaten.has(t))
        const main = rest.length && foe ? [WARRIOR, PREACHER] : ARMY
        nextAttack = p.turn + 5
        // Together on the march and against a crowd, in fives against a few
        const body = middle(soldiers())
        const people = foe ? p.people(foe).filter(outside) : []
        const front = body && near(people, body)[0]
        const crowd = front ? people.filter(t => far(t, front) < 8).length : 0
        const mass = front && (far(front, body) > PLAN.near || crowd > PLAN.crowded)
        if (foe && mass && p.people(foe).length > PLAN.few) {
          if (p.turn >= nextMarch) {
            nextMarch = p.turn + 60
            attack(foe, main)
            continue
          }
        } else if (foe && advance([foe], main)) continue
        if (rest.length && advance(rest, foe ? [FIREWARRIOR] : ARMY)) continue
      }
    }
    if (p.turn >= nextShot && ready()) {
      nextShot = p.turn + 6
      if (barrage(PLAN.shots)) continue
    }
    p.wait(4)
  }
}
