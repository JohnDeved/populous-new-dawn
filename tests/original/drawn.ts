// The other half of drawn.py: runs our draw_land on each memory and compares the state after it
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { readImage } from '../../bridge/image.ts'

const folder = process.argv[2]!
const program = readProgram()
/** The original marks sprites as seen too. Nothing reads that. */
const SEEN = 1
let [bad, made, shaken] = [0, 0, 0]
const names = readdirSync(folder).filter(file => file.endsWith('.memory'))
for (const file of names.toSorted()) {
  const name = file.slice(0, -'.memory'.length)
  const game = new Game(program)
  game.restore(readImage(gunzipSync(readFileSync(`${folder}/${file}`))).image)
  const { engine, state } = game
  const after = readFileSync(`${folder}/${name}.after`)
  const theirs = after.subarray(0, game.sizeOf('game_state'))
  const points = after.subarray(theirs.length)
  const start = engine.bytes.slice(state.address, state.address + theirs.length)
  game.engine.guarded(() => game.engine.call('draw_land'))
  const ours = engine.bytes.subarray(state.address, state.address + theirs.length)

  const size = game.sizeOf('object')
  const placeOf = (record: 'object' | 'game_state', field: string) =>
    engine.description.records[record]!.fields.find(row => row[2] === field)![0]
  const flags = placeOf('object', 'render_flags')
  const wobble = placeOf('object', 'recovery_counter')
  const objects = placeOf('game_state', 'objects')
  const wrong: string[] = []
  const { pnts0_mem } = game.globals
  if (points.some((byte, i) => byte !== engine.bytes[pnts0_mem + i]))
    wrong.push('points of a model')
  for (let i = 0; i < theirs.length; i++) {
    const field = i < objects ? -1 : (i - objects) % size
    if (field === wobble && start[i] !== theirs[i]) shaken++
    if (theirs[i] === ours[i]) continue
    if (field === flags && (theirs[i]! ^ ours[i]!) === SEEN) continue
    if (wrong.length < 4) {
      const where =
        field < 0
          ? `state +${i.toString(16)}`
          : `object ${Math.floor((i - objects) / size)} +${field.toString(16)}`
      wrong.push(`${where}: ${theirs[i]}, ours ${ours[i]}, before ${start[i]}`)
    }
  }
  if (theirs.some((byte, i) => byte !== start[i] && (i - objects) % size !== flags)) made++
  if (!wrong.length) continue
  bad++
  console.log(`${name}: ${wrong.join('; ')}`)
}
console.log(
  `${names.length} pictures, ${made} changed the state, ${shaken} wobbles counted, ${bad} differ`
)
process.exitCode = bad || !names.length ? 1 : 0
