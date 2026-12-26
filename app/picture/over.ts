/** What lies over the world: the painted pictures of the interface, and what flies among them. */
import {
  Color,
  type Object3D,
  OrthographicCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Card, Moment, Picture, Sheet } from '../parts.ts'
import { EFFECTS } from './banks.ts'
import { Pile, Store } from './sheets.ts'
import { Sorted, SortedDrawing } from './sorted.ts'
import { OVER, PASS, type Stage } from './stage.ts'

const camera = new OrthographicCamera()
const background = new Color()

/**
 * Three.js can draw on another canvas only with WebGPU. So a scene is drawn on the world's canvas
 * and copied, before the world covers it. What lies below `target` shows through around it.
 */
export function drawOn(renderer: WebGPURenderer, scene: Scene, target: HTMLCanvasElement): void {
  const { width, height } = target
  renderer.getClearColor(background)
  renderer.setClearColor(0, 0)
  renderer.setViewport(0, 0, width, height)
  renderer.render(scene, camera)
  renderer.setClearColor(background, 1)
  const { domElement } = renderer
  renderer.setViewport(0, 0, domElement.width, domElement.height)
  const context = target.getContext('2d')!
  context.clearRect(0, 0, width, height)
  context.drawImage(domElement, 0, 0, width, height, 0, 0, width, height)
}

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
  private usedFlights = 0
  /** Where the next thing goes, if it is of the same kind. */
  private pile: Pile | undefined
  private flight: Flight | undefined
  /** Direct3D 5 had the middle of a pixel on the whole number. */
  private readonly pixel: number

  constructor(stage: Stage) {
    this.stage = stage
    this.store = new Store(stage.renderer)
    this.pixel = stage.exact ? 0.5 : 0
    this.piles.push(this.newPile())
  }

  mission(): void {
    // The first is there before it is needed, so that its shader is
    if (this.flights.length) for (const { drawing } of this.flights) drawing.mission()
    else this.flights.push(this.newFlight())
  }

  /** Takes down what `draw` wants to show in this picture. */
  look(moment: Moment, draw: Picture['over']): void {
    const { width, height, scale } = moment.screen
    this.sheets.length = this.usedPiles = this.usedFlights = 0
    this.pile = this.flight = undefined
    draw?.(this, moment)
    this.store.look(width * scale, height * scale, Math.ceil(scale - 1e-6))
    this.store.load(this.sheets)
    this.piles.forEach((pile, i) => {
      if (i < this.usedPiles) pile.show()
      else pile.mesh.visible = false
    })
    this.flights.forEach(({ drawing }, i) => {
      if (i < this.usedFlights) drawing.show(width, height)
      else drawing.mesh.visible = false
    })
  }

  sheet: Card['sheet'] = (sheet, x, y, width, height, left = 1, right = 1) => {
    this.sheets.push(sheet)
    this.pile ??= this.nextPile()
    this.pile.add(sheet, x, y, width, height, left, right)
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
    const { banks, exact } = this.stage
    const list = new Sorted(banks)
    const drawing = new SortedDrawing(list, banks, exact)
    drawing.mission()
    this.add(drawing.mesh)
    return { list, drawing }
  }

  private add(mesh: Object3D): void {
    mesh.layers.set(OVER)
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

  turned: Card['turned'] = (number, part, x, y, width, height, angle, opacity = 1) =>
    this.flying().turned(
      EFFECTS,
      number,
      part,
      x,
      y,
      width,
      height,
      (angle * Math.PI) / 1024,
      opacity
    )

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
