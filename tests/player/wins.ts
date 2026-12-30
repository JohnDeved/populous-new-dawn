/**
 * Play and record missions with keys and clicks. See docs/original/tactics.md.
 *
 *     node tests/player/wins.ts [MISSION ...] [--show]    play and verify the recordings
 *     node tests/player/wins.ts [MISSION ...] --starts    test twelve seeds without saving
 */
import { parseArgs } from 'node:util'
import { LOST } from '../../bridge/situation.ts'
import { apart, type Place } from './eye.ts'
import { winThree } from './mission3.ts'
import { winFour } from './mission4.ts'
import { winFive } from './mission5.ts'
import { winSix } from './mission6.ts'
import { winSeven } from './mission7.ts'
import { winEight } from './mission8.ts'
import { winNine } from './mission9.ts'
import { winTen } from './mission10.ts'
import { winEleven } from './mission11.ts'
import { winTwelve } from './mission12.ts'
import { winThirteen } from './mission13.ts'
import { winFourteen } from './mission14.ts'
import { winFifteen } from './mission15.ts'
import { winSixteen } from './mission16.ts'
import { winSeventeen } from './mission17.ts'
import { winEighteen } from './mission18.ts'
import { winNineteen } from './mission19.ts'
import { winTwenty } from './mission20.ts'
import { winTwentyOne } from './mission21.ts'
import { winTwentyTwo } from './mission22.ts'
import { winTwentyThree } from './mission23.ts'
import { winTwentyFour } from './mission24.ts'
import { winTwentyFive } from './mission25.ts'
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
  // Look again when pressing and releasing. A Blast can throw the target out of sight.
  const aim = (one: Someone) => {
    const find = p.on(one)
    return () => (exposed(one) ? find() : undefined)
  }

  const { homes, scout, building } = village(p)
  const send = (to: Thing | Site, ticks: number, close = 1700) => {
    p.go(to, close, playing)
    if (!playing()) return
    const target = 'id' in to ? to : building(to)
    if (target) p.order(p.on(target), ticks)
  }
  const walk = (to: Place, follow = false) => {
    p.drop()
    p.her()
    p.go(to, follow ? 1600 : 1700, playing)
    if (!playing()) return
    if (follow) scout()
    p.order(p.at(to, follow ? 990 : 500), follow ? 2 : 10)
  }
  const [totem, head] = near(p.things(SCENERY, HEAD), cell(75, 67))
  const trees = p.things(SCENERY).filter(one => one.model < 7)
  const tree = near(trees, cell(89, 48))[0]
  if (!tree || !totem || !head) return
  const camp = () => p.things(BUILDING, CAMP, 0).find(one => one.state === FINISHED)
  const train = (queue = false) => {
    const school = camp()
    if (!school || !p.braves().length) return
    // A box around the builders leaves the pair at the Stone Head alone.
    p.go(school, 1500)
    const builders = p
      .braves()
      .filter(one => one.state !== HOUSED && apart(one, school) < 6 * 512 && p.visible(one))
    if (!builders.length) return
    p.drop()
    if (!p.box(() => builders) || !p.selected().length) return
    if (queue) {
      // Queue the inlet for the Braves still walking into the camp.
      p.go(school, 1700)
      p.order(p.on(school), 30, true)
      const inlet = cell(68, 62)
      p.go(inlet, 1600)
      p.order(p.at(inlet, 700), 5)
      say('Train and march to the inlet')
    } else {
      // A fresh order cancels the queued march for the last Brave in line.
      send(school, 30)
      say('Keep the last trainee as a reserve at camp')
    }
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

  // The last logs are on the way. Take two empty-handed builders on the south side.
  while (playing() && p.turn < 460) p.wait(6)
  if (!playing()) return
  p.go(cell(87, 51), 1400)
  const spare = p
    .braves()
    .filter(one => one.state !== HOUSED && one.x > 82 * 512 && !one.cargo && p.visible(one))
  const [first, second] = near(spare, cell(86, 53))
  if (first && second && p.pick(first)) {
    p.add(second)
    send(head, 18)
    say('Two to the Tornado head')
  }
  if (!watch(camp, 1200)) return
  train(true)

  const force = () => p.people(0, WARRIOR).filter(one => one.state !== HOUSED)
  while (playing() && force().length < 2 && p.turn < 1100) p.wait(6)
  if (!playing()) return
  // Charging a Blast at the first hut before the second Warrior is out delays training.
  say('Call the first Warriors to attack')
  let reserved = false
  let triedRally = false
  let storms = 0
  let target: number | Site | undefined
  // A Blast can throw someone out of sight. Check both shores if the village looks empty.
  const shore = [cell(55, 60), cell(44, 74), cell(42, 65), cell(30, 68)]
  let scan = 0

  // Check back at the east tower after casting on the southern hut.
  // Leave the nearest reinforcement to fight its guard while the others go west.
  let checkedEast = false
  let splitUntil = 0
  const checkEast = () => {
    const post = cell(64, 66)
    p.go(post, 1200)
    const guard = near(
      foes().filter(one => one.model === WARRIOR),
      post
    )[0]
    if (!guard || apart(guard, post) >= 8 * 512) return
    p.kind(WARRIOR, 'one')
    p.until(() => p.selected().length, 10)
    const rear = p.selected()[0]
    if (!rear || rear.x < 50 * 512) return
    if (exposed(guard)) p.order(aim(guard), 6)
    else p.order(p.at(post, 800), 5)
    splitUntil = p.turn + 90
    say('One Warrior covers the east tower')
    p.go(cell(39, 68), 1800)
  }
  const selectArmy = () => {
    if (p.turn > splitUntil) {
      p.kind(WARRIOR)
      return true
    }
    const west = force().filter(one => one.x < 50 * 512 && p.visible(one))
    if (!west.length) return false
    p.drop()
    return p.box(() => west)
  }

  const last = { trained: p.turn, attack: 0, move: 0, spell: 0, tornado: 0, look: 0 }
  while (playing()) {
    if (!force().length && p.turn > last.trained + 500) {
      // After a lost assault, the row can also call Braves from the huts.
      const school = camp()
      if (school && p.braves().length) {
        p.go({ x: school.x, y: school.y }, 1500, playing)
        if (!playing()) break
        p.kind(BRAVE, 'five')
        const here = camp()
        if (here && p.selected().length) {
          send(here, 30)
          last.trained = p.turn
          say('Train replacements')
        }
      }
    }
    if (!reserved && p.turn > 1130) {
      train()
      reserved = true
    }
    if (!checkedEast && storms === 2 && p.turn > last.tornado + 70 && force().length) {
      checkedEast = true
      checkEast()
    }
    const west = storms >= 2
    // Try once to rally at the pass. If a box cannot reach them, let them fight on.
    if (!triedRally && west && (p.shaman()?.x ?? Infinity) < 36.5 * 512 && force().length) {
      if (selectArmy()) {
        const pass = cell(33, 69)
        p.go(pass, 1400)
        p.order(p.at(pass, 850), 5)
        say('Rally at the pass')
      }
      last.attack = p.turn
      triedRally = true
    }
    scout()
    const seen = foes()
    const lead = near(force(), cell(42, 68))[0]
    if (lead) {
      const close = near(seen, lead)
      const next =
        close.find(one => apart(one, lead) < 17 * 512) ??
        near(
          homes.filter(home => home.standing),
          lead
        )[0] ??
        close[0]
      const key = next && 'id' in next ? next.id : next
      if (!next && p.turn > last.look + 25) {
        p.go(shore[scan++ % shore.length]!, 1400)
        last.look = p.turn
      } else if (next && p.turn > last.attack + (key === target ? 90 : 27)) {
        // Selecting reinforcements takes time. Recheck a moving target before pursuit.
        if (selectArmy() && (!('id' in next) || exposed(next))) {
          if ('id' in next) {
            p.go(next, 1550, () => playing() && exposed(next))
            if (playing()) p.order(aim(next), 3)
          } else if (p.turn < splitUntil) {
            // Cut off the western guards between the hut and the pass.
            const gap = cell(38, 68)
            p.go(gap, 1550, playing)
            if (playing()) p.order(p.at(gap, 550), 3)
          } else send(next, 3, 1550)
          last.attack = p.turn
          target = key
        }
      }
    }
    if (!playing()) break
    const she = p.shaman()
    if (she && she.state === RESTS && she.x > 70 * 512 && p.turn > last.move + 45) {
      // The inlet fight can kill her. Bring her back when she reappears at home.
      walk(cell(60, 64))
      last.move = p.turn
      say('Return to the inlet')
    } else if (she && she.state !== CASTS && she.state !== FIGHTS) {
      // The camera may have moved during the attack. Keep only targets still visible.
      scout()
      const army = force()
      const front = near(army, cell(42, 68))[0]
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
        p.go(group, 1700, () => exposed(group))
        if (exposed(group) && p.cast(BLAST, aim(group), 3)) {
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
          walk(to === close ? { x: to.x, y: to.y } : to, true)
          last.move = p.turn
        }
      }
    }
    p.wait(13)
  }
}

// These routes rely on the same terrain effects and object numbers as Watch.
const withLand = {
  8: winEight,
  9: winNine,
  10: winTen,
  11: winEleven,
  12: winTwelve,
  13: winThirteen,
  14: winFourteen,
  15: winFifteen,
  16: winSixteen,
  17: winSeventeen,
  18: winEighteen,
  19: winNineteen,
  20: winTwenty,
  21: winTwentyOne,
  22: winTwentyTwo,
  23: winTwentyThree,
  24: winTwentyFour,
  25: winTwentyFive,
}
/** Plays a mission until it is won, or gives up. */
export const ROUTES: Record<string, (p: Quick, show: boolean) => void> = {
  1: winOne,
  2: winTwo,
  3: winThree,
  4: winFour,
  5: winFive,
  6: winSix,
  7: winSeven,
  ...withLand,
}
/** Missions whose recording has what the drawing of the land changes. */
export const WITH_LAND = new Set(Object.keys(withLand).map(Number))

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { show: { type: 'boolean' }, starts: { type: 'boolean' } },
  })
  for (const mission of positionals)
    if (!Object.hasOwn(ROUTES, mission)) throw new Error(`No route for mission ${mission}`)
  for (const mission of positionals.length ? positionals : Object.keys(ROUTES))
    await runRoute(Number(mission), ROUTES[mission]!, {
      ...values,
      land: WITH_LAND.has(Number(mission)),
    })
}
