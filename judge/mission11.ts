import type { Records } from '../game/names.ts'
import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [BLUE, CHUMARA, MATAK] = [0, 2, 3]
const [PERSON, BUILDING, VEHICLE, SCENERY, PLAN] = [1, 2, 4, 5, 9]
const [BLAST, LIGHTNING, SWARM, CONVERT] = [2, 3, 5, 17]
const [BRAVE, PREACHER, SHAMAN] = [2, 4, 7]
const [BOAT, TOWER, TEMPLE, BOAT_HOUSE] = [1, 4, 5, 13]
const [SWIMS, DYING, WALKS, HOUSED, CASTS, LISTENS, FIGHTS, STRUCK] = [2, 3, 10, 21, 22, 23, 25, 44]
const BLOCKED = 33
const FINISHED = 2
const PREACHER_BUTTON = 5

type Target = Records['object'] | Records['person']

/** Treacherous Souls. Both villages get a pair of Preachers by boat. */
export function winEleven(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => !playing() || p.turn >= turn) && playing()
  const walk = (to: Place, more = false) => {
    p.go(to, 1220)
    p.order(p.at(to, 430), 5, more)
  }
  const march = (to: Place) => {
    p.drop()
    p.her()
    walk(to)
  }
  const all = () => {
    p.kind(BRAVE)
    p.until(() => p.selected().length, 8)
  }
  const box = (by: Place, range: number, free = false) => {
    p.drop()
    p.go(by, 1100)
    return p.box(() =>
      p
        .braves()
        .filter(o => p.visible(o) && apart(o, by) < range * 512 && (!free || o.state !== WALKS))
    )
  }
  const convert = (at: Place) => {
    p.go(at, 1200)
    p.cast(CONVERT, p.at(at, 370), 5)
    p.drop()
  }
  const plans = () => p.things(PLAN, undefined, BLUE)
  const place = (kind: number, by: Place) => {
    const before = new Set(plans().map(o => o.id))
    if (!p.build(kind, by)) return
    const site = () => plans().find(o => !before.has(o.id))
    if (p.until(site, 80)) return site()
  }
  const wood = (grove: Place) => {
    p.go(grove, 1250)
    const trees = p.things(SCENERY).filter(o => o.model < 7 && p.visible(o))
    const [tree] = near(trees, grove)
    if (tree) p.order(p.on(tree), 6, true)
  }
  const build = (site: Thing, grove: Place) => {
    wood(grove)
    p.go(site, 1000)
    p.order(p.at(site, 420), 8)
    p.drop()
  }

  // The first two converts join the Temple builders. The rest fetch wood for the dock.
  if (!p.until(() => p.free)) return
  const north = cell(11, 30)
  const west = cell(3, 36)
  const grove = cell(9.5, 34.5)
  convert(north)
  p.charge(BLAST, false)
  const temple = place(TEMPLE, cell(12, 33))
  if (!temple || !reach(44)) return
  all()
  build(temple, cell(15.5, 30.5))
  const dock = place(BOAT_HOUSE, cell(11, 41))
  if (!dock || !reach(92)) return
  if (box(north, 4, true)) build(dock, grove)
  if (p.until(() => p.shots(CONVERT) || p.turn >= 230) && p.shots(CONVERT)) convert(west)
  if (!reach(205)) return
  if (box(west, 5, true)) build(dock, cell(6.5, 34.5))
  p.charge(SWARM, true)
  p.charge(BLAST, true)
  p.charge(CONVERT, false)
  say('Build the Temple and Boat House together')

  const ready = (kind: number) => p.things(BUILDING, kind, BLUE).find(o => o.state === FINISHED)
  const school = () => ready(TEMPLE)
  const yard = () => ready(BOAT_HOUSE)
  const train = () => {
    const hut = school()
    if (!hut) return
    // A group packed against the north wall can leave no bare ground to start a box.
    if (!box(hut, 5)) {
      p.kind(BRAVE, 'five')
      p.wait(6)
    }
    p.go(hut, 1000)
    p.order(p.on(hut), 6, true)
    walk(cell(11, 38.5))
    p.drop()
    say('Queue a walk to the shore after training')
  }
  const make = () => {
    const workshop = yard()
    if (!workshop || !box(workshop, 6)) return
    wood(grove)
    p.go(workshop, 1000)
    p.order(p.on(workshop), 6)
    p.drop()
    say('Supply the workshop')
  }
  if (!p.until(() => yard() || school(), 4100)) return
  if (yard()) {
    make()
    if (!p.until(school)) return
    train()
  } else {
    train()
    if (!p.until(yard)) return
    make()
  }

  // Stop charging Blast at three. Steer the new boat back to the bank before boarding.
  p.charge(BLAST, false)
  const shore = cell(7, 41)
  const bank = cell(5, 40)
  march(shore)
  const boats = () => p.things(VEHICLE, BOAT, BLUE).filter(o => p.visible(o))
  const moor = (boat: Thing, landing: Place) => {
    p.drop()
    p.go(boat, 1000)
    p.click(p.on(boat), 6)
    p.wait(6)
    p.go(landing, 1000)
    p.order(p.at(landing, 350), 8)
    p.wait(6)
    p.drop()
  }
  if (!p.until(() => boats().length)) return
  const first = boats()[0]!
  const start = p.turn
  if (!reach(start + 41)) return
  // With the workshop ahead of training the driver can stop against the dock wall.
  const early = p.people(BLUE, PREACHER).length < 2 && p.shaman()?.state === BLOCKED
  moor(first, early ? bank : shore)
  if (early && p.shaman()?.state === BLOCKED) {
    p.drop()
    p.her()
    p.wait(5)
    walk(cell(10, 36))
    p.drop()
  }
  if (!reach(start + 95) || !p.until(() => p.people(BLUE, PREACHER).length >= 2, 1750)) return
  for (const kind of [SHAMAN, PREACHER]) {
    p.drop()
    if (kind === SHAMAN) p.her()
    else p.kind(PREACHER_BUTTON)
    p.wait(5)
    p.click(p.on(first), 10)
    p.wait(6)
    p.drop()
  }
  const loaded = () =>
    p.shaman()?.vehicle === first.id &&
    p.people(BLUE).filter(o => o.vehicle === first.id).length >= 3
  if (!p.until(loaded, 1000)) return
  march(cell(105, 101))
  p.drop()
  say('The Shaman takes two Preachers to the Chumara')

  // Pick only the next pair. The portrait would recall the Preachers already at sea.
  p.go(shore, 1100)
  const [second] = near(
    boats().filter(o => o.id !== first.id),
    cell(10, 44)
  )
  if (!second) return
  moor(second, bank)
  const pair = () =>
    near(
      p
        .people(BLUE, PREACHER)
        .filter(o => !o.vehicle && apart(o, bank) < 15 * 512 && p.visible(o) && p.on(o)()),
      bank
    )
  if (!reach(1210)) return
  p.go(cell(10, 38), 910)
  if (!p.until(() => pair().length >= 2)) return
  const passengers = pair().slice(0, 2)
  const captain = passengers[0]!
  p.store(2, passengers)
  p.go(second, 1000)
  p.wait(10)
  p.click(p.on(second), 8)
  p.wait(8)
  p.drop()
  // Move the pointer off the boat before its hover panel starts checking for a landing.
  p.her()
  p.drop()
  if (!p.until(() => passengers.every(o => o.vehicle === second.id), 1050)) return
  p.group(2, captain)
  walk(cell(19, 101), true)
  walk(cell(33, 107), true)
  walk(cell(61, 105))
  p.drop()
  say('Pass both shoals to reach the Matak')

  const chumara = cell(108, 98)
  const matak = cell(62, 103)
  const sailed = p.turn
  const land = () => {
    if (captain.class !== PERSON || captain.tribe !== BLUE || captain.vehicle !== second.id) return
    p.drop()
    p.go(matak, 1000)
    p.group(2, captain)
    p.wait(6)
    p.order(p.at(matak, 460), 6)
    p.wait(5)
    p.drop()
    say('Ask the second crew to walk inland')
  }

  // Leave the listeners alone. Select converts one by one so neither sermon is interrupted.
  const returnToChumara = 3300
  const finish = 3440
  const exposed = (o: Target) =>
    (o.tribe === CHUMARA || o.tribe === MATAK) &&
    p.visible(o) &&
    (o.class === PERSON
      ? ![SWIMS, DYING, HOUSED, LISTENS, STRUCK].includes(o.state)
      : o.class === BUILDING && o.model <= TOWER && o.state === FINISHED)
  const aim = (one: Target) => () => (exposed(one) ? p.on(one)() : undefined)
  const recruits = (by: Place) => p.braves().filter(o => !o.vehicle && apart(o, by) < 21 * 512)
  const attack = (by: Place, one: Target) => {
    p.drop()
    p.go(by, 1000)
    const close = recruits(by).filter(o => p.visible(o))
    if (!close.length) return
    if (p.turn < finish) {
      const [lead, ...others] = near(
        close.filter(o => p.on(o)()),
        one
      ).slice(0, 7)
      if (!lead || !p.click(p.on(lead), 6)) return
      p.wait(5)
      for (const man of others) if (p.visible(man) && p.on(man)()) p.add(man)
    } else all()
    if (p.selected().length && exposed(one)) {
      p.go(one, 1100, () => exposed(one))
      p.order(aim(one), 4)
      say(by === chumara ? 'Attack the Chumara' : 'Attack the Matak')
    }
    p.drop()
  }
  const last = { [CHUMARA]: 0, [MATAK]: 0 }
  let spell = sailed
  let called = false
  const visit = (tribe: typeof CHUMARA | typeof MATAK, until: number) => {
    const by = tribe === CHUMARA ? chumara : matak
    p.go(by, 1300, playing)
    while (playing() && p.turn < until) {
      const army = recruits(by)
      const leader = near(army, by)[0] ?? by
      const foes = p.people(tribe).filter(exposed)
      const homes = p.things(BUILDING, undefined, tribe).filter(exposed)
      const enemy = foes.find(o => o.model === SHAMAN)
      const [man] = near(foes, leader)
      const [hut] = near(homes, leader)
      const target =
        enemy ?? (man && (p.turn >= finish || apart(man, leader) < 1700) ? man : (hut ?? man))
      // Shift lets the Preachers fight the last listener before the Matak Shaman returns.
      if (
        !called &&
        tribe === MATAK &&
        p.turn >= finish &&
        captain.class === PERSON &&
        captain.tribe === BLUE
      ) {
        const listener = p.people(MATAK).find(o => p.visible(o) && o.state === LISTENS)
        if (listener) {
          p.drop()
          p.group(2, captain)
          p.wait(5)
          const there = () =>
            listener.class === PERSON && listener.tribe === MATAK && p.visible(listener)
              ? p.on(listener)()
              : undefined
          p.insist(there, 6)
          p.drop()
          say('Send group 2 after the listener')
          all()
          p.insist(there, 6)
          p.drop()
          last[tribe] = p.turn
          called = true
          say('Follow with the Braves')
          continue
        }
      }
      const she = p.shaman()
      if (
        p.turn >= 1760 &&
        tribe === CHUMARA &&
        she &&
        apart(she, by) < 23 * 512 &&
        ![CASTS, FIGHTS].includes(she.state) &&
        p.turn > spell + 28
      ) {
        const hit =
          enemy ??
          near(
            foes.filter(o => apart(o, she) < 6 * 512),
            she
          )[0]
        const shot = p.shots(BLAST) && hit ? hit : p.shots(SWARM) ? near(homes, she)[0] : undefined
        if (shot) {
          p.go(shot, 1550, () => exposed(shot) && playing())
          if (exposed(shot)) {
            p.cast(shot.class === PERSON ? BLAST : SWARM, aim(shot), 4)
            p.drop()
          }
          spell = p.turn
          continue
        }
      }
      if (
        target &&
        (p.turn <= finish || target.class === PERSON) &&
        p.turn >= (tribe === CHUMARA ? 2420 : 2600) &&
        army.length >= 3 &&
        p.turn > last[tribe] + (p.turn > finish ? 69 : 230)
      ) {
        attack(by, target)
        last[tribe] = p.turn
        continue
      }
      p.wait(p.turn > finish ? 17 : 42)
    }
  }
  p.charge(LIGHTNING, true)
  visit(CHUMARA, sailed + 355)
  land()
  visit(MATAK, sailed + 520)
  land()
  while (playing() && p.turn < 5200) {
    if (p.turn < finish) visit(CHUMARA, Math.min(finish, p.turn + 235))
    else if (p.turn > finish + 360) visit(CHUMARA, p.turn + 235)
    // Head back for the Chumara Shaman while our Matak listeners are still seated.
    const leave = p.turn < returnToChumara ? Math.min(returnToChumara, p.turn + 235) : p.turn + 235
    if (playing()) visit(MATAK, leave)
    land()
  }
}
