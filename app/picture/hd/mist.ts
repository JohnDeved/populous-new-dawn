/**
 * The fog of war of 2D-HD: a slow bank of mist on the land that nobody has seen. It is a sheet with the shape
 * of the land, drawn over it, and looks deep because its shader goes some steps down through the billows. Only
 * missions that hide something have one.
 */
import {
  dot,
  float,
  Fn,
  If,
  max,
  mix,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  Color,
  CustomBlending,
  DataTexture,
  LinearFilter,
  type Node,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RepeatWrapping,
  RGFormat,
  Vector2,
} from 'three/webgpu'
import type { Game } from '../../../bridge/game.ts'
import type { HdLevel } from '../../parts.ts'
import { MAP } from '../ground.ts'
import type { Hd } from './hd.ts'
import { both } from './light.ts'
import type { Air } from './moods.ts'
import { DEEP, Unseen } from './unseen.ts'

/** Steps down through the mist, and if its billows have a side toward the sun. Without steps it is only dark. */
const LEVELS: Record<HdLevel, { steps: number; sides: boolean }> = {
  high: { steps: 5, sides: true },
  medium: { steps: 1, sides: false },
  low: { steps: 0, sides: false },
}
/** The mist is so high, in camera units. A cell is 256 wide. */
const HIGH = 230
/** Its billows repeat after so many cells, which fit into the map: large ones, and those of the edges. */
const [LARGE, SMALL] = [16, 6.4]
/** Cells that they drift in a second, and how fast they turn into others. */
const [DRIFTS, ROLLS] = [0.12, 0.011]
/** It begins and is whole so deep in the unseen land, see `Unseen`, and its edge wanders so far, in cells. */
const [BEGINS, WHOLE, WANDERS] = [-0.75, 1.4, 1]
/** No more of it lies over what has been seen, and so much of the land always shines through the rest. */
const [WISP, THROUGH] = [0.15, 0.22]
/** Depths up to this are land that has been seen. */
export const CLEAR = -0.05
/** In place of mist: this much of the light of the land goes. */
const DARK = 0.93
/** How bright the mist is in full light, how much it takes of the hue of the haze by day, and how grey it is. */
const [BRIGHT, HUED, GREY] = [0.78, 0.4, 0.45]
/** Hollows have this part of the light. */
const HOLLOW = 0.5
/** Never look flatter than this through it, or billows are drawn out. */
const FLATTEST = 0.42
/** How round the billows are, and how much of that and of the small ones is left from far out. */
const [ROUND, CALM] = [1.8, 0.45]
/** So much of the billows are small ones. */
const FINE = 0.38

export class Mist {
  private readonly unseen = new Unseen()
  private readonly map: DataTexture
  private readonly hd: Hd
  private readonly air: Air
  private readonly level: HdLevel
  private readonly billow: (place: Node<'vec3'>) => Node<'float'>
  /** How far it has drifted, in cells, and rolled. */
  private readonly drift = uniform(new Vector2())
  /** Its colour in the light of the hour, for things that come out of it. */
  private readonly tone = uniform(new Color()) as unknown as Node<'vec3'> & { value: Color }
  private turn = -1
  /** 1 in the normal view, CALM from far out. */
  private readonly near = uniform(1)
  private readonly hue = uniform(new Color()) as unknown as Node<'vec3'> & { value: Color }

  constructor(hd: Hd, air: Air, level: HdLevel, billow: Mist['billow']) {
    this.hd = hd
    this.air = air
    this.level = level
    this.billow = billow
    this.map = new DataTexture(this.unseen.bytes as Uint8Array<ArrayBuffer>, MAP, MAP, RGFormat)
    this.map.wrapS = this.map.wrapT = RepeatWrapping
    this.map.magFilter = this.map.minFilter = LinearFilter
  }

  dispose(): void {
    this.map.dispose()
  }

  /** Another mission begins. */
  mission(): void {
    this.unseen.clear()
    this.turn = -1
  }

  /** A new picture. `seconds`: of the game, `out`: 1 where the whole world is seen. */
  look({ engine, state }: Game, seconds: number, dt: number, out: number): void {
    this.near.value = 1 - (1 - CALM) * out
    if (state.turn !== this.turn) this.unseen.turn(engine.bytes, state.cells)
    this.turn = state.turn
    if (this.unseen.look(dt)) this.map.needsUpdate = true
    // Around the map a whole number of times, so nothing jumps
    this.drift.value.set((seconds * DRIFTS) % MAP, (seconds * ROLLS) % 1)
    const { haze, light, above, toSun, night } = this.air
    const { r, g, b } = haze.value
    const most = Math.max(r, g, b, 0.001)
    this.hue.value
      .setRGB(1, 1, 1)
      .lerp(new Color(r / most, g / most, b / most), HUED * (1 - night.value))
      .multiplyScalar(BRIGHT)
    this.tone.value
      .copy(light.value)
      .multiplyScalar(Math.max(toSun.value.y, 0))
      .add(above.value)
      .multiply(this.hue.value)
  }

  private read(cells: Node<'vec2'>): Node<'vec2'> {
    return texture(this.map, cells.div(MAP)).level(float(0)).rg
  }

  /** How deep a place lies in the mist, see `Unseen`. */
  private depth(cells: Node<'vec2'>): Node<'float'> {
    return this.read(cells)
      .x.mul(2 * DEEP)
      .sub(DEEP)
  }

  /** 1 where all is open, down to 0 in the mist: for what is mirrored, and grass. */
  open(cells: Node<'vec2'>): Node<'float'> {
    return smoothstep(-0.6, 0.4, this.depth(cells)).oneMinus()
  }

  /** The same for the grass of a cell. */
  openAt(cell: number): number {
    return Math.min(Math.max(-this.unseen.depth[cell]!, 0), 1)
  }

  /** What the engine has just shown comes out of the mist. */
  out(colour: Node<'vec3'>, cells: Node<'vec2'>): Node<'vec3'> {
    return mix(colour, this.tone, this.read(cells).y)
  }

  /**
   * How high the mist billows at a place, 0 to 1: two layers that move against each other. `height`: of the land, or
   * they would be drawn out on steep ground.
   */
  private billows(cells: Node<'vec2'>, height: Node<'float'>): Node<'float'> {
    const { x: way, y: rolls } = this.drift
    const up = height.div(256)
    const large = cells.add(vec2(way, way.mul(0.5))).div(LARGE)
    const small = cells.sub(vec2(way.mul(0.5), way)).div(SMALL)
    return mix(
      this.billow(vec3(large.x, rolls.add(up.div(LARGE)), large.y)),
      this.billow(vec3(small.y, rolls.mul(2).add(up.div(SMALL)), small.x)),
      this.near.mul(FINE)
    ).oneMinus()
  }

  /** How closed it is at a place that lies so deep in it, 0 to 1. `billow`: how high it is there. */
  private closed(depth: Node<'float'>, billow: Node<'float'>): Node<'float'> {
    return smoothstep(BEGINS, WHOLE, depth.sub(billow.oneMinus().mul(WANDERS)))
  }

  /** The sheet over the land. `point`: its flat place, `cells`: on the map, `distance`: from the eye. */
  material(point: Node<'vec3'>, cells: Node<'vec2'>, distance: Node<'float'>): NodeMaterial {
    const { hd } = this
    const { steps, sides } = LEVELS[this.level]
    const seen = Fn(() => {
      const at = point.toVar()
      const place = cells.toVar()
      const here = this.depth(place).toVar()
      // Nothing that has been seen is covered by more than a wisp
      const most = mix(WISP, 1 - THROUGH, smoothstep(CLEAR, 1.2, here)).toVar()
      const out = vec4(0).toVar()
      If(here.greaterThan(BEGINS), () => {
        if (!steps) {
          out.assign(vec4(0, 0, 0, smoothstep(-0.5, 1, here).mul(DARK)))
          return
        }
        const look = hd.toward(at).normalize().toVar()
        /** Cells toward the eye for the height of the whole mist. */
        const lean = look.xz
          .div(look.y.negate().max(FLATTEST))
          .mul(-HIGH / 256)
          .toVar()
        const thick = float(0).toVar()
        const high = float(0).toVar()
        for (let i = 0; i < steps; i++) {
          const up = steps > 1 ? 1 - (i + 0.5) / steps : 0.4
          // Nothing is seen below what is closed
          If(thick.lessThan(0.97), () => {
            const there = place.add(lean.mul(up)).toVar()
            const billow = this.billows(there, at.y).toVar()
            const whole = this.closed(this.depth(there), billow)
            // The billows end at their own heights, softly
            const inside =
              steps > 1 ? smoothstep(-0.1, 0.32, billow.mul(whole).add(0.12).sub(up)) : whole
            const more = inside.mul(whole).mul(thick.oneMinus()).toVar()
            thick.addAssign(more)
            high.addAssign(more.mul(steps > 1 ? up : billow))
          })
        }
        // Below them all is closed
        const billow = this.billows(place, at.y).toVar()
        const rest = this.closed(here, billow).mul(thick.oneMinus()).toVar()
        const top = high.div(thick.add(rest).max(0.001)).toVar()
        thick.addAssign(rest)
        const normal = vec3(0, 1, 0).toVar()
        if (sides) {
          const middle = place.add(lean.mul(top)).toVar()
          const own = this.billows(middle, at.y).toVar()
          const beside = (x: number, y: number) =>
            own.sub(this.billows(middle.add(vec2(x, y)), at.y)).mul(this.near.mul(ROUND))
          normal.assign(vec3(beside(0.3, 0), 1, beside(0, 0.3)).normalize())
        }
        const light = hd.light(at.add(vec3(0, top.mul(HIGH), 0)), normal)
        const deep = mix(1, smoothstep(0, 0.62, top), this.near.mul(1 - HOLLOW))
        const own = light.mul(this.hue).mul(deep).toVar()
        const colour = mix(own, vec3(dot(own, vec3(0.3, 0.6, 0.1))), GREY)
        const share = thick.mul(most).toVar()
        out.assign(vec4(hd.hazed(colour, distance).mul(share), share))
      })
      // Over open land there is nothing to blend
      out.a.lessThanEqual(0).discard()
      return out
    })().toVar()
    const material = new NodeMaterial()
    // The distance is that of the land. It does not shine
    material.fragmentNode = both(seen, vec4(distance, 0, 0, 1).mul(max(seen.a, 0)))
    Object.assign(material, {
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
    return material
  }
}
