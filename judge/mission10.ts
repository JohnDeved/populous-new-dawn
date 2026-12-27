import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [BUILDING, VEHICLE, SCENERY] = [2, 4, 5]
const [BOAT, BOAT_HOUSE, TOTEM] = [1, 13, 9]
const [BLAST, INVISIBILITY, CONVERT] = [2, 6, 17]
const [BRAVE, PREACHER, FIREWARRIOR, SHAMAN] = [2, 4, 6, 7]
const TOWER = 4
const [DROWNING, DYING, HOUSED, LISTENING] = [2, 3, 21, 23]
const SINKING = 12
// The portraits on the panel put Firewarriors before Preachers.
const [WARRIORS, FIREWARRIORS, PREACHERS] = [3, 4, 5]
const MATAK = 3
const SHIFT = 0x2a

/** From the Depths. Sail for both Totems at once, with two Preachers in each boat. */
export function winTen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(6), what)
  }
  const done = () => p.won || !!(p.game.globals.session_flags & LOST)
  const by = (turn: number) => p.until(() => p.turn >= turn || done())
  const shaman = () => {
    p.drop()
    p.her()
  }
  const beach = cell(18.5, 11.5)
  const dock = cell(21, 0)
  const first = cell(18.5, 29.5)
  const last = cell(1.5, 113.5)
  const boats = () => p.things(VEHICLE, BOAT, 0).filter(o => p.visible(o))

  // Start all four walking so even the furthest away boards in time.
  by(20)
  p.kind(PREACHERS)
  p.go(beach, 1400)
  const [boat] = boats()
  if (!boat) return
  p.order(p.on(boat), 8)
  p.charge(CONVERT, false)

  // Queue a log on the way to the Boat House. The workshop sends a Brave out as driver.
  p.go(cell(17, 5), 1000)
  const yard = p.things(BUILDING, BOAT_HOUSE, 0).find(o => p.visible(o))
  p.kind(BRAVE)
  const [tree] = near(
    p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
    cell(15, 6)
  )
  if (tree) p.order(p.on(tree), 8, true)
  if (yard) p.order(p.on(yard), 8)
  p.kind(WARRIORS)
  p.go(dock, 1400)
  p.order(p.at(dock, 550), 6)
  p.wait(5)
  by(54)
  shaman()
  p.go(beach, 1200)
  p.order(p.on(boat), 6)
  p.wait(5)

  // Recall the leading pair. Keep them on key 2 so we can board and steer without
  // interrupting the two at the first Totem.
  p.drop()
  p.go(cell(17, 4), 900)
  const pair = near(
    p.people(0, PREACHER).filter(o => p.visible(o) && p.on(o)()),
    beach
  ).slice(0, 2)
  const [captain] = pair
  if (!captain) return
  p.store(2, pair)
  const select = (kind: number) => {
    if (kind === PREACHERS) {
      p.drop()
      p.group(2, captain)
    } else p.kind(kind)
  }
  p.go(dock, 1200)
  p.order(p.at(dock, 360), 5)
  p.wait(6)
  p.drop()
  // Her portrait selects the whole crew without leaving a boat inspection panel open.
  by(161)
  p.go(beach, 1400)
  shaman()
  p.go(first, 1200)
  const [pole] = near(
    p.things(SCENERY, TOTEM).filter(o => p.visible(o)),
    first
  )
  if (!pole) return
  by(186)
  p.order(p.on(pole), 6)
  say('The Shaman and two Preachers sail for the first Totem')

  // The new boat glides out to sea. Bring the driver back toward the bank
  // before asking the others to board.
  p.drop()
  p.go(cell(20, 4), 1200)
  const launch = () => boats().find(o => o.id !== boat.id)
  p.until(() => p.turn >= 214 && p.turn % 4 === 0 && launch(), 960)
  const ferry = launch()
  if (!ferry) return
  const built = p.turn
  say('The second boat leaves the workshop')
  p.go(cell(24, 1), 1000)
  by(built + 32)
  p.drop()
  p.click(p.on(ferry), 6)
  p.wait(6)
  const bank = cell(21, 124.5)
  p.go(bank, 1000)
  p.click(p.at(bank, 330), 4)
  p.wait(111)
  p.go(ferry, 1200)
  const board = (kind: number) => {
    select(kind)
    p.wait(9)
    p.click(p.on(ferry), 5)
    p.wait(5)
  }
  board(PREACHERS)
  const until = p.turn + 32
  p.until(() => p.turn >= until || pair.every(o => o.vehicle))
  board(WARRIORS)
  p.drop()
  // Keep three Blasts for survivors of the flood. Charge Invisibility with the rest of the mana.
  p.charge(INVISIBILITY, true)
  p.charge(BLAST, false)
  p.until(
    () => p.turn >= built + 121 || p.people(0).filter(o => o.vehicle === ferry.id).length >= 5
  )

  // Two turns around the cape avoid the long sail the other way round the world.
  select(PREACHERS)
  const cape = cell(14, 14)
  p.go(cape, 1400)
  p.order(p.at(cape, 510), 8)
  const sailed = p.turn
  say('The second crew puts out to sea')
  p.drop()
  p.go(last, 1400)
  by(sailed + 66)
  select(PREACHERS)
  const passage = cell(4, 8)
  p.go(passage, 1000)
  p.wait(4)
  p.order(p.at(passage, 480), 5)
  p.wait(6)
  p.drop()

  // Aim inland. The Warriors lead up the ramp while the Preachers convert the guards.
  const advance = (turn: number, kind: number) => {
    by(turn)
    const goal = cell(1, 114)
    p.go(goal, 1000)
    select(kind)
    p.wait(4)
    p.click(p.at(goal, 420), 5)
    p.wait(5)
    p.drop()
  }
  // Some workshops finish early. Unload before the Firewarriors can target a moored boat.
  const early = sailed < 400
  const landing = early ? sailed + 128 : 540
  advance(landing, WARRIORS)
  by(landing + 22)
  p.go(cell(1.5, 124.5), 1000)
  advance(landing + 32, BRAVE)
  advance(landing + 44, PREACHERS)

  by(619)
  p.go(last, 1400)
  const head = (site = last) =>
    p.things(SCENERY, TOTEM).find(o => p.visible(o) && apart(o, site) < 3 * 512)
  p.until(() => p.free && head(), 960)
  p.go(last, 1200)
  const delayed = !head()
  if (delayed) {
    // When the second site is late, her original order may have left the
    // Shaman aboard. Send her ashore to finish with a free Preacher.
    p.go(first, 850)
    const target = head(first)
    if (target && target.state !== SINKING) {
      shaman()
      p.wait(4)
      p.click(p.on(target), 6)
      p.wait(6)
      p.drop()
      by(p.turn + 346)
    }
    p.go(last, 950)
  }
  const totem = head()
  if (!totem) return
  say('The second Totem appears')
  for (const kind of [WARRIORS, PREACHERS, BRAVE]) {
    select(kind)
    p.go(last, 1200)
    p.wait(6)
    p.click(p.on(totem), 5)
    p.wait(6)
  }

  // Newly converted guards can worship while our Preachers finish their sermons.
  // Shift keeps the former guards on the way to the pole instead of picking fights.
  const pray = (turn: number, kind: number) => {
    by(turn)
    p.go(cell(1.5, 114), 1000)
    select(kind)
    p.go(last, 1200)
    p.wait(4)
    const target = head()
    if (target) p.click(p.on(target), 6, kind === PREACHERS ? undefined : SHIFT)
    p.wait(6)
    p.drop()
  }
  pray(855, FIREWARRIORS)
  by(1010)
  p.go(cell(1.5, 118), 1000)
  pray(1080, PREACHERS)
  by(1210)
  p.go(cell(1.5, 118), 1000)
  pray(1215, WARRIORS)
  pray(1225, FIREWARRIORS)

  // Send the Shaman in the first boat past the drowned village to the offshore shelf.
  by(1280)
  p.go(first, 1200)
  shaman()
  const craft = boats().find(o => apart(o, first) < 6 * 512)
  if (craft) {
    p.order(p.on(craft), 6)
    p.wait(6)
    p.drop()
  }
  by(1350)
  shaman()
  const sea = cell(18, 100)
  p.go(sea, 1100)
  p.order(p.at(sea, 480), 5)
  p.wait(6)
  p.drop()
  say('The Shaman sails north')

  // Some early landings take several sermons to break through the patrol.
  // Bring converted Braves into the next wave if the site is still active.
  by(1580)
  const regroup = early || delayed || !p.shaman()?.vehicle
  if (regroup) {
    p.go(last, 1000)
    const ashore = () => p.people(0).some(o => p.visible(o) && apart(o, last) < 10 * 512)
    const waves = early ? 11 : 5
    for (let tries = 0; tries < waves; tries++) {
      const current = head()
      if (!current || current.state === SINKING || done()) break
      if (tries >= 5) {
        if (!ashore()) {
          p.go(cell(1.5, 118), 1000)
          if (!ashore()) break
        }
        pray(p.turn, BRAVE)
      }
      pray(p.turn, WARRIORS)
      pray(p.turn, FIREWARRIORS)
      by(p.turn + 160)
    }
  }

  // Get a Firewarrior up the ridge to catch anyone who makes it to dry land.
  const ridge = cell(1, 108)
  p.go(ridge, 1200)
  p.kind(FIREWARRIORS)
  p.wait(4)
  p.click(p.at(ridge, 380), 6, SHIFT)
  p.wait(6)
  p.drop()
  by(regroup ? p.turn + 60 : 1640)
  p.go(cell(1, 120), 1200)
  by(regroup ? p.turn + 50 : 1690)
  const shelf = cell(9, 99)
  p.go(shelf, 1200)
  const survivors = (kind?: number) =>
    p.people(MATAK, kind).filter(o => p.visible(o) && ![DROWNING, DYING, HOUSED].includes(o.state))
  if (survivors(BRAVE).some(o => apart(o, shelf) < 3 * 512)) {
    p.cast(BLAST, p.at(cell(10, 99.5), 166), 6)
    p.drop()
    say('Aim Blast beside the eastern shelf')
  }
  by(regroup ? p.turn + 20 : 1710)
  const pass = cell(1, 105)
  p.go(pass, 1200)
  p.kind(FIREWARRIORS)
  p.wait(4)
  const [runner] = near(survivors(BRAVE), pass)
  if (runner) {
    p.click(p.on(runner), 6)
    say('Catch the last Brave on the pass')
  }
  p.wait(6)
  p.drop()
  by(p.turn + 160)
  if (done()) return

  // The Matak Shaman can be stranded on the eastern shelf or back on the south beach.
  // Leave enemies listening to sermons alone. They can still join the attack.
  const attack = (target: Thing, kind: number) => {
    p.kind(kind)
    p.wait(4)
    if (p.selected().length) p.click(p.on(target), 6)
    p.wait(6)
    p.drop()
  }
  const shore = cell(6, 2)
  const coast = [cell(9, 109), cell(1, 111), cell(5, 120), shore, cell(8, 101), shore]
  for (const point of coast) {
    if (done()) return
    p.go(point, 1050)
    const survivor = near(
      survivors().filter(o => o.state !== LISTENING),
      point
    ).find(o => p.on(o)())
    if (!survivor) continue
    if (survivor.model === SHAMAN || survivor.model === PREACHER) attack(survivor, FIREWARRIORS)
    const her = p.shaman()
    if (her && apart(her, survivor) < 16 * 512 && p.shots(BLAST)) p.cast(BLAST, p.on(survivor), 6)
    p.drop()
    by(p.turn + 128)
  }

  // The western tower can shelter a Preacher even after the flood.
  if (done()) return
  const west = cell(121, 124)
  p.go(west, 800)
  const [tower] = near(
    p.things(BUILDING, TOWER, MATAK).filter(o => p.visible(o) && p.on(o)()),
    west
  )
  const priest = survivors(PREACHER).find(o => p.on(o)())
  if (priest && !p.people(0, FIREWARRIOR).length) {
    // Preachers are immune to conversion. Send them into the fight first.
    attack(priest, PREACHERS)
    by(p.turn + 90)
    if (done()) return
    if (p.visible(priest)) attack(priest, WARRIORS)
  } else {
    const target = priest ?? tower
    if (target) attack(target, FIREWARRIORS)
  }

  // Check for a second group marooned just north of the shelf.
  const finish = p.turn + 660
  if (early && p.shots(BLAST)) {
    by(p.turn + 220)
    if (done()) return
    const shoal = cell(11, 98)
    p.go(shoal, 1050)
    const brave = near(survivors(BRAVE), shoal).find(o => apart(o, shoal) < 3 * 512 && p.on(o)())
    const her = p.shaman()
    if (brave && her && apart(her, brave) < 10 * 512) {
      p.cast(BLAST, p.on(brave), 6)
      p.drop()
    }
  }
  by(finish)
}
