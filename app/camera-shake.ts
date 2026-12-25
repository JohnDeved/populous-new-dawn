import { random } from './native-math.ts'
import type { World } from './world-types.ts'

interface CameraShake {
  requested: number
  ready: number
  angle: number
}
const shakes = new WeakMap<World, CameraShake>()
const signedByte = (value: number) => (value << 24) >> 24

// Earthquake (0050d9a0) and Volcano (0050e060) keep the strongest request for the
// next draw visit, as 00478ee0 also does. This is display state: it is never saved and never moves the player's own camera.
export function requestCameraShake(w: World, amount: number) {
  let shake = shakes.get(w)
  if (!shake) shakes.set(w, (shake = { requested: 0, ready: 0, angle: 0 }))
  if (amount > shake.requested) shake.requested = amount & 255
}

// One 0047f510 draw visit, as an offset in native units. A turn's request shows
// on the following visit. The original rolls a local copy of the game's random
// value, so shaking never changes the game.
export function cameraShakeVisit(w: World) {
  const shake = shakes.get(w)
  if (!shake) return null
  const amplitude = shake.ready
  shake.ready = shake.requested
  shake.requested = 0
  // The whole-planet view does not shake.
  if (!amplitude || w.drawMode === 2) return null
  const rng = { randomState: w.randomState },
    roll = (range: number, center: number) => signedByte((random(rng) % range) - center),
    x = roll(amplitude, amplitude >> 1),
    y = roll(amplitude, amplitude >> 1)
  // Below 16 the original reuses the last rotation.
  if (amplitude >> 4) shake.angle = roll(amplitude >> 4, amplitude >> 5)
  return { x, y, angle: shake.angle }
}
