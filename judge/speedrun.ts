/**
 * Single-level Mission 1, using the controls in Quick.
 *
 *     node judge/speedrun.ts [--show]      write ?watch=speedrun-1
 *     node judge/speedrun.ts --try 10      compare aims at the doorway for up to 10 seconds
 *     node judge/speedrun.ts --starts      try six other starts without writing a file
 */
import { parseArgs } from 'node:util'
import { apart } from './eye.ts'
import { cell, near, Quick, runRoute } from './quick.ts'

const [BLAST, LIGHTNING, LAND_BRIDGE] = [2, 3, 12]
const [BRAVE, WARRIOR, SHAMAN] = [2, 3, 7]
const [BUILDING, SCENERY] = [2, 5]
const [LARGE_HUT, HEAD] = [3, 9]
const [SWIMS, WALKS, RESTS, CASTS] = [2, 10, 19, 22]
/** Group keys. */
const [CREW, RUNNER, PRIEST] = [1, 2, 3]
const DOOR = cell(2.15, 11.8)

export function winOne(p: Quick, show = false, door = DOOR) {
  const say = (what: string) => {
    if (show) console.log(`${String(p.turn).padStart(5)} ${what}`)
  }
  const { game } = p
  const flight = game.view('spell_flight', game.rules.address('spell_reward_flight'))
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
  say('one Brave goes to pray for both bridges')
  p.drop()
  p.go(priest, 2000)
  p.store(PRIEST, [priest])
  p.go(beach, 750)
  p.order(p.at(beach), 16)
  p.drop()

  // The Shaman can be selected on turn 52. Leave room behind the Brave for a Blast.
  p.go(cell(8, 108), 1300)
  p.until(() => p.turn >= 52)
  p.box(() => [she, ...crew])
  const rally = cell(2.6, 113.6)
  p.go(rally, 1300)
  p.order(p.at(rally), 10)
  p.until(() => p.turn > 80 && p.free, 400)
  p.toShaman()
  p.faceNorth()
  p.go(beach, 1100)
  p.until(() => apart(she, beach) < 3.2 * 512, 120)
  if (!p.cast(BLAST, p.at(cell(4.5, 115.35), 100), 8)) return
  say('Blast just behind the Brave to throw him over the channel')

  // Move up once he is in the air. Call his group back as he lands.
  p.until(() => apart(priest, beach) > 700, 80)
  p.go(beach, 1000)
  p.order(p.at(beach), 10)
  p.until(() => apart(she, beach) < 850, 80)
  if (priest.state === SWIMS || priest.y < 119 * 512) return
  p.group(PRIEST, priest)
  p.go(other!, 1600)
  p.order(p.on(other!), 12)
  say('one Brave goes to pray for Lightning')
  p.go(beach, 1000)
  const runner = near(crew, beach)[0]!
  const fighters = crew.filter(one => one.id !== runner.id)
  p.store(RUNNER, [runner])
  p.store(CREW, fighters)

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
  p.group(RUNNER, runner)
  p.go(village, 1000)
  p.order(p.on(hut), 5)
  say('both attack the hut')

  // Aim where the two paths meet. The same Blast throws the runner up to the hut.
  const path = cell(3.15, 6.67)
  if (!p.until(() => p.visible(runner) && runner.y > 5.6 * 512, 200)) return
  if (!p.people(1, WARRIOR).some(one => p.visible(one))) return
  if (!p.cast(BLAST, p.at(path, 160), 2)) return
  say('Blast between the runner and the patrol')

  // The three Braves from the Vault can back him up while she closes in.
  p.group(CREW, fighters[0]!)
  p.order(p.on(hut), 5)

  // The runner draws the defenders out together. Aim at the ground as he reaches the door.
  const atDoor = () => p.visible(runner) && apart(runner, hut) < 1600
  if (!p.until(() => atDoor() && apart(she, door) < 5.1 * 512, 270)) return
  if (!p.cast(BLAST, p.at(door, 160), 2)) return
  say('Blast at the door')
  const blast = p.turn
  p.until(() => p.turn >= blast + 10 && she.state !== CASTS && p.shots(LIGHTNING), 180)
  const enemy = p.people(1, SHAMAN).find(one => p.visible(one))
  if (enemy && p.cast(LIGHTNING, p.on(enemy), 2)) say('Lightning at the enemy Shaman')

  // A second Lightning from the far head can finish a survivor on other starts.
  if (p.until(() => p.won || p.shots(LIGHTNING), 330) && !p.won) {
    const survivor = p.people(1).find(one => p.visible(one) && one.state !== SWIMS)
    if (survivor && p.cast(LIGHTNING, p.on(survivor), 5)) say('Lightning at the survivor')
    p.until(() => p.won, 320)
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: { show: { type: 'boolean' }, try: { type: 'string' }, starts: { type: 'boolean' } },
  })
  if (values.try) {
    const end = performance.now() + 1000 * Number(values.try)
    for (const y of [11.8, 11.7, 11.9, 11.6, 12, 12.1]) {
      if (performance.now() >= end) break
      const p = await Quick.start(1, undefined, false)
      winOne(p, values.show, cell(2.15, y))
      console.log(`y=${y}  ${p.wonAt ?? 'no win'}`)
    }
  } else await runRoute(1, winOne, values)
}
