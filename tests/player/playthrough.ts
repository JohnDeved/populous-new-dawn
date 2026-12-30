/**
 * Plays the campaign from Mission 1 to 25 as one game, with the routes of wins.ts. What a win brings
 * goes on into the next mission: open worlds, spells of the Vaults, and hints that come only once.
 *
 *     node tests/player/playthrough.ts              all of it, and write tests/player/recordings/campaign-N.gz
 *     node tests/player/playthrough.ts --from 12    go on behind the recorded win of the mission before
 *     node tests/player/playthrough.ts --to 11      stop there
 *     node tests/player/playthrough.ts --try        write nothing
 *
 * The star map with its clicks is campaign.ts. A route can play another game here than in wins.ts: a
 * hint that has been shown before does not stop it again. PAUSES are short rests that win it anyway.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pack, unpack } from '../../app/developer/recording.ts'
import { TURN } from '../../bridge/clock.ts'
import type { Game } from '../../bridge/game.ts'
import { recordOf } from '../../bridge/save.ts'
import { Quick } from './quick.ts'
import { begin, replay } from '../original/replay.ts'
import { ROUTES, WITH_LAND } from './wins.ts'

/** 15 opens 16 to 19 together, 16 and 17 open 20, 18 and 19 open 21. */
const ORDER = Array.from({ length: 25 }, (_, i) => i + 1)
/** Before the first look around after a turn the player rests for so many ticks. */
const PAUSES: Record<number, [turn: number, ticks: number][]> = {
  12: [
    [6476, 22],
    [6777, 43],
    [7086, 4],
    [7481, 13],
    [7787, 17],
    [8090, 65],
    [8443, 63],
    [8792, 41],
    [9213, 61],
    [9561, 20],
    [9876, 15],
    [10189, 58],
    [10529, 20],
    [10830, 56],
    [11131, 59],
    [11439, 42],
    [12065, 25],
    [12368, 4],
    [12671, 39],
    [12977, 55],
    [13893, 36],
  ],
  14: [[321, 21]],
  20: [[5000, 9]],
  21: [[4239, 18]],
  22: [[1319, 10]],
}
/** Flags of a level in the campaign record: won, open. */
const [WON, OPEN] = [1, 4]
const [LEVELS, LEVEL] = [0x60, 0xa4]

const isOpen = (record: Uint8Array, mission: number) =>
  (record[LEVELS + LEVEL * (mission - 1)]! & (OPEN | WON)) !== 0

/**
 * The record when the player has left the won mission for the star map, see `quit_level`. The list of
 * its worlds belongs to that screen, so it is made here.
 */
function leave(game: Game, mission: number): Uint8Array {
  const { globals, engine } = game
  engine.guarded(() => {
    globals.star_map_bodies = engine.allocate(ORDER.length * game.sizeOf('star_map_body'))
    globals.star_map_body_count = ORDER.length
    const worlds = game.list('star_map_bodies', 'star_map_body', ORDER.length)
    worlds.forEach((world, i) => (world.level = i + 1))
    engine.call('choose_star_map_level', mission)
    engine.call('unlock_next_levels', 1)
  })
  return recordOf(game)
}

const fileOf = (mission: number) => new URL(`recordings/campaign-${mission}.gz`, import.meta.url)

/** The record behind a recorded win. */
async function after(mission: number): Promise<Uint8Array> {
  const recording = await unpack(new Uint8Array(readFileSync(fileOf(mission))))
  const { game, won, difference } = await replay(recording, true)
  if (won === undefined || difference) throw new Error(`Mission ${mission}: ${difference}`)
  return leave(game, mission)
}

const { values } = parseArgs({
  options: {
    from: { type: 'string', default: '1' },
    to: { type: 'string', default: '25' },
    try: { type: 'boolean', default: false },
  },
})
const [from, to] = [Number(values.from), Number(values.to)]
if (!ORDER.includes(from) || !ORDER.includes(to) || from > to)
  throw new Error('Missions go from 1 to 25')
const missions = ORDER.slice(ORDER.indexOf(from), ORDER.indexOf(to) + 1)
const hex = (record: Uint8Array) => Buffer.from(record).toString('hex')
let record =
  from === ORDER[0]
    ? recordOf(await begin({ mission: 1, start: 'campaign', land: false }))
    : await after(ORDER[ORDER.indexOf(from) - 1]!)

let turns = 0
for (const mission of missions) {
  if (mission !== ORDER[0] && !isOpen(record, mission)) throw new Error(`${mission} is not open`)
  const p = await Quick.start(mission, undefined, true, WITH_LAND.has(mission), hex(record))
  for (const [turn, ticks] of PAUSES[mission] ?? []) p.restAt(turn, ticks)
  ROUTES[mission]!(p, false)
  if (p.wonAt === undefined) throw new Error(`Mission ${mission}: no victory by turn ${p.turn}`)
  p.wait(60)
  const recording = p.recorder!.result!
  const { won, difference } = await replay(recording, true)
  if (difference || won !== p.wonAt) throw new Error(difference ?? 'Victory turn changed')
  record = leave(p.game, mission)
  turns += won
  console.log(`Mission ${mission}: won on turn ${won} (${((won * TURN) / 1000).toFixed(3)} s)`)
  if (!values.try) writeFileSync(fileOf(mission), await pack(recording))
}
console.log(
  `${missions.length} missions in ${((turns * TURN) / 60_000).toFixed(1)} minutes of play`
)
