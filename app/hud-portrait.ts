import units from './original-units.json' with { type: 'json' }
import hud from './original-hud.json' with { type: 'json' }
import { spriteAtlasOrigin, spriteLayers } from './sprite-layers.ts'
import type { CameraConfig } from './projection.ts'

// 0x49fe70: missing shamans clear the interior, including while hovered.
export function portraitBackground(
  shaman: { health: number; maximum: number; state: number } | null,
  frame: number,
  hover: boolean
) {
  if (!shaman) return 172
  if (hover) return 130
  return shaman.health >= shaman.maximum - 225 &&
    (shaman.state === 25 || shaman.state === 29) &&
    frame & 4
    ? 243
    : 172
}

// 0x450e60: reuse the live directional frame, suppress its shadow, anchor at HUD (47,144).
// The canvas spans the HUD because original action poses can cross the frame.
// ponytail: logical 640×480 HUD; native per-resolution rounding remains separate.
export function drawPortrait(
  canvas: HTMLCanvasElement,
  atlas: HTMLImageElement,
  frame: number | undefined,
  flip: boolean,
  background: number,
  view: CameraConfig
) {
  const context = canvas.getContext('2d')!
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = hud.colors[background]
  context.fillRect(35, 116, 25, 30)
  const sprite = frame === undefined ? undefined : units.frames[frame]
  if (!sprite || !atlas?.complete || !atlas.naturalWidth) return
  context.imageSmoothingEnabled = false
  for (const layer of spriteLayers(
    sprite.layers,
    units.pieces,
    { flags: 2 | Number(flip) },
    view
  )) {
    const mirror = !!(layer.flags & 1),
      origin = spriteAtlasOrigin(units.pieces[layer.piece], layer.piece, units)
    context.save()
    context.translate(47 + layer.x + (mirror ? layer.w : 0), 144 + layer.y)
    context.scale(mirror ? -1 : 1, 1)
    context.drawImage(atlas, origin.x, origin.y, layer.w, layer.h, 0, 0, layer.w, layer.h)
    context.restore()
  }
}

// 0044ac00 projects record 41 to (32,113)..(62,148) in the logical HUD.
// 00525bd0 expands four outlines. Each edge blends separately at the corners.
export function drawTutorialHighlight(
  canvas: HTMLCanvasElement,
  frame: number,
  record: 2 | 41 = 41
) {
  const ctx = canvas.getContext('2d')!
  // Record 2 has a dedicated canvas centred on the Hut button. Its
  // native first outline (1,205)..(47,257) has three outer rings.
  const hut = record === 2
  if (hut) ctx.clearRect(0, 0, canvas.width, canvas.height)
  const { 129: tint } = hud.colors
  const pulse = Math.abs((frame % 12) - 6)
  ctx.save()
  ctx.fillStyle = tint
  for (let ring = 0; ring < 4; ring++) {
    const x = (hut ? 3 : 31) - ring,
      y = (hut ? 3 : 112) - ring,
      w = (hut ? 47 : 31) + 2 * ring,
      h = (hut ? 53 : 36) + 2 * ring
    ctx.globalAlpha = ((9 + pulse - 3 * ring) * 16) / 255
    ctx.fillRect(x, y, w, 1)
    ctx.fillRect(x + w - 1, y, 1, h)
    ctx.fillRect(x, y + h - 1, w, 1)
    ctx.fillRect(x, y, 1, h)
  }
  ctx.restore()
}
