/**
 * Single-level Mission 1, using the controls in Quick.
 *
 *     node tests/player/speedrun.ts [--show]      write ?watch=speedrun-1
 *     node tests/player/speedrun.ts --try 10      compare aims at the doorway for up to 10 seconds
 *     node tests/player/speedrun.ts --starts      try twelve other starts without writing a file
 */
import { parseArgs } from 'node:util'
import { LOST } from '../../bridge/situation.ts'
import { apart } from './eye.ts'
import { cell, near, Quick, runRoute, type Someone } from './quick.ts'

const [BLAST, LIGHTNING, LAND_BRIDGE] = [2, 3, 12]
const [BRAVE, WARRIOR, SHAMAN] = [2, 3, 7]
const [PERSON, BUILDING, SCENERY] = [1, 2, 5]
const [LARGE_HUT, HEAD] = [3, 9]
const [SWIMS, DYING, WALKS, RESTS, HOUSED, CASTS, STRUCK] = [2, 3, 10, 19, 21, 22, 44]
/** Group keys. */
const [CREW, RUNNER, PRIEST] = [1, 2, 3]
const DOOR = [2.16, 11.86] as const

// A dead Brave's slot can be reused before the fight is over.
const stillOurs = (one: Someone) =>
  one.class === PERSON && one.tribe === 0 && one.model === BRAVE && one.state !== DYING

export function winOne(p: Quick, show = false, door = cell(...DOOR)) {
  const say = (what: string) => {
    if (show) console.log(`${String(p.turn).padStart(5)} ${what}`)
  }
  const { game } = p
  const flight = game.view('spell_flight', game.engine.address('spell_reward_flight'))
  const she = p.shaman()!
  const [head, other] = near(p.things(SCENERY, HEAD), cell(1, 111))
  const beach = cell(4.5, 115.5)
  const [monk, ...rest] = near(p.braves(), head!)
  const priest = near(rest, beach)[0]!
  const crew = rest.filter(one => one.id !== priest.id)

  // One Brave can earn both bridges. Send a second to the tip of the beach.
  p.until(() => p.free)
  p.pick(monk!)
  p.go(head!, 3000)
  p.order(p.on(head!), 40)
  // Let the order take effect. Aim just behind where he will be when the wave hits.
  const sent = p.turn
  p.until(() => p.turn > sent)
  const push = cell(6.25, 108.46)
  p.go(push, 2300)
  if (!p.cast(BLAST, p.at(push, 130), 4)) return
  say('Blast the first Brave towards the Land Bridge head')
  p.drop()
  p.go(priest, 2000)
  p.store(PRIEST, [priest])
  p.go(beach, 750)
  p.order(p.at(beach), 16)
  p.drop()

  // Set up both groups before the Shaman can walk.
  const runner = near(crew, beach)[0]!
  const fighters = crew.filter(one => one.id !== runner.id)
  const home = cell(8, 108)
  const rally = cell(3.5, 114.5)
  p.go(home, 800)
  p.store(RUNNER, [runner])
  p.go(rally, 1300)
  // Aim a quarter cell past the centre to clear the head as the camera slows.
  p.order(p.at(cell(3.5, 114.75)), 10)
  p.go(home, 800)
  p.store(CREW, fighters)
  p.go(rally, 1300)
  p.order(p.at(rally), 10)
  p.drop()
  p.faceNorth()
  p.until(() => she.state === RESTS && p.free, 220)
  p.her()
  p.go(beach, 1200)
  p.order(p.at(beach), 6)

  // Aim behind the second Brave while the Shaman is still walking.
  p.until(() => apart(she, beach) < 4.8 * 512, 220)
  p.go(beach, 700)
  p.drop()
  if (!p.cast(BLAST, p.at(cell(4.5, 115.35), 100), 8)) return
  say('Blast just behind the Brave to throw him over the channel')

  // Recall him as he lands. Start by 169 so his order beats the first reward on 177.
  const recall = Math.min(p.turn + 26, 169)
  if (!p.until(() => p.turn >= recall && stillOurs(priest) && priest.y >= 119 * 512, 150)) return
  if (priest.state === SWIMS) return
  p.group(PRIEST, priest)
  p.go(other!, 1600)
  p.order(p.on(other!), 12)
  say('one Brave goes to pray for Lightning')

  // Watch the reward leave the head. Move the camera to the channel during its flight.
  p.go(cell(2.5, 110.5), 800)
  p.until(() => flight.active || p.shots(LAND_BRIDGE), 200)
  p.go(cell(4.5, 117), 900)
  const first = cell(4.5, 121.5)
  p.until(() => p.shots(LAND_BRIDGE), 190)
  if (!p.cast(LAND_BRIDGE, p.at(first), 8)) return
  say('first Land Bridge')

  // Start walking as soon as the path opens. An order given too early is dropped.
  const bridge = p.turn
  p.drop()
  p.her()
  p.until(() => p.turn >= bridge + 12)
  p.go(first, 1200)
  p.until(() => she.state !== CASTS, 30)
  for (let i = 0; i < 20 && she.state === RESTS; i++) p.order(p.at(first), 6)
  if (she.state !== WALKS) return
  const north = cell(4.5, 1.5)
  p.go(north, 1600)
  p.order(p.at(north), 12)
  p.group(RUNNER, runner)
  p.go(north, 1400)
  p.order(p.at(north), 5)
  say('Shaman and runner head for the next crossing')

  // Ctrl-click to fight the guard, then join the others.
  p.group(CREW, fighters[0]!)
  p.go(cell(-0.5, -2.5), 2200)
  const guard = p.people(1, BRAVE).find(one => p.visible(one))
  if (!guard) return
  p.order(p.on(guard), 12, true)
  p.go(north, 2200)
  p.order(p.at(north), 12)
  say('three Braves take the Vault guard')

  p.go(head!, 1500)
  p.until(() => flight.active || p.shots(LAND_BRIDGE), 310)
  p.go(other!, 1600)
  const second = cell(4.5, 6.55)
  p.go(second, 1700)
  p.until(() => p.shots(LAND_BRIDGE), 100)
  if (!p.cast(LAND_BRIDGE, p.at(second), 8)) return
  say('second Land Bridge on the move')

  // Send her first. The runner must pass the patrol while she deals with it.
  const last = p.turn
  p.drop()
  p.her()
  p.until(() => p.turn >= last + 9)
  p.go(cell(4.5, 9), 1500)
  for (let i = 0; i < 15 && she.state === RESTS; i++) p.order(p.at(second), 6)
  const village = cell(4.5, 11.5)
  p.go(village, 1000)
  const hut = p.things(BUILDING, LARGE_HUT, 1).find(one => p.visible(one))
  if (!hut) return
  p.order(p.on(hut), 5)
  if (!stillOurs(runner)) return
  p.group(RUNNER, runner)
  p.go(village, 1000)
  p.order(p.on(hut), 5)
  say('both attack the hut')

  // Aim where the two paths meet. The same Blast throws the runner up to the hut.
  const path = cell(3.15, 6.96)
  const inSight = () => stillOurs(runner) && p.visible(runner)
  if (!p.until(() => inSight() && runner.y > 5.6 * 512 && runner.y < hut.y, 200)) return
  if (!p.people(1, WARRIOR).some(one => p.visible(one))) return
  if (!p.cast(BLAST, p.at(path, 160), 2)) return
  say('Blast between the runner and the patrol')

  // The three Braves from the Vault can back him up while she closes in.
  const backup = fighters.find(stillOurs)
  if (backup) {
    p.group(CREW, backup)
    p.order(p.on(hut), 5)
  }

  // The runner draws the defenders out. Wait for the first to appear at the door.
  const atDoor = () => inSight() && apart(runner, hut) < 1600
  const leavesHut = () =>
    p.people(1).some(one => p.visible(one) && one.state === WALKS && apart(one, hut) < 1.6 * 512)
  if (!p.until(() => atDoor() && apart(she, door) < 5.4 * 512 && leavesHut(), 270)) return
  if (!p.cast(BLAST, p.at(door, 160), 2)) return
  say('Blast at the door')
  const blast = p.turn
  p.until(() => p.turn >= blast + 10 && she.state !== CASTS && p.shots(LIGHTNING), 180)
  const enemy = p.people(1, SHAMAN).find(one => p.visible(one))
  if (enemy && p.shots(LIGHTNING) && p.cast(LIGHTNING, p.on(enemy), 2))
    say('Lightning at the enemy Shaman')

  // On slower starts Blast can recharge before the second Lightning arrives.
  const exposed = (one: Someone) =>
    one.class === PERSON &&
    one.tribe === 1 &&
    ![SWIMS, DYING, HOUSED, STRUCK].includes(one.state) &&
    p.visible(one)
  const done = () => p.won || Boolean(game.globals.session_flags & LOST) || p.turn >= 950
  while (!done()) {
    const spell = p.shots(LIGHTNING) ? LIGHTNING : BLAST
    if (!p.shots(spell) || !p.shaman()) {
      p.wait()
      continue
    }
    const target = p.people(1).find(exposed)
    if (target) {
      const aim = () => (!done() && exposed(target) ? p.on(target)() : undefined)
      if (p.cast(spell, aim, 5))
        say(spell === BLAST ? 'Blast at a survivor' : 'Lightning at a survivor')
    }
    p.until(done, 30) // Give the shot time to land before picking the next target.
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: { show: { type: 'boolean' }, try: { type: 'string' }, starts: { type: 'boolean' } },
  })
  if (values.try) {
    const end = performance.now() + 1000 * Number(values.try)
    const aims = [DOOR, [2.17, 11.94], [2.1, 11.94], [2.15, 11.8], [2.16, 12]] as const
    for (const [x, y] of aims) {
      if (performance.now() >= end) break
      const p = await Quick.start(1, undefined, false)
      winOne(p, values.show, cell(x, y))
      // The runner can still drown while the others cheer.
      if (p.won) p.wait(60)
      console.log(`(${x},${y})  ${p.wonAt ?? 'no win'}  ${p.game.tribe(0).people_count} Blue left`)
    }
  } else await runRoute(1, winOne, values)
}
