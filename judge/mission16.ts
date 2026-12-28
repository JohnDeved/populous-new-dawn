import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, LAND_BRIDGE, EARTHQUAKE, CONVERT, BLOODLUST] = [2, 3, 12, 14, 17, 20]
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

  const preach = (...path: Point[]) => {
    p.kind(PREACHER)
    walk(...path)
  }

  const fire = (x: number, y: number) => {
    if (!p.people(0, FIREWARRIOR).length) return
    p.kind(FIREWARRIOR)
    walk([x, y])
  }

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
  const demolish = (tribe: number, model: number, ...sites: Point[]) => {
    p.kind(model)
    for (const [x, y] of sites) {
      const by = look(x, y)
      const buildings = p.things(BUILDING, undefined, tribe)
      const target = near(
        buildings.filter(o => p.visible(o) && apart(o, by) < 3 * 512),
        by
      )[0]
      if (target && target.state === FINISHED) send(target, true)
    }
    release()
  }

  const raze = (model: number, ...sites: Point[]) => demolish(CHUMARA, model, ...sites)

  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  const campSite = place(CAMP, 13.5, 11.5)
  if (!campSite) return
  p.kind(BRAVE)
  const wood = look(18.5, 14.5)
  const tree = near(
    p.things(SCENERY).filter(o => o.model < 7 && p.visible(o) && apart(o, wood) < 1536),
    wood
  )[0]
  if (tree) send(tree, true)
  p.go(campSite, 1250)
  p.order(p.at(campSite, 480), 8)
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
  ]
  const taken = new Set<number>()
  const selectAt = (x: number, y: number, n: number) => {
    p.drop()
    const center = look(x, y, 600)
    const options = near(
      p
        .braves()
        .filter(
          o => p.visible(o) && apart(o, center) < 7 * 512 && !taken.has(o.id) && o.state !== HOUSED
        ),
      center
    )
    for (const one of options) {
      if (p.selected().length >= n) break
      if (p.isSelected(one) || !p.visible(one) || !p.on(one)()) continue
      if (p.selected().length) p.add(one)
      else if (p.click(p.on(one), 6)) p.until(() => p.isSelected(one), 6)
    }
  }
  const assign = (site: Thing, treeBy?: Point) => {
    if (!site || !p.selected().length) return
    say('Team ' + p.selected().length + ' for ' + (site.x >> 9) + ',' + (site.y >> 9))
    for (const one of p.selected()) taken.add(one.id)
    if (treeBy) {
      const by = look(...treeBy)
      const trunk = near(
        p.things(SCENERY).filter(o => o.model < 7 && p.visible(o) && apart(o, by) < 3 * 512),
        by
      )[0]
      if (trunk) send(trunk, true)
    }
    p.go(site, 1250)
    p.order(p.at(site, 480), 8)
    release()
  }

  let flank: Thing[] = []
  for (const [i, hill] of hills.entries()) {
    if (!reach(ridge + 340 + i * 110)) return
    attack(MATAK, ...hill)
    if (i === 9) {
      say('Give the Temple crew a tree on the way')
      const temple = place(TEMPLE, 5, 13)
      if (!temple) return
      p.kind(BRAVE, 'five')
      assign(temple, [6, 15])
    }
    if (i === 10) flank = huts([5, 2], [13, 125], [16, 125])
    if (i === 11 && flank[0]) {
      selectAt(22, 2, 2)
      assign(flank[0], [14, 115])
    }
    if (i === 13 && flank[1]) {
      selectAt(22, 2, 2)
      assign(flank[1], [20, 15])
    }
  }
  if (!reach(ridge + 1880)) return
  demolish(MATAK, WARRIOR, [39, 105], [35, 104])
  if (!reach(ridge + 2100)) return
  if (flank[2]) {
    selectAt(22, 2, 2)
    assign(flank[2], [22, 17])
  }
  const headStrike = () => {
    const prayer = look(46, 33)
    const group = near(enemies(DAKINI), prayer)
    const leader = group.find(o => o.model === SHAMAN) ?? group[0]
    if (leader && p.shots(LIGHTNING)) {
      p.cast(LIGHTNING, p.on(leader), 8)
      p.drop()
    }
  }
  const bless = (x: number, y: number) => {
    const muster = look(x, y)
    const point = near(
      warriors().filter(o => p.visible(o) && apart(o, muster) < 4 * 512),
      muster
    )[0]
    if (point && p.shots(BLOODLUST)) {
      p.cast(BLOODLUST, p.on(point), 5)
      p.drop()
      if (!reach(p.turn + 14)) return
    }
  }

  if (!reach(4088)) return
  const church = school()
  if (church) {
    look(4, 13, 580)
    p.wait(12)
    p.kind(BRAVE)
    if (p.selected().length) {
      send(church, true)
      walk([5, 12])
    }
  }
  if (!reach(4170)) return
  p.kind(WARRIOR)
  walk([32, 125], [22, 126], [9, 9])
  march([32, 125], [22, 126], [9, 9])
  if (!reach(4650)) return
  bless(8, 8)
  p.kind(WARRIOR)
  walk([0, 13], [113, 15])
  march([1, 13], [115, 14])
  if (!reach(4760)) return
  preach([115, 14], [98, 23])
  if (!reach(4880)) return
  strike(98, 22, EARTHQUAKE)
  if (!reach(4960)) return
  press(115, 14)
  if (!reach(5060)) return
  press(109, 16)
  if (p.shots(EARTHQUAKE) === 2) march([109, 16], [104, 19])
  if (!reach(5150)) return
  press(105, 17)
  focus(EARTHQUAKE, LIGHTNING)
  if (!reach(5260)) return
  press(99, 22)
  if (!reach(5350)) return
  if (p.shots(EARTHQUAKE) === 2) strike(102, 20, EARTHQUAKE)
  if (!reach(5430)) return
  press(99, 25)

  if (!reach(5520)) return
  strike(99, 36, EARTHQUAKE)
  if (!reach(5580)) return
  preach([98, 24], [99, 36])
  press(100, 33)
  if (!reach(5740)) return
  if (p.shots(EARTHQUAKE)) strike(99, 43, EARTHQUAKE)
  press(105, 43)
  if (!reach(5880)) return
  press(109, 44)
  if (!reach(6020)) return
  press(107, 40)
  if (!reach(6150)) return
  if (p.shots(EARTHQUAKE)) strike(95, 49, EARTHQUAKE)
  else strike(87, 53)
  if (!reach(6320)) return
  press(101, 42)
  preach([98, 41])
  if (!reach(6490)) return
  press(94, 43)
  if (!reach(6650)) return
  press(87, 53)
  const tower = (x: number, y: number) => {
    const by = look(x, y)
    const target = near(
      p.things(BUILDING, TOWER, DAKINI).filter(o => p.visible(o) && apart(o, by) < 3 * 512),
      by
    )[0]
    if (target) {
      p.kind(WARRIOR)
      send(target)
    }
  }
  const assault = (model: number, ...sites: Point[]) => {
    if (model === BRAVE) {
      p.bravesByTask('idle')
      if (!p.selected().length) return
    } else p.kind(model)
    for (const [x, y] of sites) {
      const by = look(x, y)
      const target = near(
        standing(DAKINI).filter(o => apart(o, by) < 3 * 512),
        by
      )[0]
      if (target) send(target, true)
    }
    release()
  }

  // Follow the Shaman to the head. Send all the Preachers now so they can cross together.
  if (!reach(6690)) return
  march([82, 26], [65, 24], [55, 28])
  if (!reach(6790)) return
  fire(81, 40)
  if (!reach(6840)) return
  preach([84, 37], [63, 26], [50, 29])
  if (!reach(6910)) return
  tower(79, 41)
  if (!reach(7030)) return
  if (p.until(() => p.shots(LIGHTNING), 1050)) headStrike()
  focus(LIGHTNING, LAND_BRIDGE)
  if (!reach(7240)) return
  // Switch as soon as the first bridge charges. The rest of the award goes to Earthquake.
  if (!p.until(() => p.shots(LAND_BRIDGE), 300)) return
  focus(LAND_BRIDGE, EARTHQUAKE)
  march([57, 33])
  if (!reach(7320)) return
  press(99, 41)
  if (!reach(7380)) return
  if (p.until(() => p.shots(LAND_BRIDGE), 300)) cast(LAND_BRIDGE, 57.5, 41.5)
  if (!reach(7460)) return
  assault(BRAVE, [95, 29], [99, 31], [97, 36], [101, 36], [97, 40])
  if (!reach(7520)) return
  assault(FIREWARRIOR, [93, 41], [89, 41], [87, 48], [91, 48])
  say('Cross the channel to the Chumara while the Warriors clear the towers')
  if (!reach(7580)) return
  const path: Point[] = [
    [57, 43],
    [55, 52],
    [54, 71],
    [67, 78],
  ]
  preach(...path, [73, 84])
  if (!reach(7650)) return
  march(...path, [78, 87])
  if (!reach(7760)) return
  tower(118, 42)
  if (!reach(7840)) return
  assault(BRAVE, [97, 36], [101, 36], [97, 40], [93, 41], [89, 41], [87, 48], [91, 48])
  if (!reach(7900)) return
  tower(118, 42)
  if (!reach(8020)) return
  assault(BRAVE, [95, 29], [99, 31], [97, 36], [101, 36], [97, 40])
  if (!reach(8140)) return
  assault(WARRIOR, [91, 48], [87, 48], [89, 41], [93, 41], [97, 40], [97, 36], [101, 36])
  if (!reach(8250)) return
  assault(BRAVE, [95, 29], [99, 31], [97, 36], [101, 36], [97, 40])
  if (!reach(8340)) return
  assault(BRAVE, [95, 29], [99, 31], [97, 36], [101, 36], [97, 40], [93, 41], [87, 48])
  // Aim for the center of the village as the attack force returns.
  if (!reach(8420)) return
  if (p.until(() => p.shots(EARTHQUAKE), 480)) cast(EARTHQUAKE, 89.5, 93.5)
  if (!reach(8510)) return
  press(92, 43)
  if (!reach(8600)) return
  if (p.shots(EARTHQUAKE)) strike(88, 93, EARTHQUAKE, CHUMARA)
  if (!reach(8700)) return
  assault(BRAVE, [95, 29], [99, 31], [97, 36], [101, 36], [97, 40])

  if (!reach(8745)) return
  march([72, 96], [75, 100])
  if (!reach(8820)) return
  press(99, 40)
  if (!reach(8895)) return
  preach([77, 85], [81, 87])
  if (!reach(8990)) return
  p.kind(BRAVE)
  train([116, 14], [107, 30])
  if (!reach(9080)) return
  press(106, 35)
  if (!reach(9170)) return
  fire(105, 46)
  if (!reach(9270)) return
  tower(118, 42)
  if (!reach(9370)) return
  cast(EARTHQUAKE, 97.5, 105.5)
  focus(EARTHQUAKE, LIGHTNING)
  if (!reach(9475)) return
  press(106, 43)
  if (!reach(9600)) return
  fire(108, 50)
  if (!reach(9710)) return
  press(105, 34)
  const north: Point[] = [
    [75, 78],
    [76, 82],
    [81, 86],
    [83, 82],
    [83, 78],
    [87, 82],
  ]
  const west: Point[] = [
    [77, 100],
    [77, 104],
    [81, 104],
    [81, 95],
  ]

  if (!reach(10000)) return
  press(117, 42)
  if (!reach(10100)) return
  assault(WARRIOR, [99, 31], [97, 36], [101, 36], [95, 29])
  if (!reach(10175)) return
  cast(BLAST, 85, 104)
  if (!reach(10320)) return
  raze(BRAVE, ...north, [93, 78], [101, 85])
  if (!reach(10400)) return
  press(108, 42)
  if (!reach(10485)) return
  if (p.shots(LIGHTNING)) lightning(87, 92)
  if (!reach(10590)) return
  preach([79, 94], [77, 102])
  if (!reach(10700)) return
  press(107, 33)
  // Convert the western builders while the Warriors sweep east.
  const east: Point[] = [
    [93, 78],
    [101, 85],
    [99, 89],
    [104, 90],
    [96, 97],
    [104, 115],
  ]
  const south: Point[] = [
    [85, 112],
    [90, 113],
    [79, 109],
    [90, 120],
    [101, 119],
    [104, 115],
  ]
  if (!reach(10800)) return
  raze(BRAVE, ...west, [85, 112], [90, 113], [96, 97])
  if (!reach(10900)) return
  raze(WARRIOR, ...east)
  // Three Warriors can reach the head from the ruins. Keep the others in the east.
  if (!reach(10975)) return
  say('Send three Warriors after the worshippers')
  const ruins = look(96, 44, 1380)
  p.wait(4)
  const wing = near(
    warriors().filter(t => p.visible(t) && p.on(t)()),
    ruins
  )
  if (wing[0] && p.pick(wing[0])) {
    for (const one of wing.slice(1, 3)) p.add(one)
    walk([84, 40], [61, 34], [46, 33])
  }
  if (!reach(11075)) return
  lightning(87, 92)
  if (!reach(11100)) return
  preach([78, 103], [85, 106])
  if (!reach(11310)) return
  cast(LIGHTNING, 90.5, 120.5)
  if (!reach(11430)) return
  raze(BRAVE, [81, 104], [81, 95], [77, 104], ...south)
  if (!reach(11570)) return
  preach([82, 90], [77, 106])
  if (!reach(11890)) return
  raze(BRAVE, [73, 100], [73, 108], ...south)
  if (!reach(11985)) return
  raze(WARRIOR, [104, 90], [96, 97], [104, 115], [101, 119], [90, 120])

  if (!reach(12080)) return
  cast(LIGHTNING, 101.5, 119.5)
  if (!reach(12180)) return
  preach([83, 106], [81, 101])
  if (!reach(12265)) return
  raze(BRAVE, [79, 109], [90, 113], [101, 119], [104, 115], [90, 120])
  if (!reach(12355)) return
  lightning(88, 93)

  // With the huts gone, catch both groups as they turn to attack the Shaman.
  const intercept = (model: number, x: number, y: number, kind?: number) => {
    p.kind(model)
    const at = look(x, y)
    const foes = near(
      enemies(CHUMARA).filter(t => p.on(t)()),
      at
    )
    const target = foes.find(t => t.model === kind) ?? foes[0]
    if (!target) {
      walk([x, y])
      return
    }
    p.order(p.on(target), 3)
    release()
  }
  if (!reach(12465)) return
  intercept(BRAVE, 82, 98, BRAVE)
  if (!reach(12510)) return
  march([91, 104], [91, 99])
  if (!reach(12560)) return
  intercept(WARRIOR, 89, 92, SHAMAN)
  if (!reach(12620)) return
  lightning(88, 93)
  if (!reach(12680)) return
  intercept(BRAVE, 89, 93, SHAMAN)
  if (!reach(12745)) return
  intercept(WARRIOR, 98, 100)
  if (!reach(12800)) return
  intercept(BRAVE, 86, 101)
  reach(p.turn + 1400)
}
