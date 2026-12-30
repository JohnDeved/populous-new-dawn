import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, SWARM, FIRESTORM, LAND_BRIDGE, ANGEL, CONVERT] = [2, 5, 8, 12, 13, 17]
const [BRAVE, WARRIOR] = [2, 3]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [CAMP, HEAD] = [7, 9]
const [SWIMS, DYING] = [2, 3]
const [DAKINI, CHUMARA, MATAK] = [1, 2, 3]

/** Attacked From All Sides. */
export function winFourteen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 6000) && playing()
  const walk = (x: number, y: number, more = false) => {
    const to = cell(x, y)
    p.go(to, 1500)
    p.order(p.at(to, 560), 8, more)
  }
  const march = (...places: [number, number][]) => {
    p.drop()
    p.her()
    places.forEach(([x, y], i) => walk(x, y, i < places.length - 1))
  }
  const spell = (n: number, x: number, y: number, off = 430) => {
    const at = cell(x, y)
    p.go(at, 1400)
    const result = p.cast(n, p.at(at, off), 8)
    p.drop()
    say('spell ' + n + ' at ' + x + ',' + y + ' ' + result)
    return result
  }
  const nearSite = (kind: number, model: number, at: Place) =>
    near(
      p.things(kind, model).filter(o => apart(o, at) < 2 * 512 && p.visible(o)),
      at
    )[0]
  const send = (one: Thing | undefined, more = false) => {
    if (one) p.order(p.on(one), 10, more)
  }
  const train = (x: number, y: number, tx: number, ty: number) => {
    if (!p.build(CAMP, cell(x, y))) return false
    p.until(() => p.things(PLAN, undefined, 0).length, 16)
    const plan = p.things(PLAN, undefined, 0)[0]
    if (!plan) return false
    const tree = near(
      p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
      cell(tx, ty)
    )[0]
    p.kind(BRAVE)
    if (tree) send(tree, true)
    p.go(plan, 1400)
    p.order(p.at(plan, 480), 8)
    say('Camp ' + plan.x / 512 + ',' + plan.y / 512)
    return true
  }
  if (!p.until(() => p.free && p.turn >= 19)) return
  p.charge(BLAST, false)
  train(47, 18, 44, 10)
  if (!reach(55)) return
  spell(CONVERT, 48.5, 17.5)
  if (!reach(71)) return
  march([46, 31])
  if (!reach(141)) return
  spell(CONVERT, 46.5, 31.5)
  if (!reach(180)) return
  p.drop()
  const grove = cell(47, 31)
  p.go(grove, 1400)
  const crew = p.braves().filter(o => apart(o, grove) < 3100 && p.visible(o))
  const plan = p.things(PLAN, undefined, 0)[0]
  if (plan && crew.length && p.box(() => crew)) {
    const tree = near(
      p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
      cell(44, 28)
    )[0]
    if (tree) send(tree, true)
    p.go(plan, 1400)
    p.order(p.at(plan, 480), 8)
  }
  if (!p.until(() => p.shots(CONVERT), 600)) return
  spell(CONVERT, 42.5, 39.5)
  if (!p.until(() => p.shots(CONVERT), 600)) return
  spell(CONVERT, 48.5, 29.5)
  p.charge(LAND_BRIDGE, true)
  p.charge(CONVERT, false)
  if (!reach(p.turn + 12)) return
  march([36, 120])
  const camp = () => p.things(BUILDING, CAMP, 0).find(o => o.state === 2)
  if (!p.until(() => camp() || p.turn >= 930)) return
  const school = camp()
  if (school) {
    p.go(school, 1400)
    p.kind(BRAVE)
    send(school, true)
    walk(34, 8, true)
    walk(35, 122)
    say('train and march')
  }
  if (!reach(1020)) return
  march([36, 119])
  if (!p.until(() => p.shots(LAND_BRIDGE), 3000)) return
  p.charge(BLAST, true)
  p.charge(LAND_BRIDGE, false)
  spell(LAND_BRIDGE, 42.5, 109.5)
  if (!reach(p.turn + 70)) return
  march([40.8, 107.3], [42, 91])
  p.wait(8)
  p.kind(WARRIOR)
  walk(36, 120, true)
  walk(41, 108, true)
  walk(41, 86)
  if (!reach(1770)) return
  march([41, 108], [40, 89])
  const enemy = (one: Someone, tribe: number) =>
    one.tribe === tribe &&
    one.class === PERSON &&
    ![SWIMS, DYING, 44].includes(one.state) &&
    !(one.flags4 & 0x1020) &&
    p.visible(one)
  const foes = (tribe: number) => p.people(tribe).filter(o => enemy(o, tribe))
  const hit = (tribe: number, x: number, y: number, building = false, move = true) => {
    const at = cell(x, y)
    p.go(at, 1150)
    if (!p.people(0, WARRIOR).length) return
    p.kind(WARRIOR)
    const target = near(foes(tribe), at)[0]
    const home = near(
      p.things(BUILDING, undefined, tribe).filter(o => p.visible(o) && o.state === 2),
      at
    )[0]
    if (target && (!building || !home)) {
      say(
        'Attack ' +
          target.model +
          ' @ ' +
          (target.x / 512).toFixed(1) +
          ',' +
          (target.y / 512).toFixed(1)
      )
      p.order(() => (enemy(target, tribe) ? p.on(target)() : undefined), 5)
    } else if (home) {
      say(
        'Siege ' + home.model + ' @ ' + (home.x / 512).toFixed(1) + ',' + (home.y / 512).toFixed(1)
      )
      p.order(p.on(home), 6)
    } else if (move) walk(x, y)
    p.wait(5)
  }
  if (!reach(1960)) return
  p.charge(LAND_BRIDGE, true)
  p.charge(BLAST, false)
  march([31, 81])
  p.wait(6)
  hit(CHUMARA, 31, 78)
  if (!reach(2180)) return
  spell(BLAST, 28.2, 78.5)
  if (!reach(2220)) return
  spell(BLAST, 29.3, 78.6)
  if (!reach(2280)) return
  hit(CHUMARA, 31, 77)
  if (!reach(2360)) return
  spell(BLAST, 34.2, 74.9)
  if (!reach(2420)) return
  hit(CHUMARA, 28, 78)
  if (!reach(2580)) return
  hit(CHUMARA, 35, 74)
  if (!reach(2720)) return
  hit(CHUMARA, 32, 87)
  if (!reach(2790)) return
  p.charge(19, false)
  march([41, 104], [36, 120], [34, 8], [50.5, 12.5])
  p.wait(8)
  p.kind(WARRIOR)
  walk(41, 104, true)
  walk(36, 120, true)
  walk(34, 8, true)
  walk(13, 25, true)
  walk(114, 44)
  if (!reach(2880)) return
  p.charge(19, false)
  if (!reach(3010)) return
  march([41, 104], [36, 120], [25, 8], [17, 19], [4, 32], [114, 43])
  if (!reach(3360)) return
  march([17, 19], [4, 32], [114, 43])
  if (!reach(3570)) return
  march([110, 47])
  if (!reach(3780)) return
  hit(DAKINI, 109, 48)
  if (!reach(3950)) return
  p.go(cell(110, 45), 1400)
  p.charge(CONVERT, true)
  if (!reach(3990)) return
  hit(DAKINI, 106, 46)
  if (!reach(4040)) return
  march([111, 49])
  const blastPriest = () => {
    const she = p.shaman()
    if (!she) return
    const priest = near(
      foes(DAKINI).filter(o => o.model === 4),
      she
    )[0]
    if (!priest || !p.shots(BLAST)) return
    const success = p.cast(BLAST, () => (enemy(priest, DAKINI) ? p.on(priest)() : undefined), 6)
    p.drop()
    say('Aim at preacher ' + success)
  }
  for (const t of [
    4110, 4150, 4200, 4240, 4290, 4330, 4380, 4450, 4520, 4600, 4670, 4750, 4850, 4980, 5100,
  ]) {
    if (!reach(t)) return
    p.go(cell(108, 49), 1300)
    blastPriest()
    if ([4150, 4380, 4520, 4750, 4980].includes(t)) hit(DAKINI, 107, 48)
  }
  if (!reach(5130)) return
  p.charge(CONVERT, false)
  march([46, 28])
  if (!reach(5220)) return
  spell(CONVERT, 48.5, 26.5)
  if (!reach(5380)) return
  spell(CONVERT, 38.5, 40.5)
  if (!reach(5450)) return
  p.kind(WARRIOR)
  walk(51, 12)
  if (!reach(5540)) return
  const school2 = camp()
  if (school2) {
    p.go(school2, 1200)
    p.kind(BRAVE)
    send(school2, true)
    walk(51, 12)
  }
  march([51, 12])
  if (!reach(5700)) return
  spell(LAND_BRIDGE, 60.5, 12.5)
  if (!reach(5990)) return
  p.charge(FIRESTORM, false)
  const head = cell(76.5, 0.5)
  p.kind(WARRIOR)
  walk(61, 13, true)
  walk(71, 7)
  if (!reach(6080)) return
  march([61, 13], [68, 6])
  if (!reach(6180)) return
  march([68, 6])
  if (!reach(6350)) return
  if (!p.until(() => p.shots(LAND_BRIDGE), 2000)) return
  p.charge(SWARM, true)
  p.charge(LAND_BRIDGE, false)
  spell(LAND_BRIDGE, 78.5, 126.5)
  if (!reach(p.turn + 75)) return
  p.kind(WARRIOR)
  p.go(head, 1500)
  send(nearSite(SCENERY, HEAD, head))
  if (!reach(p.turn + 150)) return
  p.go(head, 1300)
  p.charge(FIRESTORM, false)
  if (!p.until(() => p.shots(ANGEL), 2400)) return
  spell(ANGEL, 67, 13)
  p.go(cell(69, 41), 1200)
  if (!reach(7200)) return
  p.kind(WARRIOR)
  walk(68, 20)
  if (!reach(7560)) return
  march([68, 26])
  if (!reach(7630)) return
  p.kind(WARRIOR)
  walk(73, 32)
  if (!reach(7730)) return
  spell(SWARM, 64.5, 33.5)
  if (!reach(7770)) return
  spell(SWARM, 75.5, 37.5)
  if (!reach(7800)) return
  hit(MATAK, 69, 41)
  if (!reach(7890)) return
  hit(MATAK, 70, 37)
  if (!reach(8040)) return
  hit(MATAK, 67, 40)
  if (!reach(8200)) return
  hit(MATAK, 74, 43)
  if (!reach(8360)) return
  hit(MATAK, 76, 37)
  if (!p.until(() => p.shaman() || !playing(), 1200)) return
  march([61, 13], [67, 26])
  if (!reach(8540)) return
  spell(SWARM, 63.5, 33.5)
  if (!reach(8690)) return
  spell(SWARM, 72.5, 37.5)
  if (!reach(8750)) return
  hit(MATAK, 68, 41)
  if (!reach(8960)) return
  hit(MATAK, 63, 38)
  if (!reach(9170)) return
  const cliff = cell(56.4, 17.2)
  for (const time of [9170, 9230, 9280, 9340, 9390, 9460, 9560, 9690, 9800]) {
    if (!reach(time)) return
    p.go(cliff, 1200)
    const target = near(foes(MATAK), cliff)[0]
    if (target && p.shots(BLAST)) {
      p.cast(BLAST, () => (enemy(target, MATAK) ? p.on(target)() : undefined), 8)
      p.drop()
      say('Blast the last pursuit')
    }
    if (time === 9230 || time === 9460) hit(MATAK, 56, 17)
  }
  reach(11600)
}
