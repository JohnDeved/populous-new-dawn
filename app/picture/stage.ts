import type { Scene, WebGPURenderer } from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import type { Files } from '../parts.ts'

/** What all layers of the picture share. */
export interface Stage {
  game: Game
  files: Files
  renderer: WebGPURenderer
  /** The world. `renderOrder` of a mesh is the number of its pass, see app/docs/picture.md. */
  scene: Scene
}
