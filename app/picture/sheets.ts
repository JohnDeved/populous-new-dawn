/** The painted pictures of the interface. They share one texture, and one draw shows many. */
import {
  attribute,
  floor,
  Fn,
  ivec2,
  mix,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import {
  BufferAttribute,
  CustomBlending,
  DataTexture,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Sheet } from '../parts.ts'
import { twice } from './twice.ts'

type Box = Sheet['box']

/** Height of the texture in units, half its width. It doubles if there is more to see at once. */
const HEIGHT = 1024
/** What has grown once gets so much room, because it will grow on. */
const MORE = 1.5
/** Numbers per entry: box on the screen, box on the texture, how much is seen left and right. */
const STRIDE = 12

/** The texture. Sheets lie on it in rows, and when it is full it begins again. */
export class Store {
  readonly material = new NodeMaterial()
  /** Half the size of the window in its real pixels. */
  private readonly half = uniform(new Vector2())
  /** A unit has so many pixels in each direction, before they are brought to the real size. */
  private readonly enlarged = uniform(1)
  private readonly renderer: WebGPURenderer
  private texture!: DataTexture
  private readonly places = new Map<Sheet, Box>()
  /** Where the next sheet goes, and the height of its row. */
  private x = 0
  private y = 0
  private row = 0

  constructor(renderer: WebGPURenderer) {
    this.renderer = renderer
    this.grow(HEIGHT)
  }

  look(width: number, height: number, enlarged: number): void {
    this.half.value.set(width / 2, height / 2)
    this.enlarged.value = enlarged
  }

  placeOf(sheet: Sheet): Box {
    return this.places.get(sheet)!
  }

  /** Paints what is new or has changed on all sheets of a picture. */
  load(sheets: readonly Sheet[]): void {
    for (let again = false; !sheets.every(sheet => this.keep(sheet)); again = true) {
      if (again) this.grow(2 * this.texture.image.height)
      this.places.clear()
      this.x = this.y = this.row = 0
    }
  }

  private grow(height: number): void {
    this.texture?.dispose()
    this.texture = new DataTexture(new Uint8Array(4 * 2 * height * height), 2 * height, height)
    this.texture.needsUpdate = true
    this.renderer.initTexture(this.texture)
    prepare(this.material, this.texture, this.half, this.enlarged)
  }

  /** False if there is no room for it. */
  private keep(sheet: Sheet): boolean {
    const { box, changed } = sheet
    const old = this.places.get(sheet)
    if (old && box.width <= old.width && box.height <= old.height) {
      if (changed) this.paint(sheet, changed, old)
      return true
    }
    const more = old ? MORE : 1
    const [width, height] = [Math.ceil(box.width * more), Math.ceil(box.height * more)]
    const { image } = this.texture
    if (this.x + width > image.width) {
      this.y += this.row
      this.x = this.row = 0
    }
    if (width > image.width || this.y + height > image.height) return false
    const place = { x: this.x, y: this.y, width, height }
    this.places.set(sheet, place)
    this.x += width
    this.row = Math.max(this.row, height)
    this.paint(sheet, box, place)
    return true
  }

  private paint(sheet: Sheet, part: Box, place: Box): void {
    sheet.changed = undefined
    const { x, y, width, height } = part
    if (!width || !height) return
    const { box } = sheet
    const to = { x: place.x + x - box.x, y: place.y + y - box.y, width, height }
    send(this.renderer, this.texture, to, sheet.paint(part))
  }
}

/** What we need of the two ways of Three.js to a graphics card. */
interface Backend {
  /** Only WebGPU has a device. */
  device?: GPUDevice
  gl: WebGL2RenderingContext
  state: {
    pixelStorei(name: number, value: boolean): void
    bindTexture(kind: number, texture: WebGLTexture): void
  }
  get(texture: DataTexture): { texture: GPUTexture; textureGPU: WebGLTexture }
}

/** Replaces a part of a texture. Three.js itself can only replace all of it. */
function send(
  renderer: WebGPURenderer,
  texture: DataTexture,
  { x, y, width, height }: Box,
  pixels: Uint8ClampedArray<ArrayBuffer>
): void {
  const backend = renderer.backend as unknown as Backend
  const { device, gl, state } = backend
  const on = backend.get(texture)
  if (device) {
    const to = { texture: on.texture, origin: [x, y] }
    device.queue.writeTexture(to, pixels, { bytesPerRow: 4 * width }, [width, height])
    return
  }
  state.bindTexture(gl.TEXTURE_2D, on.textureGPU)
  state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
}

/** Sheets that lie directly over each other, from back to front. */
export class Pile {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>
  private readonly store: Store
  private readonly sheets: Sheet[] = []
  private data = new Float32Array(32 * STRIDE)
  private instances!: InstancedInterleavedBuffer

  constructor(store: Store) {
    this.store = store
    this.mesh = new Mesh(new InstancedBufferGeometry(), store.material)
    this.mesh.frustumCulled = false
    this.allocate()
  }

  clear(): void {
    this.sheets.length = 0
  }

  /** In real pixels of the window. */
  add(
    sheet: Sheet,
    x: number,
    y: number,
    width: number,
    height: number,
    left: number,
    right: number
  ): void {
    const at = this.sheets.push(sheet) * STRIDE
    if (at > this.data.length) {
      this.data = twice(this.data)
      this.allocate()
    }
    this.data.set([x, y, width, height, 0, 0, 0, 0, left, right], at - STRIDE)
  }

  /** The texture has all sheets now. */
  show(): void {
    const { sheets, store, instances, data, mesh } = this
    for (let i = 0; i < sheets.length; i++) {
      const { x, y } = store.placeOf(sheets[i]!)
      const { width, height } = sheets[i]!.box
      const at = i * STRIDE + 4
      data[at] = x
      data[at + 1] = y
      data[at + 2] = width
      data[at + 3] = height
    }
    mesh.geometry.instanceCount = sheets.length
    mesh.visible = true
    instances.clearUpdateRanges()
    instances.addUpdateRange(0, sheets.length * STRIDE)
    instances.needsUpdate = true
  }

  private allocate(): void {
    const geometry = new InstancedBufferGeometry()
    const corners = new Float32Array([0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0])
    geometry.setAttribute('position', new BufferAttribute(corners, 3))
    this.instances = new InstancedInterleavedBuffer(this.data, STRIDE)
    this.instances.setUsage(DynamicDrawUsage)
    ;['shown', 'stored', 'seen'].forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.instances, 4, 4 * i))
    )
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
  }
}

function prepare(
  material: NodeMaterial,
  sheets: DataTexture,
  half: Node<'vec2'>,
  enlarged: Node<'float'>
): void {
  const shown = attribute<'vec4'>('shown', 'vec4')
  const corner = attribute<'vec3'>('position', 'vec3').xy
  const place = shown.xy.add(corner.mul(shown.zw))
  material.vertexNode = vec4(place.x.div(half.x).sub(1), place.y.div(half.y).oneMinus(), 0, 1)
  const at = varying(corner.mul(shown.zw))
  const size = varying(shown.zw)
  const stored = varying(attribute<'vec4'>('stored', 'vec4'))
  const seen = varying(attribute<'vec4'>('seen', 'vec4'))
  // Each unit becomes a hard square of `enlarged` pixels. These are blended to the real size
  material.fragmentNode = Fn(() => {
    const whole = stored.zw.mul(enlarged)
    const spot = at.div(size).mul(whole).sub(0.5).toVar()
    const first = floor(spot).toVar()
    const part = spot.sub(first).toVar()
    const pixel = (right: number, down: number) => {
      const unit = floor(
        first.add(vec2(right, down)).clamp(vec2(0), whole.sub(1)).add(0.5).div(enlarged)
      )
      const colour = textureLoad(sheets, ivec2(stored.xy.add(unit).add(0.5)))
      return vec4(colour.rgb, 1).mul(colour.a)
    }
    const colour = mix(
      mix(pixel(0, 0), pixel(1, 0), part.x),
      mix(pixel(0, 1), pixel(1, 1), part.x),
      part.y
    )
    // Land covers what is below this line
    const line = mix(seen.x, seen.y, at.x.div(size.x)).mul(size.y)
    return colour.mul(line.sub(at.y).add(0.5).clamp())
  })()
  Object.assign(material, {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    toneMapped: false,
    fog: false,
    needsUpdate: true,
  })
}
