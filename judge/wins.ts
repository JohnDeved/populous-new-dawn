/**
 * Play and record the early missions with keys and clicks. See original/docs/tactics.md.
 *
 *     node judge/wins.ts [MISSION ...] [--show]    play and verify the recordings
 *     node judge/wins.ts [MISSION ...] --starts    test six seeds without saving
 */
import { parseArgs } from 'node:util'
import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { winThree } from './mission3.ts'
import { cell, near, type Quick, runRoute, type Someone, type Thing } from './quick.ts'
import { winOne } from './speedrun.ts'

const [BLAST, TORNADO] = [2, 4]
const [BRAVE, WARRIOR] = [2, 3]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [TOWER, CAMP, HEAD] = [4, 7, 9]
const [SWIMS, DYING, RESTS, HOUSED, CASTS, FIGHTS] = [2, 3, 19, 21, 22, 25]
const FINISHED = 2
const MATAK = 3

interface Site extends Place {
  tower: boolean
  standing: boolean
}

const site = (x: number, y: number, tower = false): Site => ({
  ...cell(x, y),
  tower,
  standing: true,
})

function village(p: Quick) {
  // Remember the three huts and the tower where their Shaman stands. The east tower
  // empties in the chase. Only update landmarks that come into the picture.
  const homes = [site(55.5, 65.5), site(45.5, 73.5), site(42.5, 67.5), site(26.5, 66.5, true)]
  const scout = () => {
    const seen = p
      .things(BUILDING, undefined, MATAK)
      .filter(one => one.model <= TOWER && p.visible(one))
    for (const home of homes) {
      const match = seen.find(one => apart(home, one) < 512)
      if (!match) continue
      home.x = match.x
      home.y = match.y
      home.standing = match.state === FINISHED
    }
    return seen
  }
  const building = (home: Site) => {
    const found = scout().find(one => apart(home, one) < 512)
    if (!found && p.free) home.standing = false
    return found
  }
  return { homes, scout, building }
}

/** Night Falls. Draw the guards out to the water while the Braves build the camp. */
export function winTwo(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST) && p.turn < 5000
  const watch = (ready: () => unknown, until: number) => {
    while (playing() && p.turn < until && !ready()) p.wait(6)
    return playing() && Boolean(ready())
  }
  const exposed = (one: Someone) =>
    one.class === PERSON &&
    one.tribe === MATAK &&
    ![SWIMS, DYING, HOUSED].includes(one.state) &&
    p.visible(one)
  const foes = () => p.people(MATAK).filter(exposed)

  const { homes, scout, building } = village(p)
  const send = (to: Thing | Site, ticks: number, close = 1700) => {
    p.go(to, close)
    const target = 'id' in to ? to : building(to)
    if (target) p.order(p.on(target), ticks)
  }
  const walk = (to: Place, follow = false) => {
    p.drop()
    p.her()
    p.go(to, follow ? 1600 : 1700)
    if (follow) scout()
    p.order(p.at(to, follow ? 990 : 500), follow ? 2 : 10)
  }
  const [totem, head] = near(p.things(SCENERY, HEAD), cell(75, 67))
  const trees = p.things(SCENERY).filter(one => one.model < 7)
  const tree = near(trees, cell(89, 48))[0]
  if (!tree || !totem || !head) return
  const camp = () => p.things(BUILDING, CAMP, 0).find(one => one.state === FINISHED)
  const train = () => {
    const school = camp()
    if (!school || !p.braves().length) return
    p.kind(BRAVE, 'five')
    send(school, 30)
    say('Five to the camp')
  }

  // With the tree first in the queue, the builders arrive carrying wood.
  if (!p.until(() => p.free)) return
  if (!p.build(CAMP, cell(87, 51))) return
  if (!p.until(() => p.things(PLAN, undefined, 0).length)) return
  p.kind(BRAVE)
  const plan = p.things(PLAN, undefined, 0)[0]
  if (!plan) return
  p.go(tree, 1800)
  p.order(p.on(tree), 12, true)
  p.go(plan, 1100)
  p.order(p.at(plan, 450), 12)
  p.kind(BRAVE, 'one')
  send(totem, 16, 2400)
  say('One builder opens the crossing')

  // Once the camera lets us aim, run at the tower and double back along the inlet.
  if (!p.until(() => p.turn >= 105 && p.free)) return
  walk(cell(65, 61))
  if (watch(() => (p.shaman()?.x ?? Infinity) < 65 * 512, 390)) {
    walk(cell(71.5, 62.5))
    const bank = cell(67.2, 61.95)
    p.go(bank, 900)
    if (watch(() => foes().some(one => one.x > 66.6 * 512), 450)) {
      // Aim beside the column to push it into the inlet. Advance as she finishes casting.
      if (p.cast(BLAST, p.at(bank, 300), 5)) say('Blast at the inlet')
      p.drop()
    }
  }
  while (playing() && p.turn < 425) p.wait(6)
  if (playing() && p.shaman()) walk(cell(60, 64))
  if (!watch(camp, 1200)) return
  train()

  // The head needs two. Send a second pair so prayer continues after the next call for recruits.
  const force = () => p.people(0, WARRIOR).filter(one => one.state !== HOUSED)
  let prayer = 0
  let pairs = 0
  while (playing() && force().length < 2) {
    if (pairs < 2 && p.turn > prayer + 40) {
      const idle = p.braves().filter(one => one.state === RESTS && apart(one, head) < 9000)
      const [first, second] = near(idle, head)
      if (first && second) {
        p.go(first, 1100)
        p.pick(first)
        p.add(second)
        send(head, 18)
        prayer = p.turn
        pairs++
        say('Two to the Tornado head')
      }
    }
    p.wait(6)
  }

  if (!playing()) return
  // Save four Blasts for this assault. Charging one sooner takes mana from the camp.
  say('Two Warriors go first')
  let reinforced = false
  let storms = 0
  let target: number | Site | undefined
  // A Blast can throw someone out of sight. Check both shores if the village looks empty.
  const shore = [cell(55, 60), cell(44, 74), cell(42, 65), cell(30, 68)]
  let scan = 0
  const last = { attack: 0, move: 0, spell: 0, tornado: 0, look: 0 }
  while (playing()) {
    if (!reinforced && p.turn > 1130) {
      train()
      reinforced = true
    }
    const army = force()
    const she = p.shaman()
    const west = storms >= 2
    scout()
    const seen = foes()
    const front = near(army, cell(42, 68))[0]
    if (front) {
      const close = near(seen, front)
      const next =
        close.find(one => apart(one, front) < 17 * 512) ??
        near(
          homes.filter(home => home.standing),
          front
        )[0] ??
        close[0]
      const key = next && 'id' in next ? next.id : next
      if (!next && p.turn > last.look + 25) {
        p.go(shore[scan++ % shore.length]!, 1400)
        last.look = p.turn
      } else if (next && p.turn > last.attack + (key === target ? 90 : 27)) {
        // Select all on each new attack to bring the latest recruits along.
        p.kind(WARRIOR)
        // A few turns have passed. A moving target may have disappeared.
        if (!('id' in next) || exposed(next)) {
          send(next, 3, 1550)
          last.attack = p.turn
          target = key
        }
      }
    }
    if (p.won) break
    if (she && she.state !== CASTS && she.state !== FIGHTS) {
      // The camera may have moved during the attack. Keep only targets still visible.
      scout()
      const outside = seen.filter(exposed)
      const home = near(
        homes.filter(one => one.standing && (!one.tower || she.x < 37 * 512)),
        she
      )[0]
      const close = near(outside, she)[0]
      const score = (to: Thing) =>
        outside.filter(one => apart(one, to) < 1000).length -
        1.5 * army.filter(one => apart(one, to) < 720).length
      const group = outside
        .filter(one => apart(one, she) < 5.1 * 512)
        .toSorted((a, b) => score(b) - score(a))[0]
      if (
        home &&
        (!west || home.tower) &&
        p.shots(TORNADO) &&
        p.turn > last.tornado + 70 &&
        apart(home, she) < 6.6 * 512
      ) {
        p.go(home, 1900)
        const where = building(home)
        const cast = where && p.cast(TORNADO, p.on(where), 3)
        if (cast) {
          storms++
          last.tornado = p.turn
          last.spell = p.turn
          say('Tornado')
        }
        p.drop()
        if (cast && storms === 2) {
          // Run for the pass before our own Tornado can throw her into the sea.
          walk(cell(37, 71))
          last.move = p.turn
        }
      } else if (group && p.shots(BLAST) && p.turn > last.spell + 24 && score(group) >= 1) {
        p.go(group, 1700)
        if (p.cast(BLAST, p.on(group), 3)) {
          last.spell = p.turn
          say('Blast')
        }
        p.drop()
      } else if (p.turn > last.move + 45) {
        const advance = home && apart(home, she) > 6.5 * 512 && (!front || apart(she, front) < 4000)
        // Reach the far tower while the Warriors finish the village.
        const to = west ? cell(30, 68) : advance ? home : (front ?? close ?? home)
        if (
          to &&
          to.x < 70 * 512 &&
          she.x < 70 * 512 &&
          apart(she, to) > (west ? 2 : 4) * 512 &&
          (!close || apart(close, she) >= 1100)
        ) {
          walk(to, true)
          last.move = p.turn
        }
      }
    }
    p.wait(13)
  }
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { show: { type: 'boolean' }, starts: { type: 'boolean' } },
  })
  const wins: Record<string, (p: Quick, show: boolean) => void> = {
    1: winOne,
    2: winTwo,
    3: winThree,
  }
  for (const mission of positionals)
    if (!Object.hasOwn(wins, mission)) throw new Error(`No route for mission ${mission}`)
  for (const mission of positionals.length ? positionals : Object.keys(wins))
    await runRoute(Number(mission), wins[mission]!, values)
}
