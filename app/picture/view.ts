/**
 * From the map to the screen, as the original does it (0046dbe0): turn, bend the flat world
 * down with the distance, divide by the depth. Once as shader functions, once in numbers.
 *
 * Camera units are half a unit of the map across the ground, so a cell is 256 wide. Heights
 * are the map's own. The camera is at 0, 0, 0 and looks along z.
 */
import {
  clamp,
  dot,
  float,
  floor,
  max,
  min,
  mix,
  mod,
  select,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { type Node, Vector2, Vector3 } from 'three/webgpu'
import type { Moment, Picture } from '../parts.ts'
import { entry, flattened, wrap as laidOut, unwrap, unwrapped, wrapped } from './ball.ts'

/** From the point the camera looks at back to the eye. The free zoom of 2D-HD has another in each picture. */
export const EYE = 6500
/** The original multiplies with 2048, `scale` has 16 bits of fraction. */
export const ZOOM = 2048 / 65536
/** The original's middle: half a unit off, because its card had pixel centres at whole numbers. */
export const EXACT_SHIFT = 0.5
const TURN = Math.PI / 1024
/** Of the ball in the normal view, 44.5 cells. */
const RADIUS = 11_392
/** The original sorts by depth into buckets of 16 units, 0 in front (0046e930). */
const BUCKET = 16
export const LAST_BUCKET = 3584
/** Added to a depth, so that places behind the camera's point still have a bucket. */
export const NEAR = 0x7000
/** Cells from the camera to the farthest thing that is drawn. */
export const REACH = 45
/** The buckets of everything between the eye and there. */
export const FIRST_BUCKET = 1280
const BUCKETS = 1280
/**
 * Within a bucket the original paints cell by cell, row by row, and what came first ends on
 * top. This is the order in a cell. Models have several steps, see `Models` in banks.ts.
 */
export const STEP = { sprite: 0, model: 1, mark: 8, land: 9 }
export const STEPS = 10
const SIDE = 2 * REACH + 1
/** Depth of a sprite's anchor becomes a bucket with this. It stands before its own ground. */
export const BIAS = -300
/** Number of a cell, row by row, counted from the camera's cell. */
export const cellOf = (column: number, row: number): number => (row + REACH) * SIDE + column + REACH
export const cellNode = (cell: Node<'vec2'>): Node<'float'> => dot(cell.add(REACH), vec2(1, SIDE))
/**
 * The card's depth has no room for all cells in each bucket. So here a row counts as this many
 * columns. That is right for things less than this far apart, and others do not touch.
 */
const ROW = 6
/** Room of a bucket. */
const PLACES = (SIDE * ROW + SIDE) * STEPS
/** So each place is a whole number for the card's depth of 24 bits. */
const DEEPEST = 2 ** 23

/** The bucket of a depth. `bias` is in units of depth. */
export const bucketOf = (depth: number, bias: number): number =>
  Math.min(Math.max(Math.floor((depth + NEAR + bias) / BUCKET), 0), LAST_BUCKET)

/** The original's mean of three depths, from their sum: a hair less than a third. */
export const meanOf = (sum: number): number => Math.floor(((sum + 3 * NEAR) * 85) / 256) - NEAR

/** As `View.paint`. */
export function paintOf(bucket: number, cell: number, step: number): number {
  const place = (cell - Math.floor(cell / SIDE) * (SIDE - ROW)) * STEPS + step
  return (Math.min(Math.max(bucket - FIRST_BUCKET, 0), BUCKETS - 1) * PLACES + place) / DEEPEST
}

/** A place on the screen. Its numbers lie in an array, because each fraction in a field is garbage. */
export class Found {
  private readonly numbers = new Float64Array(6)
  set(x: number, y: number, depth: number, size: number, across = 0, above = 0): void {
    const { numbers } = this
    numbers[0] = x
    numbers[1] = y
    numbers[2] = depth
    numbers[3] = size
    numbers[4] = across
    numbers[5] = above
  }
  get x(): number {
    return this.numbers[0]!
  }
  get y(): number {
    return this.numbers[1]!
  }
  get depth(): number {
    return this.numbers[2]!
  }
  get size(): number {
    return this.numbers[3]!
  }
  /** As the camera sees it: to the right and up, in camera units. */
  get across(): number {
    return this.numbers[4]!
  }
  get above(): number {
    return this.numbers[5]!
  }
}

/** 0 to 1 on the way of the eye through a range, in octaves farther than in the normal view. */
export const ramp = ([from, to]: readonly [number, number], back: number): number => {
  const part = Math.min(Math.max((Math.log2(back / EYE) - from) / (to - from), 0), 1)
  return part * part * (3 - 2 * part)
}

/** See `View.version`: units of the map, and such a part of all other numbers. */
const [BESIDE, ALIKE] = [0.02, 1e-5]

export class View {
  /** See `Camera.far`: for `ramp`. */
  out = EYE
  /** Point under the camera, in units of the map. */
  readonly camera = uniform(new Vector2())
  readonly right = uniform(new Vector3())
  readonly up = uniform(new Vector3())
  readonly ahead = uniform(new Vector3())
  readonly curvature = uniform(0)
  readonly zoom = uniform(new Vector2())
  readonly middle = uniform(new Vector2())
  /** `EYE`, or how far away the eye is now. */
  readonly back = uniform(EYE)
  /** For 2D-HD the land lies on a ball. Shaders follow it that are built while this is set. */
  isRound = false
  /** The same for shaders that nobody builds anew, 0 or 1, and the size of the ball. */
  private readonly round = uniform(0)
  readonly radius = uniform(RADIUS)
  /** The camera looks at a point so high over the map. */
  readonly raise = uniform(0)
  /** The middle of the ball from the eye: so far down in the picture, and ahead. */
  readonly core = uniform(new Vector2())
  /** The same in units of the screen, for the processor. */
  private scale = 0
  private centre = { x: 0, y: 0 }
  /** Exact pictures halve the camera's place for the land. What that cuts off, for all others. */
  readonly odd = uniform(new Vector2())

  /** Exact pictures are moved by this. */
  readonly shift: number
  private readonly exact: boolean

  constructor(exact: boolean) {
    this.exact = exact
    this.shift = exact ? EXACT_SHIFT : 0
  }

  /**
   * Another number once the camera or the screen is another one. 2D-HD comes nearer and nearer to where it goes for many
   * seconds. Less than a hundredth of a pixel away from where it was at the last change is the same.
   */
  version = 0
  private seen: number[] = []
  /** The first two numbers are the place on the map. */
  private note(...all: number[]): void {
    const isSame = (one: number, i: number) =>
      Math.abs(one - this.seen[i]!) <= (i < 2 ? BESIDE : ALIKE * Math.max(Math.abs(one), 1))
    if (this.seen.length && all.every(isSame)) return
    this.version++
    this.seen = all
  }

  /** The cell under the camera. The order in a bucket counts from it. */
  readonly cell = uniform(new Vector2())

  /**
   * Take over the camera and the size of the screen, once per picture. `matrix` is the original's
   * own, for exact pictures: it turns the camera in whole numbers, 1 is 16384.
   */
  look(
    { camera, screen }: Partial<Moment> & Pick<Moment, 'camera' | 'screen'>,
    matrix?: Int32Array
  ): void {
    const { exact, shift } = this
    const { x: shakeX, y: shakeY, angle: shakeAngle } = camera.shake ?? { x: 0, y: 0, angle: 0 }
    this.camera.value.set(wrap(camera.x + shakeX), wrap(camera.y + shakeY))
    // It halves the place of the camera first
    if (exact) {
      this.odd.value.copy(this.camera.value)
      this.camera.value.divideScalar(2).floor().multiplyScalar(2)
      this.odd.value.sub(this.camera.value)
    }
    this.cell.value.copy(this.camera.value).divideScalar(512).floor()

    const angle = (camera.angle + shakeAngle) * TURN
    const pitch = -camera.pitch * TURN
    const [sin, cos, down, level] = [
      Math.sin(angle),
      Math.cos(angle),
      Math.sin(pitch),
      Math.cos(pitch),
    ]
    this.right.value.set(cos, 0, -sin)
    this.up.value.set(sin * down, level, cos * down)
    this.ahead.value.set(sin * level, -down, cos * level)
    if (matrix) {
      this.right.value.fromArray(matrix, 0).divideScalar(16384)
      this.up.value.fromArray(matrix, 3).divideScalar(16384)
      this.ahead.value.fromArray(matrix, 6).divideScalar(16384)
    }
    // Distances count twice, as units of the map
    this.curvature.value = (camera.curvature * 4) / 2 ** 32

    this.centre.x = (screen.panel + screen.width) / 2 + camera.centreX + shift
    this.centre.y = screen.height / 2 + camera.centreY + shift
    this.scale = camera.scale * ZOOM
    this.round.value = Number(this.isRound)
    this.radius.value = camera.radius ?? RADIUS
    this.back.value = EYE
    this.out = camera.far ?? camera.back ?? EYE
    this.raise.value = this.isRound ? (camera.raise ?? 0) : 0
    // Without the ball a smaller picture stands for an eye farther away
    if (this.isRound) this.back.value = camera.back ?? EYE
    else if (camera.back) this.scale *= EYE / camera.back
    const over = this.radius.value + this.raise.value
    this.core.value.set(over * level, this.back.value + over * down)
    const [halfWidth, halfHeight] = [screen.width / 2, screen.height / 2]
    this.zoom.value.set(this.scale / halfWidth, this.scale / halfHeight)
    this.middle.value.set(this.centre.x / halfWidth - 1, 1 - this.centre.y / halfHeight)
    const [{ x, y }, right, up, ahead] = [this.camera, this.right, this.up, this.ahead].map(
      one => one.value
    ) as [Vector2, Vector3, Vector3, Vector3]
    // prettier-ignore
    this.note(
      x, y, ...right, ...up, ...ahead, camera.curvature, this.scale,
      this.centre.x, this.centre.y, this.out, this.back.value, over, Number(this.isRound),
      screen.width, screen.height, screen.panel,
      // Cells are counted from this one, and it can change within any tolerance
      this.cell.value.x, this.cell.value.y
    )
  }

  /** The direction of a place of the picture, 0 to 1 from its left top: right and up from ahead. */
  slopeAt(place: Node<'vec2'>): Node<'vec2'> {
    return place.mul(vec2(2, -2)).add(vec2(-1, 1)).sub(this.middle).div(this.zoom)
  }

  /** A place on the map, any time around the world, seen from the camera on a flat world. */
  worldPoint(map: Node<'vec2'>, height: Node<'float'>): Node<'vec3'> {
    const way = mod(map.sub(this.camera).add(32768), 65536).sub(32768).div(2)
    return vec3(way.x, height, way.y)
  }

  /**
   * From worldPoint to what the camera sees: x to the right, y up, z away from it. `either`: for a shader that
   * stays when the player goes to 2D-HD or from it.
   */
  bend(point: Node<'vec3'>, either = false): Node<'vec3'> {
    if (either && !this.exact) return mix(this.sink(point), this.lay(point), this.round)
    return this.isRound ? this.lay(point) : this.sink(point)
  }
  private lay(point: Node<'vec3'>): Node<'vec3'> {
    const laid = laidOut(point, this.radius)
      .sub(vec3(0, this.raise, 0))
      .toVar()
    return vec3(dot(laid, this.right), dot(laid, this.up), dot(laid, this.ahead))
  }
  private sink(point: Node<'vec3'>): Node<'vec3'> {
    const smooth = vec3(dot(point, this.right), dot(point, this.up), dot(point, this.ahead))
    // Whole numbers come out of this a little too small now and then
    const turned = (this.exact ? floor(smooth.add(0.001)) : smooth).toVar()
    const { x, z } = turned
    const drop = x.mul(x).add(z.mul(z)).mul(this.curvature)
    return vec3(x, turned.y.sub(this.exact ? floor(drop) : drop), z)
  }

  /**
   * For 2D-HD: the way from the eye to a place of worldPoint, as it is seen from the ground there. So all light can
   * be worked out on the flat map.
   */
  toward(point: Node<'vec3'>): Node<'vec3'> {
    const way = laidOut(point, this.radius)
      .add(this.ahead.mul(this.back))
      .sub(vec3(0, this.raise, 0))
    return flattened(way.toVar(), point, this.radius)
  }

  private get far(): Node<'float'> {
    return this.exact ? float(EYE) : this.back
  }

  /** The way back, from a place on the screen, -1 to 1, and its depth, to the flat world. */
  unbend(place: Node<'vec2'>, depth: Node<'float'>): Node<'vec3'> {
    return this.flatten(vec3(place.sub(this.middle).mul(depth.add(this.far)).div(this.zoom), depth))
  }

  /** The way back from `bend`. */
  flatten({ x, y, z: depth }: Node<'vec3'>): Node<'vec3'> {
    if (this.isRound) {
      const laid = this.right.mul(x).add(this.up.mul(y)).add(this.ahead.mul(depth))
      return unwrap(laid.add(vec3(0, this.raise, 0)), this.radius)
    }
    const above = y.add(x.mul(x).add(depth.mul(depth)).mul(this.curvature))
    return this.right.mul(x).add(this.up.mul(above)).add(this.ahead.mul(depth))
  }

  /**
   * The original paints from back to front and has no depth in its triangles. So the depth of
   * a whole triangle is one number: its place in that order, 0 in front and 1 behind. It comes
   * from the depths of its corners, `bias` in units of depth, its cell and its step there.
   */
  paint(
    depths: Node<'vec3'>,
    bias: Node<'float'>,
    cell: Node<'float'>,
    step: Node<'float'> | number
  ): Node<'float'> {
    const mean = floor(
      dot(depths, vec3(1))
        .add(3 * NEAR)
        .mul(85 / 256)
    ).add(bias)
    return this.inBucket(mean, min(depths.x, depths.y, depths.z), cell, step)
  }

  /** As `bucketOf`. */
  bucketAt(depth: Node<'float'>, bias: number): Node<'float'> {
    return clamp(floor(depth.add(NEAR + bias).div(BUCKET)), 0, LAST_BUCKET)
  }

  /** As `bucketOf` and `paintOf` together, for what stands at one place. */
  paintAt(depth: Node<'float'>, bias: number, cell: Node<'float'>, step: number): Node<'float'> {
    return this.inBucket(depth.add(NEAR + bias), depth, cell, step)
  }

  /** `nearest`: the depth of what is nearest to the eye. */
  private inBucket(
    sorted: Node<'float'>,
    nearest: Node<'float'>,
    cell: Node<'float'>,
    step: Node<'float'> | number
  ): Node<'float'> {
    const bucket = clamp(floor(sorted.div(BUCKET)).sub(FIRST_BUCKET), 0, BUCKETS - 1)
    const row = floor(cell.add(0.5).div(SIDE))
    const place = cell
      .sub(row.mul(SIDE - ROW))
      .mul(STEPS)
      .add(step)
    // Behind the eye: too deep to be drawn
    return select(
      nearest.lessThan(this.far.oneMinus()),
      2,
      bucket
        .mul(PLACES)
        .add(place)
        .mul(1 / DEEPEST)
    )
  }

  /** The same for things with a depth of their own, such as those of mods. `cell`: from the camera's. */
  smooth(depth: Node<'float'>, cell: Node<'vec2'>): Node<'float'> {
    const bucket = clamp(depth.add(NEAR).div(BUCKET).sub(FIRST_BUCKET), 0, BUCKETS - 1)
    const place = cell.y.add(REACH).mul(ROW).add(cell.x).add(REACH).mul(STEPS)
    return select(
      depth.lessThan(this.far.oneMinus()),
      2,
      bucket.mul(PLACES).add(place).div(DEEPEST)
    )
  }

  /** The way back from `smooth`, but for its place in the bucket. */
  depthOf(smooth: Node<'float'>): Node<'float'> {
    return smooth
      .mul(DEEPEST / PLACES)
      .add(FIRST_BUCKET)
      .mul(BUCKET)
      .sub(NEAR)
  }

  /**
   * Place of a bent point on the screen. It divides by the distance itself: if the card did,
   * the depths of two triangles at the same place would come out differently.
   */
  clip(bent: Node<'vec3'>, paint: Node<'float'>): Node<'vec4'> {
    const eye = max(bent.z.add(this.far), 1)
    return vec4(this.middle.add(bent.xy.mul(this.zoom).div(eye)), paint, 1)
  }

  /**
   * For perspective inside a triangle a corner multiplies its values with this weight, and a
   * pixel divides them by it. The original runs light and textures straight across.
   */
  weight(bent: Node<'vec3'>): Node<'float'> {
    return this.exact ? float(1) : this.far.div(max(bent.z.add(this.far), 1))
  }

  /**
   * The last place found by `locate`: units of the screen, the depth for `bucketOf`, and the size
   * of a camera unit there.
   */
  readonly found = new Found()

  /** Puts a place of the map on the screen, into `found`. False if it is behind the eye. */
  locate(x: number, y: number, height: number): boolean {
    // Not as arguments of a large function: fractions would be garbage
    const { map } = this
    map[0] = x
    map[1] = y
    map[2] = height
    return this.project()
  }

  /** The same for a place that lies in an array: x, y and height. */
  locateAt(place: Float64Array): boolean {
    const { map } = this
    map[0] = place[0]!
    map[1] = place[1]!
    map[2] = place[2]!
    return this.project()
  }

  private readonly map = new Float64Array(3)

  private project(): boolean {
    if (this.isRound) return this.projectRound()
    const { found, exact, map } = this
    const height = map[2]!
    const { x: rightX, z: rightZ } = this.right.value
    const { x: upX, y: upY, z: upZ } = this.up.value
    const { x: aheadX, y: aheadY, z: aheadZ } = this.ahead.value
    const wayX = whole(way(map[0]! - this.camera.value.x - this.odd.value.x) / 2, exact)
    const wayY = whole(way(map[1]! - this.camera.value.y - this.odd.value.y) / 2, exact)
    const across = whole(wayX * rightX + wayY * rightZ, exact)
    const depth = whole(wayX * aheadX + height * aheadY + wayY * aheadZ, exact)
    const drop = whole((across * across + depth * depth) * this.curvature.value, exact)
    const above = whole(wayX * upX + height * upY + wayY * upZ, exact) - drop
    if (depth + EYE < 1) return false
    found.set(
      this.centre.x + this.enlarged(across, depth),
      this.centre.y - this.enlarged(above, depth),
      depth,
      this.scale / (depth + EYE),
      across,
      above
    )
    return true
  }

  private projectRound(): boolean {
    const { found, map, laid, camera, right, up, ahead } = this
    const back = this.back.value
    laid[0] = way(map[0]! - camera.value.x) / 2
    laid[1] = map[2]!
    laid[2] = way(map[1]! - camera.value.y) / 2
    wrapped(laid, this.radius.value)
    const x = laid[0]!
    const y = laid[1]! - this.raise.value
    const z = laid[2]!
    const across = x * right.value.x + z * right.value.z
    const above = x * up.value.x + y * up.value.y + z * up.value.z
    const depth = x * ahead.value.x + y * ahead.value.y + z * ahead.value.z
    if (depth + back < 1) return false
    const size = this.scale / (depth + back)
    found.set(
      this.centre.x + across * size,
      this.centre.y - above * size,
      depth,
      size,
      across,
      above
    )
    return true
  }
  /**
   * After `locate`: how far a place on the ball or over it is from the edge, as the eye sees it: 1 in the middle, 0
   * where the look only touches the world there, and behind that.
   */
  get inner(): number {
    if (!this.isRound) return 1
    const { across, above, depth } = this.found
    const { x: under, y: before } = this.core.value
    const far = depth + this.back.value
    const way = across * across + above * above + far * far
    const share = (far * before - above * under) / way
    if (share < 1) return 0
    // How near the look passes the middle of the world
    const past = Math.max(under * under + before * before - share * share * way, 0)
    const out = across * across + (above + under) ** 2 + (far - before) ** 2
    return Math.max(1 - Math.sqrt(past / out), 0)
  }

  /** After `locate`: whether the ball hides the place, though it may stand so high over the ground. */
  isHidden(high: number): boolean {
    if (!this.isRound) return false
    const { across, above, depth } = this.found
    const { back, radius, core } = this
    // The place and the middle of the world from the eye
    const far = depth + back.value
    const { x: under, y: before } = core.value
    const way = across * across + above * above + far * far
    const share = (far * before - above * under) / way
    if (share > 1) return false
    const inside = Math.max(radius.value - high, 0)
    return under * under + before * before - share * share * way < inside * inside
  }
  /** Garbage would come from a new one for each place. */
  private readonly laid = new Float64Array(3)

  /** The place found by `reach`: x, y and height, in units of the map. */
  readonly reached = new Float64Array(3)
  /** The place of the screen for `reach`, from the middle. */
  private readonly aimed = new Float64Array(2)

  /** Choose a place of the screen for `reach`. */
  aim(x: number, y: number): void {
    this.aimed[0] = x - this.centre.x
    this.aimed[1] = this.centre.y - y
  }

  /** The other way around: what stands at the chosen place of the screen in this depth. */
  reach(depth: number): void {
    const { reached, aimed, camera, right, up, ahead, laid } = this
    const unit = (depth + this.back.value) / this.scale
    const across = aimed[0]! * unit
    if (this.isRound) {
      const above = aimed[1]! * unit
      unwrapped(
        across * right.value.x + above * up.value.x + depth * ahead.value.x,
        above * up.value.y + depth * ahead.value.y + this.raise.value,
        across * right.value.z + above * up.value.z + depth * ahead.value.z,
        this.radius.value,
        laid
      )
      reached[0] = camera.value.x + 2 * laid[0]!
      reached[1] = camera.value.y + 2 * laid[2]!
      reached[2] = laid[1]!
      return
    }
    const drop = (across * across + depth * depth) * this.curvature.value
    const above = aimed[1]! * unit + drop
    const wayX = across * right.value.x + above * up.value.x + depth * ahead.value.x
    const wayY = across * right.value.z + above * up.value.z + depth * ahead.value.z
    reached[0] = camera.value.x + 2 * wayX
    reached[1] = camera.value.y + 2 * wayY
    reached[2] = above * up.value.y + depth * ahead.value.y
  }

  /**
   * The depth at which the line through the chosen place of the screen comes down to this height, or NaN. On a flat
   * land it is right before the eye.
   */
  enter(height: number): number {
    const { aimed, scale, radius, core } = this
    const back = this.back.value
    if (!this.isRound) return -back
    const { x: under, y: before } = core.value
    const [x, y] = [aimed[0]! / scale, aimed[1]! / scale]
    const far = entry(x, y, under, before, radius.value + height)
    return Math.max(far, 0) - back
  }

  /** The original divides once per point, and its places are whole sixteenths of a pixel. */
  private enlarged(distance: number, depth: number): number {
    if (!this.exact) return (distance * this.scale) / (depth + EYE)
    const inverse = Math.trunc(0x8000000 / (depth + EYE))
    const large = Math.floor((distance * this.scale) / (ZOOM * 4096))
    return Math.floor((large * inverse) / 65536) / 16
  }
}

/** The original counts in whole units. That would tremble when the camera moves slowly. */
const whole = (value: number, exact: boolean) => (exact ? Math.floor(value) : value)
const wrap = (place: number) => place - 65536 * Math.floor(place / 65536)
/** The short way around the world. */
export const way = (distance: number) => distance - 65536 * Math.floor(distance / 65536 + 0.5)

/** `Picture.landAt`, on the ball of 2D-HD. */
let other: View | undefined
export const landAt: Picture['landAt'] = (camera, screen, x, y, height, found) => {
  if (!other) {
    other = new View(false)
    other.isRound = true
  }
  other.look({ camera, screen })
  other.aim(x, y)
  const depth = other.enter(height)
  if (Number.isNaN(depth)) return false
  other.reach(depth)
  found.x = other.reached[0]!
  found.y = other.reached[1]!
  return true
}
