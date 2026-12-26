/** Lets the interface draw with the graphics card: models in a pane, and what flies over all. */
import { Color, OrthographicCamera, Scene, type WebGPURenderer } from 'three/webgpu'
import type { Card, Moment, Picture } from '../parts.ts'
import { EFFECTS } from './banks.ts'
import { Sorted, SortedDrawing } from './sorted.ts'
import type { Stage } from './stage.ts'

type Draw = Parameters<Picture['drawOver']>[1]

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

export class Over implements Card {
  private readonly stage: Stage
  private readonly list: Sorted
  private readonly drawing: SortedDrawing
  private readonly scene = new Scene()
  private readonly waiting = new Map<HTMLCanvasElement, Draw>()
  /** Direct3D 5 had the middle of a pixel on the whole number. */
  private readonly pixel: number

  constructor(stage: Stage) {
    this.stage = stage
    this.list = new Sorted(stage.banks)
    this.drawing = new SortedDrawing(this.list, stage.banks, stage.exact)
    this.pixel = stage.exact ? 0.5 : 0
    this.scene.add(this.drawing.mesh)
  }

  mission(): void {
    this.drawing.mission()
  }

  add(target: HTMLCanvasElement, draw: Draw): void {
    this.waiting.set(target, draw)
  }

  flush(moment: Moment): void {
    const { renderer } = this.stage
    const { width, height } = renderer.domElement
    for (const [target, draw] of this.waiting) {
      if (target.width !== width || target.height !== height)
        Object.assign(target, { width, height })
      this.list.clear()
      this.list.begin(0, 0, 0)
      draw(this, moment)
      this.drawing.show(moment.screen.width, moment.screen.height)
      drawOn(renderer, this.scene, target)
    }
    this.waiting.clear()
  }

  picture: Card['picture'] = (number, x, y, width, height, opacity = 1, tint = undefined) =>
    this.list.picture(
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
    this.list.turned(EFFECTS, number, part, x, y, width, height, (angle * Math.PI) / 1024, opacity)

  triangle(corners: ArrayLike<number>, tile: number, light: number, opacity: number): void {
    const { list, pixel } = this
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
