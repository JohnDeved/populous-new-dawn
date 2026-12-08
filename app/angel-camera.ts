import { positionDistance } from './native-math.ts'
import { teamForTribe, type Effect, type Point, type World } from './world-types.ts'

type ShortcutEvent = Pick<
  KeyboardEvent,
  'code' | 'repeat' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey' | 'defaultPrevented'
>
type CameraPoint = { x: number; y: number }
type AngelWorld = Pick<World, 'effects' | 'manaWorld'>

export function isAngelCameraShortcut(e: ShortcutEvent) {
  // Native action 0x61 uses physical scan code 43 with Shift only.
  return (
    e.code === 'Backslash' &&
    e.shiftKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.repeat &&
    !e.defaultPrevented
  )
}

export function angelCameraPosition(p: Point): CameraPoint {
  return { x: Math.round((p.x + 8) * 256) & 65535, y: Math.round((-p.z - 8) * 256) & 65535 }
}

function isOwnedLiveAngel(effect: Effect, tribe: number) {
  return (
    tribe >= 0 &&
    tribe < 4 &&
    effect.team === teamForTribe(tribe) &&
    effect.kind === 'angel' &&
    effect.angel !== undefined &&
    effect.angel.phase !== 'dying' &&
    effect.angel.lifetime > 0 &&
    effect.age < effect.duration
  )
}

export function nearestCameraAngel(w: AngelWorld, camera: CameraPoint) {
  let nearest: Effect | undefined
  let distance = Infinity
  for (const effect of w.effects) {
    if (!isOwnedLiveAngel(effect, w.manaWorld.playerTribe)) continue
    const candidate = positionDistance(camera, angelCameraPosition(effect))
    if (candidate < distance) {
      nearest = effect
      distance = candidate
    }
  }
  return nearest
}

export function trackedCameraAngel(w: AngelWorld, id: number) {
  return w.effects.find(
    effect => effect.id === id && isOwnedLiveAngel(effect, w.manaWorld.playerTribe)
  )
}
