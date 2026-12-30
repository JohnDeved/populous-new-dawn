import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, FIRESTORM, CONVERT] = [2, 3, 8, 17]
const [WILD, BRAVE, WARRIOR, SHAMAN] = [1, 2, 3, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [CAMP, HEAD, VAULT] = [7, 9, 18]
const [SWIMS, DYING, RESTS, HOUSED] = [2, 3, 19, 21]
const [CHUMARA, MATAK] = [2, 3]

/** Building Bridges. Queue the crossing before the island Totem makes the bridge. */
export function winSix(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 6000) && playing()
  const walk = (x: number, y: number, more = false) => {
    const to = cell(x, y)
    p.go(to, 1800)
    p.order(p.at(to, 530), 10, more)
  }
  const march = (...places: [number, number][]) => {
    p.drop()
    p.her()
    places.forEach(([x, y], i) => walk(x, y, i < places.length - 1))
  }
  const nearby = (kind: number, model: number, at: Place) =>
    near(
      p.things(kind, model).filter(o => apart(o, at) < 2 * 512 && p.visible(o)),
      at
    )[0]
  const send = (one: Thing | undefined, more = false) => {
    if (one) p.order(p.on(one), 10, more)
  }
  const living = (one: Someone) =>
    one.class === PERSON && ![SWIMS, DYING, HOUSED].includes(one.state) && p.visible(one)
  const seen = (tribe: number) => p.people(tribe).filter(living)
  const aim = (one: Someone) => {
    const { id, tribe, model } = one
    return () =>
      one.id === id && one.tribe === tribe && one.model === model && living(one)
        ? p.on(one)()
        : undefined
  }
  const gather = (center: Place, range: number) =>
    p.box(() => p.braves().filter(o => apart(o, center) < range && p.visible(o)))
  const convertAt = (x: number, y: number) => {
    const center = cell(x, y)
    p.go(center, 1300)
    const wild = seen(-1).filter(o => o.model === WILD && apart(o, center) < 4500)
    const score = (a: Thing) => wild.filter(o => apart(o, a) < 1024).length
    const best = wild.toSorted((a, b) => score(b) - score(a))[0]
    if (!best || !p.shots(CONVERT)) return
    p.cast(CONVERT, aim(best), 6)
    p.drop()
  }

  // Three Blasts are enough for the crossing. Save the rest of the mana for Lightning.
  if (!p.until(() => p.free && p.turn > 0)) return
  p.charge(BLAST, false)
  p.charge(LIGHTNING, true)
  if (!p.build(CAMP, cell(33, 21))) return
  p.until(() => p.things(PLAN, undefined, 0).length, 16)
  const plan = p.things(PLAN, undefined, 0)[0]
  if (!plan) return
  const treeAt = cell(35.5, 22.5)
  const tree = near(
    p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
    treeAt
  )[0]
  if (!reach(27)) return
  p.kind(BRAVE)
  if (tree) {
    p.go(tree, 1400)
    send(tree, true)
  }
  p.go(plan, 1400)
  p.order(p.at(plan, 480), 8)
  say('Take wood to the Warrior Hut')

  if (!reach(55)) return
  p.drop()
  p.her()
  const vault = cell(23.5, 40.5)
  p.go(vault, 1200)
  send(nearby(BUILDING, VAULT, vault))
  say('Pray for Convert')

  // Each new Warrior will follow the rest to the Chumara village.
  const camp = () => p.things(BUILDING, CAMP, 0).find(o => o.state === 2)
  if (!p.until(camp, 3400)) return
  p.go(camp()!, 1500)
  p.kind(BRAVE)
  send(camp(), true)
  walk(30, 48, true)
  walk(38, 70, true)
  walk(60, 85, true)
  walk(69, 107)
  say('Queue training and the march south')
  p.go(vault, 1200)
  if (!p.until(() => p.shots(CONVERT) && p.shaman()?.state === RESTS, 1200)) return
  p.charge(LIGHTNING, false)
  p.charge(CONVERT, true)
  march([30, 48], [32, 58])

  // Order the first Convert while she approaches. The new Braves meet her at the next hill.
  if (!reach(742)) return
  p.go(cell(32, 64), 1000)
  p.cast(CONVERT, p.at(cell(32.5, 64.5), 300), 8)
  p.drop()
  march([40, 59], [51, 61], [55, 65])
  if (!reach(880)) return
  const west = cell(33, 63)
  p.go(west, 1400)
  p.drop()
  if (gather(west, 4500)) {
    walk(51, 72)
    // Scout the Chumara village on the way back to the beach.
    p.go(cell(69, 100), 1800)
    if (!reach(936)) return
  }
  const beach = cell(61.5, 66.5)
  p.go(beach, 1200)
  p.cast(CONVERT, p.at(beach, 400), 8)
  p.drop()
  say('Convert the second group at the water')

  // From the west bank the first shot brings the guard to the edge of the island.
  const totem = cell(60.5, 59.5)
  const guard = () => seen(CHUMARA).find(e => apart(e, totem) < 2100)
  const shore = cell(53.3, 60.3)
  p.her()
  p.go(shore, 1200)
  p.order(p.at(shore, 170), 8)
  p.wait(9)
  if (!reach(1040)) return
  p.go(totem, 1200)
  if (guard()) {
    p.cast(BLAST, p.at(cell(58.1, 59.65), 130), 5)
    p.drop()
    p.wait(60)
  }
  if (guard()) {
    p.cast(BLAST, p.at(cell(58.1, 59.44), 150), 8)
    p.drop()
    say('Blast the guard off the island')
  }
  p.charge(CONVERT, false)
  p.charge(LIGHTNING, true)
  march([58, 68])

  // Get the nearer Brave out of the way first. His bridge will be ready when he arrives.
  if (!reach(1080)) return
  const head = cell(112.5, 74.5)
  p.go(beach, 1400)
  const pair = near(
    p.braves().filter(o => apart(o, beach) < 512 && p.visible(o)),
    cell(61.5, 66.34)
  )
  const runner = pair[0]
  if (runner && pair.length > 1 && p.pick(runner)) {
    walk(61, 84, true)
    walk(85, 92, true)
    p.go(head, 1400)
    send(nearby(SCENERY, HEAD, head))
    p.drop()
    say('Send one Brave for Firestorm')
  }

  // A direct hit on the stationary Brave pushes him toward decreasing y.
  if (!reach(1170)) return
  p.go(beach, 1400)
  const here = p.braves().filter(o => apart(o, beach) < 4 * 512 && p.visible(o))
  const launch = near(here, cell(61.5, 66.66))[0]
  if (!launch) return
  p.drop()
  p.cast(BLAST, aim(launch), 8)
  p.drop()
  p.go(totem, 1400)
  p.wait(100)
  const landed = near(p.braves().filter(living), totem)[0]
  if (!landed || apart(landed, totem) > 4 * 512 || !p.pick(landed)) return
  send(nearby(SCENERY, HEAD, totem))
  say('Pray for the bridge')
  p.drop()

  const rally = cell(56.5, 70)
  p.go(rally, 1200)
  if (gather(rally, 9 * 512)) {
    walk(60, 84, true)
    walk(69, 105)
  }
  march([61, 84], [67, 98])
  // Convert the west group and keep the Shaman below the ridge, in Lightning range.
  if (!reach(1480)) return
  convertAt(55, 105)
  if (!reach(1520)) return
  march([65.5, 97.5])
  if (!reach(1570)) return
  const westHill = cell(55, 105)
  p.go(westHill, 1300)
  p.drop()
  if (gather(westHill, 5 * 512)) walk(70, 108)
  say('Send the new Braves to the Chumara camp')

  const strike = (spell: number) => {
    p.drop()
    const foes = near(seen(CHUMARA), p.shaman() ?? cell(70, 91))
    const one = foes.find(o => o.model === SHAMAN) ?? foes[0]
    if (!one || !p.shots(spell)) return
    p.cast(spell, aim(one), 7)
    p.drop()
    say(spell === LIGHTNING ? 'Aim Lightning at the ridge' : 'Aim Blast at the Chumara')
  }
  if (!reach(1650)) return
  p.go(cell(75, 92), 1200)
  if (!reach(1750)) return
  p.kind(WARRIOR)
  walk(79.4, 109.5)
  if (!reach(1780)) return
  p.go(cell(74, 94), 1200)
  p.until(() => p.shots(LIGHTNING), 550)
  strike(LIGHTNING)
  p.charge(BLAST, true)
  p.charge(LIGHTNING, false)

  // The Warriors can take the bridge now. Keep the Braves on this side.
  if (!reach(1890)) return
  p.kind(WARRIOR)
  walk(85, 92, true)
  walk(95, 83)
  say('Cross the bridge to the Matak')
  if (!reach(1950)) return
  p.go(cell(72, 88), 1200)
  if (!reach(2010)) return
  p.go(cell(103, 64), 1200)
  if (!reach(2070)) return
  p.go(cell(112, 74), 1200)

  // The Shaman walks into range. Give the Braves their order during the walk.
  if (!reach(2100)) return
  p.go(cell(79, 100), 1200)
  p.until(() => p.shots(FIRESTORM), 160)
  const hut = cell(79.5, 99.5)
  const home = p
    .things(BUILDING, 1, CHUMARA)
    .find(o => o.state === 2 && apart(o, hut) < 1000 && p.visible(o))
  if (home && p.shots(FIRESTORM)) {
    const { id, model } = home
    p.cast(
      FIRESTORM,
      () =>
        home.id === id &&
        home.model === model &&
        home.class === BUILDING &&
        home.tribe === CHUMARA &&
        home.state === 2 &&
        p.visible(home)
          ? p.on(home)()
          : undefined,
      6
    )
    p.drop()
    say('Aim Firestorm at the standing hut')
  }
  p.kind(BRAVE)
  walk(79.4, 109.5)
  if (!reach(2210)) return
  p.go(cell(79, 100), 1200)
  p.drop()

  // Switch between the two fights. Aim again after selecting a group.
  const attack = (tribe: number, x: number, y: number) => {
    const at = cell(x, y)
    p.go(at, 1400)
    const target = near(seen(tribe), at)[0]
    if (!target) return
    const find = aim(target)
    p.kind(tribe === CHUMARA ? BRAVE : WARRIOR)
    if (living(target) && target.tribe === tribe) p.order(find, 10)
    say(tribe === CHUMARA ? 'Braves after the builders' : 'Warriors after the Matak')
  }
  if (!reach(2250)) return
  p.go(cell(102, 66), 1200)
  attack(MATAK, 102, 66)
  p.charge(LIGHTNING, true)
  p.charge(BLAST, false)
  if (!reach(2370)) return
  p.go(cell(73, 104), 1200)
  attack(CHUMARA, 73, 104)
  strike(BLAST)
  if (!reach(2460)) return
  p.go(cell(100, 62), 1200)
  attack(MATAK, 102, 64)
  if (!reach(2540)) return
  p.go(cell(69, 105), 1200)
  attack(CHUMARA, 69, 105)
  strike(BLAST)
  for (const [turn, tribe, x, y] of [
    [2590, MATAK, 104, 72],
    [2638, MATAK, 97, 71],
    [2800, CHUMARA, 79, 100],
    [2880, MATAK, 104, 73],
    [3020, CHUMARA, 72, 92],
    [3170, MATAK, 114, 60],
    [3300, MATAK, 107, 74],
    [3450, CHUMARA, 72, 108],
  ]) {
    if (!reach(turn)) return
    p.go(cell(x, y), 1200)
    attack(tribe, x, y)
    if (tribe === CHUMARA) strike(p.shots(LIGHTNING) ? LIGHTNING : BLAST)
  }
  reach(3600)
}
