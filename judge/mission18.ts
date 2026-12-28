import { LOST } from '../game/situation.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, FIRESTORM, SWAMP, CONVERT] = [2, 3, 8, 11, 17]
const [BRAVE, WARRIOR, PREACHER, FIREWARRIOR] = [2, 3, 4, 6]
const [BUILDING, SCENERY, PLAN] = [2, 5, 9]
const [HUT, TOWER, TEMPLE, SCHOOL] = [1, 4, 5, 8]
const FINISHED = 2
type Point = [number, number]

/** Head Hunter. Hold both approaches and let the Dakini call the final battle. */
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
  const gather = () => {
    for (const kind of [PREACHER, FIREWARRIOR, WARRIOR]) {
      if (!p.people(0, kind).length) continue
      p.kind(kind)
      walk([8, 1])
      p.wait(4)
    }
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
  focus(FIRESTORM, CONVERT)
  if (!reach(1100)) return
  const second = huts([9, 121], [5, 121], [1, 1], [13, 125])
  if (!reach(1450)) return
  build([...first, ...second])
  if (!reach(2150)) return
  const temple = place(TEMPLE, 16, 2)
  const guard = place(TOWER, 8, 109)
  const beach = huts([5, 117])
  build([temple, ...second, ...beach, guard])

  // Leave Preachers on the pass to turn the first attackers. Check the head in the hills.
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
  if (!reach(7200)) return
  focus(LIGHTNING, FIRESTORM)
  train(SCHOOL, [10, 108])

  // The next wave must cover the other approach, where boats land behind us.
  if (!reach(8300)) return
  train(SCHOOL, [9, 1])
  train(TEMPLE, [9, 1])
  if (!reach(9600)) return
  train(SCHOOL, [9, 1])
  focus(FIRESTORM, LIGHTNING)
  for (const turn of [11100, 12700, 14000]) {
    if (!reach(turn)) return
    train(SCHOOL, [9, 1])
  }
  if (!reach(15000)) return
  focus(SWAMP, FIRESTORM)
  if (!reach(17500)) return
  gather()
  train(SCHOOL, [8, 1])
  say('Cover the withdrawal with two Swamps')
  march([12, 106])
  if (!reach(18300)) return
  cast(SWAMP, 18, 104)
  if (!reach(18400)) return
  cast(SWAMP, 20, 104)
  if (!reach(18600)) return
  cast(FIRESTORM, 24, 103)
  if (!reach(18900)) return
  march([7, 3])
  for (let turn = 19000; turn < 28000; turn += 500) {
    if (!reach(turn)) return
    if (p.game.state.armageddon) {
      say('The Dakini cast Armageddon')
      reach(p.turn + 2000)
      return
    }
    look(9, 1)
    if (turn % 1500 === 0 && p.braves().length > 4) train(SCHOOL, [8, 1])
    if (turn === 21500) gather()
  }
}
