import { Scene, WebGPURenderer } from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import type { Files, Part, Picture } from '../parts.ts'
import { effects } from './effects.ts'
import { globe } from './globe.ts'
import { land } from './land.ts'
import { map } from './map.ts'
import { models } from './models.ts'
import { overlays } from './overlays.ts'
import { sky } from './sky.ts'
import { sprites } from './sprites.ts'

/** Back to front. */
const LAYERS = [sky, land, models, sprites, effects, overlays, globe, map]

/** Everything drawn with Three.js. */
export async function createPicture(
  game: Game,
  files: Files,
  canvas: HTMLCanvasElement
): Promise<Picture> {
  const renderer = new WebGPURenderer({ canvas })
  await renderer.init()
  const layers: Part[] = LAYERS.map(layer => layer({ game, files, renderer, scene: new Scene() }))
  return {
    mission: () => layers.forEach(layer => layer.mission?.()),
    tick: tick => layers.forEach(layer => layer.tick?.(tick)),
    turn: () => layers.forEach(layer => layer.turn?.()),
    draw: moment => layers.forEach(layer => layer.draw?.(moment)),
    project: () => undefined,
    pick: (x, y) => ({ screen: { x, y } }),
    heard: { all: 0, sea: 0, low: 0, high: 0, trees: false, shield: false, weak: [] },
    drawModel: () => {},
  }
}
