/**
 * Compares the people and effects of our picture with what the original drew, in the same
 * memory: same pictures, places, sizes, opacity and order.
 *
 *     node judge/people.ts            all scenes in .tools/reference
 *     node judge/people.ts m1 train   scenes whose name starts so
 *
 * One scene differs: in `spell-earthquake-late` the original makes three clouds of dust while it
 * draws (004708d0), after the memory was saved.
 */
import { Sprites } from '../app/picture/sprites.ts'
import { describe, type Drawn, scenes, written } from './scene.ts'

/** Shadows on the ground, swamp, tornado and the ring around the Shaman: shadows.ts and spells.ts. */
const OTHERS = [
  [22, 22],
  [70, 71],
  [537, 548],
  [1136, 1151],
  [1344, 1359],
  [1466, 1477],
  [1574, 1583],
] as const
const isOther = ({ file, picture }: Drawn) =>
  file === 'hfx0-0' && OTHERS.some(([first, last]) => picture! >= first && picture! <= last)

const outside = (d: Drawn) =>
  d.x >= 640 || d.y >= 480 || d.x + d.width <= 100 || d.y + d.height <= 0

let [good, bad, total] = [0, 0, 0]
for (const { name, world, moment, stage } of scenes(process.argv.slice(2))) {
  const theirs = world.filter(({ kind }) => kind === 'sprite')
  if (!theirs.length) continue
  new Sprites(stage).draw(moment)
  stage.sorted.finish()
  const list = (all: Drawn[]) => all.filter(one => !outside(one) && !isOther(one)).map(describe)
  const [wanted, found] = [
    list(theirs),
    list(written(stage.banks, stage.sorted).filter(one => one !== undefined)),
  ]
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
