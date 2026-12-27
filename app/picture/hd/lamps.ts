/**
 * What shines: shots, bolts, fires, lava. The lights around the camera are drawn into a small map of the
 * land seen from above. So a pixel of the world reads two texels, however many lights there are, and a
 * light only costs the few texels that it reaches. The shadows of the clouds are in the same map.
 */
import {
  attribute,
  dot,
  float,
  Fn,
  max,
  normalize,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  HalfFloatType,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  type OrthographicCamera,
  RenderTarget,
  Scene,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { way } from '../view.ts'
import { both, compile } from './light.ts'
import type { Region } from './region.ts'

/** Numbers of a light: place from the camera, how far it reaches, colour. */
const STRIDE = 8
/** Texels along each side of the map. */
const SIDE = 256
/** Light falls to half in this height above or below its lamp, in camera units. */
const HEIGHT = 420

/** The lights of one kind: how far they reach in camera units, and their colour in linear light. */
export interface Lamp {
  reach: number
  colour: readonly [red: number, green: number, blue: number]
  /** So much of its light comes and goes, 0 to 1. */
  flicker: number
}

export class Lamps {
  count = 0
  readonly data: Float32Array
  private readonly most: number
  private readonly renderer: WebGPURenderer
  private readonly target: RenderTarget
  private readonly scene = new Scene()
  private readonly instances: InstancedInterleavedBuffer
  private readonly geometry = new InstancedBufferGeometry()
  private readonly materials: NodeMaterial[]
  private readonly lights: Mesh
  /** Middle of the map from the camera, and half its size. */
  private readonly region = uniform(new Vector3(0, 0, 1))
  /** The camera on the map, in units of the map. In an array, because fractions in fields are garbage. */
  private readonly camera = new Float64Array(2)
  private time = 0

  /** `sun`: how much of it comes through the clouds at a place, given from the camera. */
  constructor(renderer: WebGPURenderer, most: number, sun: (place: Node<'vec2'>) => Node<'float'>) {
    this.renderer = renderer
    this.most = most
    this.data = new Float32Array(most * STRIDE)
    this.target = new RenderTarget(SIDE, SIDE, {
      count: 2,
      type: HalfFloatType,
      depthBuffer: false,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
    })
    this.scene.matrixWorldAutoUpdate = false
    const { region } = this
    const corner = vec2(
      vertexIndex.mod(2).toFloat().mul(2).sub(1),
      vertexIndex.add(1).mod(6).greaterThan(2).select(1, -1)
    )

    const back = new NodeMaterial()
    back.vertexNode = vec4(corner, 0, 1)
    const at = varying(vec2(corner.x, corner.y.negate()).mul(region.z).add(region.xy))
    back.fragmentNode = both(vec4(0, 0, 0, sun(at)), vec4(0))

    this.instances = new InstancedInterleavedBuffer(this.data, STRIDE)
    this.instances.setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    ;['lamp', 'glow'].forEach((name, i) =>
      this.geometry.setAttribute(name, new InterleavedBufferAttribute(this.instances, 4, 4 * i))
    )
    const lamp = attribute<'vec4'>('lamp', 'vec4')
    const colour = varying(attribute<'vec4'>('glow', 'vec4').rgb)
    const height = varying(lamp.y)
    const from = varying(corner)
    const reach = varying(lamp.w)
    const middle = vec2(lamp.x, lamp.z).sub(region.xy).add(vec2(corner.x, corner.y).mul(lamp.w))
    const light = new NodeMaterial()
    light.vertexNode = vec4(middle.div(region.z).mul(vec2(1, -1)), 0, 1)
    const near = max(float(1).sub(dot(from, from)), 0)
    const falls = near.mul(near).toVar()
    const strength = max(colour.r, colour.g, colour.b).mul(falls)
    // The way to the lamp, so that walls know their side. A strong light counts for more
    const to = vec3(from.x.mul(reach).negate(), height, from.y.mul(reach).negate())
    light.fragmentNode = both(vec4(colour.mul(falls), 0), vec4(to, 1).mul(strength))
    Object.assign(light, {
      transparent: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    })
    this.materials = [back, light]
    for (const material of this.materials) {
      Object.assign(material, { side: DoubleSide, depthTest: false, depthWrite: false })
    }
    const land = new Mesh(new BufferGeometry(), back)
    land.geometry.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    this.lights = new Mesh(this.geometry, light)
    ;[land, this.lights].forEach((mesh, i) => {
      mesh.frustumCulled = false
      mesh.renderOrder = i
      this.scene.add(mesh)
    })
  }

  dispose(): void {
    this.target.dispose()
    this.geometry.dispose()
    for (const material of this.materials) material.dispose()
  }

  /** A new picture. `x` and `y`: the camera, in units of the map. */
  begin(x: number, y: number, tick: number): void {
    this.count = 0
    this.camera[0] = x
    this.camera[1] = y
    this.time = tick
  }

  /** Something shines here, in units of the map. `strength` 1 is its usual light. */
  add(x: number, y: number, height: number, lamp: Lamp, strength = 1, id = 0): void {
    const { data, camera, region } = this
    const across = way(x - camera[0]!) / 2
    const down = way(y - camera[1]!) / 2
    const { x: middleX, y: middleZ, z: size } = region.value
    if (Math.abs(across - middleX) > size + lamp.reach) return
    if (Math.abs(down - middleZ) > size + lamp.reach) return
    const to = this.place(across, down)
    if (to < 0) return
    const shakes = 1 - lamp.flicker * noise(this.time + 7 * id)
    data[to] = across
    data[to + 1] = height
    data[to + 2] = down
    data[to + 3] = lamp.reach
    for (let i = 0; i < 3; i++) data[to + 4 + i] = lamp.colour[i]! * strength * shakes
  }

  /** Room for a light. If there is none, the farthest one goes, or this one has none: -1. */
  private place(x: number, z: number): number {
    if (this.count < this.most) return this.count++ * STRIDE
    const { data } = this
    let far = x * x + z * z
    let found = -1
    for (let at = 0; at < data.length; at += STRIDE) {
      const away = data[at]! * data[at]! + data[at + 2]! * data[at + 2]!
      if (away > far) {
        far = away
        found = at
      }
    }
    return found
  }

  /** `x` and `y`: the camera in camera units. The map lies on whole texels of the land. */
  look({ middleX, middleZ, reach }: Region, x: number, y: number): void {
    const step = (2 * reach) / SIDE
    this.region.value.set(
      Math.round((middleX + x) / step) * step - x,
      Math.round((middleZ + y) / step) * step - y,
      reach
    )
  }

  private read(point: Node<'vec3'>, which: number): Node<'vec4'> {
    const { region, target } = this
    const at = point.xz.sub(region.xy).div(region.z).mul(0.5).add(0.5)
    return texture(target.textures[which]!, at).level(float(0))
  }

  /** Light of all lamps on a side with this normal, and how much sun comes through the clouds. */
  readonly light = Fn(([point, normal]: [Node<'vec3'>, Node<'vec3'>]) => {
    const all = this.read(point, 0).toVar()
    const ways = this.read(point, 1).toVar()
    const to = ways.xyz
      .div(max(ways.w, 0.0001))
      .sub(vec3(0, point.y, 0))
      .toVar()
    const facing = dot(normal, normalize(to.add(vec3(0, 0.01, 0))))
      .mul(0.7)
      .add(0.3)
      .max(0)
    const high = to.y.div(HEIGHT)
    return vec4(all.rgb.mul(facing).div(high.mul(high).add(1)), all.a)
  })

  /** The same for what always faces the camera. */
  readonly around = Fn(([point]: [Node<'vec3'>]) => {
    const all = this.read(point, 0).toVar()
    const ways = this.read(point, 1).toVar()
    const high = ways.y.div(max(ways.w, 0.0001)).sub(point.y).div(HEIGHT)
    return vec4(all.rgb.mul(0.55).div(high.mul(high).add(1)), all.a)
  })

  prepare(camera: OrthographicCamera): Promise<void> {
    this.lights.visible = true
    return compile(this.renderer, this.scene, camera, this.target)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, instances, count, lights, target, geometry, scene } = this
    lights.visible = count > 0
    geometry.instanceCount = count
    instances.clearUpdateRanges()
    instances.addUpdateRange(0, count * STRIDE)
    instances.needsUpdate = true
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
  }
}

/** 0 to 1, another number for each tick. */
const noise = (tick: number) => {
  const mixed = Math.sin(tick * 12.9898) * 43758.5453
  return mixed - Math.floor(mixed)
}

const FIRE = [1, 0.36, 0.07] as const
const scaled = ([red, green, blue]: readonly [number, number, number], by: number) =>
  [red * by, green * by, blue * by] as const

/** The kinds. */
export const LAMP = {
  /** A Firewarrior's shot and other small fire that flies. */
  shot: { reach: 520, colour: scaled(FIRE, 5), flicker: 0.2 },
  /** One of many behind a shot. */
  spark: { reach: 230, colour: scaled(FIRE, 0.5), flicker: 0.5 },
  /** Fire on the ground, a torch, a burning house: for each flame. */
  flame: { reach: 520, colour: scaled(FIRE, 2.6), flicker: 0.25 },
  blast: { reach: 1100, colour: scaled(FIRE, 9), flicker: 0.1 },
  lava: { reach: 560, colour: [2.6, 0.62, 0.06], flicker: 0.1 },
  bolt: { reach: 1500, colour: [2.2, 2.7, 5], flicker: 0.4 },
  /** Sparkles and lights of spells. */
  magic: { reach: 380, colour: [1.1, 1, 0.75], flicker: 0.2 },
} satisfies Record<string, Lamp>
