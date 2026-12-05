// Detached #1340 adapter; do not activate without tint/ordering evidence.
export const HFX_BASE_ART_PATH = '/original/hfx-base.png'

type Frame = {
  model: number
  sourceFrame: number
  x: number
  y: number
  w: number
  h: number
  anchorX: number
  anchorY: number
}
type Atlas = { width: number; height: number; frames: Frame[] }

export function hfxBaseDraw(atlas: Atlas, model: number, width?: number, height?: number) {
  if (model !== 7 && model !== 8) return
  const frame = atlas.frames.find(frame => frame.model === model)
  if (!frame || frame.sourceFrame !== model - 5) return
  if (frame.anchorX !== Math.trunc(frame.w / 2) || frame.anchorY !== frame.h) return
  width ??= frame.w
  height ??= frame.h
  if (width <= 0 || height <= 0) return
  // Match scene-swamp: integer half of resolved draw width, not 0.5 for odd widths.
  return {
    path: HFX_BASE_ART_PATH,
    center: [Math.trunc(width / 2) / width, 0],
    size: [width, height],
    atlasTransform: [
      frame.w / atlas.width,
      frame.h / atlas.height,
      frame.x / atlas.width,
      1 - (frame.y + frame.h) / atlas.height,
    ],
    raycast: false,
  }
}
