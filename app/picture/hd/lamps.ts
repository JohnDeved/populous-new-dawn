/**
 * What shines: shots, bolts, fires, lava. The lights around the camera are drawn into a small map of the
 * land seen from above. So a pixel of the world reads two texels at most, however many lights there are,
 * and a light only costs the few texels that it reaches. The shadows of the clouds are in the same map.
 */
import {
  attribute,
  dot,
  float,
  Fn,
  If,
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
  StreamDrawUsage,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { way } from '../view.ts'
import type { Lamp } from './effects.ts'
import { both, compile } from './light.ts'
import type { Region } from './region.ts'

/** Numbers of a light: place from the camera, how far it reaches, colour. */
const STRIDE = 8
/** Texels along each side of the map. */
const SIDE = 256
/** Nearer than this to the camera's point, in camera units, all places are the same for a light. */
const CLOSE = 1500
/** Light falls to half in this height above or below its lamp, in camera units. */
const HEIGHT = 420

/** A swarm never has more light than so many of it, and reaches farther by this part of its reach. */
const [FULL, WIDER] = [2.5, 0.5]

/** Lights of one kind that lie close to each other: the sums of their places from the camera. */
interface Swarm {
  lamp: Lamp
  across: number
  down: number
  height: number
  strength: number
  count: number
  id: number
}

export class Lamps {
  count = 0
  /** By square of the map and kind. */
  private readonly swarms = new Map<string, Swarm>()
  readonly data: Float32Array
  /** How much each light matters: its strength over its distance. */
  private readonly worth: Float64Array
  /** Place of the one that matters least, and the most that a light mattered which found no room. */
  private last = 0
  private readonly lost = new Float64Array(1)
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
    this.worth = new Float64Array(most)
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
    this.instances.setUsage(StreamDrawUsage)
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
      // Or all of them are drawn twice, backs and fronts
      forceSinglePass: true,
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
    this.swarms.clear()
    this.lost[0] = 0
    this.camera[0] = x
    this.camera[1] = y
    this.time = tick
  }

  /** Something shines here, in units of the map. `strength` 1 is its usual light. */
  add(x: number, y: number, height: number, lamp: Lamp, strength = 1, id = 0): void {
    const { camera, swarms } = this
    const across = way(x - camera[0]!) / 2
    const down = way(y - camera[1]!) / 2
    if (!lamp.swarms) {
      this.put(across, down, height, lamp, strength, lamp.reach, id)
      return
    }
    const [column, row] = [Math.floor(x / lamp.swarms), Math.floor(y / lamp.swarms)]
    const key = `${column} ${row} ${lamp.swarms}`
    const swarm = swarms.get(key)
    if (swarm) {
      swarm.across += across
      swarm.down += down
      swarm.height += height
      swarm.strength += strength
      swarm.count++
    } else {
      const own = row * 64 + column
      swarms.set(key, { lamp, across, down, height, strength, count: 1, id: own })
    }
  }

  /** All swarms, each as one light. More of them are brighter only up to a point, so nothing pulses. */
  gather(): void {
    for (const { lamp, across, down, height, strength, count, id } of this.swarms.values()) {
      const all = FULL * (1 - Math.exp(-strength / FULL))
      const reach = lamp.reach * (1 + WIDER * (1 - 1 / count))
      this.put(across / count, down / count, height / count, lamp, all, reach, id)
    }
    this.swarms.clear()
  }

  private put(
    across: number,
    down: number,
    height: number,
    lamp: Lamp,
    strength: number,
    reach: number,
    id: number
  ): void {
    const { data, region } = this
    const { x: middleX, y: middleZ, z: size } = region.value
    if (Math.abs(across - middleX) > size + reach) return
    if (Math.abs(down - middleZ) > size + reach) return
    const { colour } = lamp
    const away = (across * across + down * down) / (CLOSE * CLOSE) + 1
    const place = this.place((Math.max(colour[0], colour[2]) * strength * reach * reach) / away)
    if (place < 0) return
    const to = place * STRIDE
    const shakes = 1 - lamp.flicker * noise(this.time + 7 * id)
    data[to] = across
    data[to + 1] = height
    data[to + 2] = down
    data[to + 3] = reach
    for (let i = 0; i < 3; i++) data[to + 4 + i] = colour[i]! * strength * shakes
  }

  /** Room for a light. If there is none, the one that matters least goes, or this one has none: -1. */
  private place(worth: number): number {
    const { most, lost } = this
    const all = this.worth
    let place = this.count
    if (place === most) {
      place = this.last
      lost[0] = Math.max(lost[0]!, Math.min(all[place]!, worth))
      if (worth <= all[place]!) return -1
    } else this.count++
    all[place] = worth
    if (this.count === most) {
      for (let i = (this.last = 0); i < most; i++) if (all[i]! < all[this.last]!) this.last = i
    }
    return place
  }

  /** Lights that nearly found no room are weak, so none comes or goes at once. */
  private fade(): void {
    const { data, worth, count } = this
    const lost = this.lost[0]!
    if (!lost) return
    for (let i = 0; i < count; i++) {
      const part = Math.min((worth[i]! / lost - 1) * 2, 1)
      for (let k = 4; k < 7; k++) data[i * STRIDE + k]! *= part
    }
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
    // Most places have no lamp
    If(all.r.max(all.g).max(all.b).greaterThan(0), () => {
      const to = this.way(point).toVar()
      const facing = dot(normal, normalize(to.add(vec3(0, 0.01, 0))))
        .mul(0.7)
        .add(0.3)
        .max(0)
      const high = to.y.div(HEIGHT)
      all.rgb.mulAssign(facing.div(high.mul(high).add(1)))
    })
    return all
  })

  /** The way from a place to the lamps around it. */
  way(point: Node<'vec3'>): Node<'vec3'> {
    const ways = this.read(point, 1).toVar()
    return ways.xyz.div(max(ways.w, 0.0001)).sub(vec3(0, point.y, 0))
  }

  /** The same for what always faces the camera. */
  readonly around = Fn(([point]: [Node<'vec3'>]) => {
    const all = this.read(point, 0).toVar()
    If(all.r.max(all.g).max(all.b).greaterThan(0), () => {
      const high = this.way(point).y.div(HEIGHT).toVar()
      all.rgb.mulAssign(float(0.55).div(high.mul(high).add(1)))
    })
    return all
  })

  prepare(camera: OrthographicCamera): Promise<void> {
    this.lights.visible = true
    return compile(this.renderer, this.scene, camera, this.target)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, instances, lights, target, geometry, scene } = this
    this.gather()
    this.fade()
    const { count } = this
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
