import type { Game } from '../../bridge/game.ts'
import type { Camera } from '../parts.ts'

/**
 * The original has records of its views for each resolution (`vconfig0.dat`), and there so much of the
 * world fits on the screen, as `Screen.seen`: 640 x 480, 800 x 600, 1024 x 768 and 1280 x 1024.
 */
const SEEN = [1, 1.25, 1.6, 2]
const LINES = [480, 600, 768, 1024]
/** Records of a resolution, and those in use: normal, high, near, and the one on the way to the globe. */
const [RECORDS, VIEWS] = [5, [0, 2, 3, 4]]
/**
 * Half of 640 x 480. From the point the camera looks at back to the eye, the land around that point, a
 * bit less than it is drawn, and units of the screen for one of `scale`: see app/picture/view.ts.
 */
const [HALF_WIDTH, HALF_HEIGHT, EYE, LAND, ZOOM] = [320, 240, 6500, 42 * 256, 1 / 32]
/** Steps in which less of the world is tried. */
const LESS = 0.05

type Place = [curvature: number, scale: number, pitch: number]
/**
 * While a view changes, the original draws with the size, the pitch and the middle of one step before, but
 * with the present curvature and horizon. So this has the other half of both steps.
 */
export interface Changing extends Camera {
  lateCurvature: number
  nextScale: number
  nextPitch: number
}
export interface View extends Pick<
  Camera,
  'curvature' | 'scale' | 'pitch' | 'centreY' | 'horizon'
> {
  seen: number
}

/**
 * The engine knows only the records of 640 x 480. This leads from there to those for more of the world,
 * blended between two resolutions. The pitch is the same in all.
 */
export class Views {
  private readonly game: Game
  /** For what the ways are, see `widen`. */
  private wanted = 1
  private tall = 0
  /** Where the four views are, and what is added to each of them. */
  private places: Place[] = []
  private ways: View[] = []
  private first: View | undefined

  constructor(game: Game) {
    this.game = game
  }

  /** Other records may stand in memory. */
  forget(): void {
    this.wanted = 1
    this.first = undefined
  }

  /** The normal view, from which the free zoom begins. */
  normal(seen: number): View {
    if (!this.first || seen !== this.first.seen) this.first = this.between(VIEWS[0]!, seen)
    return this.first
  }

  /**
   * Changes a camera so that more of the world is seen in a window which is so many times as high as
   * wide. Gives how much more: in the high view of a tall window there is not enough land.
   */
  widen(camera: Changing, wanted: number, tall: number): number {
    if (wanted === 1) return 1
    if (wanted !== this.wanted || tall !== this.tall) this.read(wanted, tall)
    const { places, ways } = this
    const now: Place = [camera.curvature, camera.nextScale, camera.nextPitch]
    const late: Place = [camera.lateCurvature, camera.scale, camera.pitch]
    const whole = room(places)
    // A mod may have made two views the same
    if (!whole) return 1
    let seen = 1
    // A camera between two views lies between their places, and takes as much of what is added to each
    for (const [i, way] of ways.entries()) {
      const part = room(places.with(i, now)) / whole
      const before = room(places.with(i, late)) / whole
      camera.curvature += way.curvature * part
      camera.horizon += way.horizon * part
      seen += way.seen * part
      camera.scale += way.scale * before
      camera.centreY += way.centreY * before
    }
    // Without the last digits, or the interface would be laid out anew in every picture
    return Math.round(seen * 1e6) / 1e6
  }

  private read(wanted: number, tall: number): void {
    this.wanted = wanted
    this.tall = tall
    const usual = VIEWS.map(view => this.record(0, view))
    this.places = usual.map(({ curvature, scale, pitch }) => [curvature, scale, pitch])
    this.ways = VIEWS.map((view, i) => {
      let seen = wanted
      while (seen > 1 && !covers(this.between(view, seen), tall)) seen = Math.max(seen - LESS, 1)
      return blend(this.between(view, seen), usual[i]!, (more, less) => more - less)
    })
  }

  private between(view: number, seen: number): View {
    // The original has nothing beyond the last one. From there on it is the same view on a larger screen
    const size = Math.min(seen, SEEN.at(-1)!)
    const next = Math.max(
      SEEN.findIndex(one => one >= size),
      1
    )
    const [from, to] = [SEEN[next - 1]!, SEEN[next]!]
    const part = (size - from) / (to - from)
    const [less, more] = [this.record(next - 1, view), this.record(next, view)]
    return { ...blend(less, more, (a, b) => a + (b - a) * part), seen }
  }

  private record(resolution: number, view: number): View {
    const { game } = this
    const at = (resolution * RECORDS + view) * game.sizeOf('view_settings')
    const record = game.view('view_settings', game.engine.address('vconfig_dat_mem') + at)
    return {
      curvature: record.curvature,
      scale: record.scale,
      pitch: record.pitch,
      centreY: record.centre_offset_y,
      // As far from the middle of 480 lines as it is there from the middle of its own
      horizon: record.horizon_row + (LINES[0]! - LINES[resolution]!) / 2,
      seen: SEEN[resolution]!,
    }
  }
}

function blend(a: View, b: View, how: (a: number, b: number) => number): View {
  return {
    curvature: how(a.curvature, b.curvature),
    scale: how(a.scale, b.scale),
    pitch: how(a.pitch, b.pitch),
    centreY: how(a.centreY, b.centreY),
    horizon: how(a.horizon, b.horizon),
    seen: how(a.seen, b.seen),
  }
}

/** Whether a flat view has land up to the upper corners of the window. Round ones end in a horizon. */
function covers({ curvature, scale, pitch, centreY, seen }: View, tall: number): boolean {
  if (curvature) return true
  const down = (-pitch * Math.PI) / 1024
  const above = Math.max(HALF_HEIGHT, HALF_WIDTH * tall) * seen + centreY
  const aside = Math.max(HALF_WIDTH, HALF_HEIGHT / tall) * seen * Math.sin(down)
  const needed = EYE * Math.hypot(above, aside) + LAND * above * Math.cos(down)
  return scale * ZOOM * LAND * Math.sin(down) >= needed
}

/** Six times the room between four places. */
function room([a, b, c, d]: readonly Place[]): number {
  const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] = [a, b, c].map(place =>
    place!.map((value, i) => value - d![i]!)
  ) as [Place, Place, Place]
  return ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)
}
