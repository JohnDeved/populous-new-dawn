/**
 * Whether the hands stay slower than good players: ten matches with each body.
 *
 *     node tests/war/limits.ts [MIND]
 *
 * The limits are medians of StarCraft 2 players in the data SkillCraft1: of the middle league, and of professionals.
 * That they fit this game is a guess. Nobody makes the hands quicker to win.
 */
import { readFileSync } from 'node:fs'
import { MINUTE, type WarFile } from './file.ts'
import type { BodyName } from './hand.ts'
import { find, Judge, MAPS } from './judge.ts'

/** In a minute of a match: clicks and keys, and places that the camera goes to. */
const LIMITS: Record<BodyName, readonly [actions: number, places: number]> = {
  middling: [152, 22],
  top: [274, 28],
}
const [CORES, SEED] = [2, 901]

const sides = [find(process.argv[2] ?? 'champion'), 'village'] as const
const judge = new Judge(CORES)
try {
  for (const body of ['middling', 'top'] as const) {
    const maps = MAPS.training
    const pairs = await judge.pairs({ sides, body, maps, seed: SEED }, maps.length)
    let [actions, places, deeds, surprises] = [0, 0, 0, 0]
    for (const { file, isTurned } of pairs.flatMap(({ matches }) => matches)) {
      const { hands, turns } = JSON.parse(readFileSync(file, 'utf8')) as WarFile
      const did = hands[Number(isTurned)]!
      // The quickest match counts
      actions = Math.max(actions, ((did.clicks + did.keys) * MINUTE) / turns)
      places = Math.max(places, (did.places * MINUTE) / turns)
      deeds += did.deeds
      surprises += Object.values(did.surprises).reduce((sum, one) => sum + one, 0)
    }
    const [most, farthest] = LIMITS[body]
    const isOver = actions > most || places > farthest
    if (isOver) process.exitCode = 1
    process.stdout.write(
      `${body}: at most ${actions.toFixed(0)} actions a minute (limit ${most}) and ${places.toFixed(1)} places ` +
        `(limit ${farthest}), ${((1000 * surprises) / deeds).toFixed(0)} surprises in 1,000 deeds` +
        `${isOver ? '  TOO QUICK' : ''}\n`
    )
  }
} finally {
  await judge.end()
}
