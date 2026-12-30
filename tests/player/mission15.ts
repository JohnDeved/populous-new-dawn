import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, VOLCANO, CONVERT] = [2, 3, 16, 17]
const [BRAVE, WARRIOR, PREACHER] = [2, 3, 4]
const [PERSON, BUILDING, VEHICLE, SCENERY] = [1, 2, 4, 5]
const [TEMPLE, CAMP, BOAT_HUT] = [5, 7, 13]
const [CHUMARA, OBELISK, CAPTIVE] = [2, 9, 42]
const [MOORED, FINISHED] = [1, 2]
const [DYING, HOUSED, STRUCK] = [3, 21, 44]
const INVISIBLE = 0x1000

/** Incarcerated. Land two Preachers behind the towers. Let the converts free the Shaman. */
export function winFifteen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 7000) && playing()
  const send = (to: Thing, more = false) => {
    p.go(to, 1400)
    if (p.visible(to)) p.order(p.on(to), 8, more)
  }
  const walk = (to: Place) => {
    p.go(to, 1400)
    p.order(p.at(to, 500), 6)
  }
  const train = (at: Place, school: number) => {
    p.go(at, 1300)
    p.kind(BRAVE, 'five')
    const hut = p.things(BUILDING, school, 0)[0]
    if (hut) send(hut, true)
    walk(cell(105.5, 14.5))
  }
  if (!p.until(() => p.turn > 0 && p.free)) return
  p.charge(CONVERT, false)
  p.charge(BLAST, false)

  // Carry wood on the first trip. Peel five Braves off for each school.
  p.go(cell(108, 11), 1400)
  p.kind(BRAVE)
  const tree = near(
    p.things(SCENERY).filter(one => one.model < 7 && p.visible(one)),
    cell(110, 11)
  )[0]
  const dock = p.things(BUILDING, BOAT_HUT, 0)[0]
  if (!tree || !dock) return
  send(tree, true)
  send(dock)
  train(cell(118, 5), CAMP)
  train(cell(119, 17), TEMPLE)
  p.go(cell(104, 11), 1400)
  // The schools can take a second share of mana while all spells are paused.
  if (!reach(315)) return
  p.charge(LIGHTNING, true)

  // The pilot's first stop is too far offshore to board. Bring him to the bank.
  p.go(cell(104, 16), 1400)
  const ferry = () => p.things(VEHICLE, 1, 0).find(one => one.state === MOORED && p.visible(one))
  p.until(ferry, 400)
  const boat = ferry()
  if (!boat) return
  p.drop()
  p.order(p.on(boat), 8)
  p.until(() => p.selected().length, 10)
  walk(cell(107, 14))
  if (!reach(p.turn + 70)) return
  for (const kind of [WARRIOR, PREACHER]) {
    p.kind(kind)
    if (!p.until(() => p.selected().length, 12)) return
    p.go(boat, 1000)
    p.order(p.on(boat), 8)
  }
  p.drop()
  if (!reach(500)) return
  p.go(boat, 1000)
  say(`${p.people(0).filter(one => one.vehicle === boat.id).length} aboard`)
  p.order(p.on(boat), 8)

  // One order inland lands the Preachers close enough to start sermons on the beach.
  p.go(cell(66, 10), 1400)
  p.order(p.at(cell(66, 10), 500), 8)
  // Launch the first attack while the second wave of converts is still coming in.
  if (!reach(1560)) return
  const attack = (at: Place, ticks = 600) => {
    p.go(at, 1400)
    const target = near(
      p.things(BUILDING, undefined, CHUMARA).filter(one => p.visible(one)),
      at
    )[0]
    if (!target) return
    const standing = () =>
      target.class === BUILDING &&
      target.tribe === CHUMARA &&
      target.state === FINISHED &&
      apart(target, at) < 2 * 512 &&
      p.visible(target)
    if (!standing()) return
    p.kind(WARRIOR)
    if (!p.until(() => p.selected().length, 12)) return
    p.insist(() => (standing() ? p.on(target)() : undefined), 8)
    if (ticks) p.until(() => !standing() || !playing(), ticks)
    const nearby = p.people(0, WARRIOR).filter(one => apart(one, at) < 16 * 512)
    say(`${nearby.length} Warriors on the far shore`)
  }
  attack(cell(61, 4))
  attack(cell(61, 14))
  attack(cell(58.5, 9.5), 3000)
  const rescued = () => {
    const she = p.shaman()
    return she && she.state !== CAPTIVE && she.state !== DYING
  }
  if (!p.until(rescued, 250) || !playing()) return

  // Attack the west Tower while the Shaman walks past it to the Obelisk.
  attack(cell(54, 9), 0)
  p.drop()
  p.her()
  p.until(() => p.selected().length, 10)
  p.go(cell(51, 9), 1400)
  const stone = p.things(SCENERY, OBELISK).find(one => p.visible(one))
  if (!stone) return
  send(stone)
  if (!p.until(() => p.shots(VOLCANO) || !playing(), 1600) || !playing()) return
  say('Volcano from the Obelisk')

  // Check for repairs at the towers first. The out-of-range order takes the Shaman
  // to the high ridge. The eruption also triggers the mission's Erode Totem.
  p.go(cell(57, 9), 1400)
  p.go(cell(37, 9), 1400)
  p.cast(VOLCANO, p.at(cell(37, 9), 450))
  if (!p.until(() => !p.shots(VOLCANO) || !playing(), 600) || !playing()) return
  say('Volcano from the ridge')
  if (!reach(p.turn + 20)) return

  // Strike the repair parties. The Warriors can handle the west Tower.
  // Let the Shaman walk back into range before asking for the next shot.
  const strike = (at: Place) => {
    p.go(at, 1400)
    const exposed = (one: Someone) =>
      one.class === PERSON &&
      one.tribe === CHUMARA &&
      one.model === BRAVE &&
      ![DYING, HOUSED, STRUCK].includes(one.state) &&
      !(one.flags4 & INVISIBLE) &&
      apart(one, at) < 5 * 512 &&
      p.visible(one)
    const site = near(p.people(CHUMARA, BRAVE).filter(exposed), at)
    const target = site.find(one => p.on(one)())
    const stock = p.shots(LIGHTNING)
    if (!target || !stock) return
    const aim = () => (exposed(target) ? p.on(target)() : undefined)
    const cast = p.cast(LIGHTNING, aim, 12)
    p.drop()
    if (!cast) p.until(() => p.shots(LIGHTNING) < stock || !playing(), 250)
    if (p.shots(LIGHTNING) < stock) say('Lightning at the tower')
    reach(p.turn + 12)
  }
  strike(cell(53, 9))
  strike(cell(60, 14))
  strike(cell(60, 4))
  reach(p.turn + 1200)
}
