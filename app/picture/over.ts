/** What lies over the world: the painted pictures of the interface, and what flies among them. */
import type { Object3D } from 'three/webgpu'
import type { Card, Moment, Picture, Sheet } from '../parts.ts'
import { EFFECTS } from './banks.ts'
import { Pile, Store } from './sheets.ts'
import { Sorted, SortedDrawing } from './sorted.ts'
import { OVER, PASS, type Stage } from './stage.ts'

/** Pictures and triangles of the original, for one draw. */
interface Flight {
  list: Sorted
  drawing: SortedDrawing
}

export class Over implements Card {
  private readonly stage: Stage
  private readonly store: Store
  /** All sheets of this picture. */
  private readonly sheets: Sheet[] = []
  /** Sheets and flights lie over each other in any order, so there can be several of each. */
  private readonly piles: Pile[] = []
  private readonly flights: Flight[] = []
  private usedPiles = 0
  /** Pixels of a unit. */
  private scale = 1
  private usedFlights = 0
  /** Where the next thing goes, if it is of the same kind. */
  private pile: Pile | undefined
  private flight: Flight | undefined
  /** Direct3D 5 had the middle of a pixel on the whole number. */
  private readonly pixel: number

  constructor(stage: Stage) {
    this.stage = stage
    this.store = new Store(stage.renderer, stage.game.complain)
    this.pixel = stage.exact ? 0.5 : 0
    // The first ones are there before they are needed, so that their shaders are
    this.piles.push(this.newPile())
    this.flights.push(this.newFlight())
  }

  /** The tiles of the models are other ones. */
  restyle(): void {
    for (const { drawing } of this.flights) drawing.restyle()
  }

  /** Takes down what `draw` wants to show in this picture. */
  look(moment: Moment, draw: Picture['over']): void {
    const { width, height, scale } = moment.screen
    this.scale = scale
    this.sheets.length = this.usedPiles = this.usedFlights = 0
    this.pile = this.flight = undefined
    draw?.(this, moment)
    this.store.look(width * scale, height * scale, Math.ceil(scale - 1e-6))
    this.store.load(this.sheets)
    for (let i = 0; i < this.piles.length; i++) {
      const pile = this.piles[i]!
      if (i < this.usedPiles) pile.show()
      else pile.mesh.visible = false
    }
    for (let i = 0; i < this.flights.length; i++) {
      const { drawing } = this.flights[i]!
      if (i < this.usedFlights) drawing.show(width, height)
      else drawing.mesh.visible = false
    }
  }

  sheet: Card['sheet'] = (sheet, x, y, width, height, left = 1, right = 1, across = 1) => {
    this.sheets.push(sheet)
    this.pile ??= this.nextPile()
    const wide = Math.ceil(this.scale * across - 1e-6)
    this.pile.add(sheet, x, y, width, height, left, right, wide)
  }

  private nextPile(): Pile {
    const next = (this.piles[this.usedPiles++] ??= this.newPile())
    this.flight = undefined
    this.put(next.mesh)
    next.clear()
    return next
  }

  /** The list for what flies next. */
  private flying(): Sorted {
    this.flight ??= this.nextFlight()
    return this.flight.list
  }

  private nextFlight(): Flight {
    const next = (this.flights[this.usedFlights++] ??= this.newFlight())
    this.pile = undefined
    this.put(next.drawing.mesh)
    next.list.clear()
    next.list.begin(0, 0, 0)
    return next
  }

  private newPile(): Pile {
    const pile = new Pile(this.store)
    this.add(pile.mesh)
    return pile
  }

  private newFlight(): Flight {
    const list = new Sorted(this.stage.banks)
    const drawing = new SortedDrawing(list, this.stage)
    this.add(drawing.mesh)
    return { list, drawing }
  }

  private add(mesh: Object3D): void {
    mesh.layers.set(OVER)
    mesh.name = 'interface'
    this.stage.scene.add(mesh)
  }

  /** On top of the others. */
  private put(mesh: Object3D): void {
    mesh.renderOrder = PASS.over + 10 + this.usedPiles + this.usedFlights
  }

  picture: Card['picture'] = (number, x, y, width, height, opacity = 1, tint = undefined) =>
    this.flying().picture(
      EFFECTS,
      number,
      x,
      y,
      width,
      height,
      false,
      opacity,
      tint !== undefined,
      tint
    )

  turned: Card['turned'] = (number, x, y, width, height, angle, opacity = 1) =>
    this.flying().turned(EFFECTS, number, x, y, width, height, (angle * Math.PI) / 1024, opacity)

  triangle(corners: ArrayLike<number>, tile: number, light: number, opacity: number): void {
    const { pixel } = this
    const list = this.flying()
    // The tile that is there now: flames move
    const shown = this.stage.banks.shownTiles.image.data as Float32Array
    const entry = list.triangle(shown[tile] ?? tile, light, opacity)
    for (let i = 0; i < 3; i++) {
      const at = 4 * i
      list.corner(
        entry,
        i,
        corners[at]! + pixel,
        corners[at + 1]! + pixel,
        corners[at + 2]!,
        corners[at + 3]!
      )
    }
  }
}
