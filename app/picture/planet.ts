/**
 * Far out people and buildings of 2D-HD are too small to know them. There the marks of the original's world
 * view lie on the ball: what is seen of enemies and in the fog follows the same rules.
 */
import type { Moment } from '../parts.ts'
import { enlarged } from '../screen.ts'
import { Flat } from './flat.ts'
import { Marks, type OnScreen } from './marks.ts'
import { type Layer, ON_WORLD, PASS, type Stage } from './stage.ts'
import { ramp, ZOOM } from './view.ts'

/** The eye is so many octaves farther away than in the normal view when marks of people come, and those of buildings. */
const PEOPLE = [1.35, 1.8] as const
const BUILDINGS = [1.25, 1.6] as const
/** Cells from the camera in which something can be seen: up to the edge of the ball. */
const EDGE = 52
/** A mark is seen until the ball hides so much of its place, in camera units. */
const BEHIND = 30
/**
 * Icons fade on this way to the edge of the ball, in parts of its size. There the land is so narrow that they would
 * all lie on each other.
 */
const RIM = [0.004, 0.022] as const
/** Roofs are about so high, in camera units, and half an icon in units of the screen. */
const [ROOF, HALF] = [330, 8]

/** So much of people and effects themselves shows: they go while their marks come. */
export const beforeMarks = ({ hd, view }: Pick<Stage, 'hd' | 'view'>): number =>
  hd ? 1 - ramp(PEOPLE, view.out) : 1

export function planet(stage: Stage): Layer {
  const { scene, banks, exact, view } = stage
  const flat = new Flat(banks, exact)
  const place = new OnBall(stage)
  const marks = new Marks({ ...stage, disc: place }, flat)
  flat.mesh.layers.set(ON_WORLD)
  flat.mesh.renderOrder = PASS.over
  flat.mesh.name = 'marks'
  scene.add(flat.mesh)
  const own = {} as Moment
  return {
    mission: () => marks.mission(),
    draw(moment) {
      const [people, buildings] = [ramp(PEOPLE, view.out), ramp(BUILDINGS, view.out)]
      flat.clear()
      if (stage.hd && (people || buildings)) {
        const screen = enlarged(moment.screen, moment.screen.seen)
        Object.assign(own, moment).screen = screen
        place.look(moment)
        marks.fades = { people, buildings, ranges: false }
        marks.draw(own)
      }
      const { width, height, seen } = moment.screen
      flat.show(width / seen, height / seen)
    },
  }
}

/** Where a place of the map is on the ball, in units of the interface. */
class OnBall implements OnScreen {
  x = 0
  y = 0
  readonly centre = { x: 0, y: 0 }
  readonly flat = 0
  readonly edge = EDGE
  radius = 0
  readonly found = { x: 0, y: 0 }
  private readonly stage: Pick<Stage, 'view' | 'ground'>
  private seen = 1

  constructor(stage: OnBall['stage']) {
    this.stage = stage
  }

  look({ camera, screen }: Moment): void {
    const { view } = this.stage
    const { radius } = view
    this.x = camera.x
    this.y = camera.y
    this.seen = screen.seen
    const size = (camera.scale * ZOOM) / screen.seen
    const { x: under, y: before } = view.core.value
    this.centre.x = ((screen.panel + screen.width) / 2 + camera.centreX) / screen.seen
    this.centre.y =
      (screen.height / 2 + camera.centreY) / screen.seen + (Math.max(under, 0) / before) * size
    const free = under * under + before * before - radius.value ** 2
    this.radius = (radius.value / Math.sqrt(Math.max(free, 1))) * size
  }

  shows(x: number, y: number): boolean {
    return this.find(x, y) && !this.stage.view.isHidden(BEHIND)
  }
  locate(x: number, y: number): { x: number; y: number } {
    this.find(x, y)
    return this.found
  }
  /** An icon stands with its foot over the roof. */
  above(x: number, y: number): { x: number; y: number } {
    this.find(x, y, ROOF)
    this.found.y -= HALF
    return this.found
  }
  near(): number {
    const { inner } = this.stage.view
    return Math.min(Math.max((inner - RIM[0]) / (RIM[1] - RIM[0]), 0), 1)
  }
  clamped = (x: number, y: number): { x: number; y: number } => this.locate(x, y)

  private find(x: number, y: number, over = 0): boolean {
    const { view, ground } = this.stage
    if (!view.locate(x, y, ground.heightAt(x, y) + over)) return false
    this.found.x = view.found.x / this.seen
    this.found.y = view.found.y / this.seen
    return true
  }
}
