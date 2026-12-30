import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Someone } from './quick.ts'

const [BLAST, LIGHTNING, TORNADO, EARTHQUAKE, CONVERT] = [2, 3, 4, 14, 17]
const [PERSON, BUILDING, SCENERY, HEAD] = [1, 2, 5, 9]
const [BRAVE, SHAMAN] = [2, 7]
const [SWIMS, DYING, HOUSED, ON_FIRE, STRUCK] = [2, 3, 21, 31, 44]
const [HUT, LARGE_HUT, FINISHED] = [1, 3, 2]
const CHUMARA = 2

/** Fire in the Mist. Pray at both heads while the Chumara make a crossing. */
export function winNine(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing()) && playing()
  const look = (x: number, y: number, close = 1300) => p.go(cell(x, y), close)
  const walk = (x: number, y: number, more = false) => {
    look(x, y)
    p.order(p.at(cell(x, y), 500), 8, more)
  }
  const march = (x: number, y: number) => {
    p.drop()
    p.her()
    walk(x, y)
  }
  const all = (x: number, y: number) => {
    p.kind(BRAVE)
    walk(x, y)
  }
  const cast = (spell: number, x: number, y: number, off = 350) => {
    if (!p.shots(spell)) return
    look(x, y)
    p.cast(spell, p.at(cell(x, y), off), 4)
    p.drop()
  }
  const nearby = (by: Place, idle = false) => {
    const close = p
      .braves()
      .filter(
        one =>
          p.visible(one) &&
          (!idle || one.order_state === 0) &&
          apart(one, by) < (idle ? 7 : 8) * 512
      )
    return near(close, by).filter(one => p.on(one)())
  }
  const pray = (group: number, x: number, y: number) => {
    look(x, y, 600)
    const head = p
      .things(SCENERY, HEAD)
      .find(one => p.visible(one) && apart(one, cell(x, y)) < 2048)
    if (!head) return
    const four = nearby(head).slice(0, 4)
    if (four.length < 4) return
    p.store(group, four)
    if (p.visible(head)) {
      say(`Send group ${group} to pray`)
      p.order(p.on(head), 6)
    }
    p.drop()
    return four[0]
  }
  const follow = (x: number, y: number, n: number, toX: number, toY: number) => {
    look(x, y, 850)
    p.drop()
    p.store(3, nearby(cell(x, y), true).slice(0, n))
    if (p.selected().length) walk(toX, toY)
    p.drop()
  }
  const recall = (group: number, who: Someone | undefined, x: number, y: number) => {
    if (!who || who.class !== PERSON || who.tribe !== 0) return
    p.drop()
    p.group(group, who)
    walk(x, y)
  }
  const exposed = (one: Someone) =>
    one.class === PERSON &&
    one.tribe === CHUMARA &&
    p.visible(one) &&
    ![SWIMS, DYING, HOUSED, ON_FIRE, STRUCK].includes(one.state)
  const foes = () => p.people(CHUMARA).filter(exposed)
  const strike = (spell: number, one?: Someone) => {
    if (!one || !exposed(one) || !p.shots(spell)) return
    const name = spell === LIGHTNING ? 'Lightning' : 'Blast'
    say(`Aim ${name} at ${one.model === SHAMAN ? 'the Chumara Shaman' : 'a defender'}`)
    p.cast(spell, p.on(one), 4)
    p.drop()
  }

  // Convert the shore party, then the wild people behind the marching Braves.
  if (!p.until(() => p.free)) return
  p.charge(BLAST, false)
  all(63, 18)
  if (!reach(56)) return
  cast(CONVERT, 84.8, 49.5, 300)
  if (!reach(103)) return
  march(62, 17.5)
  if (!reach(160)) return
  all(53, 114)
  if (!reach(220)) return
  look(75, 24)
  cast(CONVERT, 76.4, 22.5, 450)
  if (!reach(272)) return
  const hill = pray(1, 62, 15)
  if (!reach(330)) return
  follow(76, 23, 4, 53, 114)
  p.charge(LIGHTNING, true)
  p.charge(CONVERT, false)
  if (!reach(382)) return
  march(53, 114)

  // Watch the descent, then split off four more for Earthquake. Keep the others moving
  // so the converts don't turn for home. Leave group 1 through the second Tornado.
  if (!reach(500)) return
  look(61, 5)
  if (!reach(648)) return
  look(53, 115)
  if (!reach(725)) return
  const shore = pray(2, 52, 115)
  cast(CONVERT, 49.5, 112.5)
  march(55.5, 85.5)
  if (!reach(817)) return
  follow(52, 114, 6, 55, 85)
  if (!reach(889)) return
  look(62, 15)
  recall(1, hill, 55, 85)
  if (!reach(1200)) return
  look(52, 115)
  if (!reach(1270)) return
  // On slower starts wait a little longer for group 2 before calling everyone.
  if (shore) p.until(() => p.shots(EARTHQUAKE), 200)
  all(55, 85)
  if (!reach(1400)) return
  p.charge(BLAST, true)
  if (!reach(1450)) return
  look(60, 68)

  // The enemy worshipper opens the channel. Hold the new bridge against tower builders
  // while the main party heads for the trees on the west side of the village.
  if (!reach(1540)) return
  march(37, 43)
  all(33, 46)
  say(`${p.braves().length} Braves at the crossing`)
  if (!reach(1585)) return
  recall(2, shore, 56.5, 80.5)
  p.drop()
  if (!reach(1659)) return
  look(57, 75)
  if (!reach(1820)) return
  look(56.5, 80.5)
  recall(2, shore, 36, 39)
  p.drop()
  for (const turn of [1850, 1900, 1950]) {
    if (!reach(turn)) return
    const she = p.shaman()
    if (she) p.go(she, 1100)
  }

  // Cast from the ridge. Aim at the ground in the mist and wait until a person
  // appears before aiming directly at them.
  if (!reach(1975)) return
  cast(EARTHQUAKE, 36, 36)
  if (!reach(2020)) return
  p.charge(BLAST, false)
  if (!reach(2055)) return
  look(37, 38)
  strike(
    LIGHTNING,
    foes().find(one => one.model === SHAMAN)
  )
  if (!reach(2090)) return
  look(37, 38)
  cast(TORNADO, 37, 36, 700)
  if (!reach(2140)) return
  look(34, 39)
  cast(TORNADO, 34, 42, 700)

  // Save Lightning for the Shaman or the defenders bunched together at the circle.
  for (let turn = 2160; turn < 2420 && reach(turn); turn += 20) {
    look(37, 38)
    if (p.shots(BLAST) < 3) p.charge(BLAST, true)
    if (turn >= 2200) p.charge(LIGHTNING, !p.shots(LIGHTNING) || p.shots(BLAST) >= 3)
    if (turn === 2220) {
      // Queue the far bank for a large party. Keep a smaller group at the
      // circle so it stays close to the Shaman.
      p.kind(BRAVE)
      const push = p.selected().length >= 12
      walk(37.5, 36, push)
      if (push) walk(37.5, 30)
      march(37, 35)
    }
    const she = p.shaman()
    if (!she) continue
    const visible = near(foes(), she)
    const enemy = visible.find(one => one.model === SHAMAN)
    const first = visible[0]
    // Avoid spending Lightning in the melee at her feet. It kills friends too.
    const crowd = first && turn >= 2220 && visible.length > 2 && apart(first, she) > 2 * 512
    if (p.shots(LIGHTNING) && (enemy || crowd)) strike(LIGHTNING, enemy ?? first)
    else if (first && apart(first, she) <= 8 * 512) strike(BLAST, first)
  }

  // Other starts can scatter builders on both banks. Look back up the road and
  // pull defenders out of any finished hut in sight.
  const places = [
    [37.5, 30],
    [30, 36],
    [34, 46],
    [42, 40],
    [46, 57],
    [56, 80],
    [55, 92],
  ] as const
  let next = 0
  let lastAttack = 0
  let lastMarch = 0
  let lastFight = 0
  while (playing() && p.turn < 4600) {
    const she = p.shaman()
    const seen = near(foes(), she ?? cell(37, 38))
    const enemy = seen.find(one => one.model === SHAMAN)
    const target = enemy ?? seen[0]
    const hut = p
      .things(BUILDING, undefined, CHUMARA)
      .find(
        one =>
          p.visible(one) && one.model >= HUT && one.model <= LARGE_HUT && one.state === FINISHED
      )
    // With few Braves left, focus the remaining mana on Blast.
    const few = p.braves().length < 8
    if (few) {
      p.charge(BLAST, true)
      p.charge(LIGHTNING, p.shots(BLAST) >= 3)
    } else if (p.shots(BLAST) >= 3 || !p.shots(LIGHTNING)) p.charge(LIGHTNING, true)
    if (she && target) {
      if (p.shots(LIGHTNING)) strike(LIGHTNING, target)
      else if (p.shots(BLAST) && apart(target, she) < 9 * 512) strike(BLAST, target)
    }
    if (!playing()) return
    if ((target || hut) && p.turn - lastAttack >= 80 && p.braves().length) {
      p.kind(BRAVE)
      if (target && exposed(target)) p.order(p.on(target), 5)
      else if (hut && p.visible(hut)) p.order(p.on(hut), 5)
      lastAttack = p.turn
    }
    if (
      few &&
      she &&
      target &&
      exposed(target) &&
      p.turn - lastFight > 100 &&
      !p.shots(LIGHTNING) &&
      (!p.shots(BLAST) || apart(she, target) >= 9 * 512)
    ) {
      p.drop()
      p.her()
      if (exposed(target)) p.order(p.on(target), 5)
      lastFight = p.turn
    }
    if (!target && p.turn - lastMarch >= 145) {
      const [x, y] = places[next++ % places.length]!
      if (!hut && p.braves().length) all(x, y)
      if (she) march(x, y)
      look(x, y)
      lastMarch = p.turn
    }
    if (playing()) p.wait(42)
  }
}
