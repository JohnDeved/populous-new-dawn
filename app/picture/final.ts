/**
 * What lies between the world and the window, if the player wants something there: another number of
 * pixels, smoothed edges, the glass of a tube. Without any of it the card draws into the window.
 */
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import {
  float,
  floor,
  Fn,
  mix,
  positionGeometry,
  texture,
  uniform,
  uv,
  vec2,
  vec4,
} from 'three/tsl'
import {
  type BufferGeometry,
  type Camera,
  LinearFilter,
  type Material,
  Mesh,
  type Node,
  NodeMaterial,
  PlaneGeometry,
  QuadMesh,
  RenderTarget,
  Scene,
  Vector2,
  type Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import { late } from '../late.ts'
import type { Looks, Smooth } from '../parts.ts'
import type { Hd } from './hd/hd.ts'
import { sharpnessFor } from './looks.ts'
import { ON_GROUND, SHOWN } from './stage.ts'
import type { Own } from './own.ts'
import { TubePicture } from './tube.ts'

export const smaaFile = late(() => import('three/addons/tsl/display/SMAANode.js'))

/** How often a card looks at each pixel for edges. */
const SAMPLES: Partial<Record<Smooth, number>> = { msaa2: 2, msaa4: 4, msaa8: 8 }
/** So many pixels around its place `enlarged` reads. */
const BESIDE = 3
/** The world is never wider or higher. Some cards have less. */
const LARGEST = 8192
/** On the level Low of 2D-HD the world has no more pixels than this. */
const FEW = 2.4e6

type RenderMesh = NonNullable<Parameters<WebGPURenderer['setRenderObjectFunction']>[0]>
/** What we need of the inside of Three.js. */
interface Inner {
  _currentRenderContext: Pass
  backend: { updateScissor(pass: Pass): void }
}
interface Pass {
  scissorValue: Vector4
  width: number
  height: number
}

export class Final {
  private readonly renderer: WebGPURenderer
  private readonly scene: Scene
  private readonly camera: Camera
  private readonly looks: Looks
  private readonly mods: Own
  /** Smooths the edges of the world, and shows it behind all that lies over it. */
  private smoothing: QuadMesh | undefined
  private method: { dispose(): void } | undefined
  private readonly shown: Mesh[] = []
  /** The world alone, the same with smooth edges, and all together. */
  private world: RenderTarget | undefined
  private smoothed: RenderTarget | undefined
  private whole: RenderTarget | undefined
  private tube: TubePicture | undefined
  /** The world of 2D-HD has light, which this turns into colours. */
  hd: Hd | undefined
  private developed: RenderTarget | undefined
  private developing: Scene | undefined
  /** The meshes of the last step, for each of `Hd.finished.sets`. */
  private readonly sets: { upper: Mesh; lower: Mesh; watery: Mesh }[] = []
  /** The method that is there: another than the chosen one if that could not be loaded. */
  smooth: Exclude<Smooth, 'automatic'> = 'off'
  /** What the targets were made for: the method, and whether the world is enlarged or shrunk. */
  private made: Smooth = 'off'
  private madeFor: Hd | undefined
  /** The land tells it only after it is painted. */
  private shores: Hd['shores']
  private way: number | undefined
  private edition = 0
  private readonly largest: number
  private readonly from = uniform(new Vector2())
  private readonly to = uniform(new Vector2())
  /** A method that takes a moment to load. */
  private smaa: typeof import('three/addons/tsl/display/SMAANode.js') | undefined

  constructor(renderer: WebGPURenderer, scene: Scene, camera: Camera, looks: Looks, mods: Own) {
    this.mods = mods
    this.renderer = renderer
    this.scene = scene
    this.camera = camera
    this.looks = looks
    this.largest = Math.min(LARGEST, largestOf(renderer))
    forget(renderer)
  }

  /** The world goes to the window as it is, and only the card's own four samples smooth it. */
  static isPlain({ sharpness, tube, hd }: Looks, smooth: Smooth, mods: Own): boolean {
    if (hd !== 'off' || mods.shaded('world')) return false
    return (
      (sharpness === 'auto' || sharpness === 1) &&
      tube.kind === 'off' &&
      (smooth === 'off' || smooth === 'msaa4')
    )
  }

  /** Another way to smooth edges. Its file is there. */
  async restyle(smooth: Exclude<Smooth, 'automatic'>): Promise<void> {
    if (smooth === 'smaa') this.smaa = await smaaFile()
    this.smooth = smooth
  }

  /** Pixels of the world for one of the window: `sharpness`, or what the card allows. `plain`: see `isPlain`. */
  fit(width: number, height: number, plain: boolean, sharpness: number): number {
    const { looks, smooth, hd } = this
    this.fitted = [width, height, plain, sharpness]
    if (this.isCompiling) return this.factor
    const { edition } = this.mods
    const isShaded = this.mods.shaded('world')
    const isTube = !plain && looks.tube.kind !== 'off'
    const wanted = sharpness * (smooth === 'ssaa' ? 2 : 1)
    const few = hd?.level === 'low' ? Math.sqrt(FEW / (width * height)) : Infinity
    const factor = plain ? 1 : Math.min(wanted, few, this.largest / Math.max(width, height))
    const isOther = factor !== 1 || smooth === 'fxaa' || smooth === 'smaa' || isShaded || !isTube
    const own = Boolean(hd) || (!plain && isOther)
    // While the card has too much to do 'auto' can become less. Other shaders then would only add to it
    const isAuto = looks.sharpness === 'auto'
    const canShrink = isAuto && sharpnessFor(looks, width, height, 1) < 1
    // In a small window only a weak card gets fewer pixels. The last step then reads between them by itself
    const change = isAuto && !canShrink ? Math.max(factor, 1) : factor
    const way = own ? Math.sign(change - 1) || (canShrink ? -1 : 0) : undefined
    const isSame =
      smooth === this.made && way === this.way && hd === this.madeFor && hd?.shores === this.shores
    if (!isSame || edition !== this.edition || isTube !== Boolean(this.tube)) {
      this.drop()
      this.edition = edition
      this.made = smooth
      this.madeFor = hd
      this.shores = hd?.shores
      this.way = way
      const samples = SAMPLES[smooth] ?? 0
      if (way !== undefined) {
        this.world = hd ? hd.target(samples) : target(samples)
        this.build(this.world, way)
      }
      if (isTube) {
        this.whole = target(own ? 0 : samples)
        this.tube = new TubePicture(this.renderer)
      }
    }
    const wide = Math.round(width * factor)
    const high = Math.round(height * factor)
    this.world?.setSize(wide, high)
    this.smoothed?.setSize(wide, high)
    this.developed?.setSize(wide, high)
    hd?.setSize(wide, high, way === 0 && factor < 1)
    this.whole?.setSize(width, height)
    this.from.value.set(wide, high)
    this.to.value.set(width, height)
    return (this.factor = factor)
  }

  private fitted: Parameters<Final['fit']> = [1, 1, true, 1]
  private factor = 1
  /**
   * Shaders are being built. Until then the world cannot be drawn, because the scene also shows what has nothing to
   * draw yet. And the targets stay as they are: a shader whose target is gone, or has another size, is lost.
   */
  isCompiling = false

  private drop(): void {
    this.world?.dispose()
    this.developed?.dispose()
    this.developed = this.developing = undefined
    this.smoothed?.dispose()
    this.whole?.dispose()
    this.tube?.dispose()
    this.world = this.smoothed = this.whole = this.tube = undefined
    this.method?.dispose()
    ;(this.smoothing?.material as Material)?.dispose()
    this.smoothing = this.method = undefined
    this.sets.length = 0
    for (const mesh of this.shown.splice(0)) {
      mesh.removeFromParent()
      // The other geometry belongs to the land
      if (mesh.geometry instanceof PlaneGeometry) mesh.geometry.dispose()
      ;(mesh.material as Material).dispose()
    }
  }

  /** `way`: the world has fewer pixels than the window (-1), as many (0) or more (1). */
  private build(world: RenderTarget, way: number): void {
    const { smooth, smaa, hd } = this
    let source = texture(world.texture)
    const filters = smooth === 'fxaa' || (smooth === 'smaa' && smaa)
    if (hd && (way || filters)) {
      // What follows works with colours of the screen
      this.developed = target(0, false)
      // For who measures the passes
      this.developed.texture.name = 'last step'
      this.developing = new Scene()
      this.finish(hd, this.developing)
      source = texture(this.developed.texture)
    }
    if (filters) {
      const smoothed = smooth === 'fxaa' ? fxaa(source) : smaa!.smaa(source)
      if ('setSize' in smoothed) {
        // It would take the size of the window
        const { setSize } = smoothed
        smoothed.setSize = () => setSize.call(smoothed, world.width, world.height)
      }
      this.method = smoothed
      this.smoothed = target(0, false)
      this.smoothing = new QuadMesh(covering(smoothed as unknown as Node<'vec4'>))
      source = texture(this.smoothed.texture)
    }
    const read = (place: Node<'vec2'>) => source.sample(place).rgb
    if (hd && !this.developed) {
      this.finish(hd, this.scene, colour => this.mods.colour('world', colour))
      return
    }
    const seen = () =>
      !way ? read(here()) : way < 0 ? enlarged(read, this.from) : shrunk(read, this.to)
    this.show(this.scene, () => this.mods.colour('world', seen()), WHOLE)
  }

  /** The world of 2D-HD in colours of the screen. Where there is no water a shorter shader is enough. */
  private finish(hd: Hd, scene: Scene, last = (colour: Node<'vec3'>) => colour): void {
    const { shores } = this
    const { shown, sets, split } = hd.finished
    if (!shores) {
      this.show(scene, () => last(shown.rgb), WHOLE)
      return
    }
    const { x, y } = positionGeometry
    /** From -1 to 1 in the rows between two parts of the picture, 0 above and 1 below. */
    const rows = (from: Node<'float'>, to: Node<'float'>) =>
      vec4(x, mix(to, from, y.mul(0.5).add(0.5)).mul(-2).add(1), 1, 1)
    for (const { upper, lower, watery } of sets) {
      this.sets.push({
        upper: this.show(scene, () => last(upper.rgb), rows(float(0), split)),
        lower: this.show(scene, () => last(lower.rgb), rows(split, float(1))),
        watery: this.show(scene, () => last(watery.rgb), shores.vertexNode, shores.geometry, -0.9),
      })
    }
  }

  /** Drawn together with what lies over the world: a pass of its own would miss the samples of the window. */
  private show(
    scene: Scene,
    seen: () => Node<'vec3'>,
    place: Node<'vec4'>,
    geometry: BufferGeometry = new PlaneGeometry(2, 2),
    order = -1
  ): Mesh {
    const material = covering(Fn(() => vec4(seen(), 1))())
    material.vertexNode = place
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.layers.set(SHOWN)
    mesh.renderOrder = order
    scene.add(mesh)
    this.shown.push(mesh)
    return mesh
  }

  /**
   * Draws the picture. `fit` comes first. `layer` is the world, if there is one, and those in `over`
   * lie over it. Nothing of the world is seen in the first pixels, up to `left`.
   */
  draw(layer: number | undefined, over: readonly number[], left: number, scale: number): void {
    const { renderer, scene, camera, whole, smoothed, looks, hd } = this
    // Only the ground has light. The world view and other screens are drawn as ever
    const world = hd && layer !== ON_GROUND ? undefined : this.world
    if (layer !== undefined && world) {
      // The first pixels of the world are also mixed with those beside them
      const from = Math.floor((left * world.width) / this.to.value.x) - BESIDE
      hd?.before()
      this.cut(world, Math.max(from, 0))
      camera.layers.set(layer)
      renderer.setRenderTarget(world)
      renderer.render(scene, camera)
      this.cut(world, 0)
      hd?.after()
      if (hd) {
        const { fits } = hd.finished
        for (const [i, set] of this.sets.entries()) {
          set.upper.visible = set.lower.visible = i === fits
          // Far above the sea no pixel mirrors the sky. The water shader would discard them all.
          set.watery.visible = i === fits && hd.water.mirrors.value > 0
        }
      }
      if (this.developed) {
        camera.layers.set(SHOWN)
        this.cut(this.developed, Math.max(from, 0))
        renderer.setRenderTarget(this.developed)
        renderer.render(this.developing!, camera)
      }
      if (smoothed) {
        renderer.setRenderTarget(smoothed)
        this.smoothing!.render(renderer)
      }
    }
    // All in one pass. For a second one the card would write all samples into its memory, and read them again
    camera.layers.disableAll()
    const behind = world ? SHOWN : layer
    if (behind !== undefined) camera.layers.enable(behind)
    for (const one of over) camera.layers.enable(one)
    this.cut(whole, behind === undefined ? 0 : left)
    this.behind = behind
    if (left) renderer.setRenderObjectFunction(this.uncut)
    renderer.setRenderTarget(whole ?? null)
    renderer.render(scene, camera)
    renderer.setRenderObjectFunction(null)
    this.cut(whole, 0)
    if (whole) this.tube!.show(whole.texture, looks.tube, scale)
    renderer.setRenderTarget(null)
  }

  /** The layer that `cut` holds for. */
  private behind: number | undefined
  /** Draws a mesh. The first one that lies over the world has all of the window again. */
  private readonly uncut: RenderMesh = (mesh, ...rest) => {
    const { renderer, behind } = this
    if (behind !== undefined && !mesh.layers.isEnabled(behind)) {
      this.behind = undefined
      const { backend, _currentRenderContext: pass } = renderer as unknown as Inner
      pass.scissorValue.set(0, 0, pass.width, pass.height)
      backend.updateScissor(pass)
    }
    renderer.renderObject(mesh, ...rest)
  }

  /** Builds the shaders of these layers. Else the first picture that needs one would wait for it. */
  async prepare(layers: readonly number[], over: readonly number[]): Promise<void> {
    const { hd } = this
    // It may have come just now
    if (hd !== this.madeFor || hd?.shores !== this.shores) this.fit(...this.fitted)
    this.isCompiling = true
    try {
      await this.compileAll(layers, over)
    } finally {
      this.isCompiling = false
    }
  }
  private async compileAll(layers: readonly number[], over: readonly number[]): Promise<void> {
    const { hd } = this
    const { world, whole } = this
    if (hd && world) {
      const ground = layers.filter(layer => layer === ON_GROUND)
      if (ground.length) {
        await this.compile(ground, world)
        await hd.prepare()
        if (this.developing) await this.compile([SHOWN], this.developed, this.developing)
      }
      await this.compile([...layers.filter(layer => layer !== ON_GROUND), ...over], whole)
      await this.compile([SHOWN, ...over], whole)
      return
    }
    await this.compile([...layers, ...(world ? [] : over)], world ?? whole)
    if (world) await this.compile([SHOWN, ...over], whole)
  }
  private async compile(
    layers: readonly number[],
    on: RenderTarget | undefined,
    scene = this.scene
  ): Promise<void> {
    const { renderer, camera } = this
    camera.layers.disableAll()
    for (const one of layers) camera.layers.enable(one)
    const hidden = scene.children.filter(mesh => !mesh.visible && mesh.layers.test(camera.layers))
    for (const mesh of hidden) mesh.visible = true
    const { depth } = renderer
    renderer.setRenderTarget(on ?? null)
    // It asks here and not the target, and then builds shaders that no picture can use
    if (on) renderer.depth = on.depthBuffer
    const done = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    renderer.depth = depth
    try {
      await done
    } finally {
      // Who has nothing to show yet has no number of instances, and one such mesh stops a whole picture
      for (const mesh of hidden) mesh.visible = false
    }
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

/** So many pixels along one side is the most that this card can draw into. */
function largestOf({ backend }: WebGPURenderer): number {
  const { device, gl } = backend as { device?: GPUDevice; gl?: WebGL2RenderingContext }
  if (device) return device.limits.maxTextureDimension2D
  return Math.min(
    gl!.getParameter(gl!.MAX_TEXTURE_SIZE),
    gl!.getParameter(gl!.MAX_RENDERBUFFER_SIZE)
  )
}

/**
 * The samples and the depth of the window never go into the card's memory: each picture is one pass, and what is
 * seen is resolved in it. Three.js has this choice only for its own targets.
 */
function forget({ backend }: WebGPURenderer): void {
  const inner = backend as unknown as { [DESCRIBE]?: () => WindowPass }
  const describe = inner[DESCRIBE]
  if (!describe) return
  const discard = { get: () => 'discard', set: () => {}, configurable: true }
  inner[DESCRIBE] = () => {
    const pass = describe.call(inner)
    const { colorAttachments, depthStencilAttachment: depth } = pass
    if (colorAttachments[0].resolveTarget)
      Object.defineProperty(colorAttachments[0], 'storeOp', discard)
    if (depth) Object.defineProperty(depth, 'depthStoreOp', discard)
    return pass
  }
}
/** Only WebGPU has it. */
const DESCRIBE = '_getDefaultRenderPassDescriptor'
interface WindowPass {
  colorAttachments: [GPURenderPassColorAttachment]
  depthStencilAttachment?: GPURenderPassDepthStencilAttachment
}

/** `fit` gives it its size. */
const target = (samples: number, depthBuffer = true) =>
  new RenderTarget(1, 1, {
    samples,
    depthBuffer,
    // Nobody reads them. A card that draws in tiles then never writes them into its memory
    storeMultisampledColorBuffer: false,
    storeMultisampledDepthBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  })

/** Lies over the whole picture. */
const WHOLE = vec4(positionGeometry.xy, 1, 1)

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
