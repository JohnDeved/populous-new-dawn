import type { Scene, WebGPURenderer } from 'three/webgpu'
import type { Game } from '../../bridge/game.ts'
import type { Files, Looks, Part, Picture, Sky } from '../parts.ts'
import type { Banks } from './banks.ts'
import type { Colours } from './colours.ts'
import type { Disc } from './disc.ts'
import type { Footprints } from './footprints.ts'
import type { Ground } from './ground.ts'
import type { Hd } from './hd/hd.ts'
import type { Own } from './own.ts'
import type { Things } from './objects.ts'
import type { Records } from './records.ts'
import type { Relief } from './relief.ts'
import type { Sorted } from './sorted.ts'
import type { View } from './view.ts'
import type { Walkers } from './walkers.ts'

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
  /** What the player has chosen. The same object for good. */
  looks: Looks
  /** The time of the day that he wants, see `Picture`. */
  sky: Sky
  view: View
  /** The same for the world view. */
  disc: Disc
  /** Place of the round map, see `Picture`. */
  mapAt: NonNullable<Picture['mapAt']>
  /** See `Picture.boxEnd`. */
  boxEnd?: Picture['boxEnd']
  colours: Colours
  ground: Ground
  footprints: Footprints
  /** The land in finer detail than the original's files have. */
  relief: Relief
  /** Pictures, models and tiles of the original. */
  banks: Banks
  /** The objects around the camera, and where they are between two turns. */
  things: Things
  /** What is known of each model among them. */
  records: Records
  /** Everything half transparent. Each layer adds to it in `draw`. */
  sorted: Sorted
  /** The people of a crowd that the card places. Not for exact pictures. */
  walkers?: Walkers | undefined
  /** The light of the look 2D-HD. Only there while it is chosen. */
  hd?: Hd | undefined
  /** What mods add. */
  mods: Own
}

/** A layer of the picture. */
export interface Layer extends Part {
  /** Something in `looks` is different. Only what this layer draws has to change. */
  restyle?(): void | Promise<void>
}

/**
 * The world is drawn from two sides. Meshes for the world view need `layers.set(ON_GLOBE)`, others
 * are only on the ground.
 */
export const [ON_GROUND, ON_GLOBE] = [0, 1]
/** The round map, the only thing behind the control panel. */
export const ON_PANEL = 2
/** Marks over the world, below the interface. */
export const ON_WORLD = 5
/** The finished world and what falls before it. */
export const SHOWN = 11
/** The interface and what flies over it, in all views. */
export const OVER = 4

/** Order of the meshes. All share one depth buffer, see `paint` in view.ts. */
export const PASS = {
  /** Closed faces of models. Tests and writes depth. */
  models: 2,
  /** Tests and writes depth. After the models, so that no pixel is painted that they hide. */
  land: 3,
  /** The sky: only where nothing else is. Tests depth. */
  behind: 3.5,
  /** Marks on the land. From here on depth is only tested, but for `walkers`. */
  marks: 4,
  /** The people of a crowd. Tests and writes depth, so that what comes later stays behind them. */
  walkers: 4.5,
  /** What they cover completely, before them, so that the card does not light those who stand behind. */
  covers: 4.4,
  /** Everything half transparent, sorted by the processor. */
  sorted: 5,
  /** Over all. No depth. Behind it come the map, and from 10 more on what is OVER. */
  over: 6,
}
