import { TURN_RIGHT } from '../app/controls/hands.ts'
import { BUILDING_IN_HAND, LOST } from '../game/situation.ts'
import type { Records } from '../game/names.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, SWARM, FIRESTORM, LAND_BRIDGE, EARTHQUAKE, CONVERT] = [
  2, 3, 5, 8, 12, 14, 17,
]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [PERSON, BUILDING, VEHICLE, SCENERY, PLAN] = [1, 2, 4, 5, 9]
const [TOWER, TEMPLE, FIRE_HUT, BOAT_HOUSE] = [4, 5, 8, 13]
const [FINISHED, SWIMS, DYING, HOUSED, CASTS, STRUCK] = [2, 2, 3, 21, 22, 44]
const [ESCAPE, CTRL, SHIFT, SPACE, ARROW_RIGHT, BUILDINGS] = [0x01, 0x1d, 0x2a, 0x39, 0xcd, 0xd2]
/** Where the buildings stand on their panel. */
const BUTTONS: Record<number, Place> = {
  [TOWER]: { x: 71, y: 232 },
  [TEMPLE]: { x: 71, y: 286 },
  [FIRE_HUT]: { x: 71, y: 340 },
  [BOAT_HOUSE]: { x: 25, y: 394 },
}
/** How far spells reach, in units on ground of height 256, and how that grows with the height. */
const RANGE: Record<number, number> = {
  2: 3072,
  3: 6144,
  5: 6144,
  8: 4096,
  14: 4096,
  17: 8192,
}
const REACHES = [204, 230, 256, 281, 307, 332, 358, 384]
/** The Shaman comes back from her tour at the latest. */
const RETURN = 3200
const INVISIBLE = 0x1000
/** Somebody who finds no way. After a while it kills him. */
const BLOCKED = 33
/** Somebody who hears a sermon. */
const LISTENS = 23
/** Give up on this turn. */
const LATEST = 45000
type Point = [number, number]
/** So many boats are enough. */
const FLEET = 5
/** First the people, then the soldiers: a busy Brave earns three times as much. */
const DRAFT = 2000
/** So many Braves stay workers. */
const RESERVE = 14
/** Bit of the flags of a tribe, and the key L for it. */
const ONLY_NEARBY = 0x80
const L = 0x26
/**
 * The raids land on the northern shore. Firewarriors hit their Shaman first, and in a boat two shots
 * are enough. The Preachers stand beside them and stop the Warriors.
 */
const BATTERY: Point = [123.5, 127.5]
const ALTAR: Point = [125.5, 127.5]
/** The middle of their town, out of reach of the Towers. */
const TOWN = cell(71, 104)
/** The Dakini are too few to hold their town. */
const FEW = 45
/** So few that the Towers come next. */
const LAST_ONES = 30
/** So many soldiers begin the war. */
const ARMY = 46
/** After so many turns the army calls for more people instead of waiting. */
const PATIENCE = 2600
/** After so many turns it crosses in any case. */
const LONGEST = 8000
/** With fewer the army comes back and waits for new people. */
const THIN = 15
/** The decoys wait here from this turn on. */
const WATCH = 3700
const PIER: Point = [121.5, 14.5]
/** Where the decoys look for a landing place. */
const OFFSHORE: Point = [108.5, 11.5]
const INDOORS = 0x800000
/** Bit of `assignment`: he sits in a school. */
const IN_SCHOOL = 4
/** Orders to stand on guard and to patrol. */
const GUARDS = [11, 25]
/** Orders of somebody who has stopped for a fight or a sermon. */
const STOPS = [...GUARDS, 17, 32]
/** Something that goes on beside the others. It hands back what it waits for. */
type Job = Generator<() => unknown, void>
const way = (a: number, b: number) => ((a - b) << 16) >> 16
const spread = (a: number, b: number) => Math.abs(way(a, b))
const show2 = (o: Place) => `${(o.x / 512).toFixed(1)},${(o.y / 512).toFixed(1)}`
/** The middle of the round map on the panel, how far to click from it, and units per pixel. */
const MAP = { x: 48.7, y: 48.6, reach: 42, scale: 1.06 * 512 }
/** Where a cell says what it is, the table with what that means, and its answers. */
const [HEIGHT, CATEGORY, TERRITORY, KIND_SIZE] = [4, 12, 15, 14]
/** Bits of the flags of a cell. */
const [IS_BUILT, IS_PLANNED] = [0x200, 0x400]
const [LAND, WATER] = [1, 2]
/** Steps to the four cells beside one. */
const AROUND: Point[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]
/** Shores where a boat can lie. */
const COASTS = [4, 8, 32]
/** Bit of a cell that is flat enough for that. */
const BEACH = 0x1000000
/** Cells along one side of the world. */
const SIDE = 128
/** A cell of the open sea. */
const OPEN_SEA = 8 * SIDE + 116

/** The islands in the far west are too much for the ferries. */
const isClose = ({ x }: Place) => (x & 0xffff) < 38 * 512 || (x & 0xffff) > 76 * 512
/** How many of them stand so close to a place. */
const round = (o: Place, far: number, group: Place[]) => group.filter(t => apart(t, o) < far).length

/**
 * Archipelago. The Shaman gathers people from a boat and joins the southern islands by Land Bridge.
 * Decoys on the shore of the Dakini send their raids home. The army walks over the last bridge and
 * burns the huts, and the Shaman hunts the rest from a boat.
 */
export function winTwenty(p: Quick, show = false): void {
  const { game } = p
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(game.globals.session_flags & LOST)

  const place = (x: number, y: number) => ((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)
  const kinds = game.rules.address('terrain_categories')
  const kindOf = (i: number) => {
    const { bytes } = game.rules
    return bytes[kinds + KIND_SIZE * (bytes[game.state.cells + 16 * i + CATEGORY]! & 15)]!
  }
  let sea = new Uint8Array(SIDE * SIDE)
  /** At the sea, not at one of the lakes. */
  const isBeach = (i: number) =>
    COASTS.includes(kindOf(i)) &&
    (game.rules.data.getUint32(game.state.cells + 16 * i, true) & BEACH) !== 0 &&
    AROUND.some(([a, b]) => sea[place((i % SIDE) + a, Math.floor(i / SIDE) + b)])
  // Land. People can only walk where the cells hang together.
  let lands = new Int16Array(SIDE * SIDE)
  let drawn = -999
  const island = (at: Place) => {
    if (p.turn > drawn + 100) {
      drawn = p.turn
      lands = new Int16Array(SIDE * SIDE)
      const dry = (i: number) => kindOf(i) !== WATER
      sea = new Uint8Array(SIDE * SIDE)
      const waves = [OPEN_SEA]
      while (waves.length) {
        const i = waves.pop()!
        if (sea[i] || dry(i)) continue
        sea[i] = 1
        for (const [a, b] of AROUND) waves.push(place((i % SIDE) + a, Math.floor(i / SIDE) + b))
      }
      let name = 0
      for (let i = 0; i < SIDE * SIDE; i++) {
        if (lands[i] || !dry(i)) continue
        const open = [i]
        lands[i] = ++name
        while (open.length) {
          const one = open.pop()!
          const [x, y] = [one % SIDE, Math.floor(one / SIDE)]
          for (const [a, b] of AROUND) {
            const next = place(x + a, y + b)
            if (lands[next] || !dry(next)) continue
            lands[next] = name
            open.push(next)
          }
        }
      }
    }
    return lands[((at.y & 0xffff) >> 9) * SIDE + ((at.x & 0xffff) >> 9)]!
  }
  const HOME = cell(0.5, 5.5)
  const numberOf = ({ x, y }: Place) => ((y & 0xffff) >> 9) * SIDE + ((x & 0xffff) >> 9)
  /** The island of the Dakini as it was before any bridge led there. */
  const dakini = new Set<number>()
  const theirs = (o: Place) => dakini.has(numberOf(o))
  const isLinked = (o: Place) => island(o) === island(HOME)
  const atHome = (o: Place) => isLinked(o) && !theirs(o)

  /** Nobody and nothing stands around there to take the click. */
  const isFree = (at: Place) =>
    ![PERSON, BUILDING, VEHICLE, SCENERY].some(kind =>
      p.things(kind).some(o => apart(o, at) < (kind === BUILDING ? 1000 : 400))
    )

  // The camera
  /** A click on the round map takes the camera to the other end of the world at once. */
  const go = (to: Place, close: number) => {
    const { player } = game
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
  /** Turn the view with the arrow key until it looks the other way, or north again. */
  const turnView = (angle: number) => {
    const off = () => ((game.player.camera_angle - angle + 3072) & 2047) - 1024
    if (Math.abs(off()) < 60) return
    p['key'](ARROW_RIGHT, true)
    p['moves'] = TURN_RIGHT
    for (let i = 0; i < 200 && Math.abs(off()) >= 40; i++) p.wait()
    p['key'](ARROW_RIGHT, false)
    p['moves'] = 0
    p.wait(3)
  }
  const look = (x: number, y: number) => {
    const at = cell(x, y)
    go(at, 1300)
    return at
  }
  /** The nearest place in the picture that a click can reach. Hills and people may be in the way. */
  const clickable = (x: number, y: number): Place => {
    const spots = [0, 0.4, 0.9, 1.5].flatMap(far =>
      Array.from({ length: far ? 6 : 1 }, (_, i) =>
        cell(x + far * Math.cos(i + far), y + far * Math.sin(i + far))
      )
    )
    const kind = (o: Place) => kindOf(place(o.x >> 9, o.y >> 9))
    const open = spots.filter(o => isFree(o) && kind(o) === kind(spots[0]!))
    return open.find(to => p.at(to, 470)()) ?? open[0] ?? spots[0]!
  }
  const walk = (...path: Point[]) => {
    for (const [i, [x, y]] of path.entries()) {
      go(cell(x, y), 1300)
      p.order(p.at(clickable(x, y), 470), 7, i < path.length - 1)
    }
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
  const homePlans = () => plans().filter(atHome)
  const ready = (model: number) => p.things(BUILDING, model, 0).find(t => t.state === FINISHED)
  const treesBy = (at: Place) => {
    go(at, 1300)
    return near(
      p.things(SCENERY).filter(t => t.model < 7 && atHome(t) && p.visible(t)),
      at
    )
  }
  const press = (code: number, held?: number) => p['press'](code, held)

  // People
  /** Whom to leave alone: crews and those on the way to a boat. */
  const taken = new Set<number>()
  const idle = (o: Someone) => !o.order_state && o.state !== HOUSED && !o.vehicle
  /** Who cannot be clicked now, and when to look again. */
  const hidden = new Map<number, number>()
  const isHidden = (o: Thing) => (hidden.get(o.id) ?? 0) > p.turn
  const select = (group: Thing[], right = (o: Someone) => group.some(one => one.id === o.id)) => {
    p.drop()
    for (const one of group) {
      if (!p.visible(one)) continue
      if (!p.on(one)()) {
        hidden.set(one.id, p.turn + 150)
        continue
      }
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
  /** A drag around them is faster than clicks. It also takes others who stand between them. */
  const grab = (group: Thing[], right: (o: Someone) => boolean) => {
    if (group.length > 2) {
      p.drop()
      if (p.box(() => group.filter(o => p.visible(o))) && p.selected().every(right)) return true
    }
    return select(group.slice(0, 7), right)
  }
  /** Those of them who can be clicked, the nearest first. */
  const seen = <T extends Thing>(group: T[], by: Place) =>
    near(
      group.filter(o => p.visible(o) && !isHidden(o) && p.on(o)()),
      by
    )

  // Spells
  /** So far she can cast from where she is, a little less to be safe. */
  const reach = (spell: number) => {
    const height = Math.max(0, p.shaman()?.height ?? 0) / 128
    const row = Math.min(6, Math.floor(height))
    const part = Math.min(1, height - row)
    const factor = REACHES[row]! * (1 - part) + REACHES[row + 1]! * part
    return (RANGE[spell]! * factor) / 256 - 250
  }
  // Convert
  /** Where Convert is at work: it takes one after the other. */
  const calls: (Place & { turn: number })[] = []
  const called = (o: Place) =>
    calls.some(c => p.turn < c.turn + 90 && spread(o.x, c.x) < 1400 && spread(o.y, c.y) < 1400)
  /** The five by five cells near a place with most wild people, within reach of the Shaman. */
  const crowd = (by: Place, range: number) => {
    const she = p.shaman()
    if (!she) return
    const wild = p.people(-1, WILD).filter(o => apart(o, by) < (range + 3) * 512 && !called(o))
    let best: { to: Place; count: number } | undefined
    let score = 0
    for (let y = -range; y <= range; y++)
      for (let x = -range; x <= range; x++) {
        const to = cell((by.x >> 9) + x + 0.5, (by.y >> 9) + y + 0.5)
        if (apart(to, she) > reach(CONVERT)) continue
        const close = wild.filter(o => spread(o.x, to.x) < 1280 && spread(o.y, to.y) < 1280)
        const value = close.length - close.reduce((sum, o) => sum + apart(o, to), 0) / 512 / 100
        if (value > score) {
          score = value
          best = { to, count: close.length }
        }
      }
    return best
  }
  const convert = (by: Place, range = 6, least = 1) => {
    const best = crowd(by, range)
    if (!best || best.count < least) return false
    go(best.to, 1300)
    const before = p.shots(CONVERT)
    const [one] = near(p.people(-1, WILD), best.to)
    p.cast(CONVERT, () => p.at(best.to, 400)() ?? p.on(one!)(), 6)
    p.drop()
    const done = p.shots(CONVERT) < before
    if (done) say(`Convert ${best.count} at ${show2(best.to)}`)
    calls.push({ ...best.to, turn: done ? p.turn : p.turn - 60 })
    return done
  }

  // Building
  /** Level ground for a building of three by three cells with a free rim, near a place. */
  const sites = (model: number, by: Point, range: number): Point[] => {
    const { data } = game.rules
    const { cells } = game.state
    const height = (x: number, y: number) => data.getInt16(cells + 16 * place(x, y) + HEIGHT, true)
    const around = [-2, -1, 0, 1, 2]
    const found: Point[] = []
    for (let y = Math.floor(by[1]) - range; y <= by[1] + range; y++)
      for (let x = Math.floor(by[0]) - range; x <= by[0] + range; x++) {
        const right = around.every(b =>
          around.every(a => {
            const i = place(x + a, y + b)
            const flags = data.getUint32(cells + 16 * i, true)
            if (kindOf(i) !== LAND || flags & (IS_BUILT | IS_PLANNED)) return false
            if (Math.max(Math.abs(a), Math.abs(b)) > 1) return true
            const corners = [0, 1].flatMap(d => [0, 1].map(c => height(x + a + c, y + b + d)))
            return Math.max(...corners) - Math.min(...corners) <= 150
          })
        )
        if (!right) continue
        const at = cell(x + 0.5, y + 0.5)
        const own = p.things(BUILDING, undefined, 0).some(o => {
          const far = Math.max(spread(o.x, at.x), spread(o.y, at.y)) / 512
          return o.state === FINISHED && far > 3 && far < 6
        })
        if (own || model === TOWER) found.push([x + 0.5, y + 0.5])
      }
    const far = ([x, y]: Point) => Math.hypot(x - by[0], y - by[1])
    return found.toSorted((a, b) => far(a) - far(b))
  }
  /** Put a plan on the first of these places where it fits. Space turns it first if asked. */
  const plan = (model: number, spots: Point[], turned = false) => {
    if (!spots.length) return
    p.drop()
    press(BUILDINGS)
    p.wait(6)
    p.click(() => ({ screen: BUTTONS[model]! }), 4)
    const isHeld = () => game.globals.pointer_tool === BUILDING_IN_HAND
    if (!p.until(isHeld, 20)) return
    const before = new Set(plans().map(o => o.id))
    if (turned) press(SPACE)
    const tries = spots.slice(0, 7)
    for (const [i, spot] of [...tries, ...tries].entries()) {
      // The door may look at a slope or at the water
      if (i === tries.length) press(SPACE)
      const at = look(...spot)
      p.wait(4)
      p.click(p.at(at, 400), 8)
      if (!p.until(() => plans().some(o => !before.has(o.id)), 16)) continue
      say(`Plan ${model} at ${spot}`)
      return plans().find(o => !before.has(o.id))
    }
    say(`No place for ${model}`)
    return
  }
  const work = new Map<number, number>()
  /** Send them for a first log each, then to the site. */
  const construct = (site: Records['object'], group: Thing[], grove: Place) => {
    go(group[0]!, 1300)
    if (!select(group)) return false
    const who = p.selected()
    const tree = treesBy(grove)[0]
    if (tree) p.order(p.on(tree), 8, true)
    go(site, 1300)
    p.order(site.class === BUILDING ? p.on(site) : p.at(site, 480), 8)
    p.drop()
    for (const one of who) work.set(one.id, site.id)
    say(`${who.length} build at ${show2(site)}`)
    return true
  }

  // Boats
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
  const within = (turns: number, right: () => unknown) => {
    const end = p.turn + turns
    return () => p.turn >= end || right()
  }
  const pause = (turns: number) => within(turns, () => false)
  /** A way over the water in straight legs, clear of the shores where there is room. */
  const chart = (from: Place, to: Place): Point[] => {
    const at = (o: Place) => place((o.x & 0xffff) >> 9, (o.y & 0xffff) >> 9)
    const [start, end] = [at(from), at(to)]
    const cost = new Float64Array(SIDE * SIDE).fill(Infinity)
    const before = new Int32Array(SIDE * SIDE).fill(-1)
    const tight = (i: number) =>
      AROUND.some(([a, b]) => kindOf(place((i % SIDE) + a, Math.floor(i / SIDE) + b)) !== WATER)
    cost[start] = 0
    // Every step costs 1 or 4: four lists by the cost are enough
    let rows: number[][] = [[start], [], [], [], []]
    let far = 0
    while (cost[end] === Infinity && rows.some(row => row.length)) {
      for (const i of rows[0]!) {
        if (cost[i]! < far) continue
        for (const [a, b] of AROUND) {
          const next = place((i % SIDE) + a, Math.floor(i / SIDE) + b)
          if (next !== end && kindOf(next) !== WATER && !isBeach(next)) continue
          const step = tight(next) ? 4 : 1
          if (far + step >= cost[next]!) continue
          cost[next] = far + step
          before[next] = i
          rows[step]!.push(next)
        }
      }
      rows = [...rows.slice(1), []]
      far++
    }
    if (cost[end] === Infinity) return []
    const cells: number[] = []
    for (let i = end; i !== start; i = before[i]!) cells.unshift(i)
    const middle = (i: number) => cell((i % SIDE) + 0.5, Math.floor(i / SIDE) + 0.5)
    const isClear = (a: Place, b: Place) => {
      const length = apart(a, b)
      if (length > 22 * 512) return false
      const steps = Math.ceil(length / 200)
      for (let k = 1; k < steps; k++) {
        const x = (a.x + (way(b.x, a.x) * k) / steps) & 0xffff
        const y = (a.y + (way(b.y, a.y) * k) / steps) & 0xffff
        const i = place(x >> 9, y >> 9)
        if (i !== start && i !== end && kindOf(i) !== WATER && !isBeach(i)) return false
      }
      return true
    }
    const legs: Point[] = []
    let here = middle(start)
    for (let k = 0; k < cells.length;) {
      let last = k
      for (let n = k; n < cells.length; n++) if (isClear(here, middle(cells[n]!))) last = n
      here = middle(cells[last]!)
      legs.push([here.x / 512, here.y / 512])
      k = last + 1
    }
    return legs
  }
  /** One leg at a time. With a longer list the pilot and the others lose step and turn around. */
  function* voyage(one: Thing, to: Point, enough = 1.6, stop = () => false): Job {
    const path = chart(one, cell(...to))
    if (!path.length) say(`No way from ${show2(one)} to ${to}`)
    for (const [i, leg] of path.entries()) {
      const close = (i < path.length - 1 ? 3 : enough) * 512
      const goal = cell(...leg)
      for (let k = 0; k < 3 && apart(one, goal) > close && !stop(); k++) {
        sail(one, leg)
        yield pause(15)
        // It can also come to rest at a better place close by
        let last = { x: 0, y: 0, turn: p.turn }
        yield within(300, () => {
          if (apart(one, last) > 128) last = { x: one.x, y: one.y, turn: p.turn }
          return stop() || apart(one, goal) < close || p.turn > last.turn + 20
        })
        if (i === path.length - 1 && apart(one, goal) < 3 * 512) break
      }
    }
  }

  // Ferries
  /** The nearest beach of the same island, or with `dry` the ground behind it. */
  const shoreBy = (to: Place, dry = false) => {
    const name = island(to)
    const right = (x: number, y: number) =>
      dry
        ? kindOf(place(x, y)) === LAND && AROUND.some(([a, b]) => isBeach(place(x + a, y + b)))
        : isBeach(place(x, y))
    let best: Point | undefined
    let least = 25 * 512
    const [cx, cy] = [(to.x & 0xffff) >> 9, (to.y & 0xffff) >> 9]
    for (let y = cy - 20; y <= cy + 20; y++)
      for (let x = cx - 20; x <= cx + 20; x++) {
        const at = cell(x + 0.5, y + 0.5)
        const far = apart(at, to)
        if (far >= least || !right(x, y) || island(at) !== name) continue
        least = far
        best = [x + 0.5, y + 0.5]
      }
    return best
  }
  /** The boat lies at a beach, so that people can get in. */
  const isMoored = (one: Thing) => isBeach(place((one.x & 0xffff) >> 9, (one.y & 0xffff) >> 9))
  /**
   * Bring a boat to a beach with the crew aboard. An order to dry land does that if it is given at
   * sea. At a beach the same order means to get out.
   */
  function* moor(one: Thing, to: Place): Job {
    const beach = shoreBy(to)
    const bank = shoreBy(to, true)
    if (!beach || !bank) return
    if (!isMoored(one) || apart(one, cell(...beach)) > 2 * 512) yield* voyage(one, beach)
    for (let i = 0; i < 3 && !isMoored(one); i++) {
      sail(one, shoreBy(one, true) ?? bank)
      yield within(60, () => isMoored(one))
      yield pause(8)
    }
    say(`Moored ${isMoored(one)} at ${show2(one)} with ${aboard(one).length}`)
  }
  const seats = (one: Thing) => 5 - aboard(one).length
  const board = (one: Thing) => {
    go(one, 1000)
    p.order(p.on(one), 8)
    p.drop()
  }
  /** Boats with a job. */
  const busy = new Set<number>()
  /** Where boats are on their way to. */
  const trips: Place[] = []
  const QUAY = cell(7.5, 15.5)
  function* ferry(): Job {
    while (true) {
      yield pause(15)
      const [boat] = near(
        boats().filter(o => !busy.has(o.id) && aboard(o).length),
        QUAY
      )
      if (!boat || (p.turn > WATCH && !ambush && boats().length < 6)) continue
      const lost = p
        .braves()
        .filter(o => !o.vehicle && !atHome(o) && !taken.has(o.id) && island(o) > 0)
        .filter(o => (o.y & 0xffff) < 70 * 512)
        .filter(o => !trips.some(t => apart(t, o) < 10 * 512))
      if (lost.length < 3) continue
      const [first] = near(lost, boat)
      busy.add(boat.id)
      const trip = { x: first!.x, y: first!.y }
      trips.push(trip)
      say(`Boat ${show2(boat)} fetches ${lost.length} near ${show2(first!)}`)
      yield* moor(boat, first!)
      for (let i = 0; i < 6 && seats(boat) > 0 && isMoored(boat); i++) {
        go(boat, 1300)
        const right = (o: Someone) =>
          !o.vehicle && !taken.has(o.id) && !atHome(o) && island(o) === island(boat)
        const group = near(
          p.people(0).filter(o => right(o) && p.visible(o) && apart(o, boat) < 9 * 512),
          boat
        ).slice(0, seats(boat) + 2)
        if (!group.length) {
          // Look a little farther inland
          const [next] = near(p.people(0).filter(right), boat)
          if (!next) break
          go(next, 1300)
          if (
            !grab(
              near(
                p.people(0).filter(o => right(o) && p.visible(o)),
                next
              ).slice(0, 7),
              right
            )
          )
            continue
        } else if (!grab(group, right)) {
          yield pause(6)
          continue
        }
        const who = p.selected()
        board(boat)
        yield within(200, () => !seats(boat) || who.every(o => o.vehicle || !o.order_state))
      }
      say(`${aboard(boat).length} aboard at ${show2(boat)}`)
      trips.splice(trips.indexOf(trip), 1)
      const crewed = aboard(boat)
      yield* moor(boat, cell(5.5, 15.5))
      sail(boat, [4.5, 14.5])
      yield within(100, () => !crewed.some(o => o.vehicle))
      const [driver] = near(
        crewed.filter(o => atHome(o)),
        boat
      )
      if (driver) {
        go(driver, 1300)
        if (select([driver])) board(boat)
        yield within(100, () => aboard(boat).length)
      }
      busy.delete(boat.id)
    }
  }

  // The jobs
  /** Everybody wild whom she can reach on foot. Ends when there are none, or when `stop` says so. */
  function* gather(stop: () => unknown, where = atHome): Job {
    while (!stop()) {
      yield pause(3)
      const she = p.shaman()
      if (!she || [SWIMS, DYING, CASTS].includes(she.state)) continue
      const wild = p.people(-1, WILD).filter(o => where(o) && !called(o))
      if (!wild.length) return
      if (!p.shots(CONVERT)) continue
      const size = (o: Place) =>
        wild.filter(t => spread(t.x, o.x) < 1280 && spread(t.y, o.y) < 1280).length
      const [one] = wild.toSorted(
        (a, b) => apart(a, she) - 1500 * size(a) - (apart(b, she) - 1500 * size(b))
      )
      if (apart(one!, she) > reach(CONVERT)) {
        march([one!.x / 512, one!.y / 512])
        yield pause(12)
        yield within(200, () => {
          const o = p.shaman()
          return stop() || !o || o.state === BLOCKED || apart(o, one!) < reach(CONVERT) - 512
        })
        const still = p.shaman()
        // No way leads there
        if (still && (still.state === BLOCKED || apart(still, she) < 512))
          calls.push({ x: one!.x, y: one!.y, turn: p.turn + 600 })
        continue
      }
      if (!convert(one!, 3)) calls.push({ x: one!.x, y: one!.y, turn: p.turn })
      yield pause(10)
    }
  }
  /** People before spells: before the war, and when the army has to be made up again. */
  const isGathering = () => war.marches === Infinity || war.regroups
  /** She goes ashore at home. */
  function* home(boat: Thing): Job {
    yield* moor(boat, cell(5.5, 15.5))
    sail(boat, [4.5, 14.5])
    yield within(100, () => !p.shaman()?.vehicle)
    say('The Shaman is home')
  }
  /** She goes aboard the next boat at the quay. */
  function* embark(): Generator<() => unknown, { boat: Thing; sailors: number[] } | undefined> {
    const [boat] = near(
      boats().filter(
        o => aboard(o).length && seats(o) > 1 && !busy.has(o.id) && apart(o, HOME) < 25 * 512
      ),
      cell(7.5, 15.5)
    )
    if (!boat) return
    busy.add(boat.id)
    const sailors = aboard(boat).map(o => o.id)
    for (const id of sailors) taken.add(id)
    yield* moor(boat, cell(5.5, 15.5))
    march([5.5, 15])
    yield pause(45)
    for (let i = 0; i < 6 && !p.shaman()?.vehicle; i++) {
      her()
      board(boat)
      yield pause(8)
      yield within(120, () => p.shaman()?.vehicle)
    }
    return { boat, sailors }
  }
  /** From the boat she converts whoever lives near the water. */
  function* tour(isWanted: (o: Place) => boolean, until: number): Job {
    const party = yield* embark()
    if (!party) return
    const { boat, sailors } = party
    if (p.shaman()?.vehicle) say('The Shaman sails')
    while (p.shaman()?.vehicle === boat.id && p.turn < until && isGathering()) {
      const she = p.shaman()!
      const best = p.shots(CONVERT) ? crowd(she, 12) : undefined
      if (best && best.count >= 2) {
        convert(best.to, 1)
        yield pause(14)
        continue
      }
      if (!p.shots(CONVERT)) yield within(200, () => p.shots(CONVERT))
      const wild = p
        .people(-1, WILD)
        .filter(o => !atHome(o) && !theirs(o) && isWanted(o) && !called(o))
      const crowds = wild
        .map(o => ({
          o,
          count: wild.filter(t => spread(t.x, o.x) < 1280 && spread(t.y, o.y) < 1280).length,
        }))
        .filter(({ count }) => count >= 2)
      // Most people for the time it takes to sail there
      const worth = (one: { o: Place; count: number }) => one.count / (apart(one.o, she) / 512 + 10)
      const [next] = crowds.toSorted((a, b) => worth(b) - worth(a))
      const to = next && shoreBy(next.o)
      yield pause(2)
      if (!to) break
      say(`On to ${next.count} at ${show2(next.o)} by ${to}`)
      yield* voyage(boat, to, 1.6, () => apart(boat, next.o) < 9 * 512)
    }
    if (p.shaman()?.vehicle) yield* home(boat)
    for (const id of sailors) taken.delete(id)
    busy.delete(boat.id)
  }
  /** From here to there, and the land that comes with it. */
  function* bridge([from, to]: [Point, Point]): Job {
    const target = cell(...to)
    while (!isLinked(target)) {
      yield pause(3)
      const she = p.shaman()
      if (!she || [SWIMS, DYING, CASTS].includes(she.state)) continue
      if (apart(she, cell(...from)) > 1.2 * 512) {
        march(from)
        yield pause(40)
        yield within(700, () => {
          const o = p.shaman()
          return !o || o.state === BLOCKED || !o.order_state || apart(o, cell(...from)) < 1.2 * 512
        })
        continue
      }
      if (!p.shots(LAND_BRIDGE)) {
        yield within(100, () => p.shots(LAND_BRIDGE))
        continue
      }
      look(...to)
      if (!p.cast(LAND_BRIDGE, p.at(target, 300), 10)) say(`No bridge to ${to}`)
      p.drop()
      say(`Bridge to ${to}`)
      yield within(110, () => isLinked(target))
      // It has to grow a little longer
      yield pause(50)
    }
  }
  const BRIDGES: [Point, Point][] = [
    [
      [9.5, 127.5],
      [16.5, 127.5],
    ],
    [
      [21.5, 123.5],
      [21.5, 116.5],
    ],
    [
      [25.5, 105.5],
      [31.5, 101.5],
    ],
  ]
  // The end: the huts are gone, and those who are left sit in boats, on Towers and on islets
  const manned = () =>
    p.things(BUILDING, TOWER, 1).filter(t => p.people(1).some(o => apart(o, t) < 400))
  /** Legs that keep her out of reach of the Towers. */
  function* trek(to: Place, turns = 2500): Job {
    const until = p.turn + turns
    let stuck = 0
    while (p.turn < until && stuck < 6) {
      const she = p.shaman()
      if (!she || she.vehicle || she.state === DYING || apart(she, to) < 2.6 * 512) return
      const towers = manned()
      const isNear = (at: Place) => towers.some(t => apart(t, at) < 7.6 * 512)
      const next = [14, 9, 5]
        .map(cells => trail(she, to, cells, isNear) ?? trail(she, to, cells))
        .find(o => o && (go(o, 1300), p.visible({ id: 0, ...o }), clickable(o.x / 512, o.y / 512)))
      if (!next) return
      march([next.x / 512, next.y / 512])
      const from = { x: she.x, y: she.y }
      yield pause(25)
      yield within(200, () => {
        const o = p.shaman()
        return !o || o.state === BLOCKED || !o.order_state || apart(o, next) < 2 * 512
      })
      const now = p.shaman()
      stuck = now && apart(now, from) < 512 ? stuck + 1 : 0
    }
  }
  /** Where a spell of the hunt went, and when. */
  const swept: (Place & { turn: number })[] = []
  const isSwept = (o: Place) => swept.some(h => p.turn < h.turn + 160 && apart(h, o) < 1500)
  /** Everybody in the open or in a boat, the fullest boat first. */
  const strays = () =>
    p
      .people(1)
      .filter(
        o =>
          ![SWIMS, DYING, STRUCK].includes(o.state) &&
          !(o.flags4 & INVISIBLE) &&
          !(o.flags2 & INDOORS) &&
          !inTower(o) &&
          !isSwept(o)
      )
  const crowdBy = (o: Place) => p.people(1).filter(t => apart(t, o) < 1100).length
  /** After a second attack she fetches them from their Towers as well. Lightning reaches farther than they do. */
  const isSentry = (o: Someone) => war.again && inTower(o)
  const spellFor = (o: Someone) => {
    // Swarm only drives the last ones apart
    if (isSentry(o) || (war.again && !o.vehicle)) return p.shots(LIGHTNING) ? LIGHTNING : undefined
    // Swarm does not hurt a Shaman
    if (o.model === SHAMAN && !o.vehicle) return p.shots(LIGHTNING) ? LIGHTNING : undefined
    const swarm = p.shots(SWARM) > 0 && (o.vehicle || crowdBy(o) > 1 || !p.shots(LIGHTNING))
    if (swarm) return SWARM
    return !o.vehicle && p.shots(LIGHTNING) ? LIGHTNING : undefined
  }
  /** Strike him from here. Behind a hill she looks from the other side. */
  const strike = (foe: Someone) => {
    const spell = spellFor(foe)
    const she = p.shaman()
    if (!spell || !she || apart(foe, she) > reach(spell)) return false
    go(foe, 1000)
    const boat = p.things(VEHICLE).find(o => o.id === foe.vehicle)
    const find = () => p.on(foe)() ?? (boat && p.on(boat)()) ?? p.at(foe, 500)()
    // The eye keeps its last picture until somebody asks for a new one
    p.visible(foe)
    const isTurned = !find()
    if (isTurned) {
      turnView(1024)
      go(foe, 1000)
      p.visible(foe)
    }
    const before = p.shots(spell)
    if (find()) p.cast(spell, find, 8)
    p.drop()
    if (isTurned) turnView(0)
    const done = p.shots(spell) < before
    if (done) {
      say(`Spell ${spell} for ${crowdBy(foe)} at ${show2(foe)}${foe.vehicle ? ' in a boat' : ''}`)
      swept.push({ x: foe.x, y: foe.y, turn: p.turn })
    }
    return done
  }
  /** One step of the hunt on foot. False: nobody can be reached that way. */
  function* huntOnFoot(): Generator<() => unknown, boolean> {
    const she = p.shaman()
    if (!she || [SWIMS, DYING, CASTS].includes(she.state)) {
      yield pause(20)
      return true
    }
    const towers = manned()
    const stands: { at: Place; foe: Someone; cost: number }[] = []
    const sentries = p.people(1).filter(o => isSentry(o) && !isSwept(o))
    for (const foe of [...strays(), ...sentries]) {
      if (!spellFor(foe)) continue
      const [least, most] = isSentry(foe) ? [8, 8.8] : [5, 8.3]
      const [cx, cy] = [(foe.x & 0xffff) >> 9, (foe.y & 0xffff) >> 9]
      const worth = 12 * crowdBy(foe)
      for (let y = cy - 9; y <= cy + 9; y++)
        for (let x = cx - 9; x <= cx + 9; x++) {
          const at = cell(x + 0.5, y + 0.5)
          const far = apart(at, foe) / 512
          if (far > most || far < least || kindOf(place(x, y)) !== LAND || !isLinked(at)) continue
          if (towers.some(t => apart(t, at) < 7.8 * 512)) continue
          stands.push({ at, foe, cost: apart(at, she) / 512 + 2 * Math.abs(far - 7) - worth })
        }
    }
    const best = stands.toSorted((a, b) => a.cost - b.cost)[0]
    if (!best) return false
    const { foe } = best
    if (apart(foe, she) > reach(spellFor(foe)!)) {
      say(`The Shaman hunts ${crowdBy(foe)} at ${show2(foe)} from ${show2(best.at)}`)
      yield* trek(best.at)
    }
    yield () => p.shaman()?.state !== CASTS
    const isDone = p.shaman() && foe.class === PERSON && strike(foe)
    if (!isDone) swept.push({ x: foe.x, y: foe.y, turn: p.turn + 500 })
    yield pause(20)
    return true
  }
  /** The rest from a boat. She can cast from it. */
  function* huntAtSea(): Job {
    yield () => p.shaman()
    if (!p.shaman()?.vehicle) {
      say('The Shaman takes a boat')
      yield* trek(cell(4.5, 14.5), 5000)
      yield* embark()
    }
    const boat = boats().find(o => o.id === p.shaman()?.vehicle)
    if (!boat) return
    while (p.shaman()?.vehicle === boat.id) {
      yield pause(10)
      const towers = manned()
      const spots: { at: Point; foe: Someone; cost: number }[] = []
      for (const foe of strays()) {
        if (!spellFor(foe)) continue
        const [cx, cy] = [(foe.x & 0xffff) >> 9, (foe.y & 0xffff) >> 9]
        for (let y = cy - 8; y <= cy + 8; y++)
          for (let x = cx - 8; x <= cx + 8; x++) {
            const at = cell(x + 0.5, y + 0.5)
            const far = apart(at, foe) / 512
            if (far > 8.3 || far < 6 || !sea[place(x, y)]) continue
            if (towers.some(t => apart(t, at) < 8 * 512)) continue
            const cost = apart(at, boat) / 512 - 8 * crowdBy(foe)
            spots.push({ at: [x + 0.5, y + 0.5], foe, cost })
          }
      }
      const best = spots.toSorted((a, b) => a.cost - b.cost)[0]
      if (!best) {
        yield pause(100)
        continue
      }
      const { foe, at } = best
      say(`By boat to ${at} for ${crowdBy(foe)} at ${show2(foe)}`)
      yield* voyage(boat, at, 1.2, () => apart(boat, foe) < 8 * 512)
      yield () => p.shaman()?.state !== CASTS
      if (!(foe.class === PERSON && strike(foe)))
        swept.push({ x: foe.x, y: foe.y, turn: p.turn + 60 })
      yield pause(20)
    }
  }
  /** No Dakini can be born any more. */
  const isBarren = () => !p.things(BUILDING, undefined, 1).some(o => o.model < TOWER)
  function* explore(): Job {
    yield* gather(() => boats().some(o => aboard(o).length))
    p.charge(LAND_BRIDGE, true)
    saves = true
    yield () => boats().some(o => aboard(o).length)
    yield* tour(isClose, RETURN)
    for (const one of BRIDGES) {
      yield* gather(() => p.shots(LAND_BRIDGE))
      yield* bridge(one)
    }
    // The dead of all tribes come back as wild people somewhere
    while (war.marches === Infinity) {
      yield* gather(() => war.marches < Infinity)
      yield () => war.marches < Infinity || (p.shaman() && !raid(47).length)
      yield* tour(isClose, p.turn + 1500)
      yield pause(100)
    }
    while (!p.shaman() || apart(p.shaman()!, RALLY) > 5 * 512) {
      march(...ROUTE.slice(4))
      yield within(500, () => !p.shaman() || p.shaman()!.state === BLOCKED)
      yield pause(20)
    }
    yield* finish()
  }
  /** The army is lost. New people from everywhere, then she comes back to the front with them. */
  function* recruit(): Job {
    while (war.regroups) {
      // Most people live on the other islands, as in the beginning
      if (p.people(0).length < 90) yield* tour(isClose, p.turn + 1500)
      const end = p.turn + 400
      yield* gather(() => !war.regroups || p.turn > end, atHome)
      yield pause(50)
    }
    yield* trek(RALLY, 4000)
  }
  /** The army is over there: more people, and in the end the hunt. */
  function* finish(): Job {
    // Their land is full of wild people by now
    yield () => war.regroups || (crossed && isWeak())
    const isSafe = (o: Place) =>
      isLinked(o) && !p.things(BUILDING, TOWER, 1).some(t => apart(t, o) < 9 * 512)
    while (true) {
      yield pause(20)
      if (isBarren()) {
        const she = p.shaman()
        // Whoever comes back to life at home is closer to the boats than to the front
        const isAtSea = she && (she.vehicle || (boats().length && apart(she, HOME) < 22 * 512))
        if (!she || isAtSea || !(yield* huntOnFoot())) yield* huntAtSea()
      } else if (war.regroups) yield* recruit()
      else if (p.people(0).length < 110 && !war.again)
        yield* gather(() => !isWeak() || isBarren() || war.regroups, isSafe)
    }
  }
  /** People without work walk to and fro. It earns nearly four times the mana, and nobody sets out for home. */
  function* stroll(): Job {
    while (true) {
      yield pause(8)
      const lazy = p
        .people(0)
        .filter(
          o =>
            o.model !== SHAMAN &&
            o.model !== PREACHER &&
            !(isSoldier(o) && (war.marches < Infinity || atHome(o))) &&
            !taken.has(o.id) &&
            (o.state === BLOCKED || (idle(o) && o.idle_turns > (atHome(o) ? 100 : 160)))
        )
      const age = (o: Someone) => (o.state === BLOCKED ? 1000 - o.life : o.idle_turns)
      const [one] = lazy.toSorted((a, b) => age(b) - age(a))
      if (!one) continue
      go(one, 1300)
      const group = near(
        lazy.filter(o => apart(o, one) < 7 * 512 && island(o) === island(one) && p.visible(o)),
        one
      )
      const right = (o: Someone) =>
        o.model !== PREACHER && !taken.has(o.id) && !o.vehicle && island(o) === island(one)
      if (!grab(group, right)) continue
      const [x, y] = [one.x >> 9, one.y >> 9]
      const spots = [3, 4, 2, 1]
        .flatMap(far => [
          [x + far, y],
          [x, y + far],
          [x - far, y],
          [x, y - far],
        ])
        .filter(([a, b]) => {
          const at = cell(a! + 0.5, b! + 0.5)
          return kindOf(place(a!, b!)) === LAND && island(at) === island(one) && isFree(at)
        }) as Point[]
      const [first] = spots
      if (!first) continue
      const other = spots.findLast(o => Math.hypot(o[0] - first[0], o[1] - first[1]) >= 2)!
      for (const [a, b] of [first, other ?? first]) p.guard(p.at(cell(a + 0.5, b + 0.5), 900))
      p.drop()
      p.wait(4)
    }
  }
  /** Dakini on our island, or in boats close to it. */
  const raiders = () =>
    p.people(1).filter(o => {
      if (o.state === DYING || o.flags4 & INVISIBLE) return false
      if (atHome(o) && apart(o, HOME) < 20 * 512) return true
      return o.vehicle && p.people(0).some(t => apart(t, o) < 7 * 512)
    })
  /** Dry ground at home, the nearest to a place. */
  const groundBy = (to: Place) => {
    let best: Place | undefined
    for (let y = -8; y < 20; y++)
      for (let x = -11; x < 14; x++) {
        const at = cell(x + 0.5, y + 0.5)
        if (kindOf(place(x, y)) !== LAND || !atHome(at)) continue
        if (!best || apart(at, to) < apart(best, to)) best = at
      }
    return best
  }
  /** Swarm drives crews into the water. Lightning is for those who stand together on land. */
  function* storm(): Job {
    const hit: (Place & { turn: number })[] = []
    while (true) {
      yield () => (p.shots(SWARM) || p.shots(LIGHTNING) || p.shots(BLAST)) && raiders().length
      const she = p.shaman()
      const rows = she && she.state !== CASTS ? raiders() : []
      const fresh = rows.filter(
        o =>
          !hit.some(h => p.turn < h.turn + 140 && apart(h, o) < 4 * 512) &&
          apart(o, she!) < reach(SWARM)
      )
      const crowdOf = (o: Place) => fresh.filter(t => apart(t, o) < 800).length
      const [best] = fresh.toSorted((a, b) => crowdOf(b) - crowdOf(a))
      if (!best) {
        yield pause(6)
        continue
      }
      const count = crowdOf(best)
      const still = !best.vehicle && !p.people(0).some(o => apart(o, best) < 700)
      const kind =
        p.shots(LIGHTNING) && count > 2 && still
          ? LIGHTNING
          : p.shots(SWARM) && (count > 1 || p.shots(SWARM) > 2)
            ? SWARM
            : p.shots(BLAST) && apart(best, she!) < reach(BLAST)
              ? BLAST
              : 0
      if (!kind) {
        yield pause(6)
        continue
      }
      go(best, 1100)
      const before = p.shots(kind)
      const boat = p.things(VEHICLE).find(o => o.id === best.vehicle)
      p.cast(kind, () => p.on(best)() ?? (boat && p.on(boat)()), 6)
      p.drop()
      if (p.shots(kind) < before) {
        say(`Spell ${kind} at ${count} by ${show2(best)}`)
        if (kind === SWARM) hit.push({ x: best.x, y: best.y, turn: p.turn })
      }
      yield pause(kind === BLAST ? 8 : 14)
    }
  }
  /** What to save up once the bridges stand: the last one, then what kills. */
  let saves = false
  function* save(): Job {
    yield () => saves
    while (true) {
      const wanted = (spell: number, many: number) => p.shots(spell) < many
      const left = [...BRIDGES, LAST].filter(([, to]) => !isLinked(cell(...to))).length
      p.charge(
        CONVERT,
        (isGathering() || (crossed && isWeak() && !isBarren())) && wanted(CONVERT, 3)
      )
      // One after the other: the first that is not full
      const list: [number, number][] = isBarren()
        ? [
            [LIGHTNING, 2],
            [SWARM, 2],
            [LIGHTNING, 4],
            [SWARM, 4],
          ]
        : [
            [LAND_BRIDGE, Math.min(left, 2)],
            [SWARM, 2],
            [LAND_BRIDGE, left],
            [LIGHTNING, 2],
            [SWARM, 4],
            [LIGHTNING, 4],
            [FIRESTORM, 1],
            [EARTHQUAKE, 2],
            [FIRESTORM, 2],
          ]
      const next = list.find(([spell, many]) => wanted(spell, many))?.[0]
      for (const spell of [LAND_BRIDGE, SWARM, LIGHTNING, FIRESTORM, EARTHQUAKE])
        p.charge(spell, spell === next)
      yield pause(60)
    }
  }
  /**
   * Firewarriors on the shore sink the boats that lie off it. Whoever lands comes to the Preachers
   * by himself, and is shot on the way.
   */
  function* defend(): Job {
    const guns = () =>
      p.people(0).filter(o => o.model === FIREWARRIOR && !o.vehicle && apart(o, HOME) < 14 * 512)
    const send = (to: Point) => {
      if (pickNear(FIREWARRIOR, HOME)) walk(to)
      p.drop()
    }
    let away = false
    while (true) {
      yield pause(20)
      const army = guns()
      if (!army.length) continue
      const foes = raiders()
      const landed = foes.filter(o => !o.vehicle && o.state !== LISTENS)
      const afloat = foes.filter(o => o.vehicle && o.model === FIREWARRIOR)
      const isBusy = (one: Place) =>
        army.filter(o => apart(o, one) < 5 * 512).length > army.length / 2
      const [first] = near(landed.length ? landed : atSea() > 3 ? [] : afloat, army[0]!)
      if (!first) {
        const lost = army.filter(o => !o.order_state && apart(o, cell(...BATTERY)) > 5 * 512)
        if (!away && lost.length < 4) continue
        away = false
        send(BATTERY)
        yield pause(60)
      } else if (!isBusy(first) && army.length > (landed.length ? 0 : 5)) {
        const post = groundBy(first)
        if (!post) continue
        say(`${foes.length} Dakini by ${show2(first)} against ${army.length}`)
        away = true
        send([post.x / 512, post.y / 512])
        yield pause(60)
      }
    }
  }
  /** A boat without a crew is lost for us. Send somebody. */
  function* man(): Job {
    while (true) {
      yield pause(20)
      const [boat] = near(
        boats().filter(o => !busy.has(o.id) && !aboard(o).length && apart(o, HOME) < 24 * 512),
        QUAY
      )
      if (!boat || raiders().length) continue
      const free = p
        .braves()
        .filter(o => atHome(o) && !o.vehicle && !taken.has(o.id) && o.state !== HOUSED)
        .filter(
          o => (!o.order_state || GUARDS.includes(o.order_state)) && apart(o, HOME) < 20 * 512
        )
      const [one] = near(free, boat)
      if (!one) continue
      go(one, 1300)
      if (!select([one])) continue
      say(`A new crew for ${show2(boat)}`)
      board(boat)
      yield within(200, () => aboard(boat).length || one.class !== PERSON || !one.order_state)
    }
  }
  const crewOf = (one: Thing) =>
    p.braves().filter(o => work.get(o.id) === one.id && o.order_state).length
  function* staff(): Job {
    while (true) {
      yield pause(10)
      const yard = ready(BOAT_HOUSE)
      const docker = (o: Someone) =>
        yard !== undefined && o.order_state === 8 && !o.vehicle && work.get(o.id) === yard.id
      if (yard && boats().length >= FLEET && p.braves().some(docker)) {
        go(yard, 1300)
        if (grab(p.braves().filter(docker), docker)) walk([1, 9])
        p.drop()
        say('Enough boats')
      }
      const free = p.braves().filter(o => atHome(o) && idle(o) && !taken.has(o.id))
      if (!free.length) continue
      const site = homePlans().find(one => crewOf(one) < 6)
      const [first] = near(free, site ?? HOME)
      go(first!, 1300)
      const group = seen(
        free.filter(o => apart(o, first!) < 6 * 512),
        site ?? HOME
      )
      if (!group.length) continue
      if (site) {
        construct(site, group.slice(0, 6 - crewOf(site)), first!)
        continue
      }
      const inside = yard ? p.braves().filter(o => work.get(o.id) === yard.id && o.order_state) : []
      if (yard && inside.length < 4 && boats().length < FLEET) {
        construct(yard, group.slice(0, 5 - inside.length), first!)
        continue
      }
    }
  }

  // The army
  /** The way on foot from home to the last island before the Dakini. */
  const ROUTE: Point[] = [
    [13, 127.5],
    [21.5, 119.5],
    [22, 109.5],
    [25, 105],
    [31.5, 100.5],
    [34, 98.5],
    [31, 95.5],
    [39.5, 88],
  ]
  const RALLY = cell(39.5, 88)
  /** When the army set out, whether it has to be made up again, and whether this is a second attack. */
  const war = { marches: Infinity, regroups: false, again: false }
  let crossed = false
  const isSoldier = (o: Someone) => [WARRIOR, PREACHER, FIREWARRIOR].includes(o.model)
  /** The buttons of the panel only pick those within twelve cells of the camera. */
  const pickNear = (kind: number, at: Place, many: 'all' | 'five' = 'all') => {
    if (!(game.view('tribe', game.state.tribes).flags & ONLY_NEARBY)) press(L)
    go(at, 700)
    p.kind(kind, many)
    p.wait(4)
    return p.selected().length > 0
  }
  /** Whoever is not needed to guard our huts goes to the front in fives. */
  function* convoy(): Job {
    yield () =>
      atHome(RALLY) && p.people(0).filter(isSoldier).length >= ARMY && p.shots(LIGHTNING) > 2
    say(`${p.people(0).filter(isSoldier).length} soldiers set out`)
    war.marches = p.turn
    while (true) {
      yield pause(30)
      const guards = p.people(0).filter(o => isSoldier(o) && apart(o, HOME) < 12 * 512)
      const quiet = guards.filter(
        o => !o.order_state || GUARDS.includes(o.order_state) || o.model === PREACHER
      )
      if (quiet.length < 3) continue
      const kind = [FIREWARRIOR, PREACHER, WARRIOR].toSorted(
        (a, b) => quiet.filter(o => o.model === b).length - quiet.filter(o => o.model === a).length
      )[0]!
      const [first] = near(
        quiet.filter(o => o.model === kind),
        HOME
      )
      if (!first || !pickNear(kind, first, 'five')) continue
      const count = p.selected().length
      walk(...ROUTE)
      p.drop()
      say(`${count} of kind ${kind} leave for the front`)
    }
  }
  /** Soldiers on the other side, or on the last island. */
  const troops = () =>
    p
      .people(0)
      .filter(
        o =>
          !o.vehicle &&
          (theirs(o)
            ? isSoldier(o) || (o.model === BRAVE && isWeak())
            : isSoldier(o) && apart(o, RALLY) < 9 * 512)
      )
  /** They cannot hold their town any more. */
  const isWeak = () => p.people(1).length < FEW
  const centre = (group: Place[]): Place => {
    const [first] = group
    const mean = (get: (o: Place) => number) =>
      (get(first!) + group.reduce((sum, o) => sum + way(get(o), get(first!)), 0) / group.length) &
      0xffff
    // The one in the middle stands on dry land
    return near(group, { x: mean(o => o.x), y: mean(o => o.y) })[0]!
  }
  /** Dakini other than Firewarriors in boats: a raid is on its way. */
  const atSea = () => p.people(1).filter(o => o.vehicle && o.model !== FIREWARRIOR).length
  const targets = () => [
    ...p.people(1).filter(o => o.state !== DYING && !o.vehicle && !(o.flags4 & INVISIBLE)),
    ...p.things(BUILDING, undefined, 1),
  ]
  /** To the shore of the Dakini. */
  const LAST: [Point, Point] = [
    [41.5, 90.5],
    [44.5, 96.5],
  ]
  /** The Shaman behind the army: big spells for their village, the others for whoever stands together. */
  function* support(): Job {
    const hit: (Place & { turn: number })[] = []
    yield () => crossed
    while (true) {
      yield pause(8)
      // The hunt needs what is left
      if (isBarren()) return
      if (war.regroups) continue
      const she = p.shaman()
      const army = troops()
      if (!she || [SWIMS, DYING, CASTS].includes(she.state) || she.vehicle) continue
      if (apart(she, RALLY) > 9 * 512 && !theirs(she)) {
        // She has come back to life at home
        if (!she.order_state || she.state === BLOCKED) {
          march(...(apart(she, HOME) < 14 * 512 ? ROUTE : ROUTE.slice(5)))
          yield pause(100)
        }
        continue
      }
      const foes = p
        .people(1)
        .filter(
          o =>
            ![SWIMS, DYING, STRUCK].includes(o.state) &&
            !(o.flags2 & INDOORS) &&
            !(o.flags4 & INVISIBLE) &&
            !o.vehicle
        )
      const aim = (spell: number, worth: (o: Place) => number, least: number, list: Thing[]) => {
        if (!p.shots(spell)) return
        const [best] = list
          .filter(o => apart(o, she) < reach(spell))
          .map(o => ({ o, value: worth(o) }))
          .filter(({ value }) => value >= least)
          .toSorted((a, b) => b.value - a.value)
        return best && { spell, at: best.o, value: best.value }
      }
      const houses = p.things(BUILDING, undefined, 1)
      const calm = (o: Place) => round(o, 5 * 512, army) === 0
      // Whoever stands on a Tower is still in its cell for Lightning
      const sentries = isWeak() ? p.people(1).filter(inTower) : []
      const shot =
        aim(
          FIRESTORM,
          o => (calm(o) ? round(o, 1800, foes) + 2 * round(o, 1800, houses) : 0),
          war.again ? 4 : 8,
          [...foes, ...houses]
        ) ??
        aim(EARTHQUAKE, o => (calm(o) ? round(o, 3000, houses) : 0), war.again ? 1 : 3, houses) ??
        // It strikes one cell, and friends as well
        aim(LIGHTNING, o => (round(o, 500, army) ? 0 : round(o, 300, foes)), 3, foes) ??
        aim(
          SWARM,
          o =>
            hit.some(h => p.turn < h.turn + 150 && apart(h, o) < 3 * 512) ? 0 : round(o, 700, foes),
          3,
          foes.filter(o => o.state !== LISTENS)
        ) ??
        aim(LIGHTNING, () => 1, 1, sentries) ??
        (p.shots(LIGHTNING) ? undefined : aim(SWARM, () => 1, 1, sentries)) ??
        aim(BLAST, o => (round(o, 1000, army) ? 0 : round(o, 600, foes)), 1, foes)
      if (shot) {
        go(shot.at, 1000)
        const before = p.shots(shot.spell)
        const ground = shot.spell === FIRESTORM || shot.spell === EARTHQUAKE
        p.cast(
          shot.spell,
          () =>
            (ground ? p.at(shot.at, 900)() : undefined) ?? p.on(shot.at)() ?? p.at(shot.at, 500)(),
          6
        )
        p.drop()
        if (p.shots(shot.spell) < before) {
          say(`Spell ${shot.spell} at ${shot.value} by ${show2(shot.at)}`)
          if (shot.spell === SWARM) hit.push({ x: shot.at.x, y: shot.at.y, turn: p.turn })
        }
        continue
      }
      // She keeps a few steps behind them
      if (army.length < 5 || she.order_state || (isWeak() && !war.again)) continue
      const middle = centre(army)
      if (apart(she, middle) > 6 * 512 || round(she, 4 * 512, foes) > 1) {
        const [back] = near(army, RALLY)
        if (back && apart(she, back) > 2 * 512) march([back.x / 512, back.y / 512])
      }
    }
  }
  /** So many cells along a way that people can walk, or nothing if there is none. */
  const trail = (
    from: Place,
    to: Place,
    cells: number,
    isBad: (at: Place) => boolean = () => false
  ): Place | undefined => {
    const { data } = game.rules
    const height = (i: number) => data.getInt16(game.state.cells + 16 * i + HEIGHT, true)
    const built = (i: number) =>
      data.getUint32(game.state.cells + 16 * i, true) & (IS_BUILT | IS_PLANNED)
    const start = numberOf(from)
    const before = new Map([[start, -1]])
    const middle = (i: number) => cell((i % SIDE) + 0.5, Math.floor(i / SIDE) + 0.5)
    for (const i of before.keys()) {
      if (apart(middle(i), to) < 2.3 * 512) {
        const path = [i]
        for (let k = before.get(i)!; k >= 0; k = before.get(k)!) path.unshift(k)
        // Open ground, so that the click counts
        const part = path.slice(1, cells + 1).toReversed()
        return part.map(middle).find(isFree) ?? (part[0] === undefined ? to : middle(part[0]))
      }
      for (const [a, b] of AROUND) {
        const next = place((i % SIDE) + a, Math.floor(i / SIDE) + b)
        if (before.has(next) || kindOf(next) !== LAND || built(next)) continue
        if (Math.abs(height(next) - height(i)) > 220 || isBad(middle(next))) continue
        before.set(next, i)
      }
    }
  }
  const inTower = (o: Place & { class: number }) =>
    o.class === PERSON && p.things(BUILDING, TOWER, 1).some(t => apart(t, o) < 400)
  /** Soldiers who have stopped on the way to the front set out again. */
  const rally = () => {
    const [first] = p
      .people(0)
      .filter(
        o =>
          isSoldier(o) &&
          atHome(o) &&
          !o.vehicle &&
          !isHidden(o) &&
          apart(o, HOME) > 12 * 512 &&
          apart(o, RALLY) > 9 * 512 &&
          (!o.order_state || STOPS.includes(o.order_state) || o.state === BLOCKED)
      )
    if (!first) return
    hidden.set(first.id, p.turn + 400)
    if (!pickNear(first.model, first)) return
    const next = ROUTE.findIndex(
      to => apart(cell(...to), first) === Math.min(...ROUTE.map(at => apart(cell(...at), first)))
    )
    walk(...ROUTE.slice(next))
    p.drop()
  }
  function* front(): Job {
    const isThere = () => p.shaman() && apart(p.shaman()!, RALLY) < 6 * 512
    // Some stop on the way for a fight or a sermon. Do not wait for them for ever.
    yield () => (troops().length >= ARMY - 8 || p.turn > war.marches + PATIENCE) && isThere()
    if (troops().length < ARMY - 8) {
      say(`Only ${troops().length} have come. They need more people`)
      war.regroups = true
      while (troops().length < ARMY + 6 && p.turn < war.marches + LONGEST) {
        rally()
        yield pause(60)
      }
      war.regroups = false
      yield isThere
    }
    say(`${troops().length} soldiers at the front`)
    yield* bridge(LAST)
    say('Over')
    crossed = true
    let asked = -999
    let goal: ReturnType<typeof targets>[number] | undefined
    /** Targets that could not be reached, and when to try again. */
    const shunned = new Map<number, number>()
    let tries = 0
    let stood = centre([RALLY])
    const isGone = (o: { class: number; tribe: number; state: number }) =>
      ![PERSON, BUILDING].includes(o.class) || o.tribe !== 1 || o.state === DYING
    while (true) {
      yield pause(12)
      const army = troops()
      if (!isBarren() && !war.regroups && army.length < THIN) {
        war.regroups = true
        war.again = true
        say(`Only ${army.length} are left. They need new people`)
      }
      if (war.regroups) {
        const soldiers = army.filter(isSoldier)
        const isLoaded = [LIGHTNING, SWARM].every(spell => p.shots(spell) > 3)
        if (soldiers.length >= (isWeak() ? ARMY - 28 : ARMY - 10) && isLoaded) {
          war.regroups = false
          say(`${soldiers.length} soldiers again`)
          yield within(4000, isThere)
          continue
        }
        rally()
        // Whoever is left over there comes back to the last island
        const away = soldiers.filter(o => theirs(o) && !o.order_state)
        for (const kind of new Set(away.map(o => o.model))) {
          const [first] = away.filter(o => o.model === kind)
          const next = first && trail(first, RALLY, 12)
          if (next && pickNear(kind, first)) walk([next.x / 512, next.y / 512])
          p.drop()
        }
        yield pause(80)
        continue
      }
      if (army.length < 5) {
        yield pause(60)
        continue
      }
      const middle = centre(army)
      if (isBarren()) {
        const isWatched = (at: Place) => manned().some(t => apart(t, at) < 8 * 512)
        const [prey] = near(
          strays().filter(o => war.again && !o.vehicle && isLinked(o) && !isWatched(o)),
          middle
        )
        const next = prey && trail(middle, prey, 9, isWatched)
        if (next) {
          for (const kind of [FIREWARRIOR, WARRIOR]) {
            if (!army.some(o => o.model === kind) || !pickNear(kind, middle)) continue
            go(prey, 1200)
            if (apart(prey, middle) < 7 * 512 && p.on(prey)()) p.order(p.on(prey), 6)
            else walk([next.x / 512, next.y / 512])
            p.drop()
          }
          say(`The army hunts ${prey.model} at ${show2(prey)}`)
          yield pause(100)
          continue
        }
        // Nothing hurries any more. They wait where no Tower reaches them.
        if (manned().some(t => apart(t, middle) < 9 * 512)) {
          const safe = trail(middle, TOWN, 9)
          for (const kind of [FIREWARRIOR, WARRIOR, PREACHER, BRAVE])
            if (safe && army.some(o => o.model === kind) && pickNear(kind, middle))
              walk([safe.x / 512, safe.y / 512])
          p.drop()
        }
        yield pause(150)
        continue
      }
      const weak = isWeak()
      if (goal && isGone(goal)) {
        goal = undefined
        asked = -999
      }
      if (!goal || !weak || goal.class === PERSON) {
        const list = targets()
        const open = list.filter(o => (shunned.get(o.id) ?? 0) < p.turn)
        const isTower = (o: { class: number; model: number }) =>
          o.class === BUILDING && o.model === TOWER
        const last = p.people(1).length < LAST_ONES
        const huts = open.filter(o => o.class === BUILDING && o.model < TOWER)
        const soft = huts.length
          ? huts
          : open.filter(o => (last || !isTower(o)) && !inTower(o) && isLinked(o))
        const [next] = near(weak && soft.length ? soft : open.length ? open : list, middle)
        if (!next) return
        if (next.id !== goal?.id) tries = 0
        goal = next
      }
      const far = apart(goal, middle) / 512
      // They come one after the other. Wait for them as long as they do.
      const comes = p
        .people(1)
        .some(o => o.state !== DYING && !(o.flags2 & INDOORS) && apart(o, middle) < 10 * 512)
      const patience = weak ? (far < 7 ? 110 : 90) : comes ? 300 : far < 4.2 ? 150 : 0
      if (p.turn < asked + patience) continue
      if (weak) {
        // Do not run against a wall for ever
        tries = apart(stood, middle) < 512 ? tries + 1 : 0
        stood = { x: middle.x, y: middle.y }
        if (tries > (far < 6 ? 9 : 3)) {
          shunned.set(goal.id, p.turn + 900)
          goal = undefined
          tries = 0
          continue
        }
      }
      const models = [FIREWARRIOR, WARRIOR, PREACHER, ...(weak ? [BRAVE] : [])]
      const storms = weak
      // The Shaman reaches farther than a Tower. Leave the man up there to her.
      const guarded =
        !isBarren() &&
        goal.class === BUILDING &&
        goal.model === TOWER &&
        p.shots(LIGHTNING) + p.shots(SWARM) > 0 &&
        p.people(1).some(o => inTower(o) && apart(o, goal!) < 512)
      if (guarded && far < 10 && far > 7.5) {
        yield pause(20)
        continue
      }
      const least = guarded ? 9 : 2
      const step = Math.min(1, (storms ? far - least : 3.5) / Math.max(far, 0.1))
      const line = cell(
        middle.x / 512 + (way(goal.x, middle.x) / 512) * step,
        middle.y / 512 + (way(goal.y, middle.y) / 512) * step
      )
      const isNear = far < 7
      const to = weak && !isNear ? trail(middle, goal, 9) : line
      if (!to) {
        shunned.set(goal.id, p.turn + 2000)
        goal = undefined
        continue
      }
      for (const kind of models) {
        if (!army.some(o => o.model === kind)) continue
        if (!pickNear(kind, middle)) continue
        if (storms && kind !== PREACHER) {
          go(goal, 1200)
          const it = goal
          if (isNear && !guarded && p.on(it)()) p.order(p.on(it), 6)
          else walk([to.x / 512, to.y / 512])
        } else walk([to.x / 512, to.y / 512])
        p.drop()
      }
      asked = p.turn
      say(
        `Army of ${army.length} at ${show2(middle)} ${storms ? 'attacks' : 'goes for'} ${goal.class}/${goal.model} at ${show2(goal)}`
      )
      yield pause(weak ? 10 : 25)
    }
  }
  /** The decoys sit in their boat. */
  let ambush = false
  /** Land of the Dakini on their eastern shore, near a beach and away from their Towers. */
  const baits = () => {
    const towers = p.things(BUILDING, TOWER, 1)
    const spots: { at: Point; cost: number }[] = []
    for (let y = -9; y < 10; y++)
      for (let x = 92; x < 109; x++) {
        const i = place(x, y)
        const at = cell(x + 0.5, y + 0.5)
        const owners = game.rules.bytes[game.state.cells + 16 * i + TERRITORY]! >> 4
        if (kindOf(i) !== LAND || !(owners & 2) || !isFree(at)) continue
        const beach = shoreBy(at)
        if (!beach) continue
        const danger = towers.filter(o => apart(o, at) < 8 * 512).length
        spots.push({ at: [x + 0.5, y + 0.5], cost: apart(at, cell(...beach)) / 512 + 3 * danger })
      }
    return spots
      .toSorted((a, b) => a.cost - b.cost)
      .map(o => o.at)
      .slice(0, 25)
  }
  /** Dakini other than Firewarriors who come over the sea or have landed at home. */
  const raid = (range: number) =>
    p
      .people(1)
      .filter(
        o =>
          o.model !== FIREWARRIOR &&
          o.state !== DYING &&
          (o.vehicle ? apart(o, HOME) < range * 512 : atHome(o))
      )
  /**
   * As long as a stranger stands in their land, every raid of the Dakini turns back when it has
   * landed. A few Braves wait in a boat and go ashore over there when a raid is at sea.
   */
  function* decoy(): Job {
    yield () => p.turn > WATCH
    let boat: Records['object'] | undefined
    while (true) {
      yield pause(10)
      if (isBarren()) {
        // The Shaman needs the boat for the hunt
        if (boat) busy.delete(boat.id)
        return
      }
      if (!boat || boat.class !== VEHICLE || (!aboard(boat).length && !isMoored(boat))) {
        if (boat) busy.delete(boat.id)
        ambush = false
        boat = near(
          boats().filter(
            o =>
              !busy.has(o.id) &&
              apart(o, HOME) < 25 * 512 &&
              (aboard(o).length > 0 || (isMoored(o) && atHome(o)))
          ),
          cell(...PIER)
        )[0]
        if (!boat) continue
        busy.add(boat.id)
      }
      const here = boat
      if (aboard(here).length && (!isMoored(here) || apart(here, cell(...PIER)) > 3 * 512))
        yield* moor(here, cell(...PIER))
      for (let i = 0; i < 4 && aboard(here).length < 4; i++) {
        const right = (o: Someone) =>
          o.model === BRAVE &&
          atHome(o) &&
          !o.vehicle &&
          !taken.has(o.id) &&
          o.state !== HOUSED &&
          !(o.assignment & IN_SCHOOL) &&
          !isHidden(o) &&
          apart(o, HOME) < 16 * 512
        const [first] = near(p.braves().filter(right), here)
        if (!first) break
        go(first, 1300)
        const group = near(p.braves().filter(right), first).filter(o => apart(o, first) < 5 * 512)
        if (!select(group.slice(0, 4 - aboard(here).length))) continue
        const who = p.selected()
        board(here)
        yield within(300, () => who.every(o => o.vehicle || !o.order_state))
      }
      if (aboard(here).length < 2) continue
      if (!ambush) say(`Decoy of ${aboard(boat).length} at ${show2(boat)}`)
      ambush = true
      const party = new Set(aboard(boat).map(o => o.id))
      for (const id of party) taken.add(id)
      yield within(400, () => raid(45).length > 3 || isBarren())
      if (raid(47).length < 4) continue
      say(`A raid of ${raid(47).length}: go ashore`)
      yield* voyage(boat, OFFSHORE, 4)
      const bait = baits().find(([x, y]) => {
        go(cell(x, y), 1300)
        return p.at(cell(x, y), 470)()
      })
      if (!bait) {
        say('No place for the decoys')
        continue
      }
      say(`Go ashore at ${bait}`)
      // The first order brings the boat to the beach. The next one lets them out.
      for (let i = 0; i < 6 && aboard(here).length; i++) {
        sail(here, bait)
        yield within(isMoored(here) ? 25 : 70, () => !aboard(here).length || isMoored(here))
        yield pause(6)
      }
      const ashore = () => p.braves().filter(o => party.has(o.id) && !o.vehicle)
      say(`Ashore: ${ashore().map(show2)}`)
      yield within(250, () => raid(0).length || !ashore().length)
      yield within(400, () => !raid(12).length || !ashore().length)
      say(`${raid(12).length} raiders are left, ${ashore().length} decoys`)
      for (let i = 0; i < 4 && ashore().length; i++) {
        go(boat, 1300)
        if (select(near(ashore(), boat))) board(boat)
        yield within(60, () => !ashore().length)
      }
    }
  }
  /** So many of a kind for each of the others. */
  const SCHOOLS = [
    { school: FIRE_HUT, kind: FIREWARRIOR, part: 3 },
    { school: TEMPLE, kind: PREACHER, part: 2 },
  ]
  function* trainer(): Job {
    yield () => p.turn > DRAFT
    while (true) {
      yield pause(12)
      const pupils = (hut: Thing) =>
        p.braves().filter(o => work.get(o.id) === hut.id && o.order_state === 8).length
      const open = SCHOOLS.flatMap(one => {
        const huts = p
          .things(BUILDING, one.school, 0)
          .filter(t => t.state === FINISHED)
          .toSorted((a, b) => pupils(a) - pupils(b))
        const count = p.people(0, one.kind).length + huts.reduce((sum, t) => sum + pupils(t), 0)
        return huts.length ? [{ ...one, hut: huts[0]!, count }] : []
      }).filter(({ hut }) => pupils(hut) < 4)
      const [next] = open.toSorted((a, b) => a.count / a.part - b.count / b.part)
      if (!next) continue
      const free = p
        .braves()
        .filter(
          o =>
            atHome(o) &&
            !taken.has(o.id) &&
            o.state !== HOUSED &&
            !o.vehicle &&
            (!o.order_state || GUARDS.includes(o.order_state))
        )
      if (free.length < 3 || p.braves().filter(atHome).length < (war.regroups ? 8 : RESERVE))
        continue
      const [first] = near(free, next.hut)
      go(first!, 1300)
      const group = seen(
        free.filter(o => apart(o, first!) < 6 * 512),
        first!
      ).slice(0, 4)
      if (!select(group)) continue
      const who = p.selected()
      go(next.hut, 1000)
      p.order(p.on(next.hut), 8, true)
      const post = next.kind === PREACHER ? ALTAR : BATTERY
      const isFar = apart(next.hut, HOME) > 14 * 512
      if (war.marches < Infinity) walk(...ROUTE.slice(isFar ? 1 : 0))
      else walk(...(isFar ? [[13, 127.5] as Point] : []), post)
      p.drop()
      for (const one of who) work.set(one.id, next.hut.id)
      say(`${who.length} go to school ${next.school}`)
    }
  }
  /** At home first, then on the next island, which has trees and where nobody raids. */
  const SITES: [number, Point][] = [
    [TEMPLE, [4.5, 127.5]],
    [FIRE_HUT, [-2.5, 11.5]],
    [FIRE_HUT, [1.5, 13.5]],
    [TEMPLE, [-2.5, 7.5]],
    [TOWER, [19.5, 0.5]],
    [FIRE_HUT, [21.5, 1.5]],
  ]
  function* architect(): Job {
    for (const [model, by] of SITES) {
      const count = p.things(BUILDING, model, 0).length
      while (p.things(BUILDING, model, 0).length <= count) {
        yield () => ready(BOAT_HOUSE) && homePlans().length < 1 && atHome(cell(...by))
        yield pause(20)
        if (!plan(model, [by, ...sites(model, by, 6)])) yield pause(300)
        yield pause(200)
        yield within(1500, () => p.things(BUILDING, model, 0).length > count)
      }
    }
  }

  if (!p.until(() => p.turn >= 17 && p.free)) return
  const their = island(cell(80, 106))
  for (let i = 0; i < SIDE * SIDE; i++) if (lands[i] === their) dakini.add(i)
  p.charge(BLAST, false)
  convert(cell(3, 14), 6)
  const dock = plan(BOAT_HOUSE, [[3.5, 10.5]], true)
  if (!dock) return
  p.kind(BRAVE)
  p.wait(4)
  for (const one of p.selected()) work.set(one.id, dock.id)
  const tree = treesBy(cell(2.5, 10.5))[0]
  if (tree) p.order(p.on(tree), 8, true)
  go(dock, 1300)
  p.order(p.at(dock, 480), 8)
  p.drop()
  const jobs = [
    storm(),
    support(),
    decoy(),
    defend(),
    explore(),
    architect(),
    staff(),
    trainer(),
    save(),
    man(),
    convoy(),
    front(),
    stroll(),
    ferry(),
    ferry(),
  ].map(job => ({
    job,
    ready: (): unknown => true,
  }))
  while (playing() && p.turn < LATEST) {
    if (game.globals.pointer_tool === BUILDING_IN_HAND) {
      // With a plan left in hand no other click would count
      press(ESCAPE, SHIFT)
      p.wait(3)
    }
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
