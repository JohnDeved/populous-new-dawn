import { LOST } from '../../bridge/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [SWARM, LAND_BRIDGE, CONVERT, SHIELD, TELEPORT] = [5, 12, 17, 19, 21]
const SPELLS = [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 17, 19]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [BUILDING, SCENERY, PLAN] = [2, 5, 9]
const [TEMPLE, FIRE_HUT, HEAD] = [5, 8, 9]
const FINISHED = 2
const [SWIMS, DYING, HOUSED, LISTENS, AFLOAT, STRUCK] = [2, 3, 21, 23, 30, 44]
/** Orders of a patrol: walk to a post, stand there. */
const GUARDS = [11, 25]
const [SETTLES, TRAINS] = [18, 8]
const [INVISIBLE, SHIELDED] = [0x1000, 0x8000]
type Point = [number, number]
/** So many of each kind. */
const [FIRES, PRIESTS] = [11, 11]
/** Training starts when the Land Bridge is paid for. */
const DRAFT = 1650
/** The army goes up to the edge of the hill, and down into the village. */
const [WAKE, STORM] = [2750, 3400]
/** With so few enemies left the army splits up. */
const FEW = 16
/** Firewarriors go in so many groups. */
const PARTS = 5
/** This group looks after the north-west. */
const WATCH = 5
/** From this turn on the Warriors go for the hut of the Dakini Shaman. */
const HERS = 4900
/** With so few left the Preachers let their listeners go. */
const LAST = 7
const LATEST = 9000

/** Wild people whom one Convert here would reach. */
const wildSize = (one: Someone, wild: Someone[]) =>
  wild.filter(
    t =>
      Math.abs((((t.x >> 9) - (one.x >> 9) + 192) & 127) - 64) <= 2 &&
      Math.abs((t.y >> 9) - (one.y >> 9)) <= 2
  ).length
/** Cells from one coordinate to the other, the short way round the world. */
const delta = (from: number, to: number) => (((to - from + 0x8000) & 0xffff) - 0x8000) / 512

/**
 * Unlikely Allies. Bridge over to the hill above the Dakini, let their guards run up against the
 * Preachers there, and go down while their Shaman is out of mana.
 */
export function winNineteen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const look = (x: number, y: number) => {
    const at = cell(x, y)
    p.go(at, 1300)
    return at
  }
  const walk = (...path: Point[]) => {
    for (const [i, point] of path.entries())
      p.order(p.at(look(...point), 470), 7, i < path.length - 1)
  }
  const march = (...path: Point[]) => {
    p.drop()
    p.her()
    walk(...path)
    p.drop()
  }
  /** Charge only these spells. */
  const focus = (...spells: number[]) => {
    for (const spell of spells) p.charge(spell, true)
    for (const spell of SPELLS) if (!spells.includes(spell)) p.charge(spell, false)
  }
  const place = (model: number, x: number, y: number) => {
    const plans = () => p.things(PLAN, undefined, 0)
    const before = plans().map(t => t.id)
    p.build(model, cell(x, y))
    p.until(() => plans().length > before.length, 12)
    return plans().find(t => !before.includes(t.id))
  }
  const send = (to: Thing, more = false) => {
    p.go(to, 1300)
    p.order(p.on(to), 8, more)
  }
  const tree = (x: number, y: number) => {
    const at = look(x, y)
    return near(
      p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
      at
    )[0]
  }
  /** Cells the Shaman can cast from where she stands. She reaches further from a hill. */
  const range = (cells: number) => {
    const step = Math.min(7, Math.max(0, (p.shaman()?.height ?? 0) / 128))
    return (cells * (204 + step * 25.7)) / 256 - 0.5
  }
  /** Convert the largest group of wild people the Shaman can reach from here. */
  const recruit = (least: number) => {
    const she = p.shaman()
    if (!she || she.order_state === SETTLES || !p.shots(CONVERT)) return
    const reach = range(16) * 512
    const wild = p.people(-1, WILD).filter(t => apart(t, she) < reach + 1024)
    const rank = (t: Someone) => wildSize(t, wild) - apart(t, she) / 20000
    const target = wild.filter(t => apart(t, she) < reach).toSorted((a, b) => rank(b) - rank(a))[0]
    if (!target || wildSize(target, wild) < least) return
    const size = wildSize(target, wild)
    p.go(target, 1300)
    const before = p.braves().length
    const ok = p.cast(CONVERT, p.on(target), 8)
    p.drop()
    say(`Convert ${ok} at ${target.x >> 9},${target.y >> 9} near ${size}, ${before} Braves`)
  }
  let least = 2
  const until = (turn: number) => {
    while (playing() && p.turn < turn) {
      recruit(least)
      p.wait(4)
    }
    return playing()
  }
  const plans = () => p.things(PLAN, undefined, 0)
  const build = (site: Thing | undefined, wood?: Point, many: 'all' | 'five' | 'idle' = 'all') => {
    if (!site || !plans().some(t => t.id === site.id)) return
    if (many === 'idle') p.bravesByTask('idle')
    else p.kind(BRAVE, many)
    if (!p.selected().length) return
    const t = wood && tree(...wood)
    if (t) send(t, true)
    walk([site.x / 512, site.y / 512])
    p.drop()
  }
  const finished = (model: number) => p.things(BUILDING, model, 0).find(t => t.state === FINISHED)
  /** Walking to and fro earns as much mana as real work. */
  const patrol = (...path: Point[]) => {
    p.bravesByTask('idle')
    if (!p.selected().length) return
    for (const to of path) p.guard(p.at(look(...to), 390))
    p.drop()
    p.wait(4)
  }
  const all = (kind: number, to: Point) => {
    if (!p.people(0, kind).length) return
    p.kind(kind)
    walk(to)
    p.drop()
  }
  /** Select Braves near a place who are idle or only patrol. */
  const spare = (many: number, x: number, y: number) => {
    const at = look(x, y)
    p.drop()
    const row = near(
      p
        .braves()
        .filter(
          t =>
            t.state !== HOUSED &&
            (!t.order_state || GUARDS.includes(t.order_state)) &&
            apart(t, at) < 9 * 512
        ),
      at
    )
    let left = many
    for (const one of row) {
      if (left <= 0) break
      if (!p.visible(one)) p.go(one, 1300)
      if (!p.on(one)()) continue
      if (p.selected().length) p.add(one)
      else p.pick(one)
      left--
    }
    return p.selected().length
  }
  const school = (model: number, many: number, to: Point) => {
    const at = finished(model)
    if (!at) return
    const got = spare(many, at.x / 512, at.y / 512)
    if (!got) return
    send(at, true)
    walk(to)
    p.drop()
    say(`${got} to ${model}`)
  }
  /** Those who wait at a school or stand in it. */
  const queue = (model: number) => {
    const at = finished(model)
    return at
      ? p.braves().filter(t => t.order_state === TRAINS && apart(t, at) < 7 * 512).length
      : 99
  }

  if (!p.until(() => p.turn >= 17 && p.free)) return
  focus(CONVERT)
  const temple = place(TEMPLE, 17, 103)
  build(temple, [15, 105])
  // The Shaman first has to set up her circle of stones.
  if (!p.until(() => !p.shaman()?.order_state)) return
  recruit(1)
  march([11, 98])
  if (!until(100)) return
  build(temple, [20, 94], 'idle')
  if (!until(190)) return
  build(temple, [20, 94], 'idle')
  const fire = place(FIRE_HUT, 19, 98)
  until(300)
  march([4, 101], [122, 105])
  until(420)
  build(fire, [14, 90], 'idle')
  until(520)
  march([4, 101], [118, 109])
  until(615)
  build(fire, [14, 107], 'idle')
  until(640)
  build(fire, [13, 107], 'idle')
  until(665)
  build(fire, [14, 90], 'idle')
  until(890)
  p.until(() => p.people(-1).filter(t => apart(t, cell(109, 117)) < 2000).length < 2, 300)
  // A Convert near the Dakini would only wake them.
  least = 99
  // The last converts stand next to the head that gives Teleport. Praying earns full mana.
  look(107, 118)
  const west = near(
    p.braves().filter(t => t.x >> 9 > 92 && t.x >> 9 < 116),
    cell(107, 118)
  ).filter(t => p.visible(t) && p.on(t)())
  if (west[0]) {
    p.pick(west[0])
    for (const one of west.slice(1, 6)) p.add(one)
    const at = look(102.5, 122.5)
    const head = near(
      p.things(SCENERY, HEAD).filter(t => p.visible(t)),
      at
    )[0]
    if (head) p.insist(p.on(head), 10)
    say(`${p.selected().length} pray for Teleport`)
    p.drop()
  }
  focus(LAND_BRIDGE)
  march([122, 105], [4, 101], [13, 100])
  build(fire, [15, 91], 'idle')
  const EDGE: Point = [24, 102]
  const ISLE: Point = [46, 101]
  let meet = EDGE
  /** Keep the schools supplied until the army is large enough, and the others on patrol. */
  const beat = () => {
    if (p.shots(TELEPORT)) {
      const back = near(
        p.braves().filter(t => t.x >> 9 > 95 && t.x >> 9 < 108),
        cell(102, 120)
      )
      if (back.length) {
        look(102, 120)
        p.drop()
        p.box(() => back.filter(t => p.visible(t)))
        say(`${p.selected().length} come home`)
        walk([120, 107], [4, 101], [19, 100])
        p.drop()
      }
    }
    if (!finished(FIRE_HUT)) return build(fire, [15, 91], 'idle')
    const goals = [
      [FIRE_HUT, FIREWARRIOR, FIRES],
      [TEMPLE, PREACHER, PRIESTS],
    ] as const
    for (const [model, kind, goal] of goals) {
      const row = queue(model)
      const missing = goal - p.people(0, kind).length - row
      if (p.turn >= DRAFT && row < 2 && missing > 0) school(model, Math.min(3 - row, missing), meet)
    }
    patrol([23, 102], [23, 99])
  }
  let turn = 1000
  for (; turn < 1350; turn += 50) {
    until(turn)
    beat()
  }
  march([25, 101])
  for (; playing() && !p.shots(LAND_BRIDGE) && turn < 3000; turn += 50) {
    until(turn)
    beat()
  }
  p.drop()
  const bank = look(41, 102)
  p.cast(LAND_BRIDGE, p.at(bank, 500), 60)
  p.until(() => !p.shots(LAND_BRIDGE), 900)
  if (p.shots(LAND_BRIDGE)) return
  say('Bridge')
  p.drop()
  // Without a spell to charge the schools take twice as much mana.
  focus()
  until(p.turn + 65)
  meet = ISLE
  const cross = () => {
    all(FIREWARRIOR, ISLE)
    all(PREACHER, ISLE)
  }
  cross()
  march([42, 104])
  for (turn = p.turn + 50; turn < WAKE; turn += 50) {
    until(turn)
    beat()
    if (p.people(0, PREACHER).length + p.people(0, FIREWARRIOR).length > 13) focus(SHIELD)
  }
  cross()
  march([44, 102])
  focus(SHIELD)
  const GONE = [SWIMS, DYING, HOUSED, LISTENS, STRUCK]
  const seen = () =>
    p.people(1).filter(t => !GONE.includes(t.state) && !(t.flags4 & INVISIBLE) && t.model !== WILD)
  /** Swarm the largest group of enemies in reach. */
  const swarm = (most: number) => {
    const she = p.shaman()
    if (!she || !p.shots(SWARM)) return false
    const reach = range(12) * 512
    const foes = seen().filter(t => apart(t, she) < reach)
    const group = (one: Someone) =>
      foes.filter(t => apart(t, one) < 2.5 * 512).length + (one.model === PREACHER ? 1 : 0)
    const target = foes.toSorted((a, b) => group(b) - group(a))[0]
    if (!target || group(target) < most) return false
    p.go(target, 1300)
    const ok = p.cast(SWARM, p.on(target), 6)
    p.drop()
    say(`Swarm ${ok} at ${target.x >> 9},${target.y >> 9} on ${group(target)}`)
    return ok
  }
  /** The point on the way to a target that is so many cells short of it. */
  const short = (from: Thing, to: Thing, cells: number): Point => {
    const [dx, dy] = [delta(from.x, to.x), delta(from.y, to.y)]
    const far = Math.max(0.1, Math.hypot(dx, dy))
    const part = Math.max(0, far - cells) / far
    return [from.x / 512 + dx * part, from.y / 512 + dy * part]
  }
  const enemies = () =>
    p.people(1).filter(t => ![SWIMS, DYING, LISTENS, STRUCK].includes(t.state) && t.x >> 9 > 53)
  /** People who listen to a sermon near one of our Preachers. */
  const preaching = (to: Thing) =>
    p.people(1).some(t => t.state === LISTENS && apart(t, to) < 2.5 * 512)
  const indoors = (t: Someone) =>
    t.state === HOUSED ? near(p.things(BUILDING, undefined, 1), t)[0] : undefined
  /** Those who are selected go for this enemy, or for the building he sits in. */
  const strike = (target: Someone, kind: number, from: Thing) => {
    const home = indoors(target)
    if (kind === PREACHER) walk(home ? short(from, target, 2) : [target.x / 512, target.y / 512])
    else if (home) {
      p.go(home, 1300)
      p.order(p.on(home), 8)
    } else if (kind === WARRIOR) {
      p.go(target, 1300)
      p.order(p.on(target), 8)
    } else if (apart(from, target) > 7 * 512) walk(short(from, target, 4))
    else {
      p.go(target, 1300)
      if (p.visible(target)) p.order(p.on(target), 8)
    }
  }
  let shielded = 0
  /** Under a Shield neither shots nor spells hurt the Preachers, and Warriors have to listen. */
  const shield = () => {
    const she = p.shaman()
    if (!she || !p.shots(SHIELD) || p.turn < shielded + 60) return
    const bare = p
      .people(0)
      .filter(t => t.model > BRAVE && t.model < 7 && !(t.flags3 & SHIELDED) && t.state !== HOUSED)
    const row = bare.filter(t => apart(t, she) < range(8) * 512)
    const count = (one: Someone) =>
      row
        .filter(t => Math.abs(delta(one.x, t.x)) <= 1.3 && Math.abs(delta(one.y, t.y)) <= 1.3)
        .reduce((sum, t) => sum + (t.model === PREACHER ? 1 : 0.6), 0)
    const target = row.toSorted((a, b) => count(b) - count(a))[0]
    if (!target || count(target) < 3) return
    shielded = p.turn
    p.go(target, 1300)
    say(`Shield ${p.cast(SHIELD, p.on(target), 8)} on ${count(target)}`)
    p.drop()
  }
  let swarmed = 0
  const magic = () => {
    const army = p.people(0).filter(t => t.model > BRAVE && t.model < 7)
    if (seen().some(t => army.some(one => apart(t, one) < 9 * 512))) shield()
    if (p.turn > swarmed + 100 && swarm(3)) swarmed = p.turn
  }
  const ranks = () =>
    [FIREWARRIOR, PREACHER, WARRIOR].flatMap(kind => p.people(0, kind)).filter(t => t.x >> 9 > 34)
  /** The Preachers go in front, the Firewarriors behind them and the Shaman last. */
  const advance = (to: Point, back: Point) => {
    all(PREACHER, to)
    all(WARRIOR, to)
    all(FIREWARRIOR, [(to[0] + back[0]) / 2, (to[1] + back[1]) / 2])
    march(back)
  }
  /** Stay until nobody has come near for a while. */
  const settle = (quiet: number, most: number) => {
    const start = p.turn
    let calm = p.turn
    while (playing() && p.turn < start + most && p.turn < calm + quiet) {
      magic()
      recall()
      const rows = ranks()
      if (enemies().some(t => t.state !== HOUSED && rows.some(one => apart(t, one) < 7 * 512)))
        calm = p.turn
      until(p.turn + 12)
    }
  }
  let drafted = 0
  /** Train those who still patrol at home. */
  const recall = () => {
    if (p.turn <= drafted + 150) return
    drafted = p.turn
    const home = p
      .braves()
      .filter(
        t =>
          (!t.order_state || GUARDS.includes(t.order_state)) && t.state !== HOUSED && t.x >> 9 < 30
      )
    if (!home.length) return
    meet = [47, 101]
    const fewer = p.people(0, PREACHER).length < p.people(0, FIREWARRIOR).length
    const kind = fewer ? TEMPLE : FIRE_HUT
    if (queue(kind) < 3) school(kind, 3, meet)
  }
  /** Go for the nearest enemies until nobody is left. */
  const assault = () => {
    let last = 0
    let since = 0
    /** Somebody out of reach must not keep the army for ever. */
    const tries = new Map<number, number>()
    while (playing()) {
      magic()
      recall()
      const ours = ranks()
      if (!ours.length) return
      const mid = near(ours, cell(70, 100))[ours.length >> 1]!
      const foes = near(enemies(), mid)
      const target = foes.find(t => (tries.get(t.id) ?? 0) < 3) ?? foes[0]
      if (!target || (p.turn > 4000 && foes.length < FEW)) return
      if (p.turn > since + 40 && (target.id !== last || p.turn > since + 100)) {
        last = target.id
        since = p.turn
        tries.set(target.id, (tries.get(target.id) ?? 0) + 1)
        say(
          `${foes.length} left, next ${target.model} state ${target.state} at ${target.x >> 9},${target.y >> 9}`
        )
        for (const kind of [WARRIOR, FIREWARRIOR, PREACHER]) {
          if (!p.people(0, kind).length) continue
          if (kind === PREACHER && p.people(0, kind).filter(preaching).length > 1) continue
          p.kind(kind)
          strike(target, kind, mid)
          p.drop()
        }
        if (p.shaman()) march(short(mid, target, 6))
      }
      until(p.turn + 20)
    }
  }
  /** Small groups look for the last enemies, each for somebody else. */
  const hunt = () => {
    focus(SHIELD, SWARM)
    const groups = (kind: number, parts: number) => {
      const row = p.people(0, kind).filter(t => t.x >> 9 > 34 && t.state !== HOUSED)
      const size = Math.max(2, Math.ceil(row.length / parts))
      const made: Someone[][] = []
      const left = new Set(row)
      while (left.size) {
        const [first] = left
        const part = near([...left], first!).slice(0, size)
        for (const one of part) left.delete(one)
        made.push(part)
      }
      return made
    }
    const stop = p.turn + 900
    // Six groups fit on the number keys. All Preachers or all Warriors need no number.
    const squads = [
      ...groups(FIREWARRIOR, PARTS).slice(0, 6),
      ...groups(WARRIOR, 1),
      ...groups(PREACHER, 1),
    ].map((row, i) => ({
      number: i + 1,
      kind: row[0]!.model,
      ids: row.map(t => t.id),
      stored: false,
      target: 0,
      since: 0,
    }))
    say(`Squads ${squads.map(t => `${t.kind}x${t.ids.length}`).join(' ')}`)
    let walked = 0
    let hushed = 0
    while (playing() && p.turn < stop) {
      magic()
      // Nobody can shoot a listener. When few others are left, the Preachers walk off.
      const pious = p.people(1).filter(t => t.state === LISTENS)
      if (pious.length && enemies().length <= LAST && p.turn > hushed + 90) {
        hushed = p.turn
        say(`${pious.length} still listen`)
        all(PREACHER, [57, 100])
      }
      for (const squad of squads) {
        const alive = p.people(0, squad.kind).filter(t => squad.ids.includes(t.id))
        if (!alive.length) continue
        const lead = near(alive, alive[alive.length >> 1]!)[0]!
        if (squad.kind === PREACHER && alive.some(preaching)) continue
        if (squad.kind === PREACHER && enemies().length <= LAST) continue
        const taken = squads.filter(t => t !== squad).map(t => t.target)
        const foes = near(
          [...enemies(), ...(enemies().length <= LAST ? pious : [])].filter(
            // Only Firewarriors reach the crews of the boats. A sermon needs people outdoors.
            t =>
              (squad.number !== WATCH || (t.x >> 9 < 66 && t.y >> 9 < 93)) &&
              (squad.kind === FIREWARRIOR || t.state !== AFLOAT) &&
              (squad.kind !== PREACHER || t.state !== HOUSED)
          ),
          lead
        )
        const old = foes.find(t => t.id === squad.target)
        if (old && p.turn < squad.since + 110) continue
        const crew = foes.filter(t => t.state === AFLOAT)
        const target =
          (squad.number === 1 && crew.find(t => t.id === squad.target)) ||
          (squad.number === 1 && crew[0]) ||
          // Their Shaman sits in a hut in the south to the end.
          (squad.kind === WARRIOR && p.turn > HERS && foes.find(t => t.model === SHAMAN)) ||
          foes.find(t => !taken.includes(t.id) && t.state !== AFLOAT) ||
          foes[0]
        if (!target) {
          // One group stays by the north-western houses.
          if (squad.number !== WATCH || !squad.stored || apart(lead, cell(55, 84)) < 4 * 512)
            continue
          p.group(squad.number, lead)
          walk([55, 84])
          p.drop()
          continue
        }
        squad.target = target.id
        squad.since = p.turn
        if (squad.kind !== FIREWARRIOR) p.kind(squad.kind)
        else if (squad.stored) {
          p.drop()
          p.group(squad.number, lead)
        } else {
          p.go(lead, 1300)
          p.store(squad.number, alive)
          squad.stored = true
        }
        say(
          `Squad ${squad.number}: ${p.selected().length} of kind ${squad.kind} from ${lead.x >> 9},${lead.y >> 9} to ${target.model} state ${target.state} at ${target.x >> 9},${target.y >> 9}`
        )
        strike(target, squad.kind, lead)
        p.drop()
      }
      const she = p.shaman()
      const guard = p.people(0, FIREWARRIOR).filter(t => t.x >> 9 > 53)
      if (she && guard.length && p.turn > walked + 120) {
        walked = p.turn
        const by = near(guard, she)[0]!
        if (apart(by, she) > 4 * 512) march([by.x / 512, by.y / 512])
      }
      until(p.turn + 6)
    }
  }
  const war = () => {
    let front = 47
    let last = p.turn
    while (playing() && p.turn <= STORM) {
      const ours = [...p.people(0, FIREWARRIOR), ...p.people(0, PREACHER)].filter(
        t => t.x >> 9 > 34
      )
      if (!ours.length) return
      const mid = near(ours, cell(80, 100))[0]!
      const close = seen().filter(t => apart(t, mid) < 9 * 512)
      magic()
      recall()
      if (close.length > 1) last = p.turn
      else if (p.turn > last + 90 && front < 51) {
        front += 2
        say(`Forward to ${front}`)
        all(PREACHER, [front, 100])
        all(FIREWARRIOR, [front - 3, 100])
        last = p.turn
      }
      until(p.turn + 15)
    }
  }
  war()
  say('Leave the hill')
  advance([58, 98], [55, 99])
  settle(40, 150)
  advance([67, 101], [64, 101])
  settle(80, 300)
  assault()
  while (playing() && ranks().length && p.turn < LATEST) hunt()
}
