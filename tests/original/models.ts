/**
 * Compares the triangles of our models with what the original drew, in the same memory: places
 * of the corners, light and tile. And the order in which models, people and land are painted.
 *
 *     node tests/original/models.ts            all scenes in .tools/reference
 *     node tests/original/models.ts m1 train   scenes whose name starts so, with details
 *
 * Fails when a tile, how often it is drawn, or an order is wrong, or a light by more than NEXT.
 * Triangles that are not ours do not count: marks on the ground.
 *
 * The original's list holds the corners only of triangles that stand alone between other things,
 * a third of all.
 */
import type { Screen } from '../../app/parts.ts'
import { TILES } from '../../app/picture/banks.ts'
import { Records, STRIDE, Triangles } from '../../app/picture/records.ts'
import { LAST, Sorted } from '../../app/picture/sorted.ts'
import { Spells } from '../../app/picture/spells.ts'
import { Sprites } from '../../app/picture/sprites.ts'
import { bucketOf, cellOf, meanOf, STEP } from '../../app/picture/view.ts'
import { describe, type Drawn, type Scene, scenes, written } from './scene.ts'

/** The original rounds more often, at worst by this many pixels. */
const CLOSE = 0.4
/** It cuts off angles, so a face between two directions can have the next light. */
const NEXT = 3
/** Numbers of an entry of the sorted list, the last of them its kind, and the first with a tile. */
const [ENTRY, TILE_KIND] = [16, 16]
/** Stands for a tile, for triangles of the land. */
const LAND = TILES + 1
/** Bits of a cell, as in ground.ts. Land under a building is painted this much earlier. */
const [CROSSED, FOOTPRINT, MARKED, EARLIER] = [1, 0x200, 0x100000, 0x100]
/** Cells to each side with land in the picture. */
const SIDE = 40

/** Pairs out of order that are known: a triangle whose depth is a hair from the next bucket. */
const KNOWN: Record<string, number> = { m3: 1 }
/** Here a triangle is so thin that the original, which rounds more, sees its back and leaves it out. */
const THIN = 'm4'

const named = process.argv.slice(2)

/** Everything we paint in one list, from back to front: people, models and land. */
function paint({ stage, moment }: Scene): Sorted {
  const list = new Sorted(stage.banks)
  new Sprites({ ...stage, sorted: list }).draw(moment)
  new Spells({ ...stage, sorted: list }).draw(moment)
  const records = new Records(stage.game, stage.banks, stage.things)
  records.update()
  const faces = new Triangles(stage)
  for (let at = 0; at < records.count * STRIDE; at += STRIDE) {
    faces.of(records.data, at, moment.turnPart)
    faces.addTo(list, true)
  }
  addLand(stage, list)
  list.finish()
  return list
}

/** The triangles of the land as land.ts has them, without the waves. */
function addLand({ game, view }: Scene['stage'], list: Sorted): void {
  const { data } = game.engine
  const { x: cameraX, y: cameraY } = view.cell.value
  const cellAt = (x: number, y: number) =>
    game.state.cells + 16 * (((cameraY + y) & 127) * 128 + ((cameraX + x) & 127))
  const flagsAt = (x: number, y: number) => data.getUint32(cellAt(x, y), true)
  for (let y = -SIDE; y <= SIDE; y++) {
    for (let x = -SIDE; x <= SIDE; x++) {
      const halves =
        flagsAt(x, y) & CROSSED
          ? [
              [1, 0, 0, 1, 0, 0],
              [0, 1, 1, 0, 1, 1],
            ]
          : [
              [0, 0, 1, 1, 0, 1],
              [1, 1, 0, 0, 1, 0],
            ]
      for (const half of halves) {
        const corners: number[] = []
        let [sum, bias, seen] = [0, 0, true]
        for (let i = 0; i < 6; i += 2) {
          const [column, row] = [x + half[i]!, y + half[i + 1]!]
          const { odd, found } = view
          const height = data.getInt16(cellAt(column, row) + 4, true)
          const across = (cameraX + column) * 512 + odd.value.x
          seen &&= view.locate(across, (cameraY + row) * 512 + odd.value.y, height)
          corners.push(found.x, found.y)
          sum += found.depth
          if ((flagsAt(column, row) & (FOOTPRINT | MARKED)) === FOOTPRINT) bias = EARLIER
        }
        if (!seen) continue
        list.begin(bucketOf(meanOf(sum), bias), cellOf(x, y), STEP.land)
        const entry = list.triangle(LAND, 0, 1)
        for (let i = 0; i < 3; i++)
          list.corner(entry, i, corners[2 * i]!, corners[2 * i + 1]!, 0, 0)
      }
    }
  }
}

/** How far the corners of an entry are from those of a drawn triangle, at worst. */
function distance(data: Float32Array, at: number, points: number[]): number {
  let best = Infinity
  // It turns the corners of open walls around when it sees their back
  for (const way of [1, 2]) {
    for (let start = 0; start < 3; start++) {
      let worst = 0
      for (let i = 0; i < 3 && worst < best; i++) {
        const k = at + 2 * ((start + way * i) % 3)
        const [x, y] = [data[k]! - points[2 * i]!, data[k + 1]! - points[2 * i + 1]!]
        worst = Math.max(worst, Math.abs(x), Math.abs(y))
      }
      best = Math.min(best, worst)
    }
  }
  return best
}

/** The original leaves out triangles beside and below the picture. */
function isSeen(data: Float32Array, at: number, left: number, { width, height }: Screen): boolean {
  const [ax, ay, bx, by, cx, cy] = data.subarray(at, at + 6)
  return (
    Math.max(ax!, bx!, cx!) >= left &&
    Math.min(ax!, bx!, cx!) < width + 0.5 &&
    Math.min(ay!, by!, cy!) < height + 0.5
  )
}

/** Left, top, right and bottom of something in the original's list. */
type Box = [number, number, number, number]
const boxOf = ({ points, x, y, width, height }: Drawn): Box => {
  if (!points) return [x, y, x + width, y + height]
  const [across, down] = [points.map(point => point[0]), points.map(point => point[1])]
  return [Math.min(...across), Math.min(...down), Math.max(...across), Math.max(...down)]
}
const overlap = (a: Box, b: Box) =>
  Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1])

const nameOf = ({ texture, picture, x, y, points }: Drawn) =>
  points ? `${texture} ${points[0]!.slice(0, 2)}` : `picture ${picture} at ${x} ${y}`

/** Some debris is a line. Its light says nothing. */
const areaOf = ([ax, ay, bx, by, cx, cy]: number[]) =>
  Math.abs((bx! - ax!) * (cy! - ay!) - (by! - ay!) * (cx! - ax!))

function sameLight(light: number, colour: string): boolean {
  const [theirs, ours] = [parseInt(colour.slice(1, 3), 16), Math.min(light * 8, 255)]
  return Math.abs(theirs - ours) <= 1 || (theirs === 255 && ours >= 248)
}

const total = { agree: 0, unknown: 0, light: 0, wrong: 0, tile: 0, count: 0, order: 0, ordered: 0 }
for (const scene of scenes(named)) {
  const { name, world, moment, stage } = scene
  const list = paint(scene)
  const { data, count } = list.buffer
  // These places count from the left end of the world's view, and `View` is half a pixel off
  const left = moment.screen.panel + 0.5
  /** Triangles that are found already. */
  const taken = new Uint8Array(count)
  /** Two people may have the same picture at the same place. */
  const pictures = new Map<string, number[]>()
  written(stage.banks, list).forEach((one, i) => {
    if (one) pictures.set(describe(one), [...(pictures.get(describe(one)) ?? []), i])
  })
  const here = { agree: 0, unknown: 0, light: 0, wrong: 0, tile: 0, count: 0, order: 0, ordered: 0 }
  const explain = (text: string) => void (named.length && console.log(`  ${text}`))
  /** The original numbers its textures as they come. In a scene one texture is one tile. */
  const tiles = new Map<string, number>()
  const textures = new Map<number, string>()
  /** Along the original's list: the places in ours. */
  const places: { at: number; box: Box; drawn: Drawn }[] = []
  const place = (at: number, drawn: Drawn) => {
    const box = boxOf(drawn)
    // Sprites count from the left end of the window
    if (drawn.points) [box[0], box[2]] = [box[0] + left, box[2] + left]
    for (const before of places) {
      if (before.at <= at || !overlap(before.box, box)) continue
      here.order++
      explain(`${nameOf(before.drawn)} belongs behind ${nameOf(drawn)}`)
    }
    places.push({ at, box, drawn })
    here.ordered++
  }

  const check = (drawn: Drawn) => {
    const { texture, points, colour = '#ffffff' } = drawn
    if (drawn.kind === 'sprite') {
      const at = pictures.get(describe(drawn))?.shift()
      if (at !== undefined) place(at, drawn)
      return
    }
    const land = texture?.startsWith('land')
    if (!points || !(land || texture?.startsWith('model'))) return
    const corners = points.flatMap(([x, y]) => [x + left, y + 0.5])
    let [best, least, nearest] = [-1, Infinity, CLOSE]
    for (let i = 0; i < count; i++) {
      const kind = data[i * ENTRY + 15]! - TILE_KIND
      if (kind < 0 || (kind === LAND) !== land || taken[i]) continue
      const away = distance(data, i * ENTRY, corners)
      if (away > CLOSE) continue
      // Of several there: this light, this tile, the nearest, the first painted
      let wrong = 0
      if (!land && !sameLight(data[i * ENTRY + 14]! % LAST, colour)) wrong += 2
      if (!land && (tiles.get(texture!) ?? kind + TILE_KIND) !== kind + TILE_KIND) wrong += 1
      if (wrong < least || (wrong === least && away < nearest))
        [best, least, nearest] = [i, wrong, away]
    }
    if (best < 0) {
      if (!land) here.unknown++
      if (!land) explain(`not ours: ${texture} ${colour} ${JSON.stringify(points)}`)
      return
    }
    taken[best] = 1
    place(best, drawn)
    if (land) return
    here.agree++
    const [light, kind] = [data[best * ENTRY + 14]! % LAST, data[best * ENTRY + 15]!]
    if (!sameLight(light, colour) && areaOf(corners) > 0) {
      here.light++
      if (Math.abs(parseInt(colour.slice(1, 3), 16) / 8 - light) > NEXT) here.wrong++
      explain(`light ${colour}, ours ${light} at ${JSON.stringify(points)}`)
    }
    if (!tiles.has(texture!)) tiles.set(texture!, kind)
    if (!textures.has(kind)) textures.set(kind, texture!)
    if (tiles.get(texture!) !== kind || textures.get(kind) !== texture) {
      here.tile++
      explain(`${texture} is tile ${tiles.get(texture!)! - TILE_KIND}, ours ${kind - TILE_KIND}`)
    }
  }
  world.forEach(check)
  // With the triangles whose corners are not in the list
  for (const [texture, kind] of tiles) {
    let more = 0
    for (const drawn of world) if (drawn.texture === texture) more -= drawn.count!
    for (let i = 0; i < count; i++) {
      if (data[i * ENTRY + 15] === kind && isSeen(data, i * ENTRY, left, moment.screen)) more++
    }
    if (more) {
      here.count++
      explain(`${texture}, tile ${kind - TILE_KIND}: ours has ${more} more`)
    }
  }
  for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += here[key]
  const amiss = here.count > Number(name === THIN) || here.order > (KNOWN[name] ?? 0)
  if (here.wrong || here.tile || amiss) process.exitCode = 1
  if (named.length || here.light || here.tile || here.count || here.order) {
    console.log(
      `${name}: ${here.agree} triangles agree, ${here.unknown} are not ours, ${here.light} have ` +
        `another light (${here.wrong} wrong), ${here.tile} another tile, ${here.count} tiles more or less often, ${here.order} pairs of ${here.ordered} things out of order`
    )
  }
}
console.log(
  `${total.agree} triangles agree, ${total.unknown} are not ours, ${total.light} have another light ` +
    `(${total.wrong} wrong), ${total.tile} another tile, ${total.count} tiles are drawn more or less often, ` +
    `${total.order} pairs of ${total.ordered} things out of order`
)
