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
  const train = (model: number, to: Point) => {
    const school = finished(model)
    if (!school) return
    p.kind(BRAVE, 'five')
    send(school)
    walk(to)
    p.wait(4)
  }
  const muster = (kind: number, to: Point) => {
    if (!p.people(0, kind).length) return
    p.kind(kind)
    walk(to)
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
  build(first, [8, 125])
  say('Queue the first row of huts')
  if (!reach(610)) return
  cast(CONVERT, 4, 110)
  if (!reach(770)) return
  cast(CONVERT, 9, 115)
  if (!reach(920)) return
  cast(CONVERT, 15, 107)
  focus(INVISIBILITY, CONVERT)
  if (!reach(1100)) return
  const second = huts([9, 121], [5, 121], [1, 1], [13, 125])
  if (!reach(1450)) return
  build([...first, ...second])
  if (!reach(2150)) return
  const temple = place(TEMPLE, 16, 2)
  const guard = place(TOWER, 8, 109)
  const beach = huts([5, 117])
  build([temple, ...second, ...beach, guard])

  // Gather Preachers near the pass and check the head in the hills.
  if (!reach(3500)) return
  const hill = huts([9, 116])
  const school = place(SCHOOL, 123, 2)
  build([guard, school, ...second, ...beach, ...hill], [122, 2])
  train(TEMPLE, [10, 110])
  look(32, 91)
  if (!reach(5000)) return
  const ridge = huts([6, 111], [12, 109], [112, 2])
  build([guard, ...beach, ...hill, ...ridge], [6, 115], 'five')
  train(SCHOOL, [10, 109])
  if (!reach(6200)) return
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
  if (!reach(6600)) return
  train(TEMPLE, [8, 114])
  if (!reach(7300)) return
  muster(PREACHER, [8, 114])
  if (!reach(7630)) return
  pray()
  say('Send the first group through the pass')
  // Only 40 turns of Invisibility to spare before the walk. Keep the first group
  // praying and send another box of Preachers as soon as five are ready.
  for (const turn of [7760, 8320]) {
    if (!reach(turn)) return
    train(TEMPLE, [8, 114])
  }
  if (!reach(8770)) return
  pray(true)
  say('Relieve the first group before the spell runs out')
  if (!reach(9180)) return
  train(SCHOOL, [9, 1])
  look(32, 91)
  if (!reach(10000)) return
  train(SCHOOL, [9, 1])
  if (!reach(10500)) return
  focus(SWAMP, INVISIBILITY)
  if (!p.shots(ARMAGEDDON)) return
  muster(FIREWARRIOR, [9, 1])
  muster(PREACHER, [8, 1])
  for (const turn of [11200, 12300, 13300]) {
    if (!reach(turn)) return
    train(SCHOOL, [9, 1])
  }
  // Thin the Dakini ranks before the arena. Firewarriors cover the pass.
  if (!reach(13600)) return
  march([13, 106])
  for (const [turn, x, y] of [
    [14000, 18, 104],
    [14100, 20, 105],
    [14200, 22, 105],
  ]) {
    if (!reach(turn)) return
    cast(SWAMP, x, y)
  }
  if (!reach(14400)) return
  train(SCHOOL, [9, 1])
  muster(PREACHER, [12, 106])
  muster(FIREWARRIOR, [11, 107])
  focus(HYPNOTISE, SWAMP)
  for (const turn of [15300, 16100]) {
    if (!reach(turn)) return
    train(SCHOOL, [9, 1])
  }
  if (!reach(16500)) return
  say('Cast Armageddon at home')
  look(117.5, 126.5)
  cast(ARMAGEDDON, 118.5, 1.5)
  reach(p.turn + 2000)
}
