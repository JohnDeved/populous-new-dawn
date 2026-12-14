import type { World } from './world-types.ts'

// 004a9ff4 → 004ab498 → 0041b4f0. Only the ordinary terminal path
// emits the world-selector packet. Never offer it inside a level load.
export function resultCanSelect(world: World) {
  return (
    world.turn > 10 &&
    !!(world.land.landFlags & 0x6000000) &&
    !(world.land.landFlags & 8) &&
    !(world.manaWorld.loadFlags & 0x4000200)
  )
}

// Source composition is fixed; this fit leaves the real browser controls reachable.
export function resultScale(
  width: number,
  height: number,
  preferred: number,
  controls: number,
  prompt = false
) {
  // The prompt occupies y372–390 below the centered 368px panel.
  const extent = prompt ? 2 * (372 + 19 - 184) : 368
  return Math.max(
    0.1,
    Math.min(preferred, (width - 24) / 384, (height - 2 * (controls + 16)) / extent)
  )
}

export function resultTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '--:--:--'
  const elapsed = Math.max(0, Math.floor(seconds))
  return [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60]
    .map(value => String(value).padStart(2, '0'))
    .join(':')
}
