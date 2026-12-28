import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, LAND_BRIDGE, EARTHQUAKE, CONVERT, BLOODLUST] = [2, 3, 12, 14, 17, 20]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR] = [1, 2, 3, 4, 6]
const [BUILDING, SCENERY, PLAN] = [2, 5, 9]
const [CAMP, SCHOOL, HEAD, BALLOON_HUT] = [7, 8, 9, 15]
const [SWIMS, DYING, HOUSED, LISTENS, FIGHTS, MEETS, BLOCKED, STRUCK] = [
  2, 3, 21, 23, 25, 29, 33, 44,
]
const [ENTERS, ARRIVES] = [8, 18]
const [DAKINI, CHUMARA, MATAK] = [1, 2, 3]
const FINISHED = 2
const [INVISIBLE, INSIDE, LUSTED] = [0x1000, 0x800000, 0x80000]
/** Scan codes. */
const [ONE, SHIFT] = [0x02, 0x2a]
type Point = [number, number]
type Target = Someone | ReturnType<Quick['things']>[number]

/** From here on the Shaman waits for Bloodlust, and five Warriors are enough. */
const [RETURN, FIVE] = [900, 1210]
/** The gift comes around this turn. */
const GIFT = 1210
/** So many Dakini are left when the first three Warriors go on to the Chumara, and the others. */
const [RAID, LEAVE] = [14, 2]
const RAIDERS = 3
/** From here on everybody else fights whoever is nearest. */
const EVERYWHERE = 2700
/** A tribe with so few people comes first, before its huts fill up again. */
const FEW = 13
/** No new Braves from the field go to school after this turn. */
const LAST_CLASS = 3600

/** The Warriors wait next to their hut. */
const MUSTER: Point = [8, 9]
/** From home to the Dakini in the west. */
const WEST: Point[] = [
  [115, 14],
  [104, 19],
  [101, 30],
]
/** From home to the Chumara in the south. */
const SOUTH: Point[] = [
  [125, 122],
  [108, 119],
]
/** From there to the Matak. */
const EAST: Point[] = [
  [75, 113],
  [57, 112],
]
/** Turn and ticks: two short waits. The later fights depend strongly on them. */
const RESTS: [number, number][] = [
  [1420, 9],
  [3193, 3],
]

const short = (way: number) => (way << 16) >> 16
const point = (o: Place): Point => [o.x / 512, o.y / 512]
const c = (o: Place) => (o.x / 512).toFixed(0) + ',' + (o.y / 512).toFixed(0)
const close = (a: Place, b: Place) =>
  Math.abs((a.x >> 9) - (b.x >> 9)) <= 2 && Math.abs((a.y >> 9) - (b.y >> 9)) <= 2
/** Four by four cells. */
const area = (o: Place) => `${o.x >> 11},${o.y >> 11}`
/** On this side of the ridge. The shore at 24,110 belongs to the Matak. */
const atHome = (o: Place) => {
  const [x, y] = point(o)
  return (x < 28 || x > 108) && (y < 30 || y > 95) && !(x > 20 && x < 60 && y > 60)
}
const lusted = (o: Someone) => (o.flags3 & LUSTED) !== 0
const inside = (o: Someone) => o.state === HOUSED || (o.flags2 & INSIDE) !== 0

/**
 * Bloodlust. The gift goes to the first five Warriors. Nobody can convert them, so they kill the
 * Preachers and most of the Dakini. New Warriors follow and end up in all three villages.
 */
export function winSixteen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST) && p.turn < 9000
  /** A click on the round map takes the camera there at once. */
  const go = (to: Place, off = 1300) => {
    const { player } = p.game
    let most = 38
    for (let i = 0; i < 5; i++) {
      const { camera_x, camera_y } = player
      const x = short(to.x - camera_x) / 512
      const y = short(to.y - camera_y) / 512
      if (Math.hypot(x, y) < 12) break
      const angle = (player.camera_angle * Math.PI) / 1024
      const right = x * Math.cos(angle) - y * Math.sin(angle)
      const ahead = x * Math.sin(angle) + y * Math.cos(angle)
      const part = Math.min(1, most / Math.hypot(right, ahead)) / 1.067
      p['panel']({ x: Math.round(51 + right * part), y: Math.round(48 - ahead * part) })
      // Outside of the round map
      if (player.camera_x === camera_x && player.camera_y === camera_y) most -= 8
    }
    p.go(to, off)
  }
  const look = (x: number, y: number) => {
    const at = cell(x, y)
    go(at)
    return at
  }
  const walk = (...path: Point[]) => {
    for (const [i, [x, y]] of path.entries()) {
      const to = look(x, y)
      p.wait(2)
      p.visible({ id: 0, ...to })
      const find = [470, 1000].map(off => p.at(to, off)).find(aim => aim())
      if (find) p.order(find, 2, i < path.length - 1)
    }
  }
  let marched = 0
  const march = (to: Point) => {
    if (!p.shaman()) return
    p.drop()
    p.her()
    walk(to)
    p.drop()
    marched = p.turn
  }

  // Selecting

  /** Select him, alone or as one more. */
  const grab = (one: Thing) => {
    if (!p.visible(one) || !p.on(one)()) return false
    if (p.selected().length) p.add(one)
    else if (p.click(p.on(one), 3)) p.until(() => p.isSelected(one), 8)
    return p.isSelected(one)
  }
  const gather = (list: Someone[], many: number, by: Thing | undefined = list[0]) => {
    // The record can get another object while time passes
    const model = by && by === list[0] ? list[0].model : 0
    p.drop()
    if (!by) return 0
    go(by, 1200)
    let n = 0
    for (const one of near(list, by).slice(0, many + 3)) {
      if (n >= many) break
      if (grab(one)) n++
    }
    // Nobody can click on a Warrior behind a building. The strip takes the nearest one.
    if (!n && (model === WARRIOR || model === FIREWARRIOR)) p.kind(model, 'one')
    return p.selected().length
  }

  // Home

  /** What the Braves do who neither train nor walk freely. */
  const jobs = new Map<number, string>()
  const having = (job: string) => p.people(0).filter(o => jobs.get(o.id) === job)
  const give = (job: string) => {
    for (const one of p.selected()) jobs.set(one.id, job)
  }
  const dismiss = (job: string) => {
    for (const one of having(job)) jobs.delete(one.id)
  }
  const free = () =>
    p
      .braves()
      .filter(o => !jobs.has(o.id) && atHome(o) && o.state !== HOUSED && o.order_state !== ENTERS)
  const plans = () => p.things(PLAN, undefined, 0)
  const place = (model: number, x: number, y: number) => {
    const before = plans().map(o => o.id)
    p.build(model, cell(x, y))
    p.until(() => plans().length > before.length, 12)
    const site = plans().find(o => !before.includes(o.id))
    // The record can get another object later
    return site && { id: site.id, x: site.x, y: site.y }
  }
  /** Those who are selected bring wood to a site. */
  const supply = (site: Thing, wood: Point) => {
    const by = look(...wood)
    const [tree] = near(
      p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
      by
    )
    if (tree) p.order(p.on(tree), 8, true)
    go(site)
    p.order(p.at(site, 600), 10)
    p.drop()
  }
  const buildings = () => p.things(BUILDING, undefined, 0).filter(o => o.state === FINISHED)
  interface Site {
    job: string
    model: number
    at: Point
    wood: Point
    /** Turn. */
    from: number
    crew: number
    plan?: Thing
    done?: boolean
  }
  const sites: Site[] = [
    { job: 'camp', model: CAMP, at: [13.5, 11.5], wood: [18.5, 14.5], from: 0, crew: 6 },
    { job: 'school', model: SCHOOL, at: [7, 12], wood: [9, 15], from: 350, crew: 5 },
  ]
  const construct = () => {
    for (const site of sites) {
      const { job, crew, wood } = site
      if (site.done || p.turn < site.from) continue
      if (!site.plan) {
        const plan = place(site.model, ...site.at)
        if (!plan) {
          site.from = p.turn + 60
          continue
        }
        site.plan = plan
        return true
      }
      const { plan } = site
      if (buildings().some(o => apart(o, plan) < 700)) {
        site.done = true
        dismiss(job)
        say(`The ${job} is open`)
        return true
      }
      const missing = crew - having(job).length
      site.from = p.turn + 80
      const spare = near(free(), plan)
      if (missing <= 0 || !spare.length || !gather(spare, missing)) continue
      give(job)
      say(`${p.selected().length} more build the ${job}`)
      supply(plan, wood)
      return true
    }
    return false
  }

  const schools = () => buildings().filter(o => o.model === CAMP || o.model === SCHOOL)
  /** The building where each Brave trains. */
  const pupils = new Map<number, number>()
  const queue = (at: Thing) =>
    p.braves().filter(o => o.order_state === ENTERS && pupils.get(o.id) === at.id).length
  /** To the enemy who comes next. */
  const road = () => {
    if (p.people(DAKINI).length > 12) return WEST
    return p.people(CHUMARA).length > 18 ? SOUTH : [...SOUTH, ...EAST]
  }
  /** Those who are selected train and march on. */
  const enlist = (at: Thing, path: Point[]) => {
    for (const one of p.selected()) pupils.set(one.id, at.id)
    go(at)
    p.visible(at)
    p.order(p.on(at), 6, true)
    walk(...path)
    p.drop()
  }
  let blessed = 0
  let drilled = 0
  const drill = () => {
    if (p.turn < drilled) return false
    const open = schools().filter(o => queue(o) < 3)
    for (const at of open.toSorted((a, b) => queue(a) - queue(b))) {
      const [model, most] = at.model === CAMP ? [WARRIOR, 20] : [FIREWARRIOR, 4]
      const need = most - p.people(0, model).length - queue(at)
      if (need <= 0) continue
      const many = gather(free(), Math.min(4, need), at)
      if (!many) {
        drilled = p.turn + 40
        continue
      }
      say(`${many} train at ${c(at)}`)
      enlist(at, blessed ? road() : [MUSTER])
      return true
    }
    drilled = p.turn + 20
    return false
  }
  let strolled = 0
  /** On patrol a Brave earns nearly four times as much mana as at rest. */
  const patrol = () => {
    if (p.turn < strolled) return
    strolled = p.turn + 50
    const [one] = free().filter(o => !o.order_state)
    if (!one) return
    go(one)
    p.bravesByTask('idle')
    if (!p.selected().length) return
    p.guard(p.at(look(14, 6), 390))
    p.guard(p.at(look(16, 4), 390))
    p.drop()
    p.wait(4)
  }

  // The Shaman

  /** How many cells Convert reaches from where she stands, a little less to be sure. */
  const range = () => Math.min(24, 15.2 * (0.8 + (0.7 * (p.shaman()?.height ?? 0)) / 896))
  let converted = 0
  /** Convert the largest group of wild people in reach. A hill can hide the first choice. */
  const recruit = (least: number) => {
    const she = p.shaman()
    if (!she || she.order_state === ARRIVES || !p.shots(CONVERT) || p.turn < converted + 20)
      return false
    const left = new Set(
      p
        .people(-1, WILD)
        .filter(
          o =>
            apart(o, she) < range() * 512 &&
            (blessed || !(o.x > 20 * 512 && o.x < 60 * 512 && o.y > 60 * 512))
        )
    )
    for (let i = 0; i < 3; i++) {
      const size = (o: Someone) => [...left].filter(other => close(o, other)).length
      const [best] = [...left].toSorted((a, b) => size(b) - size(a))
      if (!best || size(best) < least) return false
      const spot = { x: best.x, y: best.y }
      const many = size(best)
      go(best)
      p.wait(2)
      p.visible(best)
      const find = () => p.on(best)() ?? p.at(spot, 700)()
      if (find()) {
        p.cast(CONVERT, find, 10)
        say(`Convert ${many} at ${c(spot)}`)
        p.drop()
        converted = p.turn
        return true
      }
      for (const one of left) if (close(one, best)) left.delete(one)
    }
    return false
  }
  /** Places she cannot reach, and until when she does not try again. */
  const avoid = new Map<string, number>()
  let goal: Place | undefined
  let stop: Place = { x: 0, y: 0 }
  /** Lead her to the next group of wild people. */
  const roam = (allowed: (o: Place) => boolean) => {
    const she = p.shaman()
    if (!she || she.order_state === ARRIVES || p.turn < marched + 40) return
    const stuck = !she.order_state && p.turn < marched + 200 && apart(she, stop) > 3 * 512
    if (goal && (she.state === BLOCKED || stuck)) {
      avoid.set(area(goal), p.turn + 900)
      goal = undefined
    }
    const wild = p.people(-1, WILD).filter(allowed)
    const size = (o: Someone) => wild.filter(other => close(o, other)).length
    const score = (o: Someone) => size(o) - 0.15 * Math.max(0, apart(o, she) / 512 - range())
    const [to] = wild
      .filter(o => (avoid.get(area(o)) ?? 0) < p.turn)
      .toSorted((a, b) => score(b) - score(a))
    if (!to) return
    const far = apart(to, she) / 512
    if (far < range() * 0.8 || (goal && apart(goal, to) < 1500 && she.order_state)) return
    goal = { x: to.x, y: to.y }
    // Nine cells before them is close enough
    const part = Math.max(0.3, 1 - 9 / far)
    stop = {
      x: (she.x + short(to.x - she.x) * part) & 0xffff,
      y: (she.y + short(to.y - she.y) * part) & 0xffff,
    }
    march(point(stop))
  }

  // The army

  const fighters = () =>
    p
      .people(0)
      .filter(
        o => (o.model === WARRIOR || o.model === FIREWARRIOR) && ![SWIMS, DYING].includes(o.state)
      )
  /** The five with Bloodlust have number keys. The others go by a number of their own. */
  const teams = new Map<number, number>()
  const number = (key: number, one: Someone) => {
    if (!gather([one], 1)) return
    const [man] = p.selected()
    p['press'](ONE + key - 1, SHIFT)
    p.wait(3)
    teams.set(key, man!.id)
    p.drop()
  }
  const goals = new Map<number, number>()
  const asked = new Map<number, number>()
  /** Give up to four fighters without work the nearest enemy, or the building he sits in. */
  const hunt = () => {
    const foes = [DAKINI, CHUMARA, MATAK]
      .flatMap(tribe => p.people(tribe))
      .filter(o => ![SWIMS, DYING, STRUCK].includes(o.state) && !(o.flags4 & INVISIBLE))
    const homes = p
      .things(BUILDING)
      .filter(o => o.tribe > 0 && o.state > 0 && o.model !== BALLOON_HUT)
    const size = [0, DAKINI, CHUMARA, MATAK].map(tribe => p.people(tribe).length)
    const taken = new Map<number, number>()
    const claim = (id: number) => taken.set(id, (taken.get(id) ?? 0) + 1)
    const stands = (id?: number) =>
      foes.some(o => o.id === id) ||
      homes.some(o => o.id === id && foes.some(foe => inside(foe) && apart(foe, o) < 900))
    /** The tribes he fights now. */
    const front = (key: number, man: Someone) => {
      const left = size[DAKINI]!
      if (lusted(man)) {
        if (left > (key <= RAIDERS ? RAID : LEAVE)) return [DAKINI]
        return [size[CHUMARA] ? CHUMARA : size[MATAK] ? MATAK : DAKINI]
      }
      return p.turn > EVERYWHERE || !left ? [DAKINI, CHUMARA, MATAK] : [DAKINI]
    }
    const choose = (key: number, man: Someone) => {
      const tribes = front(key, man)
      const shoots = man.model === FIREWARRIOR
      let best: Target | undefined
      let least = Infinity
      for (const foe of foes) {
        // Hand fighters cannot reach a balloon
        if (!tribes.includes(foe.tribe) || (foe.vehicle && !shoots)) continue
        const within = inside(foe)
        const target = within
          ? near(
              homes.filter(o => apart(o, foe) < 900),
              foe
            )[0]
          : foe
        const few = size[foe.tribe]! <= FEW
        const others = (target && taken.get(target.id)) ?? 0
        if (!target || others >= (few ? 3 : 1)) continue
        let way = apart(foe, man) / 512 + 8 * others
        if (few) way -= 20
        if (within) way += 6
        if (foe.state === LISTENS) way += 30
        const holy = foe.model === PREACHER
        if (shoots) way += foe.vehicle ? -30 : within ? 20 : holy ? -30 : 0
        // A sermon stops everybody but them and those who shoot from afar
        else if (holy) way += lusted(man) ? -23 : 25
        if (way < least) [best, least] = [target, way]
      }
      return best
    }
    const ready: [number, Someone][] = []
    for (const [key, id] of teams) {
      const man = p.people(0).find(o => o.id === id)
      if (!man) {
        teams.delete(key)
        continue
      }
      const aim = goals.get(key)
      const busy = [FIGHTS, MEETS, HOUSED, LISTENS, STRUCK, SWIMS, DYING].includes(man.state)
      if (!busy && p.turn >= (asked.get(key) ?? 0) && (!man.order_state || !stands(aim)))
        ready.push([key, man])
      else if (aim !== undefined && stands(aim)) claim(aim)
    }
    let given = 0
    for (const [key, man] of ready) {
      if (given >= 4) break
      const target = choose(key, man)
      if (!target) continue
      const { id, tribe } = target
      if (key <= 6) p.group(key, man)
      else gather([man], 1)
      if (!p.isSelected(man)) {
        asked.set(key, p.turn + 20)
        continue
      }
      go(target, 1700)
      p.visible(target)
      const find = () =>
        target.id === id && target.tribe === tribe && p.visible(target) ? p.on(target)() : undefined
      if (find()) p.order(find, 4)
      else walk(point(target))
      goals.set(key, id)
      asked.set(key, p.turn + 30)
      claim(id)
      given++
    }
    if (given) p.drop()
  }
  const enrol = () => {
    const known = new Set(teams.values())
    for (const { id, x, y } of fighters())
      if (!known.has(id) && (!atHome({ x, y }) || (x > 64 * 512 && x < 119 * 512)))
        teams.set(id + 10, id)
  }
  let called = 0
  /** Send the fighters who wait at home to the front. */
  const follow = () => {
    if (p.turn < called) return false
    const late = fighters().filter(o => atHome(o) && !o.order_state && !lusted(o))
    if (!late.length) return false
    called = p.turn + 60
    if (!gather(late, 5)) return false
    say(`${p.selected().length} go to the front`)
    walk(...road())
    p.drop()
    return true
  }
  let recalled = 0
  /** New Braves in the field go home to train. */
  const recall = () => {
    if (p.turn < recalled || p.turn > LAST_CLASS) return
    const field = p
      .braves()
      .filter(
        o =>
          !o.order_state &&
          !jobs.has(o.id) &&
          !atHome(o) &&
          ![SWIMS, DYING, LISTENS, FIGHTS, MEETS].includes(o.state) &&
          !(o.x > 20 * 512 && o.x < 70 * 512)
      )
    if (!field.length) return
    recalled = p.turn + 40
    if (!gather(field, 6)) return
    const camp = schools().find(o => o.model === CAMP)
    if (!camp) return
    say(`${p.selected().length} go home to train`)
    enlist(camp, road())
  }

  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  const [camp] = sites
  camp!.plan = place(CAMP, ...camp!.at)
  if (!camp!.plan) return
  p.kind(BRAVE)
  give('camp')
  supply(camp!.plan, camp!.wood)
  for (const spell of [LIGHTNING, LAND_BRIDGE, EARTHQUAKE]) p.charge(spell, false)

  let first = true
  /** Turn and place: her way past the groups of wild people. */
  const tour: [number, Point][] = [
    [330, [10, 124]],
    [700, [8, 119]],
  ]
  const convert = () => {
    if (first) {
      if (p.shaman()?.order_state === ARRIVES) return
      // Those closest to the head first
      const to = look(8.5, 17.5)
      p.wait(2)
      if (p.cast(CONVERT, p.at(to, 500), 8)) {
        first = false
        converted = p.turn
      }
      p.drop()
      march([17, 11])
    }
    if (first || p.turn >= RETURN) return
    const cast = recruit(p.turn < 500 ? 3 : 2)
    const [next] = tour
    if (next && (cast || p.turn > next[0])) {
      tour.shift()
      march(next[1])
    }
    if (!tour.length) roam(atHome)
  }
  /** Six of the first converts fetch Bloodlust from the head in the west. */
  const pray = () => {
    const missing = 6 - having('prayer').length
    if (first || p.turn >= RETURN || missing <= 0) return
    const list = free()
    if (list.length < Math.min(2, missing) || !gather(list, missing)) return
    const [head] = near(p.things(SCENERY, HEAD), look(115, 2))
    if (!head) return
    p.visible(head)
    if (p.on(head)()) p.order(p.on(head), 6)
    else walk([116, 3])
    give('prayer')
    say(`${having('prayer').length} pray`)
    p.drop()
  }
  let sent = 0
  /** Bring her and the first Warriors together. */
  const assemble = () => {
    const muster = cell(...MUSTER)
    const she = p.shaman()
    if (p.shots(BLOODLUST)) dismiss('prayer')
    if (she && p.turn >= RETURN && p.turn > marched + 120 && apart(she, muster) > 1500)
      march(MUSTER)
    // Somebody has to see the gift fly, or it takes 82 turns
    if (!p.shots(BLOODLUST) && p.turn > GIFT && p.turn < GIFT + 90) {
      look(115, 3)
      p.wait(4)
    }
    const squad = p.people(0, WARRIOR)
    const there = squad.filter(o => she && apart(o, she) < 4 * 512)
    const known = new Set(teams.values())
    const fresh = there.find(o => !known.has(o.id) && !o.order_state)
    if (fresh && teams.size < 6) number(teams.size + 1, fresh)
    if (
      she &&
      p.shots(BLOODLUST) &&
      teams.size >= (p.turn > FIVE ? 5 : 6) &&
      apart(she, muster) < 6 * 512
    ) {
      const size = (o: Someone) =>
        there.filter(other => Math.abs(other.x - o.x) < 700 && Math.abs(other.y - o.y) < 700).length
      const [lead] = there.toSorted((a, b) => size(b) - size(a))
      if (!lead) return
      go(lead)
      p.visible(lead)
      if (p.cast(BLOODLUST, p.on(lead), 8) || p.until(() => !p.shots(BLOODLUST), 60)) {
        p.wait(25)
        blessed = p.turn
        say(`Bloodlust for ${p.people(0).filter(lusted).length}`)
      }
      p.drop()
    } else if (squad.length >= 6 && p.turn > sent && there.length < 6) {
      sent = p.turn + 120
      p.kind(WARRIOR)
      walk(MUSTER)
      p.drop()
    }
  }

  const rests = [...RESTS]
  while (playing()) {
    const { turn } = p
    if (rests[0] && turn >= rests[0][0]) p.wait(rests.shift()![1])
    const early = p.people(0, WARRIOR).length < 6
    if (blessed) {
      enrol()
      if (!follow()) recall()
      hunt()
      if (p.turn > blessed + 20) roam(o => apart(o, cell(100, 35)) < 26 * 512)
      recruit(2)
    } else {
      convert()
      pray()
      assemble()
    }
    if (!drill() && !construct()) patrol()
    // The first Warriors need the mana more
    const saves = early && schools().length > 0
    p.charge(CONVERT, !saves && p.shots(CONVERT) < (blessed ? 1 : 4))
    if (p.turn === turn) p.wait(6)
  }
}
