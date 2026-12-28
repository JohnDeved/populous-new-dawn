import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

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
  const pair = (site: ReturnType<typeof place>, wood: Point) => {
    if (!site || site.class !== PLAN) return
    p.go(site, 1300)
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
  // The Tower can go up beyond the village. It makes room for four hut plans across the neck.
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  if (!reach(45)) return
  const post = place(TOWER, 8, 2)
  if (!post) return
  build([post], [6, 0], 'all', 4)
  march([9, 1])
  if (!reach(195)) return
  cast(CONVERT, 10, 3)
  if (!reach(263)) return
  cast(CONVERT, 13, 1)
  if (!reach(305)) return
  build([post], undefined, 'all', 0)
  march([8, 114])
  if (!reach(440)) return
  cast(CONVERT, 4, 110)
  p.until(() => finished(TOWER), 2200)
  const first = huts([9, 125], [5, 125], [5, 4], [12, 2])
  pairs(first, [
    [8, 125],
    [5, 1],
    [5, 1],
    [13, 1],
  ])
  say('Queue the first row of huts')
  if (!reach(660)) return
  cast(CONVERT, 4, 110)
  if (!reach(825)) return
  cast(CONVERT, 9, 115)
  if (!reach(995)) return
  cast(CONVERT, 15, 107)
  focus(INVISIBILITY, CONVERT)
  if (!reach(1360)) return
  const second = huts([9, 121], [5, 121], [1, 1], [1, 125])
  pairs(second, [
    [7, 121],
    [4, 121],
    [1, 1],
    [1, 125],
  ])
  if (!reach(1960)) return
  const temple = place(TEMPLE, 5, 117)
  if (!temple) return
  const guard = place(TOWER, 8, 109)
  const beach = place(HUT, 16, 1)
  build([temple, guard], [6, 115], 'five')
  if (!reach(2560)) return
  pair(beach, [13, 1])
  if (!reach(3050)) return
  const step = place(HUT, 9, 116)
  const school = place(SCHOOL, 123, 2)
  build([school], [122, 2], 'five')
  pair(step, [8, 115])
  train(TEMPLE, [10, 110])
  look(32, 91)
  if (!reach(3650)) return
  train(TEMPLE, [10, 110])
  p.charge(SWAMP, true)
  if (!reach(4080)) return
  const ridge = huts([6, 111], [12, 109], [112, 2])
  pairs(ridge, [
    [6, 115],
    [14, 111],
    [113, 2],
  ])
  train(SCHOOL, [10, 109])
  if (!reach(4700)) return
  p.charge(HYPNOTISE, true)
  const west = huts([118, 2], [114, 2], [109, 2])
  pairs(west, [
    [117, 2],
    [114, 1],
    [110, 2],
  ])
  if (!reach(5350)) return
  train(SCHOOL, [10, 109])
  // Invisible Braves can still stop to listen to a sermon. Preachers walk right past.
  const hidden = 0x1000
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
  const pray = (relief = false) => {
    cloak()
    cloak()
    look(10, 109)
    p.drop()
    if (relief) {
      if (!p.box(() => p.people(0, PREACHER).filter(t => t.flags4 & hidden && p.visible(t)))) return
    } else p.kind(PREACHER)
    look(32, 91)
    const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
    if (head) p.insist(p.on(head), 10)
    p.drop()
  }
  if (!finished(TEMPLE) || !reach(6200)) return
  p.kind(PREACHER)
  walk([8, 114])
  p.wait(4)
  if (!reach(6430)) return
  train(TEMPLE, [9, 113], false)
  if (!reach(6540)) return
  say('Send the first group through the pass')
  pray()
  for (const turn of [6830, 7060]) {
    if (!reach(turn)) return
    train(TEMPLE, [9, 113], false)
  }
  if (!reach(7550)) return
  say('Relieve the first group before the spell runs out')
  pray(true)
  p.charge(INVISIBILITY, false)
  // Queue a patrol behind each trip to the school. Keep both approaches covered.
  const reinforce = (...turns: number[]) => {
    for (const turn of turns) {
      if (!reach(turn)) return false
      train(SCHOOL, [120, 2])
    }
    return true
  }
  if (!reinforce(7810, 8460) || !reach(8690)) return
  // Save two Swamps and finish charging Hypnotise. At full stock, more mana
  // goes to training on each payment (pay_rest_to_schools).
  p.charge(SWAMP, false)
  if (!reinforce(9110) || !reach(9230) || !p.shots(ARMAGEDDON)) return
  p.kind(PREACHER)
  patrol([16, 126], [17, 125])
  p.kind(FIREWARRIOR)
  patrol([120, 3], [119, 2])

  // Leave the builders alone and take idle Braves first. Top up the school from the huts.
  const batch = (turn: number, task: 'idle' | 'housed') => {
    if (!reach(turn)) return false
    const trainer = finished(SCHOOL)
    if (!trainer) return false
    p.go(trainer, 1300)
    p.bravesByTask(task)
    if (p.selected().length) {
      send(trainer)
      patrol([120, 2], [118, 3])
    }
    return true
  }
  for (const [turn, task] of [
    [9450, 'idle'],
    [9630, 'housed'],
    [9830, 'idle'],
    [9980, 'housed'],
    [10200, 'housed'],
    [10700, 'housed'],
    [11000, 'idle'],
    [11175, 'housed'],
    [11430, 'housed'],
    [11600, 'idle'],
    [11900, 'housed'],
  ] as const) {
    if (!batch(turn, task)) return
  }

  if (!reach(12100)) return
  say('Cover the Shaman as she closes on the Dakini patrol')
  march([14, 106])
  p.kind(FIREWARRIOR)
  patrol([13, 106], [12, 105])
  p.wait(4)
  if (!reach(12510)) return
  p.charge(SWAMP, true)
  look(20, 104)
  cast(SWAMP, 19, 104)
  // Target visible followers as they move around the first Swamp. Catch
  // the Firewarriors on the near side first, then the group behind them.
  for (const [turn, y] of [
    [12548, 106],
    [12595, 103],
    [12640, 104],
  ] as const) {
    if (!reach(turn)) return
    look(20, 104)
    const at = look(20, y)
    const target = near(
      p.people(1).filter(t => t.model !== 7 && p.visible(t) && p.on(t)()),
      at
    )[0]
    if (!target) continue
    p.cast(HYPNOTISE, p.on(target), 12)
    p.drop()
  }
  if (!reach(12690)) return
  look(20, 104)
  cast(SWAMP, 21, 102)
  if (!reach(12840)) return
  const she = p.shaman()
  if (!she) return
  say('Cast Armageddon while the recruits still count toward Blue’s army')
  look(she.x / 512, she.y / 512)
  cast(ARMAGEDDON, (she.x / 512 + 1) % 128, (she.y / 512 + 3) % 128)
  reach(p.turn + 1800)
}
