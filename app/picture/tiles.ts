import { attribute, float, instanceIndex, texture, uniform, varying, vec2, vec4 } from 'three/tsl'
import {
  BufferAttribute,
  OrthographicCamera,
  DataTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  RenderTarget,
  Scene,
  type WebGPURenderer,
} from 'three/webgpu'
import { FINE, Painter } from './bake.ts'
import type { Footprints } from './footprints.ts'
import { MAP } from './ground.ts'

/** Cells along each side of the picture that carries new cells to the card. */
const CARRIED = 16
const WIDTH = CARRIED * FINE

/**
 * The painted ground of the whole map as one texture on the card. New cells are laid side by
 * side into a small picture, and one draw copies them to their places.
 */
export class Tiles {
  readonly painter: Painter
  /** Pixels along each side of a cell. */
  private readonly texels = uniform(FINE)
  private readonly map = new RenderTarget(MAP * FINE, MAP * FINE, {
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
    generateMipmaps: false,
  })
  private readonly pixels = new Uint32Array(WIDTH ** 2)
  private readonly carrier: DataTexture
  private readonly places = new InstancedBufferAttribute(new Float32Array(CARRIED ** 2 * 2), 2)
  private readonly geometry = new InstancedBufferGeometry()
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera()
  private readonly renderer: WebGPURenderer

  constructor(renderer: WebGPURenderer, footprints: Footprints) {
    this.renderer = renderer
    this.painter = new Painter(footprints)
    this.carrier = new DataTexture(new Uint8Array(this.pixels.buffer), WIDTH, WIDTH)
    const { geometry, places, carrier } = this
    const corners = new Float32Array([0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0])
    geometry.setAttribute('position', new BufferAttribute(corners, 3))
    geometry.setAttribute('place', places)

    const material = new NodeMaterial()
    material.depthTest = false
    material.depthWrite = false
    const corner = attribute<'vec3'>('position', 'vec3').xy
    const slot = vec2(float(instanceIndex.mod(CARRIED)), float(instanceIndex.div(CARRIED)))
    const target = attribute<'vec2'>('place', 'vec2').add(corner).div(MAP).mul(2)
    material.vertexNode = vec4(target.x.sub(1), target.y.oneMinus(), 0, 1)
    const from = varying(slot.add(corner).mul(this.texels).div(WIDTH))
    material.fragmentNode = texture(carrier, from).level(float(0))
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
  }

  /** Paint cells that have changed, no more than `most`. */
  update(most: number): void {
    const { painter, pixels, places, renderer } = this
    if (!painter.count) return
    const { side: texels } = painter
    let first = Math.max(painter.count - most, 0)
    if (texels !== this.texels.value) {
      this.texels.value = texels
      this.map.setSize(MAP * texels, MAP * texels)
      first = 0
    }
    const before = renderer.autoClear
    renderer.autoClear = false
    renderer.setRenderTarget(this.map)
    for (let start = first; start < painter.count; start += CARRIED ** 2) {
      const count = Math.min(painter.count - start, CARRIED ** 2)
      for (let i = 0; i < count; i++) {
        const cell = painter.changed[start + i]!
        const row = Math.floor(i / CARRIED)
        painter.paint(cell, pixels, (row * WIDTH + (i % CARRIED)) * texels, WIDTH)
        places.setXY(i, cell % MAP, Math.floor(cell / MAP))
      }
      this.carrier.needsUpdate = true
      places.needsUpdate = true
      this.geometry.instanceCount = count
      renderer.render(this.scene, this.camera)
    }
    renderer.setRenderTarget(null)
    renderer.autoClear = before
    painter.done(first)
  }

  /** Colour of the ground. `cell`: column and row on the map, `place`: 0 to 1 inside the cell. */
  colour(cell: Node<'vec2'>, place: Node<'vec2'>): Node<'vec3'> {
    // A cell never shows the pixels of the next one
    const { texels } = this
    const inside = place.mul(texels).clamp(0.5, texels.sub(0.5))
    const at = cell.mul(texels).add(inside).div(texels.mul(MAP))
    return texture(this.map.texture, at).level(float(0)).rgb
  }
}
