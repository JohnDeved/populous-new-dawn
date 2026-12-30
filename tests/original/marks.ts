/**
 * Compares the marks on the world with those that the original lays on it in the same memory
 * (tests/original/marks.py): places for buildings, plans, the selection box, beams of light, brackets.
 *
 *     python tests/original/marks.py .tools/game work/marks      first: ask the original
 *     node tests/original/marks.ts                               all scenes in .tools/reference
 *     node tests/original/marks.ts select build                  scenes whose name starts so
 *
 * Scenes of another folder want their own answers, too:
 *
 *     python tests/original/marks.py .tools/game work/marks-new --from work/new
 *     SCENES=work/new node tests/original/marks.ts --from work/marks-new
 *
 * Where a border of the box is close to a corner of cells, thin parts can differ: see chapter 7 of
 * app/docs/picture.md.
 */
import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { TILES } from '../../app/picture/banks.ts'
import { Ground } from '../../app/picture/ground.ts'
import { Marks } from '../../app/picture/overlays.ts'
import { LAST, RED, TILE_KIND } from '../../app/picture/sorted.ts'
import { Sprites } from '../../app/picture/sprites.ts'
import { FIRST_BUCKET, paintOf } from '../../app/picture/view.ts'
import { files, scenes } from './scene.ts'
import { GLOBE } from '../../bridge/situation.ts'

/** Tile, bucket, red or not, and x, y, u, v of three corners. */
type Triangle = number[]
interface Marked {
  triangles: Triangle[]
  /** Tile, bucket, which end or corner of the box, and the places of both ends of the strip. */
  strips: number[][]
  brackets: number
}

/** Places may differ by this many pixels, and by one bucket: the original cuts more often. */
const CLOSE = 1.01
/** Where a strip of light goes from an end of the box: near, left, far, right. Eight pixels. */
const OUT = [
  [0, 8],
  [-8, 0],
  [0, -8],
  [8, 0],
] as const
const CORNER = 31
/** What a bucket is in the order of painting. */
const BUCKET = paintOf(FIRST_BUCKET + 1, 0, 0)

/** The two triangles that the original makes of a strip while it paints. */
function strip([tile, bucket, number, ...ends]: number[]): Triangle[] {
  const [ax, ay] = ends as [number, number]
  const one = OUT[number!]!
  const two = OUT[(number! + 1) & 3]!
  const [bx, by] =
    tile === CORNER ? [ax + one[0], ay + one[1]] : (ends.slice(2) as [number, number])
  const [outX, outY] = tile === CORNER ? two : one
  const [a, b] = [
    [ax, ay, 0, 0.5],
    [bx, by, 1, 0.5],
  ]
  const [c, d] = [
    [bx + outX, by + outY, 1, 1],
    [ax + outX, ay + outY, 0, 1],
  ]
  return [
    [tile!, bucket!, 0, ...a!, ...b!, ...c!],
    [tile!, bucket!, 0, ...a!, ...c!, ...d!],
  ]
}

/** Is it the same tile in the same light, bucket and place, laid the same way? */
function isSame(theirs: Triangle, ours: Triangle): boolean {
  if (theirs[0] !== ours[0] || theirs[2] !== ours[2]) return false
  if (Math.abs(theirs[1]! - ours[1]!) > 1) return false
  const near = (value: number, i: number) => Math.abs(value - ours[i + 3]!) < (i & 2 ? 0.01 : CLOSE)
  return theirs.slice(3).every(near)
}

/** Triangles without an area are not to be seen. */
function isSeen([, , , ax, ay, , , bx, by, , , cx, cy]: number[]): boolean {
  return Math.abs((bx! - ax!) * (cy! - ay!) - (by! - ay!) * (cx! - ax!)) > 0.1
}

const written = ([tile, bucket, red, ...corners]: Triangle) =>
  `tile ${tile}${red ? ' red' : ''} bucket ${bucket} at ` +
  [0, 4, 8].map(i => `${corners[i]!.toFixed(1)} ${corners[i + 1]!.toFixed(1)}`).join(', ')

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { from: { type: 'string', default: 'work/marks' } },
})
let [good, bad, all, unasked] = [0, 0, 0, 0]
for (const { name, moment, stage } of scenes(positionals)) {
  const file = `${values.from}/${name}.json`
  if (!existsSync(file)) {
    // Nothing is marked there
    if (stage.game.globals.draw_mode === GLOBE) continue
    unasked++
    console.log(`${name}: not asked`)
    continue
  }
  const theirs = JSON.parse(readFileSync(file, 'utf8')) as Marked
  const ground = new Ground(stage.game, files)
  ground.mission()
  // The brackets go around a person as he was painted
  new Sprites(stage).draw(moment)
  stage.sorted.clear()
  new Marks({ ...stage, ground }).draw(moment)
  stage.sorted.finish()
  const { data, count } = stage.sorted.buffer
  const { shift } = stage.view
  const left = moment.screen.panel + shift
  const ours: Triangle[] = []
  let brackets = false
  for (let i = 0; i < count; i++) {
    const [ax, ay, bx, by, cx, cy, au, av, bu, bv, cu, cv, paint, , light, kind] = data.subarray(
      16 * i,
      16 * i + 16
    ) as unknown as number[] as [...Six, ...Six, number, number, number, number]
    if (kind === TILE_KIND + TILES) {
      brackets = true
      continue
    }
    // prettier-ignore
    const one = [
      kind - TILE_KIND, FIRST_BUCKET + Math.floor(paint / BUCKET), Number(light % LAST === RED),
      ax - left, ay - shift, au, av, bx - left, by - shift, bu, bv, cx - left, cy - shift, cu, cv,
    ]
    if (isSeen(one)) ours.push(one)
  }
  const wanted = [...theirs.triangles, ...theirs.strips.flatMap(strip)].filter(isSeen)
  if (!wanted.length && !ours.length && !brackets && !theirs.brackets) continue
  const missing = wanted.filter(one => {
    const at = ours.findIndex(other => isSame(one, other))
    if (at >= 0) ours.splice(at, 1)
    return at < 0
  })
  all += wanted.length
  if (!missing.length && !ours.length && brackets === Boolean(theirs.brackets)) {
    good++
    continue
  }
  bad++
  console.log(
    `${name}: ${wanted.length} triangles, ${missing.length} missing, ${ours.length} too many`
  )
  if (brackets !== Boolean(theirs.brackets))
    console.log(`  brackets only ${brackets ? 'here' : 'there'}`)
  for (const one of missing.slice(0, 6)) console.log(`  - ${written(one)}`)
  for (const one of ours.slice(0, 6)) console.log(`  + ${written(one)}`)
}
console.log(
  `${good} scenes with marks agree, ${bad} differ, ${all} triangles` +
    (unasked ? `, ${unasked} scenes not asked` : '')
)
process.exitCode = bad || unasked ? 1 : 0

type Six = [number, number, number, number, number, number]
