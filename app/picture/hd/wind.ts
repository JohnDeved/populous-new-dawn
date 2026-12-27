/**
 * The wind over the land: gusts that run through grass and leaves. Once for shaders and once in numbers,
 * because the processor places the leaves of the trees.
 */
import { dot, floor, select, sin, uniform, vec2 } from 'three/tsl'
import { type Node, Vector2, type Vector3 } from 'three/webgpu'
import { MAP } from '../ground.ts'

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
/** After so many seconds the time begins again, or a shader would count it too roughly. */
const LONG = 3600
/** So many times faster than the second wave things tremble. */
const FAST = 9

/** Tiles of leaves. Only trees have them on faces with holes: a crown, what hangs from it, and a palm. */
export const [CROWN, HANGING, PALM] = [129, 136, 231]
/** The left half of the second one is bark. */
export const BARK = 0.49
/** A corner of a crown moves so far in a full gust, in camera units, at such a way from the trunk. */
const [FAR, RIM] = [22, 210]
/** What hangs from the crown and the leaves of palms move so many texels at their ends, and crowns inside. */
const [SWINGS, INSIDE] = [5, 1.1]

export class Wind {
  /** Where both waves are, in radians. */
  private readonly now = uniform(new Vector2())

  /** Time of the game, for what goes on by itself. */
  readonly seconds = uniform(0)
  /** On the screen: how much the wind blows to the right. */
  readonly aside = uniform(0)

  /** `seconds` of the game, which stand still while it is paused. `right`: of the camera. */
  look(seconds: number, right: Vector3): void {
    this.seconds.value = seconds % LONG
    this.aside.value = right.x * WAY[0] + right.z * WAY[1]
    const phase = ([across, down, speed]: readonly [number, number, number]) =>
      (seconds * speed * Math.hypot(across, down) * ROUND) % (2 * Math.PI)
    this.now.value.set(phase(WAVES[0]), phase(WAVES[1]))
  }

  /** How strong the wind is at a place of the map, in cells: 0 to 1. */
  gust(place: Node<'vec2'>): Node<'float'> {
    const { x, y } = this.now
    const wave = (i: 0 | 1) =>
      sin(
        dot(place, vec2(WAVES[i][0], WAVES[i][1]))
          .mul(ROUND)
          .sub(i ? y : x)
      ).mul(SHARES[i])
    return wave(0).add(wave(1)).smoothstep(CALM, FULL)
  }

  /** Trembles between -1 and 1. `own`: 0 to 1, another one for each thing. */
  tremble(own: Node<'float'>): Node<'float'> {
    return sin(this.now.y.mul(FAST).add(own.mul(2 * Math.PI)))
  }

  /** The same in numbers. */
  gustAt(x: number, y: number): number {
    const { value } = this.now
    let sum = 0
    for (let i = 0; i < 2; i++) {
      const [across, down] = WAVES[i]!
      sum += Math.sin((x * across + y * down) * ROUND - (i ? value.y : value.x)) * SHARES[i]!
    }
    const part = Math.min(Math.max((sum - CALM) / (FULL - CALM), 0), 1)
    return part * part * (3 - 2 * part)
  }
  trembleAt(own: number): number {
    return Math.sin(this.now.value.y * FAST + own * 2 * Math.PI)
  }

  /**
   * How far a corner of a crown is moved along the wind, in camera units. `place` on the map in cells, `far`
   * from the trunk in camera units.
   */
  leans(place: Node<'vec2'>, far: Node<'float'>): Node<'float'> {
    const rim = far.div(RIM).min(1.2)
    const own = this.tremble(place.x.add(place.y).mul(0.7))
    return this.gust(place).add(own.mul(0.12)).mul(rim.mul(rim)).mul(FAR)
  }
  leansAt(x: number, y: number, far: number): number {
    const rim = Math.min(far / RIM, 1.2)
    return (this.gustAt(x, y) + this.trembleAt((x + y) * 0.7) * 0.12) * rim * rim * FAR
  }

  /**
   * By how many whole texels the picture of leaves is moved at this place of it, so that rows of leaves slip
   * beside each other. `gust`: 0 is no leaf in the wind, and the wind is one less.
   */
  slips(tile: Node<'float'>, at: Node<'vec2'>, gust: Node<'float'>): Node<'vec2'> {
    const row = floor(at.y.mul(32))
    const blows = gust.sub(1).max(0)
    const beats = this.tremble(row.mul(0.11).add(blows.mul(0.35)))
    // Leaves of a palm are free at their ends, those that hang below
    const end = select(
      tile.equal(PALM),
      at.sub(vec2(0.5, 0.25)).length().mul(1.3),
      select(tile.equal(HANGING), at.y, 0)
    )
    const swings = blows.add(beats.mul(0.25)).mul(end).mul(SWINGS)
    const inside = beats.mul(blows.mul(0.8).add(0.2)).mul(INSIDE)
    const off = select(end.greaterThan(0), swings, inside).round().negate()
    // Not over the edge of the picture, nor into its half with bark
    const texel = floor(at.x.mul(31).add(0.5))
    const kept = off.clamp(select(tile.equal(HANGING), 16, 0).sub(texel), texel.negate().add(31))
    return vec2(kept.mul(select(gust.greaterThan(0.5), 1, 0)), 0)
  }
}

/** Is a face with holes one of leaves? `u`: the least of the three places on its tile, 0 to 1. */
export const isLeaf = (tile: number, u: number): boolean =>
  tile === CROWN || tile === PALM || (tile === HANGING && u > BARK)
