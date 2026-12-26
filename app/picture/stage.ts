import { OrthographicCamera, Scene, type WebGPURenderer } from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import type { Files, Picture } from '../parts.ts'
import type { Banks } from './banks.ts'
import type { Colours } from './colours.ts'
import type { Disc } from './disc.ts'
import type { Footprints } from './footprints.ts'
import type { Ground } from './ground.ts'
import type { Things } from './objects.ts'
import type { Records } from './records.ts'
import type { Sorted } from './sorted.ts'
import type { View } from './view.ts'

/** Only its layers count, see `ON_GLOBE`. The shaders place everything themselves. */
export const camera = new OrthographicCamera()
camera.matrixWorldAutoUpdate = false

/** A scene of which nobody has to work out matrices for each picture. */
export function flatScene(): Scene {
  const scene = new Scene()
  scene.matrixWorldAutoUpdate = false
  return scene
}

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
  /** The same for the world view. */
  disc: Disc
  /** Place of the round map, see `Picture`. */
  mapAt: NonNullable<Picture['mapAt']>
  colours: Colours
  ground: Ground
  footprints: Footprints
  /** Pictures, models and tiles of the original. */
  banks: Banks
  /** The objects around the camera, and where they are between two turns. */
  things: Things
  /** What is known of each model among them. */
  records: Records
  /** Everything half transparent. Each layer adds to it in `draw`. */
  sorted: Sorted
}

/**
 * The world is drawn from two sides. Meshes for the world view need `layers.set(ON_GLOBE)`, others
 * are only on the ground.
 */
export const ON_GLOBE = 1
/** The round map, the only thing behind the control panel. */
export const ON_PANEL = 2

/** Order of the meshes. All share one depth buffer, see `paint` in view.ts. */
export const PASS = {
  /** Behind everything. No depth. */
  sky: 1,
  /** Tests and writes depth. */
  land: 2,
  /** Closed faces of models. Tests and writes depth. */
  models: 3,
  /** Marks on the land. From here on depth is only tested. */
  marks: 4,
  /** Everything half transparent, sorted by the processor. */
  sorted: 5,
  /** Over all. No depth. */
  over: 6,
}
