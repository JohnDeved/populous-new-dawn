/**
 * Compares a mission with the original in the usual ways, one after the other.
 *
 *     pnpm run judge MISSION [SEED]
 *
 * It needs the original in .tools/game, `python original/build.py wasm`, `node tools/pack.ts` and the
 * packages of judge/requirements.txt. judge/README.md lists all other comparisons.
 */
import { spawnSync } from 'node:child_process'

const [mission = '1', seed = '1'] = process.argv.slice(2)
const RUNS = [
  ['turns, started by our own rules', `browser.py --start single --turns 300`],
  ['turns, as the campaign starts it', `browser.py --start campaign --turns 300`],
  ['keys, clicks and the control panel', `input.py --ticks 300`],
  ['sounds', `sound.py --ticks 600`],
] as const
let bad = 0
for (const [what, command] of RUNS) {
  const [file, ...options] = command.split(' ')
  const given = ['.tools/game', ...options, '--mission', mission, '--seed', seed]
  console.log(`\n${what}: python judge/${file} ${given.join(' ')}`)
  const { status } = spawnSync('python', [`judge/${file}`, ...given], { stdio: 'inherit' })
  if (status) bad++
}
console.log(bad ? `\n${bad} of ${RUNS.length} differ or could not run` : '\nAll of it is the same')
process.exitCode = bad ? 1 : 0
