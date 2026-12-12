import type { CameraPosition } from './camera-motion.ts'
import { movePosition, nativeAngle, positionDistance, short } from './native-math.ts'
import { terrainPointHeight } from './native-terrain.ts'
import type { World } from './world-types.ts'

// 00442480 remembers a person independently of selection. This adapter covers
// the ordinary, stationary, on-foot Shaman selected through the HUD portrait.
export function restingPortraitTarget(world: World, id: number | null) {
  const u = world.units.find(unit => unit.id === id)
  const p = u?.native
  if (
    !u ||
    u.hp <= 0 ||
    u.team !== 'blue' ||
    u.kind !== 'shaman' ||
    u.ghost ||
    u.inside !== null ||
    u.path.length ||
    u.flight ||
    u.fight ||
    !p ||
    p.state !== 19 ||
    p.vehicle ||
    p.speed ||
    p.velocity.x ||
    p.velocity.y ||
    p.assignment & 0x20 ||
    p.flags2 & 0x800
  )
    return null
  return p
}

type Point = { x: number; y: number }
type Ground = Pick<World['land'], 'heights' | 'flags'>
const offset = (a: number, b: number) => {
  const delta = a - b
  return Math.abs(delta) > 1024 ? delta + (delta < 0 ? 2048 : -2048) : delta
}

// 0041a0a0 scans the ground behind the subject along the candidate bearing.
function obstruction(land: Ground, target: Point, bearing: number) {
  const sample = { x: target.x, y: target.y }
  let height = terrainPointHeight(land, sample),
    excess = 0
  const rise = Math.trunc((1248 - height) / 22)
  for (let n = 0; n < 22; n++) {
    excess += Math.max(0, terrainPointHeight(land, sample) - height)
    movePosition(sample, bearing + 1024, 224)
    height += rise
  }
  return excess
}

function chooseBearing(land: Ground, target: Point & { heading: number }, current: number) {
  const left = (target.heading - 768) & 2047,
    right = (target.heading + 768) & 2047
  const preferred =
    Math.abs(offset(left, current)) < Math.abs(offset(right, current)) ? left : right
  if (!obstruction(land, target, preferred)) return { angle: preferred, blocked: false }
  let angle = current
  if (obstruction(land, target, current)) {
    let best = Infinity
    for (let i = 2; i <= 22 && best > 0; i++) {
      const candidate = (current + (i % 2 ? 93 : -93) * Math.floor(i / 2)) & 2047
      const score = obstruction(land, target, candidate)
      if (score < best) {
        best = score
        angle = candidate
      }
    }
  }
  return { angle, blocked: true }
}

// Re-arming resets the visit and delay counters but retains the last turn.
export function startPortraitCamera(previous?: {
  bearing: number
  blocked: boolean
  rotation: number
}) {
  return {
    visits: 0,
    bearing: previous?.bearing ?? 0,
    blocked: previous?.blocked ?? false,
    delay: 0,
    divisor: 0,
    rotation: previous?.rotation ?? 0,
    distant: false,
  }
}

// 00419a90 with mode 3, no movement interpolation and normal speed.
// A stationary subject gets eight visits. The ninth relinquishes tracking.
export function stepPortraitCamera(
  state: ReturnType<typeof startPortraitCamera>,
  camera: CameraPosition,
  target: Point & { heading: number },
  land: Ground
) {
  if (state.visits >= 8) return false
  const distance = positionDistance(camera, target)
  state.distant = distance > 2048
  if (distance < 64) {
    camera.x = target.x
    camera.y = target.y
  } else {
    const direction = nativeAngle(short(target.x - camera.x), -short(target.y - camera.y))
    movePosition(camera, direction, state.distant ? 2048 : Math.min(distance, 192))
  }
  if (state.visits++ % 4 === 0) {
    const next = chooseBearing(land, target, camera.angle)
    if (next.angle !== state.bearing) {
      if (next.blocked && !state.blocked) {
        state.delay = 0
        state.divisor = 8
      }
      state.blocked = next.blocked
      state.bearing = next.angle
    }
  }
  const delta = offset(state.bearing, camera.angle)
  if (state.delay) {
    if (--state.delay === 0) state.divisor = 8
  } else if (Math.abs(delta) <= 68) state.divisor = 0
  else if (!state.divisor) state.delay = 3
  else {
    state.divisor = Math.max(1, state.divisor - 1)
    state.rotation = Math.sign(delta) * Math.trunc(34 / state.divisor)
  }
  camera.angle = (camera.angle + state.rotation) & 2047
  state.rotation = Math.trunc((state.rotation * 184) / 256)
  return true
}
