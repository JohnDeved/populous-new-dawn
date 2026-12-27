/**
 * What is painted dark lies deeper: joints between straws, planks and stones. Each square of the
 * picture has one depth. The way of the eye goes from square to square until it meets one, so high squares
 * hide what is behind them, show their sides and throw a shadow into the joints. Only close up.
 */
import {
  Break,
  dot,
  float,
  floor,
  Fn,
  If,
  Loop,
  max,
  min,
  mix,
  select,
  sign,
  vec2,
  vec4,
} from 'three/tsl'
import type { Node } from 'three/webgpu'

/** It begins where a square is so many pixels of the screen wide, softly, and is full at the second. */
const [FROM, FULL] = [1.5, 5]
/** At a flat angle the eye goes at most so many squares aside for one down. */
const FLATTEST = 2.5
/** Squares that the eye passes at most, and a light. */
const [STEPS, SHADES] = [16, 4]
/** Less than this, in squares, makes no shade. */
const LOW = 0.4
/** Light that is left on the side of a square, and in the shadow of another one. */
const [SIDES, SHADED] = [0.55, 0.4]

/** The face that is seen. */
export interface Surface {
  /** Along the surface, to the right and down on the tile: 1 is one square. */
  right: Node<'vec3'>
  down: Node<'vec3'>
  /** Out of the surface, toward the eye. */
  out: Node<'vec3'>
}

/**
 * Where the eye meets the picture: a place in squares, then how much of the sun comes there, and how much
 * light of all kinds. `depthOf` a square: 0 is the flat face. `place`: where the eye meets that. `much`: 0 for
 * a flat face, 1 for all of it, see `closeUp`.
 */
export function sunk(
  depthOf: (square: Node<'vec2'>) => Node<'float'>,
  place: Node<'vec2'>,
  much: Node<'float'>,
  surface: Surface,
  look: Node<'vec3'>,
  toSun: Node<'vec3'>
): Node<'vec4'> {
  return Fn(() => {
    const found = vec4(place, 1, 1).toVar()
    If(much.greaterThan(0.01), () => {
      const deepAt = (square: Node<'vec2'>) => depthOf(square).mul(much)
      const way = wayOf(surface, look).toVar()
      const step = sign(way).toVar()
      const slow = vec2(1).div(way.abs().max(0.0001)).toVar()
      const square = floor(place).toVar()
      const inside = place.fract().toVar()
      const next = mix(inside, inside.oneMinus(), step.mul(0.5).add(0.5)).mul(slow).toVar()
      const deep = float(0).toVar()
      const isSide = float(0).toVar()
      Loop(STEPS, () => {
        const ground = deepAt(square).toVar()
        const end = min(next.x, next.y).toVar()
        If(ground.lessThanEqual(end), () => {
          isSide.assign(select(deep.greaterThan(ground.add(0.05)), 1, 0))
          deep.assign(max(deep, ground))
          Break()
        })
        deep.assign(end)
        const first = next.x.lessThan(next.y)
        const by = select(first, vec2(1, 0), vec2(0, 1)).toVar()
        square.addAssign(step.mul(by))
        next.addAssign(slow.mul(by))
      })
      const at = place.add(way.mul(deep)).clamp(square.add(0.01), square.add(0.99)).toVar()
      found.xy.assign(select(isSide.greaterThan(0.5), square.add(0.5), at))
      found.w.assign(
        isSide
          .mul(1 - SIDES)
          .mul(much)
          .oneMinus()
      )
      found.z.assign(passes(deepAt, at, deep, surface, toSun))
    })
    return found
  })()
}

/** How much of a light comes to a place that is so `deep`, on its way `to` there past other squares. */
export function passes(
  depthOf: (square: Node<'vec2'>) => Node<'float'>,
  place: Node<'vec2'>,
  deep: Node<'float'>,
  surface: Surface,
  to: Node<'vec3'>
): Node<'float'> {
  return Fn(() => {
    const light = float(1).toVar()
    If(deep.greaterThan(LOW).and(dot(surface.out, to).greaterThan(0)), () => {
      const up = wayOf(surface, to).mul(deep).toVar()
      Loop(SHADES, ({ i }: { i: Node<'int'> }) => {
        const part = float(i).add(0.5).div(SHADES).toVar()
        const over = depthOf(floor(place.add(up.mul(part))))
        If(over.add(LOW).lessThan(deep.mul(part.oneMinus())), () => {
          light.assign(SHADED)
          Break()
        })
      })
    })
    return light
  })()
}

/** Squares to the right and down for one into the surface, or out of it. */
function wayOf({ right, down, out }: Surface, to: Node<'vec3'>): Node<'vec2'> {
  const aside = vec2(dot(right, to), dot(down, to)).div(dot(out, to).abs().max(0.05)).toVar()
  return aside.mul(min(float(FLATTEST).div(aside.length().max(0.001)), 1))
}

/** How much of the depth is there, if a square is so many pixels of the screen `wide`. */
export const closeUp = (wide: Node<'float'>): Node<'float'> => wide.smoothstep(FROM, FULL)
