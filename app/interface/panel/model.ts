/**
 * The model of a building that flies to the control panel, whole (00472da0) or broken into its
 * faces (00473210). It has no perspective. The numbers are whole, as in the original.
 */
import type { Game } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import type { Item } from '../items.ts'
import { cosine, sine } from '../lines.ts'
import { rowOf } from './parts.ts'

type Point = [x: number, y: number, z: number]
/** Three rows. 1 is 0x4000. */
type Matrix = readonly [Point, Point, Point]
const ONE = 0x4000

/** Where the model stands, in units: its point 0, and its size, 256 for 1. */
interface Place {
  x: number
  y: number
  size: number
}

const across = ([a, b, c]: Point, [x, y, z]: Point) => (a * x + b * y + c * z) >> 14
const turned = ([a, b, c]: Matrix, point: Point): Point => [
  across(a, point),
  across(b, point),
  across(c, point),
]
const column = (matrix: Matrix, at: number) => matrix.map(row => row[at]) as Point

function times(one: Matrix, two: Matrix): Matrix {
  const [a, b, c] = [0, 1, 2].map(at => turned(one, column(two, at))) as [Point, Point, Point]
  return [
    [a[0], b[0], c[0]],
    [a[1], b[1], c[1]],
    [a[2], b[2], c[2]],
  ]
}

/** Turned around the axis x, y or z. */
function around(game: Game, axis: 0 | 1 | 2, angle: number): Matrix {
  const [cos, sin] = [cosine(game, angle) >> 2, sine(game, angle) >> 2]
  if (axis === 0) return [[ONE, 0, 0], [0, cos, -sin], [0, sin, cos]] // prettier-ignore
  if (axis === 1) return [[cos, 0, sin], [0, ONE, 0], [-sin, 0, cos]] // prettier-ignore
  return [[cos, -sin, 0], [sin, cos, 0], [0, 0, ONE]] // prettier-ignore
}

/** As one sees a model that is turned by `angle` and tilted by `pitch` (0047fab0, 0047f930). */
function looking(game: Game, angle: number, pitch: number): Matrix {
  const long = (x: number, z: number) => {
    const length = Math.floor(Math.hypot(x, z))
    return [Math.trunc((x * ONE) / length), Math.trunc((z * ONE) / length)] as const
  }
  // The original brings the rows back to length 1, one after the other
  const [x, z] = long(sine(game, -angle) >> 2, cosine(game, -angle) >> 2)
  const [right, back] = long(z, -x)
  return times(around(game, 0, pitch), [
    [right, 0, back],
    [0, ONE, 0],
    [x, 0, z],
  ])
}

/** The original draws only so many steps of depth, the far ones first. */
const BUCKETS = 0x101
/** `mode` of a face: one colour, always bright, and those with opacity in their tile. */
const [HIDDEN, ONE_COLOUR, SEE_THROUGH] = [0, 1, 0x16]
const BRIGHT = [3, 4, 0x20]
const SOFT = [4, 7, 8, 9, 0x20]

/** Collects the triangles by their depth. */
class Faces {
  private readonly buckets: Item[][] = []
  private readonly game: Game
  private readonly model: Records['objs0_struct']

  constructor(game: Game, model: Records['objs0_struct']) {
    this.game = game
    this.model = model
  }

  /** `both`: it shows from both sides. */
  add(
    face: Records['facs0_struct'],
    corners: Point[],
    { x, y, size }: Place,
    light: number,
    both: boolean
  ): void {
    if (face.mode === HIDDEN) return
    const { rules, globals } = this.game
    const places = corners.map(([right, up], i) => [
      x + (right * size) / 256,
      y - (up * size) / 256,
      rules.data.getInt32(face.address + FIRST_U + 8 * i, true) * TEXEL,
      rules.data.getInt32(face.address + FIRST_U + 8 * i + 4, true) * TEXEL,
    ])
    const versions = rules.bytes[rules.address('tile_has_tribe_versions') + face.tile]! & 1
    const look = lookOf(face.mode, face.tile + (versions ? globals.player_tribe : 0), light)
    // The second half of a square comes first
    for (const at of places.length > 3 ? ([2, 1] as const) : ([1] as const)) {
      const points = [places[0]!, places[at]!, places[at + 1]!]
      const front = area(points as [number[], number[], number[]])
      if (front <= 0) {
        if (!both) continue
        points.reverse()
      }
      const sum = corners[0]![2] + corners[at]![2] + corners[at + 1]![2] + NEAREST
      const depth = (sum * 0x55) >> 8
      const step = (depth >> 4) - this.model.depth_bias - face.depth_bias
      const bucket = depth < 0x40 ? 0 : Math.max(0, step)
      // Nothing to see, or too far away
      if (!front || bucket >= BUCKETS) continue
      ;(this.buckets[bucket] ??= []).push({ kind: 'triangles', points, ...look })
    }
  }

  /** From back to front. In one step of depth the first face lies on top. */
  get items(): Item[] {
    return this.buckets.toReversed().flatMap(one => one?.toReversed() ?? [])
  }
}

const NEAREST = 0xc00
/** Places on a tile, 0x1fffff at its end, in texels. The first one in the record of a face. */
const TEXEL = 31 / 0x200000
const FIRST_U = 8

const area = ([a, b, c]: [number[], number[], number[]]) =>
  (b[0]! - a[0]!) * (c[1]! - b[1]!) - (c[0]! - b[0]!) * (b[1]! - a[1]!)

const hex = (...parts: number[]) =>
  `#${parts.map(part => part.toString(16).padStart(2, '0')).join('')}`

/** Light up to 31 is a shade, more of it a warm glow (0046c340). */
function lookOf(mode: number, tile: number, light: number) {
  const shade = light < 32 ? light * 8 : 255
  const colour = BRIGHT.includes(mode) ? '#ffffff' : hex(shade, shade, shade)
  if (mode === ONE_COLOUR) return { colour }
  const more = Math.min(256, light * 5 - 160)
  return {
    colour,
    tile,
    ...(more > 0 && { glow: hex(...[0xfd, 0xb9, 0x35].map(part => (part * more) >> 8)) }),
    ...(SOFT.includes(mode) && { blend: 'table' as const }),
    ...(mode === SEE_THROUGH && { opacity: 170 / 255 }),
  }
}

/** Visits the faces of a model with their corners. */
function eachFace(
  game: Game,
  model: Records['objs0_struct'],
  visit: (face: Records['facs0_struct'], corners: Point[], number: number) => void
): void {
  const { data } = game.rules
  for (let i = 0; i < model.facs_num; i++) {
    const face = rowOf(game, model.facs0_ptr, 'facs0_struct', i)
    const corners = Array.from({ length: face.num_points }, (_, k) => {
      const at = model.pnts0_ptr + 6 * data.getInt16(face.address + FIRST_POINT + 2 * k, true)
      return [0, 2, 4].map(axis => data.getInt16(at + axis, true)) as Point
    })
    visit(face, corners, i)
  }
}
/** First number of a point in the record of a face. */
const FIRST_POINT = 0x28

export function wholeModel(game: Game, flight: Records['building_flight'], place: Place): Item[] {
  const { rules, globals } = game
  const model = rowOf(game, globals.objs0_mem, 'objs0_struct', flight.model)
  const faces = new Faces(game, model)
  const view = looking(game, flight.angle, flight.pitch)
  const sun = rules.address('sun_light_table')
  eachFace(game, model, (face, corners) => {
    const light = rules.bytes[sun + rules.data.getUint16(face.light_index_by_quarter, true)]!
    const seen = corners.map(corner => turned(view, corner))
    faces.add(face, seen, place, Math.min(63, Math.max(1, light)), false)
  })
  return faces.items
}

/** Bits of `model_piece.flags`. */
const [FLIES, WAITS] = [1, 2]
/** Pictures that a piece needs to its button. */
const FLIGHT = 10

/** `target` is the button, `button.size` counts. */
export function piecesOfModel(
  game: Game,
  flight: Records['building_flight'],
  place: Place,
  target: { x: number; y: number }
): Item[] {
  const model = rowOf(game, game.globals.objs0_mem, 'objs0_struct', flight.model)
  const faces = new Faces(game, model)
  const view = looking(game, flight.angle, flight.pitch)
  eachFace(game, model, (face, corners, number) => {
    const piece = rowOf(game, flight.pieces, 'model_piece', number)
    const flies = piece.flags & FLIES
    let points = corners
    if (!(piece.flags & (FLIES | WAITS)) && piece.distance)
      points = spread(game, points, piece.distance, piece.heading)
    points = tumble(game, points, piece.angles)
    const eye = flies ? looking(game, piece.heading, flight.pitch) : view
    const seen = points.map(point => turned(eye, point))
    let at = place
    if (flies) {
      const left = piece.frames_left
      if (left <= 0) return
      // It shrinks on its way. The first corner leads
      const size = place.size - Math.trunc(place.size / left)
      const way = (FLIGHT + 1 - left) * Math.fround(0.1)
      const x = place.x + (seen[0]![0] * size) / 256
      const y = place.y - (seen[0]![1] * size) / 256
      at = {
        size,
        x: place.x + Math.trunc((target.x - x) * way),
        y: place.y + Math.trunc((target.y - y) * way),
      }
    }
    faces.add(face, seen, at, lightOn(game, seen), true)
  })
  return faces.items
}

/** Away from the middle of the model, to the side where the face lies. */
function spread(game: Game, corners: Point[], distance: number, heading: number): Point[] {
  const [x, , z] = corners[0]!
  const angle = angleOf(game, x, -z) - heading
  const [right, away] = [
    (sine(game, angle) * distance) >> 16,
    (cosine(game, angle) * distance) >> 16,
  ]
  return corners.map(corner => [corner[0] + right, corner[1], corner[2] + away])
}

/** Around the middle of the face. */
function tumble(game: Game, corners: Point[], address: number): Point[] {
  const [first, second, third] = [0, 2, 4].map(at => game.rules.data.getUint16(address + at, true))
  if (!first && !second && !third) return corners
  const turn = times(
    around(game, 2, third!),
    times(around(game, 0, second!), around(game, 1, first!))
  )
  const middle = [0, 1, 2].map(axis =>
    Math.trunc(corners.reduce((sum, corner) => sum + corner[axis]!, 0) / corners.length)
  ) as Point
  return corners.map(corner => {
    const way = turned(turn, corner.map((value, axis) => value - middle[axis]!) as Point)
    return way.map((value, axis) => value + middle[axis]!) as Point
  })
}

const angleOf = (game: Game, x: number, y: number) =>
  Number(BigInt(game.rules.call('calc_angle', x, y)) & 0x7ffn)

/** The table of light has 32 steps all around. */
const step = (angle: number) => ((angle + 32) >> 6) & 31

/** The sun on a face that turns (0040cd00), and more on what comes near. */
function lightOn(game: Game, corners: Point[]): number {
  const [a, b, c] = corners as [Point, Point, Point]
  const [one, two] = [
    [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
  ] as [Point, Point]
  const right = one[1] * two[2] - one[2] * two[1]
  const away = one[0] * two[1] - two[0] * one[1]
  const side = angleOf(game, away, -right)
  const flat = game.rules.call('isqrt', (Math.imul(away, away) + Math.imul(right, right)) | 0)
  const up = angleOf(game, two[0] * one[2] - one[0] * two[2], -flat)
  const { bytes } = game.rules
  const sun = bytes[game.rules.address('sun_light_table') + step(up) * 32 + step(side)]!
  const light = a[2] >= 400 ? sun - 20 : a[2] < -399 ? sun + 4 : sun
  return Math.min(63, Math.max(0, light))
}
