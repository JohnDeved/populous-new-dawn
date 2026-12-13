import { movePosition, random, short } from './native-math.ts'
import type { NativePoint } from './world-types.ts'

export type VolcanoFlight = NativePoint & {
  model: 7 | 8
  dx: number
  dy: number
  dh: number
  landed: boolean
}

// 004bc500. Each child consumes three game draws, even within a single burst.
export function launchVolcanoChild(
  game: { randomState: number },
  position: NativePoint,
  large: boolean
): VolcanoFlight {
  const speed = 96 + (random(game) & 127)
  const velocity = { x: 0, y: 0 }
  movePosition(velocity, random(game) & 2047, speed)
  return {
    ...position,
    model: large ? 8 : 7,
    dx: short(velocity.x),
    dy: short(velocity.y),
    dh: 256 + (random(game) & 127),
    landed: false,
  }
}

// 004bc660. Contact is strict and the child survives until its next visit.
export function visitVolcanoChild(
  child: VolcanoFlight,
  height: (position: NativePoint) => number,
  trail: (position: NativePoint, frame: number) => void,
  contact: (position: NativePoint) => void
) {
  if (child.landed) return false
  child.dh = short(child.dh - 32)
  child.x = (child.x + child.dx) & 65535
  child.y = (child.y + child.dy) & 65535
  child.h = short(child.h + child.dh)
  const ground = height(child)
  if (child.h < ground) {
    child.h = ground
    child.landed = true
    contact({ x: child.x, y: child.y, h: ground })
  } else {
    let { x, y, h } = child
    const dx = Math.trunc(child.dx / 2),
      dy = Math.trunc(child.dy / 2)
    let dh = -Math.trunc(child.dh / 2)
    for (let frame = 0; frame < 4; frame++) {
      x = (x - dx) & 65535
      y = (y - dy) & 65535
      h = short(h + dh)
      trail({ x, y, h }, frame)
      dh -= 16
    }
  }
  return true
}
