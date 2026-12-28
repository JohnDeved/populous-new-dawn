import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, FIRESTORM, LAND_BRIDGE, EARTHQUAKE, CONVERT, BLOODLUST] = [
  2, 3, 8, 12, 14, 17, 20,
]
const [BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [2, 3, 4, 6, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [HUT, TOWER, TEMPLE, CAMP, HEAD] = [1, 4, 5, 7, 9]
const [SWIMS, DYING, HOUSED, STRUCK] = [2, 3, 21, 44]
const [DAKINI, CHUMARA, MATAK] = [1, 2, 3]
const [FINISHED, INVISIBLE] = [2, 0x1000]
type Point = [number, number]

/** Bloodlust. Open a pass to the Matak while the new Braves build the village. */
export function winSixteen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 6000) && playing()
  const look = (x: number, y: number, close = 1300) => {
    const at = cell(x, y)
    p.go(at, close)
    return at
  }
  const release = () => {
    p.drop()
    p.wait(3)
  }
  const walk = (...path: Point[]) => {
    path.forEach(([x, y], i) => p.order(p.at(look(x, y), 440), 8, i < path.length - 1))
    release()
  }
  const march = (...path: Point[]) => {
    p.drop()
    p.her()
    walk(...path)
  }
  const send = (to: Thing, queue = false) => {
    p.go(to, 1300)
    p.order(p.on(to), 8, queue)
    if (!queue) release()
  }
  const focus = (from: number, to: number) => {
    p.charge(to, true)
    p.charge(from, false)
  }
  const cast = (spell: number, x: number, y: number) => {
    const where = look(x, y)
    if (!p.shots(spell)) return
    p.cast(spell, p.at(where, 360), 6)
    p.drop()
  }
  const plans = () => p.things(PLAN, undefined, 0)
  const place = (model: number, x: number, y: number) => {
    const before = plans().map(o => o.id)
    p.build(model, cell(x, y))
    p.until(() => plans().length > before.length, 15)
    return plans().find(o => !before.includes(o.id))
  }
  const huts = (...sites: Point[]) => sites.map(([x, y]) => place(HUT, x, y)).filter(o => !!o)
  const build = (sites: ReturnType<typeof huts>) => {
    const row = sites.filter(o => o.class === PLAN && o.tribe === 0)
    if (!row.length) return
    p.kind(BRAVE)
    row.forEach((site, i) => {
      p.go(site, 1250)
      p.order(p.at(site, 480), 5, i < row.length - 1)
    })
    release()
  }
  const camp = () => p.things(BUILDING, CAMP, 0).find(o => o.state === FINISHED)
  const train = (...path: Point[]) => {
    const school = camp()
    if (!school) return
    send(school, true)
    walk(...path)
  }
  const exposed = (one: Someone, tribe: number) =>
    one.class === PERSON &&
    one.tribe === tribe &&
    !(one.flags4 & INVISIBLE) &&
    ![SWIMS, DYING, HOUSED, STRUCK].includes(one.state) &&
    p.visible(one)
  const enemies = (tribe: number) => p.people(tribe).filter(o => exposed(o, tribe))
  const standing = (tribe: number) =>
    p
      .things(BUILDING, undefined, tribe)
      .filter(o => o.model <= TOWER && o.state === FINISHED && p.visible(o))
  const warriors = () => p.people(0, WARRIOR)
  const attack = (tribe: number, x: number, y: number) => {
    const at = look(x, y)
    const lead = near(warriors(), at)[0]
    if (!lead) return
    const target = near(enemies(tribe), lead)[0] ?? near(standing(tribe), at)[0]
    if (!target) return
    const { id, model, class: kind } = target
    const seen = () =>
      target.id === id &&
      target.model === model &&
      target.tribe === tribe &&
      target.class === kind &&
      p.visible(target)
    p.kind(WARRIOR)
    if (p.visible(target)) {
      p.order(() => (seen() ? p.on(target)() : undefined), 2)
      release()
    }
  }

  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  const site = place(CAMP, 13.5, 11.5)
  if (!site) return
  p.kind(BRAVE)
  const wood = look(18.5, 14.5)
  const tree = near(
    p.things(SCENERY).filter(o => o.model < 7 && p.visible(o) && apart(o, wood) < 1536),
    wood
  )[0]
  if (tree) send(tree, true)
  p.go(site, 1250)
  p.order(p.at(site, 480), 8)
  release()
  say('Bring wood to the Warrior Hut')

  if (!reach(69)) return
  look(21, 17)
  cast(CONVERT, 21, 17)
  if (!reach(100)) return
  march([11, 14])
  if (!reach(175)) return
  look(8, 18)
  p.until(() => p.shots(CONVERT), 900)
  cast(CONVERT, 8, 18)
  if (!reach(p.turn + 12)) return
  march([7, 124])
  if (!reach(220)) return
  // Leave the builders alone. The six new Braves can finish the prayer on their own.
  for (const [x, y] of [
    [21, 17],
    [8, 18],
  ]) {
    p.drop()
    const to = look(x, y, 850)
    const picked = p.box(() => p.braves().filter(o => apart(o, to) < 5 * 512 && p.visible(o)))
    p.wait(4)
    if (!picked) continue
    const hill = look(115, 2)
    const head = near(
      p.things(SCENERY, HEAD).filter(o => p.visible(o) && apart(o, hill) < 2048),
      hill
    )[0]
    if (head) send(head)
  }
  say('Send both groups for Bloodlust')
  if (!reach(350)) return
  look(8, 117)
  if (p.shots(CONVERT)) cast(CONVERT, 9, 118)
  if (!reach(410)) return
  look(3, 105)
  focus(CONVERT, LAND_BRIDGE)
  if (!reach(564)) return
  march([22, 126])
  look(13, 11)
  p.wait(15)
  if (!p.until(camp, 2000) || !reach(710)) return
  p.kind(BRAVE, 'five')
  p.wait(4)
  const extra = near(
    p.braves().filter(o => !p.isSelected(o) && p.visible(o)),
    cell(14, 9)
  )[0]
  if (extra) p.add(extra)
  train([22, 126])
  const village = huts([13, 6], [9, 10], [9, 6], [17, 4], [12, 2], [22, 2])
  if (!reach(1260)) return
  look(115, 2)
  if (!reach(1650)) return
  build(village)
  if (!reach(1750)) return
  p.kind(WARRIOR)
  walk([22, 126])
  march([22, 126])
  look(30, 126)
  if (!p.until(() => p.shots(LAND_BRIDGE), 3500)) return
  const ridge = p.turn
  focus(LAND_BRIDGE, CONVERT)
  p.wait(8)
  // Pan beyond the ridge and click back toward it so the peak cannot cover the target.
  look(31, 126, 600)
  p.wait(9)
  p.drop()
  look(33, 125, 600)
  p.wait(9)
  if (!p.cast(LAND_BRIDGE, p.at(cell(29.5, 126.5), 340), 8)) return
  p.drop()
  say('Open the pass to the Matak')
  if (!reach(ridge + 72)) return
  p.kind(WARRIOR)
  walk([32, 124], [46, 112])
  march([33, 126], [42, 119])
  if (!reach(ridge + 185)) return
  look(48, 1)
  cast(CONVERT, 49, 1)
  focus(CONVERT, EARTHQUAKE)
  if (!reach(ridge + 260)) return
  march([46, 114])

  // Follow the builders across the hills. Start a second row of huts back home.
  const hills: Point[] = [
    [46, 114],
    [47, 117],
    [46, 112],
    [42, 110],
    [48, 107],
    [55, 112],
    [49, 110],
    [45, 114],
    [40, 109],
    [56, 113],
    [46, 117],
    [45, 112],
    [54, 115],
    [36, 106],
    [40, 103],
    [47, 112],
    [55, 114],
    [42, 112],
    [36, 104],
    [50, 118],
  ]
  for (const [i, hill] of hills.entries()) {
    if (!reach(ridge + 340 + i * 110)) return
    attack(MATAK, ...hill)
    if (i === 9)
      build(huts([5, 10], [4, 6], [4, 2], [8, 126], [12, 125], [16, 126], [2, 13], [0, 9]))
  }
  if (!reach(ridge + 2550)) return
  say('Return through the pass')
  // Bring the veterans through the pass. One new recruit fills out the group of six.
  focus(EARTHQUAKE, LIGHTNING)
  p.kind(WARRIOR)
  walk([32, 125], [22, 126], [9, 9])
  march([32, 125], [22, 126], [9, 9])
  if (!reach(4510)) return
  look(13, 11)
  p.kind(BRAVE, 'five')
  train([9, 9])
  if (!reach(4700)) return
  const muster = look(8, 8)
  if (!reach(4810)) return
  const point = near(
    warriors().filter(o => p.visible(o) && apart(o, muster) < 2048),
    muster
  )[0]
  if (point && p.shots(BLOODLUST)) {
    p.cast(BLOODLUST, p.on(point), 5)
    p.drop()
    if (!reach(p.turn + 14)) return
  }
  p.kind(WARRIOR)
  walk([0, 13], [113, 15])
  march([1, 13], [115, 14])
  say('Meet the Dakini at the pass')

  const strike = (x: number, y: number, spell = LIGHTNING, tribe = DAKINI) => {
    const at = look(x, y)
    const target = near(
      p.things(BUILDING, undefined, tribe).filter(o => o.state === FINISHED && p.visible(o)),
      at
    )[0]
    if (target && p.shots(spell)) {
      p.cast(spell, p.on(target), 8)
      p.drop()
    }
  }
  const press = (x: number, y: number, tribe = DAKINI) => {
    const at = look(x, y)
    const foes = near(enemies(tribe), at)
    const target = foes.find(o => o.model === PREACHER) ?? foes[0] ?? near(standing(tribe), at)[0]
    p.kind(WARRIOR)
    if (!target) walk([x, y])
    else {
      if (p.visible(target)) p.order(p.on(target), 2)
      release()
    }
  }
  const school = () => p.things(BUILDING, TEMPLE, 0).find(o => o.state === FINISHED)
  if (!reach(4980)) return
  press(119, 14)
  focus(LIGHTNING, EARTHQUAKE)
  // Pull the builders off the blocked route behind the eastern huts.
  const temple = place(TEMPLE, 3, 122)
  if (temple) {
    p.kind(BRAVE)
    p.go(temple, 1250)
    p.order(p.at(temple, 480), 8)
    release()
  }
  look(114, 14)
  if (!reach(5080)) return
  press(115, 14)
  if (!reach(5200)) return
  press(110, 15)
  strike(98, 22)
  if (!reach(5300)) return
  press(104, 17)
  if (!reach(5400)) return
  press(99, 21)
  strike(107, 28, EARTHQUAKE)
  if (!reach(5550)) return
  press(99, 25)
  strike(96, 31, EARTHQUAKE)
  focus(EARTHQUAKE, LIGHTNING)
  say('Open the settlement with Lightning and two Earthquakes')
  if (!reach(5700)) return
  press(99, 34)
  strike(101, 36, EARTHQUAKE)
  if (!reach(5850)) return
  press(102, 39)
  strike(103, 41)
  if (!reach(5990)) return
  press(105, 43)
  if (!reach(6150)) return
  press(100, 41)
  p.kind(BRAVE, 'five')
  train([99, 32])
  if (!reach(6300)) return
  press(95, 42)
  if (!reach(6490)) return
  press(92, 42)
  if (!reach(6880)) return
  p.until(school, 1800)
  const church = school()
  if (church) {
    if (!reach(p.turn + 100)) return
    look(3, 122)
    p.kind(BRAVE)
    send(church)
    say('Train Preachers while the Warriors clear the huts')
  }

  if (!reach(7140)) return
  press(99, 26)
  // The six worshippers, including the Shaman, stand in the same cell.
  // Click her directly and let our Shaman find the first place in range.
  const prayer = look(46, 33)
  const group = near(enemies(DAKINI), prayer)
  const leader = group.find(o => o.model === SHAMAN) ?? group[0]
  if (leader && p.shots(LIGHTNING)) {
    p.cast(LIGHTNING, p.on(leader), 8)
    p.drop()
  }
  if (!reach(7350)) return
  press(100, 33)
  if (!reach(7450)) return
  look(3, 122, 560)
  p.wait(12)
  const second = school()
  if (second) {
    p.kind(BRAVE)
    send(second)
  }
  if (!reach(7580)) return
  press(102, 40)
  if (!reach(7650)) return
  focus(LIGHTNING, EARTHQUAKE)
  say('Use the mana from the stone head for Earthquake')
  if (!reach(7770)) return
  press(99, 43)
  if (!reach(7860)) return
  p.kind(BRAVE, 'five')
  train([99, 33])
  if (!reach(8000)) return
  press(91, 44)
  if (!reach(8120)) return
  march([43, 20], [63, 16], [88, 26])
  if (!reach(8210)) return
  press(88, 53)
  if (!reach(8450)) return
  const preach = (...path: Point[]) => {
    p.kind(PREACHER)
    walk(...path)
  }
  preach([115, 14], [98, 23])
  press(87, 53)
  if (!reach(8640)) return
  press(79, 41)
  if (!reach(8890)) return
  press(79, 41)
  strike(79, 41)
  if (!reach(9060)) return
  press(99, 42)
  if (!reach(9200)) return
  preach([100, 33])
  press(109, 42)
  if (!reach(9400)) return
  press(116, 44)
  if (!reach(9600)) return
  press(116, 41)
  strike(118, 42)
  if (!reach(9790)) return
  preach([105, 41])
  press(118, 42)
  say('Sweep east past the last Dakini tower')
  if (!reach(9970)) return
  press(116, 41)
  strike(116, 41, EARTHQUAKE)
  // Pass to the west of the Chumara army. The Preachers reach their settlement first.
  preach([95, 37], [82, 40], [81, 71], [81, 90])
  if (!reach(10030)) return
  focus(EARTHQUAKE, FIRESTORM)
  march([82, 41], [81, 70], [79, 87])
  if (!reach(10130)) return
  p.kind(WARRIOR)
  walk([80, 89])
  if (!reach(10340)) return
  p.kind(BRAVE)
  train([117, 121])
  if (!reach(10580)) return
  strike(86, 92, EARTHQUAKE, CHUMARA)
  if (!reach(10760)) return
  strike(92, 92, EARTHQUAKE, CHUMARA)
  say('Drop the first Earthquake on the hut at the edge of the village')
  const fire = (x: number, y: number) => {
    if (!p.people(0, FIREWARRIOR).length) return
    p.kind(FIREWARRIOR)
    walk([x, y])
  }
  if (!reach(10950)) return
  fire(85, 92)
  preach([89, 94])
  press(90, 95, CHUMARA)
  if (!reach(11090)) return
  march([79, 84])
  if (!reach(11180)) return
  preach([90, 93])
  fire(85, 92)
  press(89, 92, CHUMARA)
  if (!reach(11340)) return
  press(85, 85, CHUMARA)
  if (!reach(11550)) return
  preach([86, 85])
  press(90, 87, CHUMARA)
  if (!reach(11800)) return
  press(81, 80, CHUMARA)
  say('Let the Preachers hold the crossroads')
  if (!reach(12850)) return
  strike(91, 97, EARTHQUAKE, CHUMARA)
  preach([79, 98])
  fire(85, 92)
  press(87, 92, CHUMARA)
  if (!reach(13100)) return
  press(80, 98, CHUMARA)
  if (!reach(13350)) return
  preach([80, 105])
  fire(80, 105)
  press(79, 109, CHUMARA)
  // Keep the part-charge of Firestorm for the last row of huts.
  if (!reach(13550)) return
  focus(FIRESTORM, LIGHTNING)
  if (!reach(13750)) return
  press(94, 103, CHUMARA)
  if (!reach(13900)) return
  preach([93, 104])
  fire(93, 103)

  const lightning = (x: number, y: number) => {
    if (!p.shots(LIGHTNING) || !p.shaman()) return
    const at = look(x, y)
    const close = near(
      enemies(CHUMARA).filter(o => apart(o, at) < 14 * 512),
      at
    )
    const rank = (one: Someone) => {
      const row = close.filter(o => o.x >> 9 === one.x >> 9 && o.y >> 9 === one.y >> 9)
      return row.length + (one.model === SHAMAN ? 10 : one.model === PREACHER ? 0.35 : 0)
    }
    const target = close.toSorted((a, b) => rank(b) - rank(a))[0]
    if (target) {
      p.cast(LIGHTNING, p.on(target), 7)
      p.drop()
    }
  }
  const hunt = (...targets: [number, number, number][]) => {
    for (const [turn, x, y] of targets) {
      if (!reach(turn)) return
      press(x, y, CHUMARA)
    }
  }
  const raze = (model: number, ...sites: Point[]) => {
    p.kind(model)
    for (const [x, y] of sites) {
      const by = look(x, y)
      const buildings = p.things(BUILDING, undefined, CHUMARA)
      const target = near(
        buildings.filter(o => p.visible(o) && apart(o, by) < 3 * 512),
        by
      )[0]
      if (target && target.state === FINISHED) send(target, true)
    }
    release()
  }
  if (!reach(14100)) return
  press(100, 109, CHUMARA)
  if (!reach(14300)) return
  march([22, 126], [33, 126], [37, 16], [42, 26])
  hunt([14450, 92, 100], [14600, 87, 92])
  if (!reach(14760)) return
  preach([76, 104])
  press(87, 92, CHUMARA)
  if (!reach(14980)) return
  lightning(46, 33)
  if (!reach(15100)) return
  press(81, 95, CHUMARA)
  march([68, 23], [80, 50], [81, 75], [80, 85])
  hunt([15250, 76, 99], [15400, 74, 102], [15580, 74, 106], [15720, 76, 102])
  if (!reach(15900)) return
  lightning(87, 92)
  press(81, 98, CHUMARA)
  if (!reach(16110)) return
  lightning(87, 92)
  press(83, 95, CHUMARA)
  hunt([16290, 77, 87], [16450, 76, 82], [16600, 82, 78])
  // Call up the villagers in one wave, with a second order to join the attack.
  if (!reach(16650)) return
  p.kind(BRAVE)
  train([88, 93])
  if (!reach(16800)) return
  press(94, 78, CHUMARA)
  lightning(102, 81)
  if (!reach(17000)) return
  press(101, 83, CHUMARA)
  if (!reach(17200)) return
  lightning(87, 92)
  press(96, 95, CHUMARA)
  preach([91, 106])
  hunt([17400, 102, 95], [17580, 102, 81])
  if (!reach(17720)) return
  lightning(89, 93)
  press(90, 95, CHUMARA)
  if (!reach(17850)) return
  press(87, 106, CHUMARA)
  // Approach the Bloodlust head from the north so the river cannot trap the Shaman.
  if (!reach(18020)) return
  march([81, 75], [81, 49], [81, 38], [81, 27], [64, 27], [55, 31])
  preach([90, 111])
  // While she walks, let the Warriors work across the northern huts from east to west.
  if (!reach(18200)) return
  raze(WARRIOR, [102, 81], [101, 85], [99, 89], [93, 90], [93, 78], [82, 78], [75, 78], [76, 82])
  if (!reach(18800)) return
  lightning(46, 33)
  if (!reach(19050)) return
  march([68, 24], [83, 27], [84, 44], [83, 73], [80, 82])
  raze(WARRIOR, [77, 87], [81, 95], [82, 108], [90, 113], [95, 111], [101, 119])
  if (!reach(19300)) return
  focus(LIGHTNING, FIRESTORM)
  // The new Braves can finish the two southern towers while the Warriors move north.
  if (!reach(19400)) return
  raze(BRAVE, [101, 119], [90, 120], [90, 113], [95, 111], [79, 109], [82, 108])
  if (!reach(19800)) return
  lightning(87, 92)
  hunt([20100, 89, 92], [20350, 92, 104], [20500, 87, 104])
  if (!reach(20700)) return
  raze(WARRIOR, [93, 78], [82, 78], [75, 78], [76, 82], [81, 87], [103, 77])
  raze(BRAVE, [82, 108], [74, 104], [81, 87])
  // Aim at the ground as soon as Firestorm is ready. Swarm interrupts a later order.
  if (!reach(20785)) return
  cast(FIRESTORM, 76, 82)
  focus(FIRESTORM, LIGHTNING)
  if (!reach(20950)) return
  march([78, 85])
  if (!reach(21300)) return
  raze(BRAVE, [74, 104], [84, 103], [85, 99], [78, 104], [99, 111])
  // Pull the Warriors north for the last hut, then intercept the last stand at our Shaman.
  if (!reach(21450)) return
  p.kind(WARRIOR)
  const top = look(92, 76, 600)
  const hut = near(standing(CHUMARA), top)[0]
  if (hut) send(hut)
  if (!reach(21590)) return
  p.kind(BRAVE)
  walk([73, 81])
  if (!reach(21724)) return
  p.kind(WARRIOR)
  walk([73, 81])
  if (!reach(21850)) return
  press(75, 81, CHUMARA)
  // Save Lightning until the last Firewarrior and three Braves bunch up in the melee.
  if (!reach(22000)) return
  lightning(78, 78)
  reach(22092)
}
