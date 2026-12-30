/**
 * Turns the camera around models and compares ours with the original's (tests/original/turning.py), and looks
 * for holes: places where a model stands in front and the ground is painted.
 *
 *     python tests/original/turning.py .tools/game work/turning      first: ask the original
 *     node tests/original/turning.ts                                 all its pictures
 *     node tests/original/turning.ts m1 --only 5.9                   scenes, and class and model of the objects
 *     node tests/original/turning.ts m1 --each                       a line for each picture with a hole
 *     node tests/original/turning.ts m1 --draw work/turned           these and pictures of them
 *
 * Each picture is painted three times without a card, only as model, ground and other things: from the
 * original's triangles, from ours as in exact pictures, and from ours as the player sees them, with
 * smooth places. The depth of each pixel tells who is in front in truth.
 *
 * Fails when a triangle or a place differs from the original, when we show larger holes than it does, or
 * without pictures. It has some itself, because it sorts whole triangles. Its number is always the first.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { HEIGHT, screenOf, WIDTH } from '../../app/screen.ts'
import { writePng } from '../png.ts'
import {
  GROUND,
  inFront,
  MODEL,
  nameOf,
  OTHER,
  Ours,
  painted,
  type Triangle,
  turned,
} from './turned.ts'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: 'string', default: 'work/turning' },
    only: { type: 'string' },
    each: { type: 'boolean' },
    draw: { type: 'string' },
  },
})
/**
 * The original rounds the places of corners more often: at worst by one unit of the map, which is
 * so many pixels in the nearest view.
 */
const CLOSE = 0.45
/** So many pixels rounding can move from one thing to the other. */
const EDGES = 12
/**
 * Without rounding a triangle changes its place in the order at a slightly other angle. So the largest
 * holes of a model are compared: ours may be larger by this many pixels, and by this much.
 */
const [HOLE, LARGER] = [30, 1.5]

/** Does a triangle of ours stand where the original has one? */
function isAt(ours: Float64Array, theirs: Float64Array): boolean {
  // Seen from behind, its corners run the other way
  for (const way of [1, 2]) {
    for (let start = 0; start < 3; start++) {
      let same = true
      for (let i = 0; i < 6 && same; i++) {
        const corner = (start + way * (i >> 1)) % 3
        same = Math.abs(ours[2 * corner + (i & 1)]! - theirs[i]!) <= CLOSE
      }
      if (same) return true
    }
  }
  return false
}

/** Thinner than rounding moves a corner: seen from the edge, and rounding decides whether it is drawn. */
function isThin({ screen: [ax, ay, bx, by, cx, cy] }: Triangle): boolean {
  const twice = Math.abs((bx! - ax!) * (cy! - ay!) - (by! - ay!) * (cx! - ax!))
  const [a, b, c] = [
    Math.hypot(bx! - ax!, by! - ay!),
    Math.hypot(cx! - bx!, cy! - by!),
    Math.hypot(ax! - cx!, ay! - cy!),
  ]
  return twice <= CLOSE * Math.max(a, b, c)
}

const count = (picture: Uint8Array, isCounted: (what: number, at: number) => boolean) =>
  picture.reduce((sum, what, at) => sum + Number(isCounted(what, at)), 0)
const holes = (truth: Uint8Array, picture: Uint8Array) =>
  count(truth, (what, at) => what === MODEL && picture[at] === GROUND)

const COLOURS = [
  [90, 120, 200],
  [80, 130, 60],
  [200, 190, 170],
  [120, 100, 80],
]
/** The original's, ours and the player's picture side by side. Holes are red. */
function draw(path: string, pictures: [picture: Uint8Array, truth: Uint8Array][]): void {
  const width = WIDTH * pictures.length
  const data = new Uint8Array(width * HEIGHT * 3)
  pictures.forEach(([picture, truth], n) =>
    picture.forEach((what, i) => {
      const at = Math.floor(i / WIDTH) * width + n * WIDTH + (i % WIDTH)
      data.set(truth[i] === MODEL && what === GROUND ? [255, 0, 0] : COLOURS[what]!, 3 * at)
    })
  )
  writeFileSync(path, writePng({ width, height: HEIGHT, data }))
}

if (values.draw) mkdirSync(values.draw, { recursive: true })
const total = { pictures: 0, triangles: 0, missing: 0, more: 0, differ: 0, theirs: 0, shown: 0 }
for (const { scene, pictures } of turned(values.from, positionals, values.only)) {
  const ours = new Ours(scene)
  const { panel } = ours
  const screen = screenOf({ width: WIDTH, height: HEIGHT, ratio: 1 }, { panel })
  /** By model: how many pictures, with holes in the original and in ours, and the largest of each. */
  const models = new Map<string, [number, number, number, number, number]>()
  for (const picture of pictures) {
    const { id } = picture
    const theirs = picture.triangles.map(([number, ...places]): Triangle => ({
      what: number === 0 ? GROUND : number === id ? MODEL : OTHER,
      screen: Float64Array.from(places, (v, i) => v + (i % 2 ? 0.5 : panel + 0.5)),
      depths: new Float64Array(3),
      paint: 0,
      soft: false,
    }))
    const exact = ours.triangles(picture, screen, true)
    const smooth = ours.triangles(picture, screen, false)
    // The original leaves out what is wholly beside the picture
    const isSeen = ({ screen: [ax, ay, bx, by, cx, cy] }: Triangle) =>
      Math.max(ax!, bx!, cx!) >= panel + 0.5 &&
      Math.min(ax!, bx!, cx!) < WIDTH + 0.5 &&
      Math.min(ay!, by!, cy!) < HEIGHT + 0.5
    const left = exact.filter(one => one.what === MODEL && isSeen(one))
    let missing = 0
    for (const one of theirs) {
      if (one.what !== MODEL) continue
      total.triangles++
      const at = left.findIndex(other => isAt(other.screen, one.screen))
      if (at < 0) missing += Number(!isThin(one))
      else left.splice(at, 1)
    }
    const more = left.filter(one => !isThin(one)).length
    const [original, repeated, shown] = [theirs, exact, smooth].map(all => painted(all, screen))
    const [truth, shownTruth] = [inFront(exact, screen), inFront(smooth, screen)]
    const isOther = (at: number) => original![at] !== repeated![at]
    // Single pixels along an edge are rounding
    const differ = count(
      original!,
      (_, at) => isOther(at) && isOther(at + 1) && isOther(at + WIDTH) && isOther(at + WIDTH + 1)
    )
    const [has, shows] = [holes(truth, original!), holes(shownTruth, shown!)]
    total.pictures++
    total.missing += missing
    total.more += more
    if (differ > EDGES) total.differ++
    if (has > EDGES) total.theirs++
    if (shows > EDGES) total.shown++
    const wrong = missing || more || differ > EDGES
    if (wrong) process.exitCode = 1
    const { kind, sprite, stage } = picture
    const model = `${kind}, model ${sprite}, stage ${stage}`
    const line = models.get(model) ?? [0, 0, 0, 0, 0]
    models.set(model, line)
    line[0]++
    if (has > EDGES) line[1]++
    if (shows > EDGES) line[2]++
    line[3] = Math.max(line[3], has)
    line[4] = Math.max(line[4], shows)
    const named = (values.each || values.draw) && Math.max(has, shows) > EDGES
    if (!wrong && !named) continue
    const name = nameOf(scene, picture)
    console.log(
      `${wrong ? 'BAD ' : '    '}${name}: ${missing} triangles missing, ${more} more, ` +
        `${differ} pixels differ. Holes: ${has} pixels, shown ${shows}, of ${count(truth, what => what === MODEL)}`
    )
    if (values.draw)
      draw(`${values.draw}/${name}.png`, [
        [original!, truth],
        [repeated!, truth],
        [shown!, shownTruth],
      ])
  }
  for (const [model, [all, has, shows, most, mostShown]] of models) {
    const wrong = mostShown > HOLE + LARGER * most
    if (wrong) process.exitCode = 1
    if (has || shows)
      console.log(
        `${wrong ? 'BAD ' : '    '}${scene}, ${model}: holes in ${has} and ${shows} of ${all} pictures, up to ${most} and ${mostShown} pixels`
      )
  }
}
console.log(
  `${total.pictures} pictures, ${total.triangles} triangles: ${total.missing} missing, ${total.more} more, ` +
    `${total.differ} pictures differ. Pictures with holes: ${total.theirs} of the original, ${total.shown} of ours`
)
if (!total.pictures) process.exitCode = 1
