/**
 * The smoke of buildings: a plume on one card in place of each of the original's pictures. It is a row of
 * round puffs that rise, grow, lean in the wind and fall apart, each with a side in the light, in whole
 * texels as large as those of people and a few shades. The game says where it is, how large and how old.
 */
import {
  dot,
  float,
  floor,
  If,
  Loop,
  mix,
  mod,
  select,
  sin,
  texture,
  int,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  Color,
  DataTexture,
  LinearFilter,
  type Node,
  RedFormat,
  RepeatWrapping,
} from 'three/webgpu'
import {
  EARTH,
  EARTH_CARD,
  EARTHS,
  MOUND,
  HEAVY,
  HEAVY_CARD,
  LIGHT_CARD,
  PUFF,
  STEADY,
} from './plumes.ts'
import type { Wind } from './wind.ts'

/** Texels along each side of the picture of chance, and dots in its coarsest layer. */
const [SIDE, DOTS] = [64, 8]
/** Puffs of a plume. */
const PUFFS = 9
/** Colours of smoke that somebody shows: blue, red, yellow and green. */
const TRIBES = (
  [
    [0.36, 0.52, 0.95],
    [0.88, 0.36, 0.28],
    [0.93, 0.8, 0.3],
    [0.4, 0.78, 0.34],
  ] as const
).map(colour => new Color().setRGB(colour[0], colour[1], colour[2]))
/** Shades, and steps of its opacity. */
const [SHADES, STEPS] = [5, 5]

export class Smoke {
  private readonly chance = chancePicture()
  private readonly wind: Wind
  /** On the screen: where the sun is, right and up. */
  private readonly toSun: Node<'vec2'>

  /** The colours of the ground that heaps are of. */
  readonly earths = Array.from({ length: EARTHS }, () => new Color())
  private readonly earth = uniformArray(this.earths, 'color')
  private readonly tribes = uniformArray(TRIBES, 'color')

  constructor(wind: Wind, toSun: Node<'vec2'>) {
    this.wind = wind
    this.toSun = toSun
  }

  dispose(): void {
    this.chance.dispose()
  }

  /** A heap of earth, uneven, with a side in the light. Its lower edge runs out on the ground. `at`: as in `seen`. */
  private heap(
    at: Node<'vec2'>,
    wide: Node<'float'>,
    code: Node<'float'>,
    earth: Node<'float'>
  ): Node<'vec4'> {
    const luck = code.div(16).floor().toVar()
    const high = code.sub(luck.mul(16)).toVar()
    const x = floor(at.x).add(0.5).sub(wide.div(2)).toVar()
    const y = high.sub(floor(at.y)).sub(0.5).toVar()
    const foot = high.mul(0.32).toVar()
    const up = y.sub(foot)
    const isUpper = up.greaterThan(0)
    const across = x.div(wide.div(2)).toVar()
    const along = up.div(select(isUpper, high.sub(foot), foot)).toVar()
    const place = vec2(x, y).add(vec2(luck.mul(7.3), luck.mul(3.1)))
    const chance = (times: number) =>
      texture(this.chance, place.mul(times).div(SIDE)).level(float(0)).x.sub(0.5)
    const [broad, fine] = [chance(1.3).toVar(), chance(3.7).toVar()]
    const far = across.mul(across).add(along.mul(along)).add(broad.mul(1.1)).toVar()
    const front = far.oneMinus().max(0).sqrt()
    const lit = dot(vec2(across, along), this.toSun)
      .mul(0.3)
      .add(front.mul(0.25))
      .add(fine.mul(0.9))
    const shade = lit
      .add(0.45)
      .clamp(0, 1)
      .mul(SHADES)
      .floor()
      .div(SHADES - 1)
    // Below it is thin, so that nobody sees where it ends
    const thin = far.oneMinus().mul(2.4).add(fine).clamp(0, 1).mul(STEPS).ceil().div(STEPS)
    const opacity = select(isUpper, far.lessThan(1).select(1, 0), thin)
    const own = vec3(this.earth.element(int(earth.add(0.5))) as unknown as Node<'vec3'>)
    return vec4(own.mul(mix(0.5, 1.2, shade)), 1).mul(opacity)
  }

  /**
   * Colour multiplied by opacity, before any light falls on it. `at`: texels of the card from its left top.
   * `gust`: 0 to 1, where it stands.
   */
  seen(at: Node<'vec2'>, code: Node<'float'>, gust: Node<'float'>): Node<'vec4'> {
    const { wind, toSun } = this
    const kind = floor(code.add(0.5).div(65536)).toVar()
    const age = floor(mod(code.add(0.5), 65536).div(256))
      .div(255)
      .toVar()
    const luck = floor(mod(code.add(0.5), 256)).toVar()
    const isEarth = kind.equal(EARTH).toVar()
    const isHeap = kind.greaterThanEqual(MOUND).toVar()
    const isHeavy = kind.equal(HEAVY).toVar()
    const isPuff = kind.equal(PUFF).or(isEarth).toVar()
    const tribe = select(kind.equal(STEADY), age.mul(255).round(), 0).toVar()
    const isShown = tribe.greaterThan(0.5).toVar()
    const size = select(
      isEarth,
      vec2(...EARTH_CARD),
      select(isHeavy, vec2(...HEAVY_CARD), vec2(...LIGHT_CARD))
    ).toVar()
    /** From the middle and from the foot. */
    const x = floor(at.x).add(0.5).sub(size.x.div(2)).toVar()
    const y = size.y.sub(floor(at.y)).sub(0.5).toVar()
    const time = wind.seconds
      .mul(select(isHeavy, 0.16, 0.13))
      .add(luck.div(16))
      .toVar()
    const lean = size.x
      .mul(select(isEarth, 0.1, 0.36))
      .mul(gust.mul(0.8).add(0.2))
      .mul(wind.aside)
      .toVar()

    const shown = vec4(0).toVar()
    If(
      isHeap,
      () => void shown.assign(this.heap(at, age.mul(255).round(), luck, kind.sub(MOUND).max(0)))
    ).Else(() => {
      /** Of the puff that is before the others: how near, its normal, how high it is and its chance. */
      const near = float(-1).toVar()
      const normal = vec2(0).toVar()
      const high = float(0).toVar()
      const thick = float(1).toVar()
      const rough = float(0.5).toVar()
      Loop(PUFFS, ({ i }: { i: Node<'int'> }) => {
        const step = float(i).div(PUFFS).toVar()
        const all = time.add(step).toVar()
        const together = age.mul(0.85).add(step.sub(0.5).mul(0.34)).clamp(0.01, 1)
        const part = select(isPuff, together, all.fract()).toVar()
        const turn = select(isPuff, 0, floor(all).mod(64))
        const name = float(i).mul(7).add(turn.mul(13)).add(luck)
        const own = sin(name.mul(127.1).add(3.7)).mul(43.758).fract().toVar()
        const grown = part.pow(0.6)
        const wide = select(isHeavy.or(isEarth), mix(6, 15, grown), mix(3.2, 9, grown))
          .mul(own.mul(0.4).add(0.8))
          .toVar()
        const aside = own
          .sub(0.5)
          .mul(select(isEarth, 20, wide.mul(0.9)))
          .add(part.pow(1.4).mul(lean))
        const above = part.mul(size.y.sub(wide.mul(1.2)).sub(4)).add(select(isHeavy, 5, 3))
        const from = vec2(x.sub(aside), y.sub(above)).div(wide).toVar()
        const place = vec2(x, y)
          .mul(1.1)
          .add(vec2(own.mul(64), own.mul(31).sub(part.mul(20))))
        const chance = texture(this.chance, place.div(SIDE)).level(float(0)).x.toVar()
        const edge = dot(from, from)
          .add(
            chance
              .sub(0.5)
              .mul(part.add(1))
              .mul(select(isPuff, 1.7, 0.9))
          )
          .add(part.smoothstep(0.55, 1).mul(0.9))
          .toVar()
        const front = edge.oneMinus().max(0).sqrt().mul(wide).add(own.mul(3)).toVar()
        If(edge.lessThan(1).and(front.greaterThan(near)), () => {
          near.assign(front)
          normal.assign(from)
          high.assign(part)
          thick.assign(edge.oneMinus())
          rough.assign(chance)
        })
      })

      const lit = dot(normal, toSun)
        .mul(0.42)
        .add(high.mul(0.12))
        .add(rough.oneMinus().sub(0.5).mul(0.5))
        .add(0.5)
      const shade = floor(lit.clamp(0, 0.99).mul(SHADES)).div(SHADES - 1)
      const smoke = mix(
        select(isHeavy, vec3(0.12, 0.11, 0.11), vec3(0.46, 0.45, 0.46)),
        select(isHeavy, vec3(0.52, 0.48, 0.44), vec3(0.82, 0.8, 0.78)),
        shade
      )
      const own = vec3(this.tribes.element(int(tribe.sub(0.5).max(0))) as unknown as Node<'vec3'>)
      const plain = select(isEarth, mix(vec3(0.27, 0.2, 0.14), vec3(0.6, 0.5, 0.37), shade), smoke)
      const colour = select(isShown, own.mul(mix(0.55, 1.25, shade)), plain)
      const dense = select(thick.lessThan(0.14), 0.45, select(thick.lessThan(0.3), 0.8, 1))
        .mul(select(isHeavy.or(isShown), 0.95, select(isPuff, 0.5, 0.6)))
        .mul(high.smoothstep(0.45, 1).mul(0.6).oneMinus())
      const opacity = dense.mul(STEPS).ceil().div(STEPS).mul(y.add(2).div(6).min(1))
      shown.assign(vec4(colour, 1).mul(select(near.lessThan(0), 0, opacity)))
    })
    return shown
  }
}

const soft = (part: number) => part * part * (3 - 2 * part)

/** Soft chance, 0 to 1, that goes on at its edges, in layers that are each twice as fine and half as strong. */
export function chancePicture(side = SIDE, layers = 3): DataTexture {
  const sum = new Float32Array(side * side)
  let seed = 7
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const [layer, share] of Array.from({ length: layers }, (_, i) => 0.5 ** i).entries()) {
    const dots = DOTS << layer
    const values = Float32Array.from({ length: dots * dots }, next)
    for (let i = 0; i < side * side; i++) {
      const [x, y] = [((i % side) * dots) / side, (Math.floor(i / side) * dots) / side]
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const at = (column: number, row: number) => values[(row % dots) * dots + (column % dots)]!
      const [u, v] = [soft(x - left), soft(y - top)]
      const upper = at(left, top) * (1 - u) + at(left + 1, top) * u
      const lower = at(left, top + 1) * (1 - u) + at(left + 1, top + 1) * u
      sum[i]! += share * (upper * (1 - v) + lower * v)
    }
  }
  const [least, most] = [Math.min(...sum), Math.max(...sum)]
  const made = new DataTexture(
    Uint8Array.from(sum, value => ((value - least) / (most - least)) * 255),
    side,
    side,
    RedFormat
  )
  made.wrapS = made.wrapT = RepeatWrapping
  made.magFilter = made.minFilter = LinearFilter
  made.needsUpdate = true
  return made
}
