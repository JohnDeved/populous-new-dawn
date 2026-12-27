import type { Game } from '../../game/game.ts'
import type { Item } from './items.ts'

/** The game's sine table: 2048 steps around, 65536 for 1. The cosine starts a quarter later. */
export const sine = ({ rules, globals }: Game, angle: number) =>
  rules.data.getInt32(globals.sine_table + 4 * (angle & 2047), true)
export const cosine = ({ rules, globals }: Game, angle: number) =>
  rules.data.getInt32(globals.cosine_table + 4 * (angle & 2047), true)

/** Heading of a way on the screen: 2048 for all around, 0 is up. Cut like calc_angle (00586074). */
export function angleOf(x: number, y: number): number {
  const [across, down] = [Math.abs(x), Math.abs(y)]
  if (!across && !down) return 0
  const slope = Math.floor((256 * Math.min(across, down)) / Math.max(across, down)) / 256
  const small = Math.trunc((Math.atan(slope) * 1024) / Math.PI)
  const quarter = across < down ? small : 512 - small
  const half = y < 0 ? quarter : 1024 - quarter
  return x < 0 ? (2048 - half) & 2047 : half
}

/** A point on a circle around 0, 0, as the original rounds it. */
export function onCircle(game: Game, radius: number, angle: number): [x: number, y: number] {
  return [(cosine(game, angle) * radius) >> 16, (sine(game, angle) * radius) >> 16]
}

/** A line in one colour: a long box whose corners lie on whole units (00516500). */
export function line(
  game: Game,
  [x1, y1]: [number, number],
  [x2, y2]: [number, number],
  colour: string,
  { width = 1, opacity = 1 } = {}
): Item {
  const angle = angleOf(x2 - x1, y2 - y1) - 512
  const across = -sine(game, angle) * (width / 131072)
  const down = cosine(game, angle) * (width / 131072)
  const points = [
    [Math.ceil(x1 + across), Math.ceil(y1 + down)],
    [Math.ceil(x2 + across), Math.ceil(y2 + down)],
    [Math.ceil(x2 - across), Math.ceil(y2 - down)],
    [Math.ceil(x1 - across), Math.ceil(y1 - down)],
  ]
  const [left, right] = [Math.min(...points.map(p => p[0]!)), Math.max(...points.map(p => p[0]!))]
  const [top, bottom] = [Math.min(...points.map(p => p[1]!)), Math.max(...points.map(p => p[1]!))]
  const straight = points.every(
    ([x, y]) => (x === left || x === right) && (y === top || y === bottom)
  )
  if (!straight) return { kind: 'triangles', points, colour, opacity }
  return {
    kind: 'area',
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    colour,
    opacity,
  }
}
