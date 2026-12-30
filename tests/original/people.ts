/**
 * Compares the people and effects of our picture with what the original drew, in the same
 * memory: same pictures, places, sizes, opacity and order. Also the group numbers over people.
 *
 *     node tests/original/people.ts            all scenes in .tools/reference
 *     node tests/original/people.ts m1 train   scenes whose name starts so
 */
import { TILES } from '../../app/picture/banks.ts'
import { COLOUR, TILE_KIND } from '../../app/picture/sorted.ts'
import { Shadows } from '../../app/picture/shadows.ts'
import { Sprites } from '../../app/picture/sprites.ts'
import { describe, type Drawn, type Scene, scenes, written } from './scene.ts'

/**
 * Dust and splashes that come while the original draws, in a cell that it has painted already. They
 * show only in the next picture there.
 */
const LATE: Record<string, number> = { 'spell-earthquake-late': 1, 'demo-5': 1 }

const outside = (d: Drawn) =>
  d.x >= 640 || d.y >= 480 || d.x + d.width <= 100 || d.y + d.height <= 0

/** The lines of the group numbers over people: x, y and length of each. */
function digits({ world, stage }: Scene): { wanted: string[]; found: string[] } {
  const { banks, game, sorted } = stage
  const wanted = world
    .filter(({ kind }) => kind === 'text')
    .flatMap(({ text, x, y }) => {
      const lines = banks.digits[Number(text)]!
      return lines.flatMap((_, i) =>
        i % 3 ? [] : [`line ${x + lines[i]!} ${y + lines[i + 1]!} ${lines[i + 2]}`]
      )
    })
  const { engine, globals } = game
  const colour = engine.bytes[engine.address('tribe_palette') + 5 * globals.player_tribe]!
  const { data, count } = sorted.buffer
  const found: string[] = []
  for (let at = 0; at < 16 * count; at += 16) {
    if (data[at + 15] !== TILE_KIND + TILES || data[at + 14]! % 1024 !== COLOUR + colour) continue
    // The second half of a line begins at its foot
    if (data[at + 1] !== data[at + 3]) continue
    found.push(`line ${data[at]} ${data[at + 1]} ${data[at + 2]! - data[at]!}`)
  }
  // The original writes each number twice, the first time as a shadow that is not to be seen
  return { wanted: [...new Set(wanted)].toSorted(), found: [...new Set(found)].toSorted() }
}

let [good, bad, total] = [0, 0, 0]
for (const scene of scenes(process.argv.slice(2))) {
  const { name, world, moment, stage } = scene
  const theirs = world.filter(({ kind }) => kind === 'sprite')
  if (!theirs.length) continue
  new Sprites(stage).draw(moment)
  const lying = new Shadows(stage)
  lying.mission()
  lying.draw(moment)
  stage.sorted.finish()
  const list = (all: Drawn[]) => all.filter(one => !outside(one)).map(describe)
  const numbers = digits(scene)
  const wanted = [...list(theirs), ...numbers.wanted]
  const found = [
    ...list(written(stage.banks, stage.sorted).filter(one => one !== undefined)),
    ...numbers.found,
  ]
  for (let late = LATE[name] ?? 0; late; late--) {
    const one = found.findIndex(text => !wanted.includes(text))
    if (one >= 0) found.splice(one, 1)
  }
  total += wanted.length
  const at = wanted.findIndex((text, i) => text !== found[i])
  if (at < 0 && wanted.length === found.length) {
    good++
    continue
  }
  bad++
  const missing = wanted.filter(text => !found.includes(text))
  const extra = found.filter(text => !wanted.includes(text))
  console.log(`${name}: the original drew ${wanted.length}, we ${found.length}`)
  for (const text of missing.slice(0, 6)) console.log(`  - ${text}`)
  for (const text of extra.slice(0, 6)) console.log(`  + ${text}`)
  if (!missing.length && !extra.length) console.log(`  order: ${wanted[at]}, not ${found[at]}`)
}
console.log(`${good} scenes agree, ${bad} differ, ${total} pictures`)
process.exitCode = bad ? 1 : 0
