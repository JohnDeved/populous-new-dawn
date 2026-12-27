import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, VOLCANO, CONVERT] = [2, 3, 16, 17]
const [BRAVE, WARRIOR, PREACHER] = [2, 3, 4]
const [BUILDING, BOAT, SCENERY] = [2, 4, 5]
const [TEMPLE, CAMP, BOAT_HUT] = [5, 7, 13]
const [CHUMARA, OBELISK, CAPTIVE] = [2, 9, 42]
const [MOORED, FINISHED] = [1, 2]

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
  const ferry = () =>
    p.things(BOAT, undefined, 0).find(one => one.state === MOORED && p.visible(one))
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
    if (!target || apart(target, at) > 2 * 512 || target.state !== FINISHED) return
    p.kind(WARRIOR)
    if (!p.until(() => p.selected().length, 12)) return
    p.insist(p.on(target), 8)
    p.until(() => target.class !== BUILDING || target.state !== FINISHED, ticks)
    const nearby = p.people(0, WARRIOR).filter(one => apart(one, at) < 16 * 512)
    say(`${nearby.length} Warriors on the far shore`)
  }
  attack(cell(61, 4))
  attack(cell(61, 14))
  attack(cell(54, 9))
  // Let the last group close on the Firewarrior before turning on the Prison.
  if (!reach(p.turn + 12)) return
  attack(cell(58.5, 9.5), 3000)
  if (!p.until(() => p.shaman()?.state !== CAPTIVE, 250) || !p.shaman()) return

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
  p.go(cell(37, 8), 1400)
  p.cast(VOLCANO, p.at(cell(37, 8), 450))
  if (!p.until(() => !p.shots(VOLCANO) || !playing(), 600) || !playing()) return
  say('Volcano from the ridge')
  if (!reach(p.turn + 20)) return

  // Stop the two repair parties closest to the ridge. The second may be just
  // out of range, so let her move until the shot leaves.
  const strike = (at: Place) => {
    p.go(at, 1400)
    const site = near(
      p.people(CHUMARA, BRAVE).filter(one => p.visible(one) && ![3, 21].includes(one.state)),
      at
    )
    const target = site.find(one => apart(one, at) < 5 * 512 && p.on(one)())
    const stock = p.shots(LIGHTNING)
    if (!target || !stock) return
    const cast = p.cast(LIGHTNING, p.on(target), 12)
    p.drop()
    if (!cast) p.until(() => p.shots(LIGHTNING) < stock || !playing(), 250)
    if (p.shots(LIGHTNING) < stock) say('Lightning at the tower')
    reach(p.turn + 12)
  }
  strike(cell(53, 9))
  strike(cell(60, 14))
  // Return to the Prison to follow the Warriors while the village floods.
  p.go(cell(60, 4), 1400)
  reach(p.turn + 1200)
}
