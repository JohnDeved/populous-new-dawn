import type { Moment } from '../parts.ts'

/** Radius on the screen in units: 40 % of the original's 480 rows. */
export const RADIUS = 192
/** Cells from the middle of the globe to its edge. */
export const EDGE = 40
/** Cells to where a flat globe ends on the widest screens. The map repeats after 64. */
const FARTHEST = 63
const CELL = 512

/**
 * The projection of the world view (0042dae0). It is no sphere, but a disc of the map around the
 * camera, north is up. While it opens or closes, it is blended with the map as it lies flat.
 */
export class Disc {
  /** Point of the map in the middle. */
  x = 0
  y = 0
  /** Where that is on the screen, in units. */
  readonly centre = { x: 0, y: 0 }
  /** 0 is a globe, 1 the flat map, and that has cells of this size. */
  flat = 0
  cell = 0
  /** Cells to the edge. Flat, on a wide screen, there is more. */
  edge = EDGE

  private readonly exact: boolean
  private readonly whole: (value: number) => number

  constructor(exact: boolean) {
    this.exact = exact
    this.whole = exact ? Math.floor : value => value
  }

  look({ camera, screen }: Moment, cell: number): void {
    const { centre } = this
    this.x = camera.x
    this.y = camera.y
    this.flat = this.exact ? Math.round((1 - camera.globe) * 256) / 256 : 1 - camera.globe
    this.cell = cell
    centre.x = (screen.panel + screen.width) / 2
    centre.y = screen.height / 2
    const corner = Math.hypot(screen.width - screen.panel, screen.height) / 2 / cell
    this.edge = Math.min(EDGE + this.flat * Math.max(corner - EDGE, 0), FARTHEST)
  }

  /** Is this point of the map on the globe? */
  shows(x: number, y: number): boolean {
    // The original counts in sixteenths of units
    const across = this.whole(way(x - this.x) / 16)
    const down = this.whole(way(y - this.y) / 16)
    return across * across + down * down < (this.edge * 32) ** 2
  }

  /** The last place that `locate` has found, in units of the screen. */
  readonly found = { x: 0, y: 0 }

  locate(x: number, y: number): { x: number; y: number } {
    const [across, up] = [way(x - this.x), way(y - this.y)]
    const [right, above] = [across / CELL, up / CELL]
    const size = (2 * EDGE * RADIUS) / (right * right + above * above + EDGE * EDGE)
    return this.blended(right * size, above * size, across, up)
  }

  /**
   * The same for the corner of a cell. One beyond the edge lies on it, but the original puts it
   * at the wrong end of the globe, below for above (0042dd50). So most cells at the edge fold over.
   */
  clamped(x: number, y: number): { x: number; y: number } {
    if (this.shows(x, y)) return this.locate(x, y)
    const [across, up] = [way(x - this.x), way(y - this.y)]
    const size = RADIUS / Math.hypot(across, up)
    return this.blended(across * size, -up * size, across, -up)
  }

  private blended(right: number, above: number, across: number, up: number) {
    const { found, centre, flat, cell, exact } = this
    if (exact) {
      const mixed = (round: number, straight: number, middle: number) =>
        flat
          ? Math.floor(
              (1 - flat) * (middle + Math.round(round)) +
                flat * (middle + Math.floor((straight * cell) / CELL))
            )
          : middle + Math.round(round)
      found.x = mixed(right, across, centre.x)
      found.y = 2 * centre.y - mixed(above, up, centre.y)
      return found
    }
    found.x = centre.x + (1 - flat) * right + (flat * across * cell) / CELL
    found.y = centre.y - (1 - flat) * above - (flat * up * cell) / CELL
    return found
  }

  /** The point of the map at this place of the screen. The original has none while it is not round. */
  ground(x: number, y: number): { x: number; y: number } | undefined {
    const right = (x - this.centre.x) / RADIUS
    const above = (this.centre.y - y) / RADIUS
    const rest = 1 - right * right - above * above
    if (rest < 0 || this.flat) return undefined
    const size = (EDGE * CELL) / (1 + Math.sqrt(rest))
    return { x: wrap(this.x + right * size), y: wrap(this.y + above * size) }
  }
}

const wrap = (place: number) => place - 65536 * Math.floor(place / 65536)
/** The short way around the world. */
const way = (distance: number) => wrap(distance + 32768) - 32768
