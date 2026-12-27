/** What the weather leaves on the ground: rain makes it dark, with small puddles, and fresh snow lies on it. */
import { dot, If, mix, smoothstep, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Air } from './moods.ts'
import type { Weather } from './weather.ts'

/** So dark soaked earth is, and so much stronger its hue. */
const [DARK, STRONG] = [0.62, 0.35]
/** Water stands where the relief is so low, and only on ground that is so level. */
const [HOLLOW, LEVEL] = [
  [0.022, 0.045],
  [0.92, 0.975],
] as const
/** So much of the sky lies in puddles, from above and more at a flat angle, and wet ground shows of it. */
const [ABOVE, MIRRORS, SHEEN] = [0.2, 0.8, 0.3]
/** Fresh snow, and how steep a place may be that it stays on. */
const WHITE = vec3(0.82, 0.87, 0.95)
const [STEEP, UNEVEN] = [2.4, 7]

/** A place of the ground in its light. `seen` is what changes. */
export interface Place {
  seen: Node<'vec3'>
  light: Node<'vec3'>
  normal: Node<'vec3'>
  /** How high its relief is there, less than 0 in hollows. */
  tone: Node<'float'>
  /** 1 where rain and snow stay: not in water and not on lava. */
  bare: Node<'float'>
  /** How much grows there, 0 to 1. */
  plants: Node<'float'>
  /** 1 where there is snow already. */
  white: Node<'float'>
  /** To the eye, and the middle between that and the way to the sun. */
  toEye: Node<'vec3'>
  half: Node<'vec3'>
  /** How much of the light is the sun, 0 to 1. */
  sunny: Node<'float'>
}

export function weathered({ wet, fresh }: Weather, air: Air, place: Place): void {
  const { seen, light, normal, tone, bare, plants, white, toEye, half, sunny } = place
  If(wet.greaterThan(0.005), () => {
    const soaked = wet.mul(bare).mul(white.oneMinus()).toVar()
    const level = smoothstep(LEVEL[0], LEVEL[1], normal.y)
    const low = tone.negate().add(wet.mul(0.02))
    const pool = smoothstep(HOLLOW[0], HOLLOW[1], low)
      .mul(level)
      .mul(soaked)
      .mul(plants.mul(2).oneMinus().max(0))
      .toVar()
    const grey = dot(seen, vec3(0.3, 0.6, 0.1))
    const deep = mix(vec3(grey), seen, 1 + STRONG)
      .max(0)
      .mul(mix(DARK, DARK * 0.75, pool))
    const flat = toEye.y.oneMinus().pow(2)
    const sheen = air.low.mul(flat.mul(SHEEN).add(0.02))
    const gleam = dot(normal, half).max(0).pow(60).mul(sunny).mul(0.25)
    const damp = deep.add(sheen).add(air.light.mul(gleam))
    const sky = mix(air.low, air.middle, 0.4)
    const share = flat.mul(MIRRORS).add(ABOVE).mul(pool)
    seen.assign(mix(seen, mix(damp, sky, share), soaked))
  })
  If(fresh.greaterThan(0.005), () => {
    const rests = fresh
      .mul(1.6)
      .sub(normal.y.oneMinus().mul(STEEP))
      .add(tone.mul(UNEVEN))
      .smoothstep(0.35, 0.75)
      .mul(bare)
      .mul(white.oneMinus())
    seen.assign(mix(seen, light.mul(WHITE), rests.mul(0.92)))
  })
}

/** The same on models. `up`: how much a square of them looks up, `high`: 1, or less in its joints. */
export function weatheredRoof(
  { wet, fresh }: Weather,
  air: Air,
  seen: Node<'vec3'>,
  light: Node<'vec3'>,
  up: Node<'float'>,
  high: Node<'float'>,
  free: Node<'float'>
): void {
  If(wet.greaterThan(0.005), () => {
    const deep = seen.mul(mix(0.8, 0.66, up.max(0)))
    const sheen = air.low.mul(up.max(0).mul(high).mul(0.07))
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
    seen.assign(mix(seen, light.mul(WHITE), rests.mul(0.9)))
  })
}
