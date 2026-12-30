import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone } from './quick.ts'

const [BRAVE, WARRIOR, PREACHER, SHAMAN] = [2, 3, 4, 7]
const [BLAST, LIGHTNING, SWARM, CONVERT] = [2, 3, 5, 17]
const [PERSON, BUILDING, VEHICLE, SCENERY] = [1, 2, 4, 5]
const [TOWER, HEAD] = [4, 9]
const [SWIMS, DYING, HOUSED, PANICS, PASSENGER] = [2, 3, 21, 26, 30]
const FIGHTS = [25, 29]
const DAKINI = 1

/** Death From Above. Send a new Brave back across the strait for the Shaman. */
export function winFive(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const go = (x: number, y: number) => p.go(cell(x, y), 1300)
  const wait = (turn: number) => p.until(() => p.turn >= turn)
  const walk = (x: number, y: number, more = false) => {
    go(x, y)
    p.order(p.at(cell(x, y), 450), 8, more)
  }
  const pray = (x: number, y: number, shift = false) => {
    go(x, y)
    const head = near(p.things(SCENERY, HEAD), cell(x, y))[0]
    if (!head || !p.visible(head)) return
    if (shift) p.insist(p.on(head), 8)
    else p.order(p.on(head), 8)
  }
  const her = () => {
    p.drop()
    p.her()
  }
  const cast = (spell: number, x: number, y: number) => {
    go(x, y)
    if (p.cast(spell, p.at(cell(x, y), 250), 4))
      say(`${spell === CONVERT ? 'Convert' : 'Swarm'} at (${x},${y})`)
    p.drop()
  }

  // The opening ends at the far statue. Fly home and send one Warrior to earn Convert.
  if (!p.until(() => p.free && p.turn >= 1)) return
  p.toShaman()
  p.kind(WARRIOR, 'one')
  pray(110, 117)
  say('One Warrior goes to the Convert head')
  p.drop()
  // Blast is full. Put all the mana into Swarm for the landing and the climb.
  p.charge(LIGHTNING, false)
  go(109, 10)
  wait(60)
  her()
  const tower = near(p.things(BUILDING, TOWER, 0), cell(109, 10))[0]
  if (!tower) return
  p.go(tower, 1300)
  p.order(p.on(tower), 6)
  say('Climb the tower above the strait')

  // The tower puts the wild people near the Boat head in range.
  go(107, 29)
  if (!p.until(() => p.shots(CONVERT) && p.shaman()?.state === HOUSED, 1300)) return
  cast(CONVERT, 107.8, 27.7)
  if (!p.until(() => p.braves().length, 200)) return
  p.kind(BRAVE)
  pray(107, 29)
  say('Send the first Brave to the Boat head')
  her()
  walk(109, 15)
  go(111, 25)

  // The Boat appears on the far shore. Queue boarding and the return to our beach.
  const boat = () => p.things(VEHICLE, undefined, 0).find(one => one.state && p.visible(one))
  if (!p.until(boat, 650)) return
  const ferry = boat()
  if (!ferry) return
  p.kind(BRAVE)
  p.go(ferry, 1200)
  p.order(p.on(ferry), 8, true)
  walk(109, 15)
  say('Bring the Boat back to the Shaman')
  if (!p.until(() => ferry.y < 18 * 512, 650)) return

  // A direct order can take her all the way round the world. If the crew were
  // still getting out when she tried to board, select her again and repeat.
  const board = () => {
    her()
    p.go(ferry, 1200)
    p.order(p.on(ferry), 8, true)
    walk(99, 30, true)
    pray(83, 65)
    return p.shaman()?.vehicle
  }
  if (!board()) {
    say('Try boarding again')
    if (!board()) return
  }
  say('Sail past the west side of the small island')

  // Cast from the Boat. Follow the guard with the most companions close by.
  if (!p.until(() => (p.shaman()?.y ?? 0) > 69 * 512, 1400)) return
  go(92.15, 76.3)
  const exposed = (one: Someone) =>
    one.class === PERSON &&
    one.tribe === DAKINI &&
    one.model !== SHAMAN &&
    p.visible(one) &&
    ![SWIMS, DYING, HOUSED, PANICS].includes(one.state)
  const aim = (one: Someone) => () => (exposed(one) ? p.on(one)() : undefined)
  const guards = p.people(DAKINI).filter(exposed)
  const together = (one: Someone) =>
    guards.filter(other => Math.abs(one.x - other.x) < 650 && Math.abs(one.y - other.y) < 650)
      .length
  const target = guards
    .filter(one => one.y >= 73 * 512 && one.y < 80 * 512 && one.x > 86 * 512 && one.x < 96 * 512)
    .toSorted((a, b) => together(b) - together(a))[0]
  const fired = target && p.cast(SWARM, aim(target), 6)
  if (fired) say('Swarm the beach patrol')
  if (target) p.drop()
  if (!fired) cast(SWARM, 90.4, 74.9)

  // The first order ends at the water. Look for a clear landing.
  if (!p.until(() => p.shaman()?.state === PASSENGER, 350)) return
  const beach = cell(90, 74)
  const sentry = near(p.people(DAKINI).filter(exposed), beach)[0]
  // Swarm strikes every eight turns. Allow a pulse for a Preacher on
  // the beach or five if a guard can hit her as she steps out of the Boat.
  let dock = p.turn
  if (sentry && apart(sentry, ferry) < 1.5 * 512) dock += 40
  else if (sentry?.model === PREACHER && apart(sentry, beach) < 4 * 512) dock += 7
  // If Swarm followed the patrol and the landing is clear, Shift-click the
  // statue straight away. A cast on the ground needs longer to clear the way.
  const rush = fired && dock === p.turn
  if (!rush) wait(dock + 1)
  her()
  pray(83, 65, rush)
  say('Go ashore')

  // On some starts a patrol reaches her before the next Swarm. Save one
  // for the climb and use Blast to break out of a second fight.
  let last = 0
  const defend = (turn: number) => {
    while (p.turn < turn && !p.won) {
      const she = p.shaman()
      if (!she || she.state === SWIMS || she.state === DYING) return false
      if (she.x > 100 * 512) break
      if (FIGHTS.includes(she.state) && p.turn > last + 18 && p.shots(BLAST)) {
        p.go(she, 1300)
        const guard = near(p.people(DAKINI).filter(exposed), she)[0]
        if (guard && apart(guard, she) < 4 * 512) {
          const spell = p.shots(SWARM) > 1 ? SWARM : BLAST
          if (p.cast(spell, aim(guard), 3)) say('Shake off the guard')
          p.drop()
        }
        last = p.turn
      }
      p.wait()
    }
    return !p.won
  }
  if (!defend(dock + 54)) return
  cast(SWARM, 83.5, 72.05)
  if (!defend(dock + 136)) return
  cast(SWARM, 83.3, 66.3)
  her()
  pray(83, 65)
  say('Pray at the statue')
  // The statue sends her home. The Angels hunt down the Dakini Shaman.
  if (defend(dock + 736)) p.until(() => p.won, 3600)
}
