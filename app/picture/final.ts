/**
 * What lies between the world and the window, if the player wants something there: another number of
 * pixels, smoothed edges, the glass of a tube. Without any of it the card draws into the window.
 */
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { floor, Fn, positionGeometry, texture, uniform, uv, vec2, vec4 } from 'three/tsl'
import {
  type Camera,
  LinearFilter,
  type Material,
  Mesh,
  type Node,
  NodeMaterial,
  PlaneGeometry,
  QuadMesh,
  RenderTarget,
  type Scene,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Looks, Smooth } from '../parts.ts'
import { TubePicture } from './tube.ts'

/** How often a card looks at each pixel for edges. */
const SAMPLES: Partial<Record<Smooth, number>> = { msaa2: 2, msaa4: 4, msaa8: 8 }
/** So many pixels around its place `enlarged` reads. */
const BESIDE = 3
/** The layer of the finished world. */
const SHOWN = 11
/** All browsers with WebGPU have textures of this size. */
const LARGEST = 8192

/** What a picture is made of. */
export interface Parts {
  /** Layers of the scene that are the world, and what lies over them. No world: undefined. */
  world: number | undefined
  over: readonly number[]
  /** Pixels at the left where nothing of the world is seen. */
  left: number
}

export class Final {
  private readonly renderer: WebGPURenderer
  private readonly scene: Scene
  private readonly camera: Camera
  private readonly looks: Looks
  /** Smooths the edges of the world, and shows it behind all that lies over it. */
  private smoothing: QuadMesh | undefined
  private method: { dispose(): void } | undefined
  private shown: Mesh | undefined
  /** The world alone, the same with smooth edges, and all together. */
  private world: RenderTarget | undefined
  private smoothed: RenderTarget | undefined
  private whole: RenderTarget | undefined
  private tube: TubePicture | undefined
  /** What the targets were made for. */
  private made = ''
  private smooth: Smooth = 'off'
  private readonly from = uniform(new Vector2())
  private readonly to = uniform(new Vector2())
  /** A method that takes a moment to load. */
  private smaa: typeof import('three/addons/tsl/display/SMAANode.js') | undefined

  constructor(renderer: WebGPURenderer, scene: Scene, camera: Camera, looks: Looks) {
    this.renderer = renderer
    this.scene = scene
    this.camera = camera
    this.looks = looks
  }

  /** The world goes to the window as it is, and only the card's own four samples smooth it. */
  static isPlain({ sharpness, tube }: Looks, smooth: Smooth): boolean {
    return sharpness === 1 && tube.kind === 'off' && (smooth === 'off' || smooth === 'msaa4')
  }

  /** Another way to smooth edges. */
  async restyle(smooth: Smooth): Promise<void> {
    if (smooth === 'smaa') this.smaa ??= await import('three/addons/tsl/display/SMAANode.js')
    this.smooth = smooth
  }

  /** Pixels of the world for one of the window. `plain`: see `isPlain`. */
  fit(width: number, height: number, plain: boolean): number {
    const { looks, smooth } = this
    const isTube = !plain && looks.tube.kind !== 'off'
    const wanted = looks.sharpness * (smooth === 'ssaa' ? 2 : 1)
    const factor = plain ? 1 : Math.min(wanted, LARGEST / Math.max(width, height))
    const samples = SAMPLES[smooth] ?? 0
    const own = !plain && (factor !== 1 || smooth === 'fxaa' || smooth === 'smaa' || !isTube)
    const made = `${width} ${height} ${factor} ${plain} ${smooth} ${isTube}`
    if (made === this.made) return factor
    this.made = made
    this.drop()
    if (own) {
      const [wide, high] = [Math.round(width * factor), Math.round(height * factor)]
      this.world = target(wide, high, samples)
      this.from.value.set(wide, high)
      this.to.value.set(width, height)
      this.build(this.world, factor)
    }
    if (isTube) {
      this.whole = target(width, height, own ? 0 : samples)
      this.tube = new TubePicture(this.renderer)
    }
    return factor
  }

  private drop(): void {
    this.world?.dispose()
    this.smoothed?.dispose()
    this.whole?.dispose()
    this.tube?.dispose()
    this.world = this.smoothed = this.whole = this.tube = undefined
    this.method?.dispose()
    ;(this.smoothing?.material as Material)?.dispose()
    this.smoothing = this.method = undefined
    if (!this.shown) return
    this.scene.remove(this.shown)
    this.shown.geometry.dispose()
    ;(this.shown.material as Material).dispose()
    this.shown = undefined
  }

  private build(world: RenderTarget, factor: number): void {
    const { smooth, smaa } = this
    let source = texture(world.texture)
    if (smooth === 'fxaa' || (smooth === 'smaa' && smaa)) {
      const size = [world.width, world.height] as const
      const smoothed = smooth === 'fxaa' ? fxaa(source) : smaa!.smaa(source)
      if ('setSize' in smoothed) {
        // It would take the size of the window
        const { setSize } = smoothed
        smoothed.setSize = () => setSize.call(smoothed, ...size)
      }
      this.method = smoothed
      this.smoothed = target(...size, 0, false)
      this.smoothing = new QuadMesh(covering(smoothed as unknown as Node<'vec4'>))
      source = texture(this.smoothed.texture)
    }
    const read = (place: Node<'vec2'>) => source.sample(place).rgb
    // Drawn together with what lies over it: a pass of its own would miss the samples of the window
    const material = covering(
      Fn(() => {
        if (factor === 1) return vec4(read(here()), 1)
        return vec4(factor < 1 ? enlarged(read, this.from) : shrunk(read, this.to), 1)
      })()
    )
    material.vertexNode = vec4(positionGeometry.xy, 1, 1)
    this.shown = new Mesh(new PlaneGeometry(2, 2), material)
    this.shown.frustumCulled = false
    this.shown.layers.set(SHOWN)
    this.shown.renderOrder = -1
    this.scene.add(this.shown)
  }

  /** Draws the picture. `fit` comes first. */
  draw({ world: layer, over, left }: Parts, scale: number): void {
    const { renderer, scene, camera, world, whole, smoothed, looks } = this
    const out = world ?? whole
    if (layer === undefined || (!world && !left)) {
      // All of it at once
      camera.layers.disableAll()
      if (layer !== undefined) camera.layers.enable(layer)
      for (const one of over) camera.layers.enable(one)
      renderer.setRenderTarget(whole ?? null)
      renderer.render(scene, camera)
    } else {
      // The first pixels of the world are also mixed with those beside them
      const from = world ? Math.floor((left * world.width) / this.to.value.x) - BESIDE : left
      this.cut(out, Math.max(from, 0))
      camera.layers.set(layer)
      renderer.setRenderTarget(out ?? null)
      renderer.render(scene, camera)
      this.cut(out, 0)
      if (smoothed) {
        renderer.setRenderTarget(smoothed)
        this.smoothing!.render(renderer)
      }
      // Without a picture of its own the world is there already
      renderer.autoClear = Boolean(world)
      camera.layers.set(SHOWN)
      for (const one of over) camera.layers.enable(one)
      renderer.setRenderTarget(whole ?? null)
      renderer.render(scene, camera)
      renderer.autoClear = true
    }
    if (whole) this.tube!.show(whole.texture, looks.tube, scale)
    renderer.setRenderTarget(null)
  }

  /** Builds the shaders for where the scene is drawn. */
  async prepare(): Promise<void> {
    const { renderer, scene, camera } = this
    camera.layers.enableAll()
    for (const mesh of scene.children) mesh.visible = true
    renderer.setRenderTarget(this.world ?? this.whole ?? null)
    const done = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    await done
  }

  /** Nothing is drawn left of this pixel. */
  private cut(on: RenderTarget | undefined, left: number): void {
    const { renderer } = this
    if (on) {
      on.scissorTest = left > 0
      on.scissor.set(left, 0, on.width - left, on.height)
      return
    }
    const { width, height } = renderer.domElement
    renderer.setScissor(left, 0, width - left, height)
    renderer.setScissorTest(left > 0)
  }
}

/** Lies over the whole target. */
function covering(colour: Node<'vec4'>): NodeMaterial {
  const material = new NodeMaterial()
  material.depthTest = material.depthWrite = false
  material.fragmentNode = colour
  return material
}

const target = (width: number, height: number, samples: number, depthBuffer = true) =>
  new RenderTarget(width, height, {
    samples,
    depthBuffer,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  })

/** Place on the picture, 0, 0 at the left top. */
const here = () => vec2(uv().x, uv().y.oneMinus())

type Read = (place: Node<'vec2'>) => Node<'vec3'>

/** The mean of the pixels that one of the window covers, up to four each way. */
function shrunk(read: Read, size: Node<'vec2'>): Node<'vec3'> {
  const at = (x: number, y: number) => read(here().add(vec2(x, y).div(size)))
  return at(-0.25, -0.25).add(at(0.25, -0.25)).add(at(-0.25, 0.25)).add(at(0.25, 0.25)).div(4)
}

/** A curve through the pixels, sharper than a straight line between two (Catmull and Rom). */
function enlarged(read: Read, size: Node<'vec2'>): Node<'vec3'> {
  const at = here().mul(size).toVar()
  const middle = floor(at.sub(0.5)).add(0.5).toVar()
  const f = at.sub(middle).toVar()
  const first = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toVar()
  const own = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1)
  const next = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)).toVar()
  const last = f.mul(f).mul(f.mul(0.5).sub(0.5)).toVar()
  // The card reads the two in the middle at once. The corners count next to nothing
  const both = own.add(next).toVar()
  const between = middle.add(next.div(both)).div(size).toVar()
  const [before, after] = [middle.sub(1).div(size).toVar(), middle.add(2).div(size).toVar()]
  const parts = [
    [vec2(between.x, before.y), both.x.mul(first.y)],
    [vec2(before.x, between.y), first.x.mul(both.y)],
    [between, both.x.mul(both.y)],
    [vec2(after.x, between.y), last.x.mul(both.y)],
    [vec2(between.x, after.y), both.x.mul(last.y)],
  ] as const
  const sum = vec4(0).toVar()
  for (const [place, weight] of parts) sum.addAssign(vec4(read(place), 1).mul(weight))
  return sum.rgb.div(sum.a).clamp(0, 1)
}
