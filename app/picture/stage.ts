import type { Scene, WebGPURenderer } from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import type { Files } from '../parts.ts'
import type { Colours } from './colours.ts'
import type { Ground } from './ground.ts'
import type { View } from './view.ts'

/** What all layers of the picture share. */
export interface Stage {
  game: Game
  files: Files
  renderer: WebGPURenderer
  /** The world. `renderOrder` of a mesh is its number in PASS. */
  scene: Scene
  /**
   * Draw like the original with its card: whole numbers, no perspective inside triangles, small
   * cloud pictures, hard edges. For comparing at 640 x 480.
   */
  exact: boolean
  view: View
  colours: Colours
  ground: Ground
}

/** Order of the meshes. All share one depth buffer, see `paint` in view.ts. */
export const PASS = {
  /** Behind everything. No depth. */
  sky: 1,
  /** Tests and writes depth. */
  land: 2,
  /** Closed pixels of models. Tests and writes depth. */
  models: 3,
  /** Soft edges of models. From here on depth is only tested. */
  edges: 4,
  /** Marks on the land. */
  marks: 5,
  /** Everything half transparent, sorted by the processor. */
  sprites: 6,
  /** Over all. No depth. */
  over: 7,
}
