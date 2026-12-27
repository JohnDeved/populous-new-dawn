/**
 * Wins Mission 1 as fast as it can, with nothing but keys and clicks on what the picture shows.
 *
 *     node judge/speedrun.ts [--show]          writes judge/recordings/speedrun-1.gz
 *     node judge/speedrun.ts --try SECONDS     looks for better CHOICES, prints each win
 *     node judge/speedrun.ts --starts          six other random starts: how much of it is luck
 *
 * The page shows the recording with ?watch=speedrun-1. The tricks are in original/docs/tactics.md.
 */
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pack } from '../app/developer/recording.ts'
import { apart } from './eye.ts'
import { cell, near, Quick, type Someone, type Thing } from './quick.ts'

const FILE = new URL('recordings/speedrun-1.gz', import.meta.url)
const [BLAST, LIGHTNING, LAND_BRIDGE] = [2, 3, 12]
const [BRAVE, WARRIOR, SHAMAN] = [2, 3, 7]
/** `object.class`, and `scenery.model` of a stone head. */
const [BUILDING, SCENERY, HEAD] = [2, 5, 9]
/** Groups by their keys. */
const [CREW, HER, MONK, PRIEST] = [1, 2, 3, 4]
/** `person.state` */
const [SWIMS, RESTS, HOUSED, CASTS, FIGHTS] = [2, 19, 21, 22, 25]
/** Who stands north of this lives in the village. The guard of the Vault does not. */
const VILLAGE_ENDS = 0x3000
/** People this close stand together, and people in a hut this close to its middle. */
const [TOGETHER, INDOORS] = [900, 1200]

/** What nobody can work out: found with --try. */
const CHOICES = {
  /** Turns from the first bridge until all go, and from the second. */
  first: 16,
  second: 30,
  /** Ticks more, for other luck. */
  luck: 6,
  /** Distance of the Shaman from the north shore when she casts the second bridge. */
  early: 2400,
  /** Cells from which she casts Blast, and turns until the next one. */
  range: 5.1,
  pause: 12,
  /** So many must stand together for a Blast. A Brave counts 0.6. */
  crowd: 1.5,
  /** Turns after which the Braves get their order again. */
  again: 40,
}
type Choices = typeof CHOICES

/** Plays the mission. `won` is the turn of the victory, or 0. */
async function play(
  choices: Choices,
  { show = false, limit = 1500, random = undefined as number | undefined } = {}
) {
  const p = await Quick.start(1, random)
  const { rules } = p.game
  const say = (what: string) => {
    if (show) console.log(`${String(p.turn).padStart(5)} ${what}, ${p.people(1).length} enemies`)
  }

  // One Brave prays, which is all that the head wants. Everybody else goes to the shore
  p.until(() => p.free)
  const [head, other] = near(p.things(SCENERY, HEAD), p.shaman()!)
  const monk = near(p.braves(), head!)[0]!
  p.pick(monk)
  p.go(head!, 3000)
  p.order(p.on(head!), 200)
  say('one Brave goes to pray')
  p.until(() => p.turn > 53)
  p.drop()
  p.go(cell(8, 108), 1500)
  p.box(() => p.people(0).filter(one => one.id !== monk.id))
  const shore = cell(4.4, 114.9)
  p.go(shore, 2500)
  p.order(p.at(shore), 200)
  say('all others go to the shore')

  // While the Brave prays there is time to give each group its number
  p.until(() => p.turn > 80 && p.free, 400)
  p.toShaman()
  p.faceNorth()
  p.until(() => p.turn > 130)
  const priest = near(p.braves(), shore)[0]!
  const crew = near(p.braves(), shore)
    .slice(1, 5)
    .filter(one => one.id !== monk.id && apart(one, shore) < 2000)
  p.go(shore, 900)
  p.store(HER, [p.shaman()!])
  p.store(PRIEST, [priest])
  p.store(CREW, crew)
  say(`${crew.length} Braves are a group`)

  // The reward has to be seen: it comes sooner when it flies
  p.go(cell(2.5, 110.5), 800)
  const flight = p.game.view('spell_flight', rules.address('spell_reward_flight'))
  p.until(() => p.shots(LAND_BRIDGE) || flight.active, 1000)
  p.go(cell(3.5, 116), 800)
  p.until(() => p.shots(LAND_BRIDGE))
  p.cast(LAND_BRIDGE, p.at(cell(3.2, 120)))
  say('first bridge')
  const bridge = p.turn

  // The Shaman to the north shore, a Brave to the head with Lightning, the others to the guard
  const guard = p.people(1).find(one => one.y > VILLAGE_ENDS)!
  const north = cell(3.8, 130)
  p.go(cell(4, 116), 900)
  p.until(() => p.turn > bridge + choices.first)
  p.wait(choices.luck)
  /** There is no way before the bridge has grown a bit: again until she goes. */
  const sendHer = (to: { x: number; y: number }) => {
    p.group(HER, p.shaman()!)
    p.go(to, 2200)
    for (let i = 0; i < 20 && p.shaman()!.state === RESTS; i++) p.order(p.at(to), 20)
  }
  sendHer(cell(3.2, 120))
  p.group(PRIEST, priest)
  p.go(other!, 2200)
  p.order(p.on(other!), 60)
  p.group(CREW, crew[0]!)
  p.go(guard, 2200)
  p.order(p.on(guard), 60, true)
  // And then, without another word, to the north
  p.go(north, 2200)
  p.order(p.at(north), 40)
  // By now there is a way for her beyond the bridge too
  p.group(HER, p.shaman()!)
  p.order(p.at(north), 40)
  say('all cross')
  p.until(() => p.shots(LAND_BRIDGE), 1000)
  p.drop()
  p.go(head!, 2500)
  p.store(MONK, [monk])
  p.go(north, 2200)
  p.order(p.at(north), 40)
  p.until(() => p.shots(LAND_BRIDGE) && apart(p.shaman()!, north) < choices.early, 600)
  p.go(cell(3.6, 4), 1000)
  p.cast(LAND_BRIDGE, p.at(cell(3.6, 7.2)))
  say('second bridge')
  const last = p.turn
  p.until(() => p.turn >= last + choices.second)
  sendHer(cell(3.6, 7.5))
  say('the Shaman goes over')

  const times = { braves: 0, shaman: 0, blast: 0 }
  let prey = 0
  while (!p.won && p.turn < limit) {
    const she = p.shaman()
    if (!she) break
    // Who swims is lost, and another Blast could save him
    const foes = p
      .people(1)
      .filter(({ x, y, state }) => state !== SWIMS && rules.call('point_top_height', x, y) > 0)
    const inside = foes.filter(one => one.state === HOUSED)
    const outside = foes.filter(one => one.state !== HOUSED)
    const homes = p
      .things(BUILDING, undefined, 1)
      .filter(home => inside[0] && apart(home, inside[0]) < INDOORS)
    if (!foes.length) {
      p.wait(4)
      continue
    }
    const crowd = (at: Someone) =>
      outside
        .filter(one => apart(one, at) < TOGETHER)
        .reduce((sum, one) => sum + (one.model === BRAVE ? 0.6 : 1), 0)
    const byCrowd = outside.toSorted((a, b) => crowd(b) - crowd(a))

    const struck: Thing | undefined = homes[0] ?? byCrowd[0]
    if (p.shots(LIGHTNING) && struck && apart(struck, she) < 11 * 512) {
      p.go(struck, 2500)
      if (p.cast(LIGHTNING, p.on(struck), 10)) say('Lightning')
      else p.drop()
      continue
    }

    // First the Warrior at the shore. Then their Shaman, whose cry calls all out of the hut
    const queen = outside.find(one => one.model === SHAMAN)
    const few = foes.length - (queen ? 1 : 0) < 2
    const patrol =
      !times.blast && outside.some(one => one.model === WARRIOR && one.y < VILLAGE_ENDS)
    const wakes = !patrol && inside.length > 1 && queen
    const range = choices.range * 512
    const goal = byCrowd.find(one => {
      if (apart(one, she) >= range) return false
      if (patrol) return one.model === WARRIOR
      if (wakes) return one.id === queen.id
      return few || crowd(one) >= choices.crowd || apart(one, she) < 1000
    })
    const busy = she.state === FIGHTS || she.state === CASTS
    if (goal && p.shots(BLAST) && p.turn > times.blast + choices.pause && !busy) {
      p.go(goal, 2500)
      if (p.cast(BLAST, p.on(goal), 8)) {
        times.blast = p.turn
        say(
          `Blast at a ${goal.model === BRAVE ? 'Brave' : goal.model === WARRIOR ? 'Warrior' : 'Shaman'}`
        )
      } else p.drop()
      continue
    }

    const alive = new Set(p.braves().map(one => one.id))
    const mine = [...crew, monk].filter(one => alive.has(one.id) && apart(one, she) < 7000)
    const front = near(mine, outside[0] ?? homes[0] ?? she)[0]
    const next: Thing | undefined = front && (queen ?? near(outside, front)[0] ?? homes[0])
    const since = p.turn - times.braves
    if (front && next && since > 8 && (next.id !== prey || since > choices.again)) {
      times.braves = p.turn
      prey = next.id
      p.group(front.id === monk.id ? MONK : CREW, front)
      p.go(next, 2500)
      p.order(p.on(next), 8)
    }
    const to: Thing = wakes || homes[0] || near(outside, she)[0]!
    if (apart(to, she) > range && p.turn > times.shaman + 10 && she.state !== FIGHTS) {
      times.shaman = p.turn
      p.group(HER, she)
      p.go(to, 2500)
      p.order(p.at(to, 600), 8)
    }
    p.wait(4)
  }
  const won = p.won ? p.turn : 0
  say(won ? 'won' : 'lost')
  p.wait(60)
  return { won, file: () => pack(p.recorder.result!) }
}

/** Changes for --try. */
const other = (): Partial<Choices>[] => [
  { first: 8 + Math.floor(Math.random() * 28) },
  { second: 20 + Math.floor(Math.random() * 24) },
  { luck: Math.floor(Math.random() * 12) },
  { early: 1500 + Math.floor(Math.random() * 6) * 300 },
  { range: 4.8 + Math.floor(Math.random() * 6) * 0.3 },
  { pause: 6 + Math.floor(Math.random() * 6) * 2 },
  { crowd: [0.6, 1, 1.5, 2, 2.5][Math.floor(Math.random() * 5)]! },
  { again: [12, 20, 30, 40, 60][Math.floor(Math.random() * 5)]! },
]

const { values } = parseArgs({
  options: { show: { type: 'boolean' }, try: { type: 'string' }, starts: { type: 'boolean' } },
})
if (values.try) {
  const end = performance.now() + 1000 * Number(values.try)
  // Each game stays in memory: only a few in one go
  for (let i = 0; i < 6 && performance.now() < end; i++) {
    const choices = { ...CHOICES }
    for (const change of other()) if (Math.random() < 0.35) Object.assign(choices, change)
    const { won } = await play(choices, { limit: 640 }).catch(() => ({ won: 0 }))
    if (won) console.log(won, JSON.stringify(choices))
  }
} else if (values.starts) {
  // Other random numbers at the start: how much of it is luck
  for (let i = 1; i <= 6; i++) console.log((await play(CHOICES, { random: i * 0x1234567 })).won)
} else {
  const { won, file } = await play(CHOICES, { show: values.show })
  if (!won) throw new Error('Not won')
  writeFileSync(FILE, await file())
  console.log(`Won in turn ${won}, ${((won * 83) / 1000).toFixed(1)} seconds`)
}
