import { dot, float, fwidth, texture, vec3 } from 'three/tsl'
import type { Node, WebGPURenderer } from 'three/webgpu'
import { FINE, type Painter } from './bake.ts'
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
  for (let left = Math.min(painter.count, most); left > 0;) {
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
    for (let i = 0; i < run; i++) painter.paint(cell + i, pixels, i * side, width)
    map.write((cell % MAP) * side, Math.floor(cell / MAP) * side, width, side, bytes)
  }

  /** The pixel at a place of the map, in cells. */
  at(place: Node<'vec2'>): Node<'vec4'> {
    return texture(this.map.texture, place.div(MAP)).level(float(0))
  }

  /** The light and dark at a place of the map, in cells, 0 to 1. `level`: of the smaller copies, for pixels. */
  light(place: Node<'vec2'>, level: Node<'float'>): Node<'float'> {
    return dot(texture(this.map.texture, place.div(MAP)).level(level).rgb, vec3(0.3, 0.6, 0.1))
  }

  /** Colour of the ground, and what it is, see `Painter.isFlat`. `cell`: column and row on the map, `place`: 0 to 1 inside the cell. `met`: what is seen there instead, in texels of the map. */
  colour(cell: Node<'vec2'>, place: Node<'vec2'>, met?: Node<'vec2'>): Node<'vec4'> {
    const { side } = this
    const map = texture(this.map.texture)
    if (this.pixels) {
      const at = cell.add(place).mul(side).toVar()
      const slope = new Slope(at.div(side * MAP))
      return map.sample(crisp(met ?? at, fwidth(at)).div(side * MAP)).grad(slope.across, slope.down)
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
