/**
 * What light has to know of each corner of the models: which way the surface looks there, rounded toward
 * the faces beside it, and how much of the sky it sees past the rest of its model. The original has one
 * light for each triangle. Worked out once, when the models are read.
 */
import type { Models } from '../banks.ts'
import { CARVED } from './reliefs.ts'

/** Corners in a row of the table. */
export const ROW = 1024
/**
 * Cosines of the angle between two faces that belong to one round form. With an edge in common: six walls
 * bend by 60 degrees. With an upright edge: also the four walls of a tower or a post, if one is not much
 * narrower than the other, as with a board. Without a common edge: only if they nearly lie in a plane. The
 * last one is a plane, whatever lies on it.
 */
const [ROUND, UPRIGHT, NEARLY, LEVEL] = [0.3, -0.2, 0.8, 0.985]
/** An edge is upright if so much of it goes up, and walls are alike if the narrow one is so wide. */
const [STEEP, ALIKE] = [0.6, 0.35]
/** A face is a roof if its normal goes up so much. */
const SLOPING = 0.3
/** Another edge takes so much of the face behind it, if that does not bend more than the second. */
const [SOFTENED, SHARP] = [0.15, -0.3]
/** Things farther away than this do not darken a corner, in units of a model. */
const REACH = 190
/** Corners look from so far above their face. */
const OFF = 4
/** Directions into the half of the world above a face, evenly spread, more of them straight up. */
const RAYS = 14
const WAYS = Array.from({ length: RAYS }, (_, i) => {
  const flat = Math.sqrt((i + 0.5) / RAYS)
  const angle = i * 2.39996
  return [Math.cos(angle) * flat, Math.sin(angle) * flat, Math.sqrt(1 - flat * flat)] as const
}).flat()

/** Four bytes for each corner of each triangle: normal, 128 is 0, and 255 for a corner that is quite free. */
export function cornersOf({
  triangles,
  points,
  first,
  count,
  firstPoint,
}: Models): Uint8Array<ArrayBuffer> {
  const total = first.reduce((most, start, i) => Math.max(most, start + count[i]!), 0)
  const out = new Uint8Array(Math.max(Math.ceil((3 * total) / ROW), 1) * ROW * 4)
  for (let model = 0; model < first.length; model++) {
    if (!count[model]) continue
    const shape = shapeOf(triangles, points, first[model]!, count[model]!, firstPoint[model]!)
    round(shape)
    darken(shape)
    out.set(shape.out, first[model]! * 12)
  }
  return out
}

/** One model. Three numbers for each corner or face. */
interface Shape {
  count: number
  places: Float32Array
  /** Normals of the faces. */
  flat: Float32Array
  normals: Float32Array
  /** What is painted on each face. */
  tiles: Uint8Array
  /** Corners at the same place have the same number. */
  same: Int32Array
  spots: number
  out: Uint8Array
}

function shapeOf(
  triangles: Float32Array,
  points: Float32Array,
  first: number,
  count: number,
  firstPoint: number
): Shape {
  const places = new Float32Array(9 * count)
  const flat = new Float32Array(3 * count)
  const same = new Int32Array(3 * count)
  const tiles = Uint8Array.from({ length: count }, (_, i) => triangles[16 * (first + i) + 3]! & 255)
  const known = new Map<string, number>()
  for (let i = 0; i < 3 * count; i++) {
    const at = 4 * (firstPoint + triangles[16 * (first + Math.floor(i / 3)) + (i % 3)]!)
    places.set(points.subarray(at, at + 3), 3 * i)
    const name = points.subarray(at, at + 3).join()
    if (!known.has(name)) known.set(name, known.size)
    same[i] = known.get(name)!
  }
  for (let face = 0; face < count; face++) {
    const [a, b, c] = [0, 1, 2].map(i => places.subarray(9 * face + 3 * i, 9 * face + 3 * i + 3))
    const [x, y, z] = [0, 1, 2].map(i => b![i]! - a![i]!)
    const [u, v, w] = [0, 1, 2].map(i => c![i]! - a![i]!)
    const cross = [y! * w! - z! * v!, z! * u! - x! * w!, x! * v! - y! * u!]
    const length = Math.hypot(...cross) || 1
    flat.set(
      cross.map(part => part / length),
      3 * face
    )
  }
  const [normals, out] = [new Float32Array(9 * count), new Uint8Array(12 * count)]
  return { count, places, flat, normals, tiles, same, spots: known.size, out }
}

/** How wide a face is at one of its corners, as an angle. */
function angleAt(places: Float32Array, corner: number): number {
  const face = corner - (corner % 3)
  const [a, b, c] = [corner, face + ((corner + 1) % 3), face + ((corner + 2) % 3)]
  let [ab, ac, both] = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    const one = places[3 * b + i]! - places[3 * a + i]!
    const two = places[3 * c + i]! - places[3 * a + i]!
    ab += one * one
    ac += two * two
    both += one * two
  }
  return Math.acos(Math.min(Math.max(both / (Math.sqrt(ab * ac) || 1), -1), 1))
}

/**
 * Faces that meet at a corner with little bend belong to one round form, all around it: the walls of a
 * tower, the tip of a cone. They all have one normal there, so no line shows between them. Of a face that
 * bends more a little is mixed in, so a true edge stays but is not hard.
 */
function round(shape: Shape): void {
  const { count, places, flat, normals, same, spots } = shape
  const around: number[][] = Array.from({ length: spots }, () => [])
  for (let i = 0; i < 3 * count; i++) around[same[i]!]!.push(i)
  const angles = Float32Array.from(same, (_, i) => angleAt(places, i))
  for (const corners of around) {
    for (const corner of corners) {
      const form = [corner]
      // Grows by all that touch what it has so far
      for (const one of form) {
        for (const other of corners) {
          if (!form.includes(other) && shareOf(shape, one, other) === 1) form.push(other)
        }
      }
      let [x, y, z] = [0, 0, 0]
      for (const other of corners) {
        const face = 3 * Math.floor(other / 3)
        const share = angles[other]! * (form.includes(other) ? 1 : shareOf(shape, corner, other))
        x += flat[face]! * share
        y += flat[face + 1]! * share
        z += flat[face + 2]! * share
      }
      const length = Math.hypot(x, y, z) || 1
      normals.set([x / length, y / length, z / length], 3 * corner)
    }
  }
}

/** Do the faces of two corners at the same place belong together? 1 as one form, or how much at an edge. */
function shareOf(shape: Shape, one: number, two: number): number {
  const { flat, same, places, tiles } = shape
  const [a, b] = [Math.floor(one / 3), Math.floor(two / 3)]
  let bend = 0
  for (let axis = 0; axis < 3; axis++) bend += flat[3 * a + axis]! * flat[3 * b + axis]!
  if (bend > LEVEL) return 1
  /** The other end of their edge. */
  let end = -1
  for (let i = 0; i < 9; i++) {
    const [mine, other] = [3 * a + (i % 3), 3 * b + Math.floor(i / 3)]
    if (same[mine] === same[other] && same[mine] !== same[one]) end = mine
  }
  // Straw on a wall. Carved stones are of one piece
  const isRoof = flat[3 * a + 1]! > SLOPING !== flat[3 * b + 1]! > SLOPING
  const isCarved = CARVED.has(tiles[a]!) || CARVED.has(tiles[b]!)
  const isOther = isRoof && tiles[a] !== tiles[b] && !isCarved
  if (end < 0) return bend > NEARLY && !isOther ? 1 : 0
  if (bend < SHARP) return 0
  let length = 0
  for (let axis = 0; axis < 3; axis++)
    length += (places[3 * end + axis]! - places[3 * one + axis]!) ** 2
  const up = Math.abs(places[3 * end + 1]! - places[3 * one + 1]!) / (Math.sqrt(length) || 1)
  // Where a roof lies on a wall their edge stays
  if (bend > ROUND) return isOther && up < STEEP ? SOFTENED : 1
  const [mine, other] = [areaOf(places, a), areaOf(places, b)]
  const isTower = up > STEEP && Math.min(mine, other) > ALIKE * Math.max(mine, other)
  return bend > UPRIGHT && isTower ? 1 : SOFTENED
}

/** Twice the area of a face: with one edge in common this says how wide it is. */
function areaOf(places: Float32Array, face: number): number {
  const at = 9 * face
  const way = (corner: number, axis: number) => places[at + 3 * corner + axis]! - places[at + axis]!
  return Math.hypot(
    way(1, 1) * way(2, 2) - way(1, 2) * way(2, 1),
    way(1, 2) * way(2, 0) - way(1, 0) * way(2, 2),
    way(1, 0) * way(2, 1) - way(1, 1) * way(2, 0)
  )
}

/** Light of the sky at each corner: it is darker under a roof, in a doorway, between walls and on the ground. */
function darken(shape: Shape): void {
  const { count, normals, same, out } = shape
  const near = new Int32Array(count)
  const known = new Map<number, number>()
  for (let i = 0; i < 3 * count; i++) {
    let name = same[i]!
    for (let axis = 0; axis < 3; axis++) {
      const part = Math.round(normals[3 * i + axis]! * 127) + 128
      out[4 * i + axis] = part
      name = name * 64 + (part >> 2)
    }
    let free = known.get(name)
    if (free === undefined) known.set(name, (free = freeAt(shape, i, near)))
    out[4 * i + 3] = Math.round(free * 255)
  }
}

/** Part of the light from all sides that comes to a corner. `near`: room for the faces around it. */
function freeAt({ count, places, flat, normals }: Shape, i: number, near: Int32Array): number {
  const [nx, ny, nz] = [normals[3 * i]!, normals[3 * i + 1]!, normals[3 * i + 2]!]
  const x = places[3 * i]! + nx * OFF
  const y = places[3 * i + 1]! + ny * OFF
  const z = places[3 * i + 2]! + nz * OFF
  let some = 0
  for (let face = 0; face < count; face++) if (isNear(places, face, x, y, z)) near[some++] = face
  // Two directions along the face
  const side = Math.abs(ny) < 0.9 ? Math.hypot(nz, nx) : Math.hypot(ny, nz)
  const [ax, ay, az] = Math.abs(ny) < 0.9 ? [nz / side, 0, -nx / side] : [0, -nz / side, ny / side]
  const [bx, by, bz] = [ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax]
  let dark = 0
  for (let ray = 0; ray < RAYS; ray++) {
    const [u, v, w] = [WAYS[3 * ray]!, WAYS[3 * ray + 1]!, WAYS[3 * ray + 2]!]
    const dx = ax * u + bx * v + nx * w
    const dy = ay * u + by * v + ny * w
    const dz = az * u + bz * v + nz * w
    // The ground is at height 0
    let way = dy < 0 ? Math.max(y / -dy, 0) : REACH
    for (let k = 0; k < some; k++) {
      way = Math.min(way, wayTo(places, flat, near[k]!, x, y, z, dx, dy, dz))
    }
    const far = Math.min(way / REACH, 1)
    dark += (1 - far) * (1 - far)
  }
  return 1 - dark / RAYS
}

/** A face can only darken a place if its box comes near to it. */
function isNear(places: Float32Array, face: number, x: number, y: number, z: number): boolean {
  for (let axis = 0; axis < 3; axis++) {
    const at = 9 * face + axis
    const here = axis === 0 ? x : axis === 1 ? y : z
    const [a, b, c] = [places[at]!, places[at + 3]!, places[at + 6]!]
    if (Math.min(a, b, c) > here + REACH || Math.max(a, b, c) < here - REACH) return false
  }
  return true
}

/** From a place in this direction to a face, or REACH. */
function wayTo(
  places: Float32Array,
  flat: Float32Array,
  face: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number
): number {
  const [nx, ny, nz] = [flat[3 * face]!, flat[3 * face + 1]!, flat[3 * face + 2]!]
  const slope = nx * dx + ny * dy + nz * dz
  if (Math.abs(slope) < 1e-6) return REACH
  const at = 9 * face
  const way =
    (nx * (places[at]! - x) + ny * (places[at + 1]! - y) + nz * (places[at + 2]! - z)) / slope
  if (way <= 0 || way >= REACH) return REACH
  const [px, py, pz] = [x + dx * way, y + dy * way, z + dz * way]
  for (let i = 0; i < 9; i += 3) {
    const [a, b] = [at + i, at + ((i + 3) % 9)]
    const [ex, ey, ez] = [
      places[b]! - places[a]!,
      places[b + 1]! - places[a + 1]!,
      places[b + 2]! - places[a + 2]!,
    ]
    const [qx, qy, qz] = [px - places[a]!, py - places[a + 1]!, pz - places[a + 2]!]
    const inside = nx * (ey * qz - ez * qy) + ny * (ez * qx - ex * qz) + nz * (ex * qy - ey * qx)
    if (inside < 0) return REACH
  }
  return way
}
