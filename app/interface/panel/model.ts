/**
 * The model of a building that flies to the control panel, whole (00472da0) or broken into its
 * faces (00473210). It has no perspective. At a tick all numbers are whole, as in the original.
 * Between two ticks places are not rounded, or everything would tremble.
 */
import type { Game } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import { between, type ModelItem, turning } from '../items.ts'
import { angleOf, cosine, sine } from '../lines.ts'
import { rowOf } from './parts.ts'

/** A face of the model, and what it does when the model is broken. */
export interface Face {
  /** Its three or four corners: right, up and away. */
  corners: number[]
  /** Places on the tile, 0 to 1. */
  places: number[]
  /** Tile of the models, `PLAIN` for none. */
  tile: number
  /** 0 shows even the empty texels. */
  opacity: number
  bright: boolean
  /** Its steps of depth are so much lower. */
  bias: number
  /** Light while the model is whole, -1 if the face follows its own way. */
  light: number
  /** How far it is from its place, and where to. */
  distance: number
  heading: number
  /** It turns around its middle: around y, x and z. */
  angles: [number, number, number]
  /** Pictures that it still needs to the button, `WAITS` before it leaves. */
  left: number
}

/** The tile behind the last one is white. */
const PLAIN = 256
/** `mode` of a face: one colour, always bright, with opacity in its tile, and glass. */
const [HIDDEN, ONE_COLOUR, GLASSY] = [0, 1, 0x16]
const BRIGHT = [3, 4, 0x20]
const SOFT = [4, 7, 8, 9, 0x20]
const PANE = 170 / 255
/** One in the original's places on a tile. */
const WHOLE = 0x1fffff
/** First number of a point, and first place on the tile, in the record of a face. */
const [FIRST_POINT, FIRST_PLACE] = [0x28, 8]

/** Bits of `model_piece.flags`. */
const [FLIES, LEAVES_SOON] = [1, 2]
/** Pictures that a face needs to the button. */
const FLIGHT = 10
const WAITS = FLIGHT + 1

/** The model as it is after this tick. `x` and `y` are its point 0, `target` the button. */
export function modelOf(
  game: Game,
  flight: Pick<Records['building_flight'], 'model' | 'size' | 'angle' | 'pitch' | 'pieces'>,
  whole: boolean,
  x: number,
  y: number,
  target: ModelItem['target'] = { x, y }
): ModelItem {
  const { rules, globals } = game
  const { data, bytes } = rules
  const model = rowOf(game, globals.objs0_mem, 'objs0_struct', flight.model)
  const sun = rules.address('sun_light_table')
  const versions = rules.address('tile_has_tribe_versions')
  const faces = Array.from({ length: model.facs_num }, (_, i): Face => {
    const face = rowOf(game, model.facs0_ptr, 'facs0_struct', i)
    const piece = rowOf(game, flight.pieces, 'model_piece', i)
    const count = face.mode === HIDDEN ? 0 : face.num_points
    const corners = Array.from({ length: 3 * count }, (_corner, k) => {
      const point = data.getInt16(face.address + FIRST_POINT + 2 * Math.trunc(k / 3), true)
      return data.getInt16(model.pnts0_ptr + 6 * point + 2 * (k % 3), true)
    })
    const flies = piece.flags & FLIES
    return {
      corners,
      places: Array.from(
        { length: 2 * count },
        (_place, k) => data.getInt32(face.address + FIRST_PLACE + 4 * k, true) / WHOLE
      ),
      tile:
        face.mode === ONE_COLOUR
          ? PLAIN
          : face.tile + (bytes[versions + face.tile]! & 1 ? globals.player_tribe : 0),
      opacity: face.mode === GLASSY ? PANE : SOFT.includes(face.mode) ? 1 : 0,
      bright: BRIGHT.includes(face.mode),
      bias: model.depth_bias + face.depth_bias,
      light: whole
        ? Math.max(1, bytes[sun + data.getUint16(face.light_index_by_quarter, true)]!)
        : -1,
      distance: whole || piece.flags & (FLIES | LEAVES_SOON) ? 0 : piece.distance,
      heading: piece.heading,
      angles: whole
        ? [0, 0, 0]
        : ([0, 2, 4].map(at => data.getUint16(piece.angles + at, true)) as Face['angles']),
      left: flies && !whole ? piece.frames_left : WAITS,
    }
  })
  const { size, angle, pitch } = flight
  return { kind: 'model', x, y, size, angle, pitch, target, faces }
}

/** Nine numbers in three rows. 1 is 0x4000. */
type Matrix = Int32Array
const ONE = 0x4000

/** As one sees a model that is turned by `angle` and tilted by `pitch` (0047fab0, 0047f930). */
function look(game: Game, out: Matrix, angle: number, pitch: number): void {
  const [cos, sin] = [cosine(game, pitch) >> 2, sine(game, pitch) >> 2]
  // The original brings the rows back to length 1, one after the other
  let [x, z] = [sine(game, -angle) >> 2, cosine(game, -angle) >> 2]
  let length = Math.floor(Math.hypot(x, z))
  x = Math.trunc((x * ONE) / length)
  z = Math.trunc((z * ONE) / length)
  length = Math.floor(Math.hypot(x, z))
  out[0] = Math.trunc((z * ONE) / length)
  out[1] = 0
  out[2] = Math.trunc((-x * ONE) / length)
  out[3] = (-sin * x) >> 14
  out[4] = cos
  out[5] = (-sin * z) >> 14
  out[6] = (cos * x) >> 14
  out[7] = sin
  out[8] = (cos * z) >> 14
}

/** Turned around y, then x, then z. */
function tumbled(game: Game, out: Matrix, first: number, second: number, third: number): void {
  const [cosY, sinY] = [cosine(game, first) >> 2, sine(game, first) >> 2]
  const [cosX, sinX] = [cosine(game, second) >> 2, sine(game, second) >> 2]
  const [cosZ, sinZ] = [cosine(game, third) >> 2, sine(game, third) >> 2]
  const [left, right] = [(sinX * sinY) >> 14, (-sinX * cosY) >> 14]
  out[0] = (cosZ * cosY - sinZ * left) >> 14
  out[1] = (-sinZ * cosX) >> 14
  out[2] = (cosZ * sinY - sinZ * right) >> 14
  out[3] = (sinZ * cosY + cosZ * left) >> 14
  out[4] = (cosZ * cosX) >> 14
  out[5] = (sinZ * sinY + cosZ * right) >> 14
  out[6] = (-cosX * sinY) >> 14
  out[7] = sinX
  out[8] = (cosX * cosY) >> 14
}

// Used again in every picture
const [VIEW, OWN, TURN] = [new Int32Array(9), new Int32Array(9), new Int32Array(9)]
/** Corners of a face, and what a triangle gives to the one who draws it: x, y, u and v. */
const [SEEN, CORNERS] = [new Float64Array(12), new Float64Array(12)]
/** The original draws only so many steps of depth, the far ones first. */
const BUCKETS = 0x101
const NEAREST = 0xc00
/** Lists of triangles, the last one first. In one step of depth the first face lies on top. */
const HEAD = new Int32Array(BUCKETS)
const next: number[] = []
/** 12 numbers for each triangle, its face and its light. */
const triangles: number[] = []
const faceOf: number[] = []
const lightOf: number[] = []

/** The picture shows the end of a tick, so all numbers are cut to whole ones. */
let exact = false
const cut = (value: number) => (exact ? Math.trunc(value) : value)

/** Turns the corner in SEEN that begins at `from`. */
function multiply(matrix: Matrix, from: number): void {
  const [x, y, z] = [SEEN[from]!, SEEN[from + 1]!, SEEN[from + 2]!]
  for (let row = 0; row < 3; row++) {
    const sum = matrix[3 * row]! * x + matrix[3 * row + 1]! * y + matrix[3 * row + 2]! * z
    SEEN[from + row] = exact ? sum >> 14 : sum / ONE
  }
}

export type DrawTriangle = (corners: Float64Array, face: Face, light: number) => void

/** Gives the triangles between two ticks to `draw`, from back to front. */
export function eachTriangle(
  game: Game,
  before: ModelItem,
  now: ModelItem,
  part: number,
  draw: DrawTriangle
): void {
  exact = part === 1
  const pitch = turning(before.pitch, now.pitch, part)
  look(game, VIEW, turning(before.angle, now.angle, part), pitch)
  const fullSize = between(before.size, now.size, part)
  const [startX, startY] = [between(before.x, now.x, part), between(before.y, now.y, part)]
  HEAD.fill(-1)
  let count = 0

  for (let i = 0; i < now.faces.length; i++) {
    const face = now.faces[i]!
    const old = before.faces[i] ?? face
    const { length } = face.corners
    if (!length || !face.left) continue
    for (let k = 0; k < length; k++) SEEN[k] = face.corners[k]!

    const distance = between(old.distance, face.distance, part)
    if (distance) {
      // Away from the middle of the model, to the side where the face lies
      const angle = angleOf(SEEN[0]!, -SEEN[2]!) - turning(old.heading, face.heading, part)
      const right = sine(game, angle) * distance
      const away = cosine(game, angle) * distance
      for (let k = 0; k < length; k += 3) {
        SEEN[k]! += exact ? right >> 16 : right / 65536
        SEEN[k + 2]! += exact ? away >> 16 : away / 65536
      }
    }
    const first = turning(old.angles[0], face.angles[0], part)
    const second = turning(old.angles[1], face.angles[1], part)
    const third = turning(old.angles[2], face.angles[2], part)
    if (first || second || third) {
      tumbled(game, TURN, first, second, third)
      // Around the middle of the face
      let [x, y, z] = [0, 0, 0]
      for (let k = 0; k < length; k += 3) {
        x += SEEN[k]!
        y += SEEN[k + 1]!
        z += SEEN[k + 2]!
      }
      const corners = length / 3
      x = cut(x / corners)
      y = cut(y / corners)
      z = cut(z / corners)
      for (let k = 0; k < length; k += 3) {
        SEEN[k]! -= x
        SEEN[k + 1]! -= y
        SEEN[k + 2]! -= z
        multiply(TURN, k)
        SEEN[k]! += x
        SEEN[k + 1]! += y
        SEEN[k + 2]! += z
      }
    }

    const left = between(old.left, face.left, part)
    const flies = face.left < WAITS
    let view = VIEW
    if (flies) look(game, (view = OWN), face.heading, pitch)
    for (let k = 0; k < length; k += 3) multiply(view, k)
    let [x, y, size] = [startX, startY, fullSize]
    if (flies) {
      // It shrinks on its way, and by a tenth when it leaves. The first corner leads
      size -= cut(size / left) * (old.left < WAITS ? 1 : part)
      const way = (WAITS - left) * Math.fround(0.1)
      x += cut((now.target.x - (x + (SEEN[0]! * size) / 256)) * way)
      y += cut((now.target.y - (y - (SEEN[1]! * size) / 256)) * way)
    }

    const broken = face.light < 0
    let light = broken ? lightOn(game) : face.light
    if (face.bright) light = Math.max(light, 32)
    // The second half of a square comes first
    for (let last = length / 3 - 1; last > 1; last--) {
      const depths = SEEN[2]! + SEEN[3 * last - 1]! + SEEN[3 * last + 2]!
      const depth = ((depths + NEAREST) * 0x55) >> 8
      const bucket = depth < 0x40 ? 0 : Math.max(0, (depth >> 4) - face.bias)
      if (bucket >= BUCKETS) continue
      const at = 12 * count
      for (let corner = 0; corner < 3; corner++) {
        const from = corner && last + corner - 2
        const to = at + 4 * corner
        triangles[to] = x + (SEEN[3 * from]! * size) / 256
        triangles[to + 1] = y - (SEEN[3 * from + 1]! * size) / 256
        triangles[to + 2] = face.places[2 * from]!
        triangles[to + 3] = face.places[2 * from + 1]!
      }
      // A face of a whole model shows only from its front, and an edge not at all
      const front =
        (triangles[at + 4]! - triangles[at]!) * (triangles[at + 9]! - triangles[at + 5]!) -
        (triangles[at + 8]! - triangles[at + 4]!) * (triangles[at + 5]! - triangles[at + 1]!)
      if (!front || (front < 0 && !broken)) continue
      faceOf[count] = i
      lightOf[count] = light
      next[count] = HEAD[bucket]!
      HEAD[bucket] = count++
    }
  }

  for (let bucket = BUCKETS - 1; bucket >= 0; bucket--) {
    for (let triangle = HEAD[bucket]!; triangle >= 0; triangle = next[triangle]!) {
      for (let k = 0; k < 12; k++) CORNERS[k] = triangles[12 * triangle + k]!
      draw(CORNERS, now.faces[faceOf[triangle]!]!, lightOf[triangle]!)
    }
  }
}

/** The table of light has 32 steps all around. */
const step = (angle: number) => ((angle + 32) >> 6) & 31

/** The sun on a face that turns (0040cd00), and more on what comes near. */
function lightOn(game: Game): number {
  const { rules } = game
  const [aX, aY, aZ] = [SEEN[3]! - SEEN[0]!, SEEN[4]! - SEEN[1]!, SEEN[5]! - SEEN[2]!]
  const [bX, bY, bZ] = [SEEN[6]! - SEEN[0]!, SEEN[7]! - SEEN[1]!, SEEN[8]! - SEEN[2]!]
  const right = Math.trunc(aY * bZ - aZ * bY)
  const away = Math.trunc(aX * bY - bX * aY)
  const side = angleOf(away, -right)
  // The original has only 32 bits for the squares
  const flat = Math.floor(Math.sqrt((Math.imul(away, away) + Math.imul(right, right)) >>> 0))
  const up = angleOf(bX * aZ - aX * bZ, -flat)
  const sun = rules.bytes[rules.address('sun_light_table') + step(up) * 32 + step(side)]!
  const near = SEEN[2]!
  return Math.min(63, Math.max(0, near >= 400 ? sun - 20 : near < -399 ? sun + 4 : sun))
}
