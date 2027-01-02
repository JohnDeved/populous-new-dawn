/**
 * The clouds in the world. They are worked out on a small picture, each pixel with the distance of what it
 * shows. On the large one that is compared with the world, so whatever stands before a cloud hides it with a
 * sharp edge, and a cloud hides what is behind it.
 */
import {
  bool,
  float,
  Fn,
  If,
  max,
  mix,
  screenUV,
  select,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec4,
  min,
} from 'three/tsl'
import {
  HalfFloatType,
  LinearFilter,
  type Node,
  type NodeMaterial,
  type OrthographicCamera,
  type QuadMesh,
  NearestFilter,
  RedFormat,
  RenderTarget,
  RGFormat,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu'
import type { HdLevel } from '../../parts.ts'
import type { View } from '../view.ts'
import type { Heaven } from './heaven.ts'
import { both, compile, covering, cut } from './light.ts'
import { MIRRORS, SWAYS } from './mirror.ts'
import type { Region } from './region.ts'
import type { Care, Sight } from './sight.ts'

/** So much smaller than the world is the picture, each way, and how exactly it looks. */
const LEVELS = {
  high: { by: 4, steps: 180, finest: 0.0042, toSun: [130, 400, 950] },
  medium: { by: 4, steps: 144, finest: 0.0065, toSun: [180, 700] },
  low: { by: 6, steps: 108, finest: 0.011, toSun: [380] },
} satisfies Record<HdLevel, Size>
type Size = Care & { by: number }
/** The same for those that the sea mirrors, darker and between waves: a smaller picture is enough. */
const MIRRORED: Record<HdLevel, Size> = {
  high: { by: 5, steps: 90, finest: 0.0075, toSun: [180, 700] },
  medium: { by: 8, steps: 64, finest: 0.012, toSun: [380] },
  low: { by: 12, steps: 48, finest: 0.018, toSun: [380] },
}
/**
 * Seen from far out each cloud is only a few pixels wide and needs few steps. There the picture is finer: as fine
 * as the window if it has no more pixels than this.
 */
const PIXELS = { high: 800_000, medium: 800_000, low: 450_000 } satisfies Record<HdLevel, number>
/** It changes at these parts of the way out, coming in and going out. */
const FINER = [0.3, 0.4] as const
/**
 * Each block of so many pixels first asks one look, a cone as wide as the block, from where to where there are clouds at
 * all. So most looks through the free sky are done once for all of them. Not in the finer picture: there a way through
 * the levels is short, and the smallest clouds would lose corners.
 */
const BLOCK = 8
/** While the camera stands each picture that is due draws one of so many parts, from above to below, see rests.ts. */
const PARTS = 4
/** Something so much nearer than a cloud hides it. */
const DEPTH = 120
/** The sky begins so far below the edge of the land, in radians: pixels there have some of it. */
const EDGE = 0.003
/** Places in a small pixel where the world is looked up. */
const CORNERS = [
  [-0.35, -0.35],
  [0.35, -0.35],
  [-0.35, 0.35],
  [0.35, 0.35],
] as const

export class Flock {
  private readonly renderer: WebGPURenderer
  private readonly view: View
  private readonly sight: Sight
  private readonly heaven: Heaven
  private readonly region: Region
  private readonly own: Care & { by: number }
  private readonly most: number
  /** The window, and whether the picture is the finer one. */
  private readonly window = { width: 1, height: 1 }
  private isFine = false
  private readonly target: RenderTarget
  /** The clouds that the sea mirrors, where a pixel of the picture shows it. */
  private readonly sea: { target: RenderTarget; quad: QuadMesh; by: number }

  private readonly seaPixel = uniform(new Vector2())

  private readonly quad: QuadMesh
  /** One pixel of the small picture, as a part of it. */
  private readonly pixel = uniform(new Vector2())
  /** A number for each block, `Sight.reach`, and so large is this picture in blocks. */
  private readonly blocks: RenderTarget
  /** All parts have been drawn at this size. */
  private isWhole = false
  private isMirrored = false

  private readonly scout: QuadMesh
  private readonly part = uniform(new Vector2(1, 1))
  /** From the middle of a block to its corner, as a slope, and half of it more: `Sight.free` is not exact. Or 0. */
  private readonly spread = uniform(0)
  /** The control panel ends here. */
  private readonly left = uniform(0)

  /** `distances`: from the eye, 1 where the camera looks, and beside it the number for `isSky`. */
  constructor(
    renderer: WebGPURenderer,
    view: View,
    sight: Sight,
    heaven: Heaven,
    region: Region,
    distances: RenderTarget['texture'],
    level: HdLevel
  ) {
    this.renderer = renderer
    this.view = view
    this.sight = sight
    this.heaven = heaven
    this.region = region
    const own = (this.own = LEVELS[level])
    this.most = PIXELS[level]
    this.target = new RenderTarget(1, 1, {
      count: 2,
      type: HalfFloatType,
      depthBuffer: false,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
    })
    this.target.textures[1]!.format = RedFormat
    this.blocks = new RenderTarget(1, 1, {
      type: HalfFloatType,
      format: RGFormat,
      depthBuffer: false,
      magFilter: NearestFilter,
      minFilter: NearestFilter,
    })
    const { part, spread } = this
    this.scout = covering(
      Fn(() => vec4(sight.reach(view.slopeAt(screenUV.div(part)).toVar(), spread, own), 0, 1))()
    )
    const seen = Fn(() => {
      const slope = view.slopeAt(screenUV).toVar()
      const land = float(0).toVar()
      for (const [x, y] of CORNERS) {
        const at = screenUV.add(vec2(x, y).mul(this.pixel))
        const { distance, sky } = this.parts(texture(distances, at).level(float(0)).xy.toVar())
        land.assign(max(land, select(sky.greaterThan(0), 1e5, distance)))
      }
      const asked = texture(this.blocks.texture, screenUV.mul(part)).level(float(0)).xy
      const reach = select(spread.greaterThan(0), asked, vec2(0, 1e5)).toVar()
      const all = sight.clouded(slope, land.add(DEPTH), heaven.toSun(slope), reach, own).toVar()
      // Lightning behind them shines most where they are bright
      const flash = heaven.flash(slope).mul(all.rgb.mul(4).add(all.a.oneMinus().mul(0.2)))
      return vec4(all.rgb.add(flash), all.a)
    })()
    // In this order: the second is worked out in the first
    this.quad = covering(both(seen, vec4(sight.far.div(view.back), 0, 0, 1)))
    const care = MIRRORED[level]

    const mirrored = Fn(() => {
      const all = vec4(0, 0, 0, 1).toVar()
      const lowest = float(0).toVar()
      // Also beside water: pixels of the window mix this one with the next, and waves move the place that they ask for
      const ask = (way: Node<'vec2'>) =>
        void lowest.assign(min(lowest, texture(distances, screenUV.add(way)).level(float(0)).y))
      ask(vec2(0))
      for (const [x, y] of CORNERS) {
        const way = vec2(Math.sign(x), Math.sign(y))
        ask(way.mul(this.seaPixel))
        ask(way.mul(vec2(...SWAYS)).mul(0.5))
        // Between those
        ask(
          vec2(x > 0 === y > 0 ? way.x : 0, x > 0 === y > 0 ? 0 : way.y)
            .mul(vec2(...SWAYS))
            .mul(0.3)
        )
      }
      If(lowest.lessThan(-MIRRORS / 2), () => {
        // The same clouds as the eye would see there, if the picture went on over its upper edge
        const up = region.mirrored(view.slopeAt(screenUV)).toVar()

        const clouds = sight.clouded(up, float(1e5), heaven.toSun(up), vec2(0, 1e5), care).toVar()
        const flash = heaven.flash(up).mul(clouds.rgb.mul(4).add(clouds.a.oneMinus().mul(0.2)))
        all.assign(vec4(clouds.rgb.add(flash), clouds.a))
      })
      return all
    })()
    const target = new RenderTarget(1, 1, {
      type: HalfFloatType,
      depthBuffer: false,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
    })
    this.sea = { target, quad: covering(mirrored), by: care.by }
  }

  dispose(): void {
    this.target.dispose()
    this.blocks.dispose()
    this.sea.target.dispose()
    for (const { material } of [this.quad, this.scout, this.sea.quad])
      (material as NodeMaterial).dispose()
  }

  setSize(width: number, height: number): void {
    this.window.width = width
    this.window.height = height
    this.fit()
    const { target, by } = this.sea
    const [wide, high] = [Math.ceil(width / by), Math.ceil(height / by)]
    if (wide !== target.width || high !== target.height) this.isMirrored = false
    target.setSize(wide, high)
    this.seaPixel.value.set(1 / wide, 1 / high)
  }

  private fit(): void {
    const { target, blocks, part, own, pixel, window } = this
    const { width, height } = window
    const fine = Math.max(Math.ceil(Math.sqrt((width * height) / this.most)), 1)
    const by = this.isFine ? Math.min(fine, own.by) : own.by
    const [wide, high] = [Math.ceil(width / by), Math.ceil(height / by)]
    if (wide === target.width && high === target.height) return
    this.isWhole = false
    target.setSize(wide, high)
    pixel.value.set(1 / wide, 1 / high)
    blocks.setSize(Math.ceil(wide / BLOCK), Math.ceil(high / BLOCK))
    part.value.set(wide / BLOCK / blocks.width, high / BLOCK / blocks.height)
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.renderer, this.scout, camera, this.blocks)
    await compile(this.renderer, this.quad, camera, this.target)
    await compile(this.renderer, this.sea.quad, camera, this.sea.target)
  }

  /** The rows of a picture in blocks that are drawn now. */
  private rowsOf(turn: number): [from: number, to: number] {
    const rowOf = (end: number) => Math.round((((turn % PARTS) + end) / PARTS) * this.blocks.height)
    return [rowOf(0), rowOf(1)]
  }

  /**
   * Where clouds are at all. It needs nothing of the world, so it comes before that: the card then works on both at
   * once, and does not wait for these few pixels with their many steps. `turn`: see `draw`.
   */
  find(camera: OrthographicCamera, turn?: number): void {
    this.sight.look()
    const isFine = this.sight.out > FINER[this.isFine ? 0 : 1]
    if (isFine !== this.isFine) {
      this.isFine = isFine
      this.fit()
    }
    const { renderer, target, blocks, view } = this
    const { x, y } = view.zoom.value
    this.spread.value = isFine
      ? 0
      : 1.5 * Math.hypot(BLOCK / target.width / x, BLOCK / target.height / y)
    if (isFine) return
    blocks.scissorTest = false
    const isPart = turn !== undefined && this.isWhole
    if (isPart) {
      const [from, to] = this.rowsOf(turn)
      // A bit more: the rows of both begin at the other end in WebGL 2
      slice(blocks, from - 1, to + 1)
    }
    // Or the other parts would be empty
    renderer.autoClear = !isPart
    try {
      renderer.setRenderTarget(blocks)
      renderer.render(this.scout, camera)
    } finally {
      renderer.autoClear = true
    }
  }

  /**
   * After `find`. Nothing is seen up to `left`, a part of the picture. `turn`: only one of `PARTS` is drawn, each in its
   * turn, and the others stay as they are. `mirrors`: the sea does.
   */
  draw(camera: OrthographicCamera, left: number, mirrors: boolean, turn?: number): void {
    const { renderer, target } = this
    this.left.value = left
    cut(target, left)
    const isPart = turn !== undefined && this.isWhole
    if (isPart) {
      const [from, to] = this.rowsOf(turn)
      slice(target, from * BLOCK, to * BLOCK)
    }
    renderer.autoClear = !isPart
    try {
      renderer.setRenderTarget(target)
      renderer.render(this.quad, camera)
      if (mirrors) this.mirror(camera, left, turn)
      else this.isMirrored = false
    } finally {
      renderer.autoClear = true
    }
    this.isWhole = true
  }

  private mirror(camera: OrthographicCamera, left: number, turn?: number): void {
    const { renderer } = this
    const { target, quad } = this.sea

    cut(target, left)
    const isPart = turn !== undefined && this.isMirrored
    if (isPart) {
      const rowOf = (end: number) => Math.round((((turn % PARTS) + end) / PARTS) * target.height)
      slice(target, rowOf(0), rowOf(1))
    }
    renderer.autoClear = !isPart
    renderer.setRenderTarget(target)
    renderer.render(quad, camera)
    this.isMirrored = true
  }

  /** The light of the clouds at a place, and how much is seen through them. */
  at(place: Node<'vec2'>): Node<'vec4'> {
    return texture(this.target.texture, place).level(float(0)).toVar()
  }

  /** The world with its clouds. `second`: as `distances`. `seen`: from `at`. */
  over(
    colour: Node<'vec3'>,
    place: Node<'vec2'>,
    second: Node<'vec2'>,
    seen = this.at(place)
  ): Node<'vec3'> {
    const { view } = this
    const reach = this.target.textures[1]!
    const all = colour.toVar()
    const there = seen.a.oneMinus().toVar()
    If(there.greaterThan(0.004), () => {
      const far = texture(reach, place).level(float(0)).r.div(there).mul(view.back)
      const slope = view.slopeAt(place).toVar()
      // Below the land there is no sky. But the number of water with much smoke before it can look like that of the sky
      const { distance, sky } = this.parts(second, this.region.isOver(slope, -EDGE))
      const share = smoothstep(-DEPTH, DEPTH, distance.sub(far)).toVar()
      /** What they hide: of a pixel with a sail before the sky only the sky, and the sail stays as strong as it is. */
      const hidden = colour.mul(mix(share, 1, sky)).toVar()
      If(sky.greaterThan(0.02).and(sky.lessThan(0.98)), () => {
        const free = this.heaven.colour(slope).mul(sky).min(colour).toVar()
        hidden.assign(colour.sub(free).mul(share).add(free))
      })
      all.assign(colour.sub(hidden.mul(there)).add(seen.rgb.mul(mix(share, 1, sky))))
    })
    return all
  }

  /**
   * How far the land of a pixel is, in camera units, and how much of it is sky, 0 to 1. At an edge before the
   * sky it is a mixture of both, and the sky counts there as 1 far and -1 bright. See `isSky`.
   */
  private parts(
    second: Node<'vec2'>,
    canBeSky: Node<'bool'> = bool(true)
  ): { distance: Node<'float'>; sky: Node<'float'> } {
    const isSky = second.y.greaterThan(-1.5).and(canBeSky)
    const part = select(isSky, second.y.negate().clamp(0, 1), 0)
    // Nothing is drawn under the control panel. Clouds go on there, or they would end before its edge
    const sky = select(second.x.lessThan(0.001), 1, part).toVar()
    return {
      sky,
      distance: second.x.sub(sky).div(sky.oneMinus().max(0.02)).mul(this.view.back).toVar(),
    }
  }

  /** The sky as the water at a place of the picture mirrors it, with its clouds. */
  before(sky: Node<'vec3'>, place: Node<'vec2'>): Node<'vec3'> {
    // Nothing is drawn under the control panel
    const at = vec2(place.x.max(this.left), place.y)
    const seen = texture(this.sea.target.texture, at).level(float(0)).toVar()
    return sky.mul(seen.a).add(seen.rgb)
  }
}

/** Cuts all but these rows. */
function slice(target: RenderTarget, first: number, last: number): void {
  const [from, to] = [first, last].map(row => Math.min(Math.max(row, 0), target.height)) as [
    number,
    number,
  ]
  if (!target.scissorTest) target.scissor.set(0, 0, target.width, target.height)
  target.scissorTest = true
  target.scissor.y = from
  target.scissor.w = to - from
}
