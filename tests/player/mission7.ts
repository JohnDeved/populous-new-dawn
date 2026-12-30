import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone } from './quick.ts'

const [BLAST, LAND_BRIDGE, CONVERT] = [2, 12, 17]
const [WILD, BRAVE, SHAMAN] = [1, 2, 7]
const [PERSON, BUILDING, TOWER] = [1, 2, 4]
const FINISHED = 2
const [SWIMS, DYING, WALKS, HOUSED, CASTS, STRUCK] = [2, 3, 10, 21, 22, 44]
const [CHUMARA, INVISIBLE] = [2, 0x1000]

/** Unseen Enemy. Convert both groups on the north shore and cross at the west tip. */
export function winSeven(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 4000) && playing()
  const walk = (to: Place, more = false) => {
    p.go(to, 1650)
    p.order(p.at(to, 600), 8, more)
  }
  const send = (to: Place, more = false) => {
    p.kind(BRAVE)
    walk(to, more)
  }
  const march = (to: Place) => {
    p.drop()
    p.her()
    walk(to)
  }
  const shore = cell(41.5, 66.5)
  // On some starts the group leaves the shore early. Check nearby groups in the picture.
  const recruits = (at: Place) => {
    const wild = p.things(PERSON, WILD).filter(one => p.visible(one) && apart(one, at) < 6 * 512)
    const close = (to: Place) => wild.filter(one => apart(one, to) < 2.5 * 512).length
    if (close(at) >= 3) return at
    const group = near(wild, at).toSorted((a, b) => close(b) - close(a))[0]
    return group && { x: group.x, y: group.y }
  }
  const convert = (at: Place, turn: number, limit: number) => {
    p.go(at, 1350)
    if (!reach(turn)) return
    p.go(at, 1350)
    const group = recruits(at)
    if (!group) return
    p.cast(CONVERT, p.at(group, 340), 6)
    p.drop()
    // The first cast starts out of range. Keep her walking until she raises her arms.
    p.until(() => p.shaman()?.state === CASTS || p.turn >= limit)
    if (p.shaman()?.state === CASTS) say('Convert at the shore')
    if (reach(p.turn + 12)) march(shore)
  }

  // Move the six starting Braves as soon as the circle releases them.
  if (!p.until(() => p.free && p.turn >= 19)) return
  p.charge(BLAST, false)
  send(cell(90, 102))
  if (!reach(53)) return
  march(shore)
  if (!reach(119)) return
  send(shore)

  // Bank two shots for the march. Put the rest into Land Bridge.
  if (!reach(172)) return
  p.charge(LAND_BRIDGE, true)
  p.charge(CONVERT, false)
  convert(cell(79.5, 80.5), 304, 400)
  if (!reach(391)) return
  send(shore)
  convert(cell(63.5, 79.5), 542, 610)
  if (!reach(p.turn + 36)) return
  send(shore)

  // Bring the two groups together. Moving Braves earn more mana than resting ones.
  if (!reach(653)) return
  send(cell(74, 94), true)
  walk(shore)
  say(`${p.braves().length} Braves rally at the crossing`)
  const bank = cell(40.5, 58.5)
  p.go(bank, 1200)
  // A small group may finish the march before the bridge charges. Keep them on patrol.
  while (playing() && !p.shots(LAND_BRIDGE) && p.turn < 2000) {
    if (p.turn > 1210 && !p.braves().some(one => one.state === WALKS)) {
      send(cell(52, 75), true)
      walk(shore)
    }
    p.wait()
  }
  if (!p.shots(LAND_BRIDGE) || !playing()) return
  p.charge(BLAST, true)
  p.charge(LAND_BRIDGE, false)
  p.go(bank, 1350)
  if (!p.cast(LAND_BRIDGE, p.at(bank, 340), 6)) return
  p.drop()
  const bridge = p.turn
  say('Land Bridge at the west tip')
  if (!reach(bridge + 5)) return
  p.charge(CONVERT, true)

  // Order the crossing while the land is still rising. Repeat any order that fell short.
  const approach = cell(57, 44)
  const pond = cell(60, 44)
  p.go(approach, 1350)
  if (!reach(bridge + 46)) return
  march(approach)
  send(pond)
  if (!reach(bridge + 70)) return
  const walker = p.shaman()
  if (walker && walker.y > 65 * 512) march(approach)
  if (p.braves().filter(one => one.state === WALKS).length < p.braves().length / 2) send(pond)

  // Convert the wild people at the foot of the hill before the rear guard arrives.
  if (!reach(bridge + 210)) return
  const hill = cell(46.5, 49.5)
  p.go(hill, 1350)
  const fresh = recruits(hill)
  if (fresh && p.shots(CONVERT)) {
    if (p.cast(CONVERT, p.at(fresh, 340), 6)) say('New Braves on the far bank')
    p.drop()
    if (!reach(p.turn + 12)) return
    march(approach)
  }
  p.charge(CONVERT, false)
  p.go(approach, 1350)

  const exposed = (one: Someone) =>
    one.class === PERSON &&
    one.tribe === CHUMARA &&
    ![SWIMS, DYING, HOUSED, STRUCK].includes(one.state) &&
    !(one.flags4 & INVISIBLE) &&
    p.visible(one)
  const foes = () => p.people(CHUMARA).filter(exposed)
  const aim = (one: Someone) => () => (exposed(one) ? p.on(one)() : undefined)
  const village = cell(62, 41)
  const enemy = () => {
    const lead = p.shaman() ?? village
    const seen = near(foes(), lead)
    return seen.find(one => one.model === SHAMAN && apart(one, lead) < 9 * 512) ?? seen[0]
  }
  const places = [
    village,
    cell(57, 46),
    cell(67, 40),
    cell(58, 36),
    cell(47, 43),
    cell(34, 34),
    cell(16, 13),
    cell(25, 28),
    cell(69, 48),
    cell(80, 40),
  ]
  let next = 0
  let intercept = false
  let flank: Place | undefined
  const last = { move: 0, order: 0, cast: 0, look: 0 }
  while (playing() && p.turn < 3600) {
    // Look both sides of the tower, then along the road back to their circle.
    if (!foes().length && p.turn > last.look + 12) {
      p.go(places[next++ % places.length]!, 1350, playing)
      last.look = p.turn
      if (!playing()) break
    }
    // A long chase gives time to charge another Convert instead of losing mana.
    if (p.shots(BLAST) === 4) p.charge(CONVERT, true)
    const she = p.shaman()
    // After hitting the Shaman west of the tower, cut off her return by the pond.
    if (intercept && she && p.turn > last.cast + 12) {
      march(cell(60, 40))
      // Keep the Braves on the defenders by the tower while she chases the Shaman.
      flank = cell(61, 39)
      intercept = false
    }
    if (she && p.shots(CONVERT) && p.shots(BLAST) >= 3 && p.turn > last.cast + 26) {
      const group = recruits(she)
      if (group && p.cast(CONVERT, p.at(group, 340), 4)) last.cast = p.turn
      if (group) p.drop()
    }
    if (she && p.turn > last.cast + 26 && p.shots(BLAST)) {
      // A Blast by the pond can also throw our own Braves into the water.
      const seen = foes()
      const team = p.braves()
      const score = (to: Someone) =>
        seen.filter(one => apart(one, to) < 1050).length -
        team.filter(one => apart(one, to) < 860).length +
        (to.model === SHAMAN ? 1 : 0)
      const group = seen
        .filter(one => apart(one, she) < 5.35 * 512)
        .toSorted((a, b) => score(b) - score(a))[0]
      if (group && score(group) >= 1) {
        const west = group.model === SHAMAN && apart(group, cell(57, 39)) < 2 * 512
        if (p.cast(BLAST, aim(group), 3)) {
          intercept = west
          say('Blast the exposed group')
        }
        p.drop()
        last.cast = p.turn
        continue
      }
    }
    if (p.turn > last.order + 58 && p.braves().length) {
      const target = flank ? near(foes(), flank)[0] : enemy()
      flank = undefined
      const hut = near(
        p
          .things(BUILDING, undefined, CHUMARA)
          .filter(one => one.model <= TOWER && one.state === FINISHED && p.visible(one)),
        village
      )[0]
      if (target || hut) {
        p.kind(BRAVE)
        if (target && exposed(target)) p.order(aim(target), 5)
        else if (hut) {
          const standing = () =>
            hut.class === BUILDING &&
            hut.tribe === CHUMARA &&
            hut.state === FINISHED &&
            p.visible(hut)
          if (standing()) p.order(() => (standing() ? p.on(hut)() : undefined), 5)
        }
        last.order = p.turn
      }
    }
    if (she && p.turn > last.move + 65 && p.turn > last.cast + 19) {
      const target = enemy()
      if (target && apart(she, target) > 4 * 512) {
        // Walk to the spot last seen, even if the target has since left the picture.
        march({ x: target.x, y: target.y })
        last.move = p.turn
      }
    }
    p.wait(17)
  }
}
