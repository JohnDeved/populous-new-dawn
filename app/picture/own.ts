/**
 * What mods add to the picture: tiles, shades and layers. It outlives a lost graphics card, and every
 * layer is made again on the next one.
 */
import {
  cos,
  dot,
  float,
  floor,
  max,
  mod,
  normalGeometry,
  normalize,
  positionGeometry,
  sin,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  type BufferGeometry,
  Color,
  DoubleSide,
  type Material,
  Mesh,
  type Node,
  type NodeBuilder,
  NoBlending,
  NodeMaterial,
  NormalBlending,
  type Object3D,
  Vector4,
} from 'three/webgpu'
import type { Tick } from '../../bridge/clock.ts'
import { late } from '../late.ts'
import type { Complain, Moment, OwnPicture, Part, Shade, Shaded, Thing, World } from '../parts.ts'
import type * as Kit from './kit.ts'
import { MAP } from './ground.ts'
import type { Hd } from './hd/hd.ts'
import { toLight } from './hd/light.ts'
import { readPng } from './png.ts'
import { PASS, type Stage } from './stage.ts'

const kitFile = late(() => import('./kit.ts'))

const ROUND = Math.PI / 1024
/** Texels along each side of a tile. */
const TILE = 32
/** So far a thing comes forward, in units of depth, or the ground at its foot would cover it. */
const FORWARD = 200
/** Light on a thing in one colour: where it comes from, and what is left without it. */
const [SUN, SHADOW] = [vec3(-0.4, 0.8, -0.45), 0.55]

/** By the fragmentNode of a thing: its colour in the light of 2D-HD. */
type Lights = WeakMap<Node, (hd: Hd) => Node<'vec3'>>

interface OwnShade {
  what: Shaded
  shade: Shade
  complain: Complain
  off: boolean
}
interface OwnLayer {
  make: (world: World) => Part
  complain: Complain
  /** On the present card. */
  part?: Part | undefined
  meshes: Object3D[]
}

export class Own implements OwnPicture {
  /** Colours of tiles by their numbers. */
  readonly tiles = new Map<number, Uint8ClampedArray>()
  /** Counts the changes of the shades: another one, and the shaders are old. */
  edition = 0
  /** Something of `tiles` or the shades is different. */
  changed = (_tiles: boolean) => {}
  private readonly shades = new Set<OwnShade>()
  private readonly layers = new Set<OwnLayer>()
  private stage: Stage | undefined
  private kit: typeof Kit | undefined
  /** The light in the shaders, and the number of its changes. */
  private hd: Hd | undefined
  private dresses = 0
  /** Materials of mods that fit 2D-HD, each with the number of the light in its shader. */
  private readonly fitted = new WeakMap<Material, number>()
  private readonly lights: Lights = new WeakMap()

  readonly read = async (png: Uint8Array) => {
    const { width, height, data } = await readPng(png)
    return { width, height, pixels: new Uint8ClampedArray(data) }
  }

  tile(number: number, { width, height, pixels }: Parameters<OwnPicture['tile']>[1]): () => void {
    if (width !== TILE || height !== TILE) throw new Error('A tile has 32 x 32 texels')
    this.tiles.set(number, pixels)
    this.changed(true)
    return () => {
      if (this.tiles.get(number) !== pixels) return
      this.tiles.delete(number)
      this.changed(true)
    }
  }

  shade(what: Shaded, shade: Shade, complain: Complain): () => void {
    const one = { what, shade, complain, off: false }
    this.shades.add(one)
    this.renew()
    return () => {
      if (this.shades.delete(one)) this.renew()
    }
  }
  private renew() {
    void this.load().then(() => {
      this.edition++
      this.changed(false)
    })
  }

  /** Whether somebody changes the colours of this. */
  shaded(what: Shaded): boolean {
    for (const one of this.shades) if (one.what === what && !one.off && this.kit) return true
    return false
  }
  /** The colour after all shades. Without one it is the same node, so the shader stays as it was. */
  colour(what: Shaded, given: Node<'vec3'>): Node<'vec3'> {
    let colour = given
    if (!this.kit) return colour
    for (const one of this.shades) {
      if (one.what !== what || one.off) continue
      try {
        const other = one.shade(colour, this.kit) as Node<'vec3'> | undefined
        if (!other?.isNode) throw new Error('A shade has to give a colour, made with kit.tsl')
        colour = other
      } catch (error) {
        one.off = true
        one.complain(error, `shade ${what}`)
      }
    }
    return colour
  }

  layer(make: (world: World) => Part, complain: Complain): () => void {
    const one: OwnLayer = { make, complain, meshes: [] }
    this.layers.add(one)
    void this.load().then(() => this.begin(one))
    return () => {
      this.end(one)
      this.layers.delete(one)
    }
  }

  /** The layers of a new card. */
  open(stage: Stage): void {
    this.stage = stage
    for (const one of this.layers) {
      one.meshes = []
      this.begin(one)
    }
  }
  mission = () => this.each('mission')
  tick: NonNullable<Part['tick']> = tick => this.each('tick', tick)
  turn = () => this.each('turn')
  draw: NonNullable<Part['draw']> = moment => {
    this.each('draw', moment)
    this.fitAll()
  }
  restyle(): void {
    if (this.stage?.hd === this.hd) return
    this.hd = this.stage?.hd
    this.dresses++
    this.fitAll()
  }

  /** Before each picture, because a mod can change a mesh, its material and its children at any time. */
  private fitAll(): void {
    for (const { meshes } of this.layers) for (const mesh of meshes) mesh.traverse(this.fitOne)
  }
  private readonly fitOne = (one: Object3D) => {
    const { material } = one as Partial<Mesh>
    if (Array.isArray(material)) for (const each of material) this.fit(each)
    else if (material) this.fit(material)
  }
  /** In 2D-HD the world is light, and a second picture has the distances. What writes only one of them is not drawn. */
  private fit(material: Material): void {
    const { fitted, dresses } = this
    const known = fitted.get(material)
    if (known === dresses || !(material instanceof NodeMaterial)) return
    fitted.set(material, dresses)
    material.needsUpdate = true
    if (known !== undefined) return
    const { setupOutput, customProgramCacheKey } = material
    material.setupOutput = (builder: NodeBuilder, seen: Node) =>
      this.lit(material) ?? setupOutput.call(material, builder, seen)
    // Or Three.js would take the shader of the last look once more
    material.customProgramCacheKey = () => `${customProgramCacheKey.call(material)} ${this.dresses}`
  }
  /** What a material writes in 2D-HD. */
  private lit(material: NodeMaterial): Node | undefined {
    const { hd, renderer, view } = this.stage!
    const { fragmentNode, vertexNode, blending, premultipliedAlpha } = material
    // A mod can also draw over the finished world. And without a fragmentNode Three.js writes both by itself
    const isWorld = (renderer.getRenderTarget()?.textures.length ?? 0) > 1
    if (!hd || !isWorld || !fragmentNode) return undefined
    // Three.js would give it without its opacity, because the light has none
    const { rgb, a } = vec4(fragmentNode as Node<'vec4'>)
    const light = this.lights.get(fragmentNode)?.(hd) ?? toLight(rgb)
    const paint = vertexNode && varying(vec4(vertexNode as Node<'vec4'>)).z
    const distance = paint ? view.depthOf(paint).add(FORWARD).div(view.back).add(1) : float(1)
    const adds = blending !== NormalBlending && blending !== NoBlending
    return hd.ofMod(light, a, distance, adds, premultipliedAlpha)
  }

  private each(what: keyof Part, given?: Tick | Moment): void {
    for (const one of this.layers) {
      try {
        one.part?.[what]?.(given as Tick & Moment)
      } catch (error) {
        this.end(one)
        one.complain(error, 'layer')
      }
    }
  }

  private async load(): Promise<void> {
    this.kit = await kitFile()
  }

  private begin(one: OwnLayer): void {
    const { stage, kit } = this
    if (!stage || !kit || !this.layers.has(one)) return
    try {
      one.part = one.make(worldOf(stage, kit, one.meshes, this.lights))
    } catch (error) {
      this.end(one)
      one.complain(error, 'layer')
    }
  }
  private end(one: OwnLayer): void {
    one.part = undefined
    for (const mesh of one.meshes.splice(0)) {
      this.stage?.scene.remove(mesh)
      mesh.traverse(part => {
        const { geometry, material = [] } = part as Partial<Mesh>
        geometry?.dispose()
        for (const each of [material].flat()) each.dispose()
      })
    }
  }
}

function worldOf(stage: Stage, kit: typeof Kit, meshes: Object3D[], lights: Lights): World {
  const { scene, things, view } = stage
  const add = (mesh: Object3D) => {
    if (!mesh.isObject3D) throw new Error('Only a mesh of kit can be added')
    mesh.frustumCulled = false
    scene.add(mesh)
    meshes.push(mesh)
  }
  const { cell } = view
  /** From a place seen from the camera to the screen, `at` is where it stands on the map. */
  const clip = (point: Node<'vec3'>, at: Node<'vec2'>) => {
    const bent = view.bend(point, true).toVar()
    const away = mod(
      floor(at.div(512))
        .sub(cell)
        .add(MAP / 2),
      MAP
    ).sub(MAP / 2)
    return view.clip(bent, view.smooth(bent.z.sub(FORWARD), away))
  }
  return {
    kit,
    add,
    onScreen: place => clip(view.worldPoint(place.xy, place.z), place.xy),
    thing(shape: BufferGeometry, given): Thing {
      const at = uniform(new Vector4())
      const [s, c] = [sin(at.w.mul(ROUND)).toVar(), cos(at.w.mul(ROUND)).toVar()]
      const turned = (p: Node<'vec3'>) =>
        vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s)))
      const material = new NodeMaterial()
      const point = view.worldPoint(at.xy, at.z).add(turned(positionGeometry))
      material.vertexNode = clip(point, vec2(at.x, at.y))
      const normal = turned(normalGeometry)
      const light = max(dot(normal, SUN), 0)
        .mul(1 - SHADOW)
        .add(SHADOW)
      const { r, g, b } = new Color(typeof given === 'number' ? given : 0)
      const colour = vec3(r, g, b)
      material.fragmentNode = typeof given === 'number' ? colour.mul(light) : given
      material.side = DoubleSide
      const mesh = new Mesh(shape, material)
      mesh.renderOrder = PASS.models
      if (typeof given === 'number')
        lights.set(material.fragmentNode, hd =>
          toLight(colour).mul(hd.light(point, normalize(normal)))
        )
      add(mesh)
      return {
        mesh,
        place: (x, y, height, angle = 0) => void at.value.set(x, y, height, angle),
      }
    },
    whereIs(id, turnPart) {
      if (!stage.game.object(id)?.class) return undefined
      things.locate(id, turnPart, false)
      return { x: things.shownX, y: things.shownY, height: things.shownHeight }
    },
  }
}
