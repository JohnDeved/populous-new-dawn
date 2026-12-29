/**
 * What the weather leaves on the ground: rain makes it dark, with small puddles, fresh snow lies on it, and in a sandstorm
 * sand streams over it.
 */
import { dot, float, If, mix, sin, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { MAP } from '../ground.ts'
import type { Air } from './moods.ts'
import type { Weather } from './weather.ts'

/** So dark soaked earth is, and so much stronger its hue. */
const [DARK, STRONG] = [0.6, 0.45]
/** How bright the wide soft sheen of the sun on it is, and the one even tone of the sky at a flat angle. */
const [SHEEN, SKY] = [0.06, 0.035]
/** Water stands only on ground that is so level, and there where the waves below are higher than this. */
const [LEVEL, SELDOM] = [[0.94, 0.98], 0.5] as const
/** From that height down a rim around it gets darker. It is some texels wide. */
const RIM = 0.1
/** So dark puddles are beside the wet ground. */
const DEEP = 0.6
/** Waves over the map that say where puddles are: how many of them to the right and down. */
const HOLLOWS = [
  [17, 5],
  [-43, 67],
  [61, 37],
  [101, -59],
  [83, 97],
] as const
/** Fresh snow, and how steep a place may be that it stays on. */
export const WHITE = vec3(0.82, 0.87, 0.95)
const [STEEP, UNEVEN] = [2.6, 5]

/** Sand as light, how much of it a stream has and how much lies everywhere, and how far streams wind, in cells. */
const SAND = vec3(0.66, 0.4, 0.17)
const [STREAM, COAT, WINDS] = [0.62, 0.26, 1.4]
/** Threads of it are as wide as their noise is nearer to 0 than this. */
const THIN = 0.13
/** It lies where the land looks up so much, and none runs down a wall. */
const FLAT = [0.72, 0.93] as const

/** A place of the ground in its light. `seen` is what changes. */
export interface Place {
  seen: Node<'vec3'>
  light: Node<'vec3'>
  normal: Node<'vec3'>
  /** How much the land itself looks up there. */
  up: Node<'float'>
  /** How high its relief is there, less than 0 in hollows. */
  tone: Node<'float'>
  /** 1 where rain and snow stay: not in water and not on lava. */
  bare: Node<'float'>
  /** The middle of its texel, in cells. */
  place: Node<'vec2'>
  /** How much grows there, 0 to 1. */
  plants: Node<'float'>
  /** 1 where there is snow already. */
  white: Node<'float'>
  /** To the eye, and the middle between that and the way to the sun. */
  toEye: Node<'vec3'>
  half: Node<'vec3'>
  /** How much of the light is the sun, 0 to 1. */
  sunny: Node<'float'>
  /** 0 where a pixel covers so many texels that nothing is seen of them, up to 1. */
  fine: Node<'float'>
  /** The soft noise of patches.ts at a place, in cells, -0.5 to 0.5. It repeats after 8 cells. */
  noise: (place: Node<'vec2'>) => Node<'float'>
}

export function weathered(weather: Weather, air: Air, at: Place): void {
  const { wet, fresh, streams } = weather
  const { seen, light, normal, tone, bare, plants, white, toEye, half, sunny } = at
  If(wet.greaterThan(0.005), () => {
    const soaked = wet.mul(bare).mul(white.oneMinus()).toVar()
    const [rim, pool] = [float(0).toVar(), float(0).toVar()]
    const holds = smoothstep(LEVEL[0], LEVEL[1], at.up).mul(plants.mul(2).oneMinus().max(0)).toVar()
    If(holds.greaterThan(0), () => {
      const turn = at.place.mul((2 * Math.PI) / MAP).toVar()
      const low = HOLLOWS.map(([x, y], i) => sin(dot(turn, vec2(x, y)).add(i)))
        .reduce((one, two) => one.add(two))
        .div(HOLLOWS.length)
        .sub(wet.oneMinus().mul(0.5))
        .toVar()
      rim.assign(smoothstep(SELDOM - RIM, SELDOM, low).mul(holds))
      pool.assign(smoothstep(SELDOM, SELDOM + 0.02, low).mul(holds))
    })
    // Darker and richer. No picture of the sky lies in it, only its mean light
    const grey = dot(seen, vec3(0.3, 0.6, 0.1))
    const deep = mix(vec3(grey), seen, 1 + STRONG)
      .max(0)
      // Nights are dark enough
      .mul(mix(DARK, 0.9, air.night))
      .mul(mix(1, 0.86, rim))
      .mul(mix(1, DEEP, pool))
    const flat = toEye.y.oneMinus().pow(2)
    const sky = air.above.mul(flat.mul(SKY).mul(pool.mul(2).add(1)))
    const sheen = air.light.mul(dot(normal, half).max(0).pow(9).mul(sunny).mul(SHEEN))
    seen.assign(mix(seen, deep.add(sky).add(sheen), soaked))
  })
  If(fresh.greaterThan(0.005), () => {
    const rests = fresh
      .mul(1.6)
      .sub(mix(at.up, normal.y, 0.25).oneMinus().mul(STEEP))
      .add(tone.mul(UNEVEN))
      .smoothstep(0.2, 0.9)
      .mul(bare)
      .mul(white.oneMinus())
    seen.assign(mix(seen, light.mul(WHITE), rests.mul(0.92)))
  })
  If(streams.x.greaterThan(0.005), () => {
    seen.assign(
      mix(
        seen,
        light.mul(SAND),
        streaming(at.place, streams, at.noise, at.fine)
          .mul(bare)
          .mul(
            at.up
              .smoothstep(...FLAT)
              .mul(0.85)
              .add(0.15)
          )
      )
    )
  })
}

/**
 * Sand that the wind drives low over the ground, in long thin threads, 0 to 1. `streams`: how strong, and how far it has
 * come in cells. The noise repeats
 * after 8 cells, and each number here makes it do that a whole number of times around the map. `fine`: 0 where a pixel covers
 * so many texels that single grains would flicker.
 */
function streaming(
  place: Node<'vec2'>,
  streams: Node<'vec2'>,
  noise: Place['noise'],
  fine: Node<'float'>
): Node<'float'> {
  const along = dot(place, vec2(3 / 16, 2 / 16)).toVar()
  const across = dot(place, vec2(-10 / 16, 18 / 16)).toVar()
  const { x: strong, y: far } = streams
  // Sheets of it come with the gusts, and threads in them that wind, part and meet: where a soft noise is just 0
  const sheet = noise(vec2(along.mul(2).sub(far.mul(2)), across.div(2))).toVar()
  const winds = across.add(noise(vec2(along.sub(far), across.div(2))).mul(WINDS)).toVar()
  const thread = (long: number, wide: number, fast: number) =>
    noise(vec2(along.mul(long).sub(far.mul(fast)), winds.mul(wide)))
      .abs()
      .smoothstep(0, THIN)
      .oneMinus()
  const threads = thread(2, 2, 5)
    .mul(0.6)
    .add(thread(5, 5, 7).mul(0.5))
  // Each texel has more or less of it: they are grains
  const grain = mix(0.75, noise(place.mul(29)).add(0.75), fine)
  return threads
    .mul(sheet.smoothstep(-0.3, 0.35))
    .mul(grain)
    .mul(STREAM)
    .add(sheet.add(0.5).mul(COAT))
    .mul(strong)
}

/** The mean of it, without puddles and sheen, for what has to look like ground far away. `up`: how level it is. */
export function weatheredMean(
  { wet, fresh }: Weather,
  air: Air,
  seen: Node<'vec3'>,
  light: Node<'vec3'>,
  up: Node<'float'>
): Node<'vec3'> {
  const soaked = seen.mul(mix(1, mix(DARK, 0.9, air.night), wet))
  const rests = fresh.mul(1.6).sub(up.oneMinus().mul(STEEP)).smoothstep(0.2, 0.9)
  return mix(soaked, light.mul(WHITE), rests.mul(0.92))
}

/**
 * The same on models. `up`: how much a square of them looks up, `high`: 1, or less in its joints.
 * `fire`: light of lamps, where no snow stays.
 */
export function weatheredRoof(
  { wet, fresh }: Weather,
  air: Air,
  seen: Node<'vec3'>,
  light: Node<'vec3'>,
  up: Node<'float'>,
  high: Node<'float'>,
  free: Node<'float'>,
  fire: Node<'vec3'>
): void {
  If(wet.greaterThan(0.005), () => {
    const deep = seen.mul(mix(0.8, 0.66, up.max(0)))
    const sheen = air.low.mul(up.max(0).mul(high).mul(0.025))
    seen.assign(mix(seen, deep.add(sheen), wet))
  })
  If(fresh.greaterThan(0.005), () => {
    // Joints and what lies under eaves stay free
    const rests = fresh
      .mul(1.3)
      .add(high.sub(1).mul(0.9))
      .smoothstep(0.2, 0.7)
      .mul(up.smoothstep(0.35, 0.65))
      .mul(free.smoothstep(0.25, 0.6))
      .mul(fire.r.smoothstep(0.3, 0.9).oneMinus())
    seen.assign(mix(seen, light.mul(WHITE), rests.mul(0.9)))
  })
}
