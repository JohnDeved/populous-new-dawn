import { dot, float, texture, vec3 } from 'three/tsl'
import type { Node, WebGPURenderer } from 'three/webgpu'
import { FINE, type Painter, PRINTS } from './bake.ts'
import { CellTexture } from './cells.ts'
import { crisp, Slope } from './crisp.ts'
import { MAP } from './ground.ts'

/** Cells side by side on their way to the card, up to a whole row of the map. */
const pixels = new Uint32Array(MAP * FINE ** 2)
const bytes = new Uint8Array(pixels.buffer)

/** Runs of changed cells beside each other, those that wait longest first, no more than `most` cells. */
export function eachRun(
  painter: Painter,
  most: number,
  act: (cell: number, run: number) => void
): void {
  for (let left = painter.batch(most); left > 0;) {
    const cell = painter.take()
    let run = 1
    while (run < left && (cell % MAP) + run < MAP && painter.next === cell + run) {
      painter.take()
      run++
    }
    act(cell, run)
    left -= run
  }
}

/** How much brighter footprints make a pixel with this opacity, see `kindOf`. */
export const printed = (kind: Node<'float'>): Node<'float'> =>
  kind.mul(255).sub(128).div(2).sub(PRINTS.none).mul(PRINTS.step).add(1).clamp(0.7, 1.5)

/** How light a pixel is painted, 0 to 1, for its relief: without footprints. */
export const lightOf = (colour: Node<'vec3'>, kind: Node<'float'>): Node<'float'> =>
  dot(colour, vec3(0.3, 0.6, 0.1)).div(printed(kind))

/** The painted ground of the whole map as one texture on the card. Changed cells are written into it. */
export class Tiles {
  private readonly painter: Painter
  /** Pixels along each side of a cell. */
  readonly side: number
  private readonly pixels: boolean
  private readonly map: CellTexture

  /** `asPixels`: every texel is a clean square. */
  constructor(renderer: WebGPURenderer, painter: Painter, asPixels: boolean) {
    this.painter = painter
    this.side = painter.side
    this.pixels = asPixels
    this.map = new CellTexture(renderer, this.side, 4, asPixels)
  }

  dispose(): void {
    this.map.dispose()
  }

  /** Paint cells that have changed, no more than `most`. */
  update(most: number): void {
    eachRun(this.painter, most, this.paint)
  }

  /** Paint so many cells beside each other. */
  readonly paint = (cell: number, run: number): void => {
    const { painter, side, map } = this
    const width = run * side
    let isOther = false
    for (let i = 0; i < run; i++)
      isOther = painter.paint(cell + i, pixels, i * side, width) || isOther
    // On a worn path one more footprint changes nothing
    if (!isOther) return
    map.write((cell % MAP) * side, Math.floor(cell / MAP) * side, width, side, bytes)
  }

  /** The light and dark at a place of the map, in cells, see `lightOf`. */
  light(place: Node<'vec2'>): Node<'float'> {
    const { rgb, a } = texture(this.map.texture, place.div(MAP)).level(float(0)).toVar()
    return lightOf(rgb, a)
  }

  /** Colour and opacity at a place of the map, in cells. `slope`: how it moves from pixel to pixel. */
  at(place: Node<'vec2'>, slope: Slope): Node<'vec4'> {
    return texture(this.map.texture, place.div(MAP)).grad(
      slope.across.div(MAP),
      slope.down.div(MAP)
    )
  }

  /** Colour of the ground, and what it is, see `Painter.isFlat`. `cell`: column and row on the map, `place`: 0 to 1 inside the cell. */
  colour(cell: Node<'vec2'>, place: Node<'vec2'>): Node<'vec4'> {
    const { side } = this
    const map = texture(this.map.texture)
    if (this.pixels) {
      const at = cell.add(place).mul(side).toVar()
      const slope = new Slope(at.div(side * MAP))
      return map.sample(crisp(at).div(side * MAP)).grad(slope.across, slope.down)
    }
    // A cell never shows the pixels of the next one
    const inside = place.mul(side).clamp(0.5, side - 0.5)
    return map
      .sample(
        cell
          .mul(side)
          .add(inside)
          .div(side * MAP)
      )
      .level(float(0))
  }
}
