import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, INVISIBILITY, HYPNOTISE, SWAMP, CONVERT, ARMAGEDDON] = [2, 6, 7, 11, 17, 18]
const [BRAVE, PREACHER, FIREWARRIOR] = [2, 4, 6]
const [BUILDING, SCENERY, PLAN] = [2, 5, 9]
const [HUT, TOWER, TEMPLE, SCHOOL, HEAD] = [1, 4, 5, 8, 9]
const FINISHED = 2
type Point = [number, number]

/** Head Hunter. Hold both approaches and send two groups through the pass under Invisibility. */
export function winEighteen(p: Quick, show = false): void {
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
  const walk = (...path: Point[]) => {
    for (const [i, point] of path.entries())
      p.order(p.at(look(...point), 470), 7, i < path.length - 1)
    p.drop()
  }
  const march = (to: Point) => {
    p.drop()
    p.her()
    walk(to)
  }
  const send = (to: Thing) => {
    p.go(to, 1300)
    if (p.visible(to)) p.order(p.on(to), 8, true)
  }
  const focus = (spell: number, previous: number) => {
    p.charge(spell, true)
    p.charge(previous, false)
  }
  const cast = (spell: number, x: number, y: number) => {
    const at = look(x, y)
    p.cast(spell, p.at(at, 360), 6)
    p.drop()
  }
  const plans = () => p.things(PLAN, undefined, 0)
  const place = (model: number, x: number, y: number) => {
    const before = plans().map(t => t.id)
    p.build(model, cell(x, y))
    p.until(() => plans().length > before.length, 12)
    return plans().find(t => !before.includes(t.id))
  }
  const huts = (...sites: Point[]) => sites.map(site => place(HUT, ...site))
  const build = (
    sites: ReturnType<typeof huts>,
    wood?: Point,
    many: 'all' | 'five' = 'all',
    wait = 3
  ) => {
    const row = sites.filter(t => !!t).filter(t => t.class === PLAN && t.tribe === 0)
    if (!row.length) return
    p.kind(BRAVE, many)
    if (wood) {
      const at = look(...wood)
      const tree = near(
        p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
        at
      )[0]
      if (tree) send(tree)
    }
    walk(...row.map((site): Point => [site.x / 512, site.y / 512]))
    p.wait(wait)
  }
  const finished = (model: number) => p.things(BUILDING, model, 0).find(t => t.state === FINISHED)
  const pair = (site: ReturnType<typeof place>, wood: Point, from?: Point) => {
    if (!site || site.class !== PLAN) return
    p.go(from ? cell(...from) : site, 1300)
    p.kind(BRAVE, 'one')
    p.click(() => ({ screen: { x: 24, y: 165 } }), 4)
    p.wait(4)
    const at = look(...wood)
    const tree = near(
      p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
      at
    )[0]
    if (tree) send(tree)
    walk([site.x / 512, site.y / 512])
    p.wait(4)
  }
  const pairs = (sites: ReturnType<typeof huts>, woods: Point[]) => {
    for (const [i, t] of sites.entries()) pair(t, woods[i]!)
  }
  const patrol = (...path: Point[]) => {
    for (const to of path) p.guard(p.at(look(...to), 390))
    p.drop()
    p.wait(4)
  }
  const train = (model: number, to: Point, onDuty = true) => {
    const trainer = finished(model)
    if (!trainer) return
    p.kind(BRAVE, 'five')
    send(trainer)
    if (onDuty) patrol(to, [to[0] - 2, to[1] + 1])
    else walk(to)
    p.wait(4)
  }
  const hire = (model: number, to: Point, task: 'idle' | 'housed' = 'idle', onDuty = true) => {
    const trainer = finished(model)
    if (!trainer) return
    p.go(trainer, 1300)
    p.bravesByTask(task)
    if (!p.selected().length) return
    send(trainer)
    if (onDuty) patrol(to, [to[0] - 2, to[1] + 1])
    else walk(to)
    p.wait(4)
  }
  const schoolBatch = (front: boolean, task?: 'idle' | 'housed') => {
    const at = front ? cell(5, 116) : cell(123, 2)
    const trainer = p
      .things(BUILDING, SCHOOL, 0)
      .find(t => t.state === FINISHED && apart(t, at) < 2800)
    if (!trainer) return
    p.go(trainer, 1300)
    if (!task) return
    p.bravesByTask(task)
    if (!p.selected().length) return
    send(trainer)
    patrol([120, 2], [118, 3])
  }
  const hidden = 0x1000
  const stock = (hut: Point, from: Point, wood: Point) => {
    const by = look(...hut)
    const home = near(
      p.things(BUILDING, HUT, 0).filter(t => t.state === FINISHED && p.visible(t)),
      by
    )[0]
    if (!home || apart(home, by) > 1600) return
    look(...from)
    p.kind(BRAVE, 'one')
    p.click(() => ({ screen: { x: 24, y: 165 } }), 4)
    p.wait(4)
    const grove = look(...wood)
    const trunk = near(
      p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
      grove
    )[0]
    if (trunk) send(trunk)
    p.go(home, 1300)
    if (p.visible(home)) p.order(p.on(home), 8)
    p.drop()
  }
  // Invisible Braves can still stop to listen to a sermon. Preachers walk right past.
  const cloak = () => {
    const nearTower = look(8, 114)
    const target = near(
      p
        .people(0, PREACHER)
        .filter(
          t => p.visible(t) && !(t.flags4 & hidden) && apart(t, nearTower) < 2300 && p.on(t)()
        ),
      nearTower
    )[0]
    if (!target) return
    p.cast(INVISIBILITY, p.on(target), 6)
    p.drop()
    reach(p.turn + 28)
  }
  let leader: Thing | undefined
  const pray = (relief = false) => {
    cloak()
    cloak()
    look(10, 109)
    p.drop()
    if (relief) {
      if (!p.box(() => p.people(0, PREACHER).filter(t => t.flags4 & hidden && p.visible(t)))) return
    } else if (leader) p.group(1, leader)
    else return
    look(32, 91)
    const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
    if (head) p.insist(p.on(head), 10)
    p.drop()
  }
  // The Tower can go up beyond the village. It makes room for four hut plans across the neck.
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  if (!reach(45)) return
  const post = place(TOWER, 8, 2)
  if (!post) return
  build([post], [6, 0], 'all', 4)
  march([9, 1])
  if (!reach(178)) return
  cast(CONVERT, 2, 126)
  if (!reach(231)) return
  cast(CONVERT, 11, 2)
  if (!reach(305)) return
  build([post], undefined, 'all', 0)
  if (!reach(440)) return
  cast(CONVERT, 6, 8)
  p.until(() => finished(TOWER), 2200)
  const first = huts([9, 125], [5, 125], [5, 4], [12, 2])
  pairs(first, [
    [8, 125],
    [5, 1],
    [5, 1],
    [13, 1],
  ])
  say('Queue the first row of huts')
  if (!reach(560)) return
  const west = huts([112, 2], [112, 126])
  pair(west[0], [110, 2], [6, 0])
  if (!reach(660)) return
  cast(CONVERT, 6, 8)
  if (!reach(705)) return
  pair(west[1], [112, 125], [2, 2])
  if (!reach(825)) return
  cast(CONVERT, 12, 6)
  if (!reach(990)) return
  cast(CONVERT, 17, 8)
  march([8, 114])
  if (!reach(1030)) return
  const lookout = place(TOWER, 19, 13)
  if (!lookout) return
  const grove = look(19, 8)
  const scout = near(
    p.braves().filter(t => p.visible(t) && p.on(t)()),
    grove
  )[0]
  if (!scout || apart(scout, grove) > 2100 || !p.pick(scout)) return
  const timber = near(
    p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
    grove
  )[0]
  if (timber) send(timber)
  walk([lookout.x / 512, lookout.y / 512])
  if (!reach(1300)) return
  const second = huts([9, 121], [5, 121], [1, 1])
  pairs(second, [
    [7, 121],
    [4, 121],
    [1, 1],
  ])
  if (!reach(1530)) return
  const grove1530 = look(7, 115)
  const lost1530 = near(
    p.people(-1).filter(t => p.visible(t) && p.on(t)()),
    grove1530
  )
  const target1530 = lost1530.toSorted(
    (a, b) =>
      lost1530.filter(t => apart(t, b) < 1500).length -
      lost1530.filter(t => apart(t, a) < 1500).length
  )[0]
  if (target1530 && p.shots(CONVERT)) cast(CONVERT, target1530.x / 512, target1530.y / 512)
  if (!reach(1800)) return
  const grove1800 = look(7, 115)
  const lost1800 = near(
    p.people(-1).filter(t => p.visible(t) && p.on(t)()),
    grove1800
  )
  const target1800 = lost1800.toSorted(
    (a, b) =>
      lost1800.filter(t => apart(t, b) < 1500).length -
      lost1800.filter(t => apart(t, a) < 1500).length
  )[0]
  if (target1800 && p.shots(CONVERT)) cast(CONVERT, target1800.x / 512, target1800.y / 512)
  focus(INVISIBILITY, CONVERT)
  if (!reach(1960)) return
  const shore = place(HUT, 19, 16)
  if (!shore) return
  p.go(shore, 1300)
  p.kind(BRAVE, 'one')
  const nearShore = look(18, 14)
  const palm = near(
    p.things(SCENERY).filter(t => t.model < 7 && p.visible(t)),
    nearShore
  )[0]
  if (palm) send(palm)
  walk([shore.x / 512, shore.y / 512])
  const temple = place(TEMPLE, 12, 124)
  if (!temple) return
  const school = place(SCHOOL, 123, 2)
  if (!school) return
  const beach = place(HUT, 16, 1)
  look(7, 1)
  build([temple], [6, 115], 'five')
  if (!reach(2200)) return
  build([school], [122, 2], 'five')
  if (!reach(2500)) return
  pair(beach, [4, 110])
  if (!reach(3050)) return
  p.charge(SWAMP, true)
  const step = place(HUT, 9, 116)
  pair(step, [8, 115])
  if (!reach(3110)) return
  hire(TEMPLE, [10, 110])
  if (!p.until(() => !!finished(SCHOOL) || p.turn >= 3650, 12000)) return
  hire(SCHOOL, [120, 2])
  if (!reach(3410)) return
  stock([0, 1], [124, 1], [122, 2])
  if (!reach(3470)) return
  hire(TEMPLE, [10, 110])
  if (!reach(3820)) return
  stock([18, 15], [19, 12], [19, 12])
  if (!reach(4050)) return
  schoolBatch(false, 'idle')
  if (!reach(4180)) return
  const eastHome = place(HUT, 23, 13)
  if (eastHome) pair(eastHome, [22, 11])
  if (!reach(4360)) return
  const forward = place(SCHOOL, 5, 116)
  if (!forward) return
  build([forward], [7, 104], 'five')
  p.charge(HYPNOTISE, true)
  if (!reach(4520)) return
  schoolBatch(false, 'idle')
  if (!reach(5200)) return
  schoolBatch(false, 'idle')
  if (!reach(5420)) return
  const extraHome = place(HUT, 23, 18)
  if (extraHome) pair(extraHome, [24, 17])
  if (!reach(5570)) return
  schoolBatch(false, 'housed')
  if (!reach(5600)) return
  p.charge(INVISIBILITY, false)
  if (!finished(TEMPLE)) return
  // Save the first seven as a group so the arriving Preachers can take the relief shift.
  const nearChurch = look(10, 110)
  const firstWave = near(
    p.people(0, PREACHER).filter(t => p.visible(t) && p.on(t)()),
    nearChurch
  )
  p.store(1, firstWave.slice(0, 7))
  leader = p.selected()[0]
  walk([8, 114])
  p.wait(4)
  // Keep the first Swamp and put the rest of the mana into Hypnotise and training.
  if (!reach(5740)) return
  p.charge(SWAMP, false)
  if (!reach(5750)) return
  schoolBatch(false, 'idle')
  if (!reach(5830)) return
  train(TEMPLE, [9, 113], false)
  if (!reach(5940)) return
  say('Send the first group through the pass')
  pray()
  if (!reach(6140)) return
  const byChapel = look(10, 110)
  const reserve = near(
    p
      .people(0, PREACHER)
      .filter(t => p.visible(t) && !(t.flags4 & hidden) && p.on(t)() && apart(t, byChapel) < 3100),
    byChapel
  )
  if (reserve.length && p.pick(reserve[0]!)) {
    for (const fellow of reserve.slice(1)) p.add(fellow)
    walk([8, 114])
  }
  if (!reach(6250)) return
  schoolBatch(false, 'housed')
  if (!reach(6460)) return
  schoolBatch(true, 'idle')
  if (!reach(6700)) return
  schoolBatch(false)
  if (!reach(7010)) return
  say('Relieve the first group before the spell runs out')
  pray(true)
  march([9, 113])
  if (!reach(7510)) return
  schoolBatch(true, 'idle')
  if (!reach(7580)) return
  schoolBatch(false, 'housed')
  if (!reach(7800)) return
  schoolBatch(true, 'housed')
  if (!reach(8150)) return
  if (!p.until(() => p.shots(ARMAGEDDON) > 0 || p.turn >= 8620, 1400)) return
  if (!p.shots(ARMAGEDDON)) return
  const frontGate = cell(5, 116)
  const retrain = near(
    p.things(BUILDING, SCHOOL, 0).filter(t => t.state === FINISHED),
    frontGate
  )[0]
  if (!retrain) return
  p.kind(PREACHER)
  send(retrain)
  patrol([120, 2], [118, 3])
  if (!reach(8165)) return
  say('Cover the Shaman as she closes on the pass')
  p.kind(FIREWARRIOR)
  patrol([14, 106], [13, 105])
  p.wait(4)
  if (!reach(8250)) return
  schoolBatch(false, 'housed')
  schoolBatch(false, 'housed')
  if (!reach(8350)) return
  p.charge(SWAMP, true)
  if (!reach(8420)) return
  march([15, 104])
  // Look for a cluster within range, especially one with Firewarriors.
  const hypnotise = () => {
    const by = look(21, 104)
    const she = p.shaman()
    if (!she) return
    const foes = near(
      p
        .people(1)
        .filter(
          t =>
            t.model > 1 &&
            t.model !== 7 &&
            ![2, 3, 21, 44].includes(t.state) &&
            !(t.flags4 & hidden) &&
            p.visible(t) &&
            apart(t, she) < 10 * 512
        ),
      by
    )
    const score = (t: Someone) => {
      const group = foes.filter(
        u => Math.abs((u.x >> 9) - (t.x >> 9)) <= 1 && Math.abs((u.y >> 9) - (t.y >> 9)) <= 1
      )
      const shooters = group.filter(u => u.model === FIREWARRIOR)
      return (
        Math.min(6, shooters.length) * 4 +
        Math.min(6, group.length) +
        (t.model === FIREWARRIOR ? 1 : 0) -
        Math.max(0, apart(t, she) / 512 - 7) * 0.55
      )
    }
    const target = foes
      .toSorted((a, b) => score(b) - score(a))
      .find(t => p.on(t)() && score(t) >= 1)
    if (!target || !p.shots(HYPNOTISE)) return
    p.cast(HYPNOTISE, p.on(target), 8)
    p.drop()
  }
  if (!reach(8540)) return
  look(21, 104)
  cast(SWAMP, 19, 104)
  // Watch the gap for a second group. Cast only if they are visible and in range.
  say('Take the reinforcements as they approach the pass')
  for (const turn of [8600, 8650, 8700]) {
    if (!reach(turn)) return
    hypnotise()
  }
  if (!reach(8746)) return
  const she = p.shaman()
  if (!she) return
  say('Call Armageddon while the recruits are still with Blue')
  look(she.x / 512, she.y / 512)
  cast(ARMAGEDDON, (she.x / 512 + 126) % 128, (she.y / 512 + 2) % 128)
  reach(p.turn + 1800)
}
