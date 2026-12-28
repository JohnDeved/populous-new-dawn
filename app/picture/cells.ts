import {
  ExternalTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  type WebGPURenderer,
} from 'three/webgpu'
import { FLAT_READS } from './crisp.ts'
import { MAP } from './ground.ts'

/** Uses of the texture for WebGPU: shaders read it, and we write into it. */
const USAGE = 4 | 2

/** The parts of a renderer that Three.js keeps to itself. */
interface Backend {
  device?: GPUDevice
  gl?: WebGL2RenderingContext
  state?: {
    bindTexture(type: number, texture: WebGLTexture): void
    unbindTexture(): void
    pixelStorei(name: number, value: number | boolean): void
  }
}

/**
 * A texture on the card with a square of texels for each cell of the map. Cells are written into it
 * one by one. Three.js would send all of it again, or draw into it, and for that a phone loads and
 * stores all 64 MB.
 */
export class CellTexture {
  readonly texture = new ExternalTexture()
  private readonly backend: Backend
  /** Bytes of a texel: 4 for colours, 1 for a number. */
  private readonly channels: 1 | 4
  /** With smaller copies, down to one texel for each cell: 1 for none. */
  private readonly levels: number

  /** `side`: texels along each side of a cell. */
  constructor(renderer: WebGPURenderer, side: number, channels: 1 | 4, copies: boolean) {
    this.backend = renderer.backend as Backend
    this.channels = channels
    this.levels = copies ? Math.log2(side) + 1 : 1
    const { texture, levels } = this
    const { device, gl, state } = this.backend
    texture.magFilter = LinearFilter
    texture.minFilter = copies ? LinearMipmapLinearFilter : LinearFilter
    texture.wrapS = texture.wrapT = RepeatWrapping
    if (copies) texture.anisotropy = FLAT_READS
    const size = MAP * side
    if (device) {
      texture.sourceTexture = device.createTexture({
        size: [size, size],
        format: channels === 4 ? 'rgba8unorm' : 'r8unorm',
        mipLevelCount: levels,
        usage: USAGE,
      })
    } else {
      const on = gl!.TEXTURE_2D
      texture.sourceTexture = gl!.createTexture()
      state!.bindTexture(on, texture.sourceTexture)
      gl!.texStorage2D(on, levels, channels === 4 ? gl!.RGBA8 : gl!.R8, size, size)
      const least = copies ? gl!.LINEAR_MIPMAP_LINEAR : gl!.LINEAR
      gl!.texParameteri(on, gl!.TEXTURE_MIN_FILTER, least)
      gl!.texParameteri(on, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
      const flat = copies && gl!.getExtension('EXT_texture_filter_anisotropic')
      if (flat) gl!.texParameteri(on, flat.TEXTURE_MAX_ANISOTROPY_EXT, FLAT_READS)
      state!.unbindTexture()
    }
    texture.needsUpdate = true
  }

  dispose(): void {
    const { device, gl } = this.backend
    const old = this.texture.sourceTexture
    this.texture.dispose()
    if (device) (old as GPUTexture).destroy()
    else gl!.deleteTexture(old as WebGLTexture)
  }

  /**
   * Whole cells beside each other, or any part if there are no smaller copies. The bytes are used up: the
   * copies are made in them.
   */
  write(x: number, y: number, width: number, height: number, bytes: Uint8Array<ArrayBuffer>): void {
    this.send(0, x, y, width, height, bytes)
    for (let level = 1; level < this.levels; level++) {
      const [wide, high] = [width >> level, height >> level]
      halve(bytes, 2 * wide, 2 * high, this.channels)
      this.send(level, x >> level, y >> level, wide, high, bytes)
    }
  }

  private send(
    level: number,
    x: number,
    y: number,
    width: number,
    height: number,
    bytes: Uint8Array<ArrayBuffer>
  ): void {
    const { texture, channels } = this
    const { device, gl, state } = this.backend
    if (device) {
      device.queue.writeTexture(
        { texture: texture.sourceTexture as GPUTexture, mipLevel: level, origin: [x, y] },
        bytes,
        { bytesPerRow: channels * width },
        [width, height]
      )
      return
    }
    const on = gl!.TEXTURE_2D
    state!.bindTexture(on, texture.sourceTexture as WebGLTexture)
    state!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false)
    state!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    state!.pixelStorei(gl!.UNPACK_ALIGNMENT, channels)
    const format = channels === 4 ? gl!.RGBA : gl!.RED
    gl!.texSubImage2D(on, level, x, y, width, height, format, gl!.UNSIGNED_BYTE, bytes)
    state!.unbindTexture()
  }
}

/** Of each four texels remains their mean, at the front of the same bytes. */
function halve(bytes: Uint8Array, width: number, height: number, channels: number): void {
  const row = width * channels
  let to = 0
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < row; x += 2 * channels) {
      for (let c = 0; c < channels; c++) {
        const at = y * row + x + c
        const sum = bytes[at]! + bytes[at + channels]! + bytes[at + row]!
        bytes[to++] = (sum + bytes[at + row + channels]! + 2) >> 2
      }
    }
  }
}
