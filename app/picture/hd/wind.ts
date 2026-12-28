/**
 * The wind over the land: gusts that run through grass and leaves. Once for shaders and once in numbers,
 * because the processor places the leaves of the trees.
 */
import { cos, dot, select, sin, uniform, vec2, vec3 } from 'three/tsl'
import { type Node, Vector2, type Vector3 } from 'three/webgpu'
import { MAP } from '../ground.ts'
import type { Forces } from './forces.ts'

/** Two waves that run over the map: how many to the right and down, and cells in a second. */
const WAVES = [
  [15, 9, 4],
  [-7, 20, 2.6],
] as const
/** So much each of them counts. */
const SHARES = [0.6, 0.4] as const
/** From this sum of both on there is a gust, and it is full at the second. */
const [CALM, FULL] = [-0.1, 0.9]
/** It blows this way: right and down on the map. */
export const WAY = [0.86, 0.5] as const
/** Radians in a cell for one wave around the map. */
const ROUND = (2 * Math.PI) / MAP
/** A tree bends faster than it comes back: by so much, 0 to 1. */
const SKEW = 0.5
/** After so many seconds the time begins again, or a shader would count it too roughly. */
const LONG = 3600
/** So many times faster than the second wave things tremble. */
const FAST = 9

/** No wind bends a tree more than one so many times stronger than usual. */
const MOST = 1.8

/** Tiles of leaves. Only trees have them on faces with holes: a crown, what hangs from it, and a palm. */
export const [CROWN, HANGING, PALM] = [129, 136, 231]
/** The left half of the second one is bark. */
export const BARK = 0.49
/**
 * A crown sways as one soft body: slow waves of time, with another beginning for each tree. Radians in a
 * second, in a cell from tree to tree to the right and down, and where each begins.
 */
const SWAYS = [
  [2.4, 1.1, 0.7, 0],
  [1.7, -0.6, 1.3, 1.3],
  [2.1, 0.9, -1, 2.6],
] as const
/** One side of a crown is so little ahead of the other, in radians for a cell, and hanging ends so much late. */
const [AHEAD, LATE] = [0.08, 0.25]
/** How far, as a part of the height of a tree: in calm air, and so much more in a gust. */
const [STILL, BLOWN] = [0.012, 0.016]
/** The height of a tree, how far its crown reaches, and the middle of a palm's leaves, in units of a model. */
const [TALL, RIM, HEART] = [600, 210, 463]
/** From this height the top of a crown moves too, by so much of it. */
const [BRANCHES, TOP] = [300, 0.5]
/** A gust also pushes them along by this part of the sway. */
const PUSH = 0.5

/** A blast pushes the leaves so far, as a part of the height of a tree. */
const PUSHED = 0.05

export class Wind {
  /** What pushes besides the wind. */
  forces: Forces | undefined
  /** Which tree was asked for last, how that pushes it, where its three waves are, and its gust. */
  private readonly asked = new Float64Array(3).fill(NaN)
  private readonly pushed = new Float64Array(2)
  private readonly waves = new Float64Array(4)
  /** Where both waves are, in radians. */
  private readonly now = uniform(new Vector2())

  /** Time of the game, for what goes on by itself. */
  readonly seconds = uniform(0)
  /** Beside the usual wind, which is 1. */
  readonly strength = uniform(1)
  /** On the screen: how much the wind blows to the right. */
  readonly aside = uniform(0)

  /**
   * `seconds`: how long it has blown, more of them in a storm. They stand still while the game is paused.
   * `strength`: see there. `right`: of the camera.
   */
  look(seconds: number, right: Vector3, strength = 1): void {
    this.strength.value = strength
    this.seconds.value = seconds % LONG
    this.aside.value = right.x * WAY[0] + right.z * WAY[1]
    const phase = ([across, down, speed]: readonly [number, number, number]) =>
      (seconds * speed * Math.hypot(across, down) * ROUND) % (2 * Math.PI)
    this.now.value.set(phase(WAVES[0]), phase(WAVES[1]))
  }

  /** How strong the wind is at a place of the map, in cells: 0 to 1, and as much more as it is stronger than usual. */
  gust(place: Node<'vec2'>): Node<'float'> {
    const { x, y } = this.now
    const wave = (i: 0 | 1) =>
      sin(
        dot(place, vec2(WAVES[i][0], WAVES[i][1]))
          .mul(ROUND)
          .sub(i ? y : x)
      ).mul(SHARES[i])
    return wave(0).add(wave(1)).smoothstep(CALM, FULL).mul(this.strength)
  }

  /** Trembles between -1 and 1. `own`: 0 to 1, another one for each thing. */
  tremble(own: Node<'float'>): Node<'float'> {
    return sin(this.now.y.mul(FAST).add(own.mul(2 * Math.PI)))
  }

  /**
   * How strong the gusts are on something as slow as a tree, 0 to 1: strong where both waves come together.
   * It rises in about two seconds and falls in four.
   */
  private swell(place: Node<'vec2'>): Node<'float'> {
    const { x, y } = this.now
    const [one, two] = WAVES
    const apart = x.sub(y).sub(dot(place, vec2(one[0] - two[0], one[1] - two[1])).mul(ROUND))
    return cos(apart.add(cos(apart).mul(SKEW)))
      .mul(0.5)
      .add(0.5)
  }

  /** The same in numbers. */
  private swellAt(x: number, y: number): number {
    const { value } = this.now
    const [one, two] = WAVES
    const apart = value.x - value.y - (x * (one[0] - two[0]) + y * (one[1] - two[1])) * ROUND
    return 0.5 + 0.5 * Math.cos(apart + Math.cos(apart) * SKEW)
  }

  /**
   * How far a corner of leaves is moved, in camera units: right, up and down on the map. `trunk` on the map in
   * cells, `high` above the foot of the tree and `way` from its trunk in camera units. `size`: scale of the
   * model. `low`: 1 at the lower end of what hangs, else 0.
   */
  sways(
    trunk: Node<'vec2'>,
    high: Node<'float'>,
    way: Node<'vec2'>,
    size: Node<'float'>,
    low: Node<'float'>,
    isPalm: Node<'bool'>
  ): Node<'vec3'> {
    const own = way.x
      .add(way.y)
      .mul(AHEAD / 256)
      .sub(low.mul(LATE))
      .toVar()
    const wave = (i: 0 | 1 | 2) => {
      const [speed, right, down, first] = SWAYS[i]
      const at = dot(trunk, vec2(right, down)).add(first).add(own)
      return sin(this.seconds.mul(speed).add(at)).toVar()
    }
    const [one, two, three] = [wave(0), wave(1), wave(2)]
    const gust = this.swell(trunk).toVar()
    const most = size.mul(TALL).mul(gust.mul(BLOWN).add(STILL)).mul(this.strength.min(MOST)).toVar()
    const flat = vec2(one.mul(0.65).add(two.mul(0.35)), two.mul(0.65).add(three.mul(0.35)))
      .add(vec2(...WAY).mul(gust.mul(PUSH)))
      .mul(most)
      .add(this.forces ? limited(this.forces.at(trunk)).mul(size.mul(TALL * PUSHED)) : vec2(0))
      .toVar()
    const rim = way.length().div(size.mul(RIM)).min(1).toVar()
    const top = high
      .div(size)
      .sub(BRANCHES)
      .max(0)
      .mul(TOP / RIM)
    const far = vec2(way.length().div(size.mul(RIM)), top)
      .length()
      .min(1)
      .toVar()
    const share = far.mul(far).mul(far.mul(-2).add(3)).mul(low.add(1))
    const crown = vec3(flat.x, three.mul(0.5).mul(most), flat.y).mul(share)
    // The leaves of a palm are one picture, which nods around its middle
    const nods = flat.mul(2).div(size.mul(RIM)).toVar()
    const side = nods.mul(high.sub(size.mul(HEART)))
    const palm = vec3(side.x, three.mul(most).mul(rim).sub(dot(way, nods)), side.y)
    return select(isPalm, palm, crown)
  }

  /** Works out what is the same for a whole tree: `pushed`, its gust and where its waves are. */
  private ask(x: number, y: number, seconds: number): void {
    const { asked, pushed, waves } = this
    if (asked[0] === x && asked[1] === y && asked[2] === seconds) return
    asked[0] = x
    asked[1] = y
    asked[2] = seconds
    waves[3] = this.swellAt(x, y)
    for (let i = 0; i < 3; i++) {
      const [speed, right, down, first] = SWAYS[i]!
      waves[i] = seconds * speed + x * right + y * down + first
    }
    if (!this.forces) return
    this.forces.leanAt(x, y, pushed)
    const less = 1 / Math.max(Math.hypot(pushed[0]!, pushed[1]!), 1)
    pushed[0]! *= less
    pushed[1]! *= less
  }

  /**
   * The same in numbers, for a point of `Points`: it moves its place on the map and its height. This runs for each
   * leaf in each picture, so no fraction is handed over in a way that makes garbage.
   */
  swayAt(now: Float64Array, isPalm: boolean): void {
    const { waves, pushed } = this
    const size = now[12]!
    const low = now[13]!
    this.ask(now[3]! / 512, now[4]! / 512, this.seconds.value)
    const high = now[2]! - now[5]!
    const wayX = (now[0]! - now[3]!) / 2
    const wayY = (now[1]! - now[4]!) / 2
    const own = ((wayX + wayY) / 256) * AHEAD - low * LATE
    const one = Math.sin(waves[0]! + own)
    const two = Math.sin(waves[1]! + own)
    const three = Math.sin(waves[2]! + own)
    const gust = waves[3]!
    const most = size * TALL * (STILL + BLOWN * gust) * Math.min(this.strength.value, MOST)
    const bends = size * TALL * PUSHED
    const flatX = (one * 0.65 + two * 0.35 + WAY[0] * gust * PUSH) * most + pushed[0]! * bends
    const flatY = (two * 0.65 + three * 0.35 + WAY[1] * gust * PUSH) * most + pushed[1]! * bends
    const wide = Math.sqrt(wayX * wayX + wayY * wayY) / (size * RIM)
    if (isPalm) {
      const nodX = (flatX * 2) / (size * RIM)
      const nodY = (flatY * 2) / (size * RIM)
      const over = high - size * HEART
      now[0]! += 2 * nodX * over
      now[1]! += 2 * nodY * over
      now[2]! += three * most * Math.min(wide, 1) - wayX * nodX - wayY * nodY
      return
    }
    const top = Math.max(high / size - BRANCHES, 0) * (TOP / RIM)
    const far = Math.min(Math.sqrt(wide * wide + top * top), 1)
    const share = far * far * (3 - 2 * far) * (1 + low)
    now[0]! += 2 * flatX * share
    now[1]! += 2 * flatY * share
    now[2]! += three * 0.5 * most * share
  }
}

/** A lean of at most 1. */
const limited = (lean: Node<'vec2'>): Node<'vec2'> => {
  const whole = lean.toVar()
  return whole.div(whole.length().max(1))
}

/** Is a face with holes one of leaves? `u`: the least of the three places on its tile, 0 to 1. */
export const isLeaf = (tile: number, u: number): boolean =>
  tile === CROWN || tile === PALM || (tile === HANGING && u > BARK)
