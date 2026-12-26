import { float, texture, uniform } from 'three/tsl'
import { ExternalTexture, LinearFilter, type Node, type WebGPURenderer } from 'three/webgpu'
import { FINE, Painter } from './bake.ts'
import type { Footprints } from './footprints.ts'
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
 * The painted ground of the whole map as one texture on the card. Changed cells are written into it
 * one by one. Three.js would send all of it again, or draw into it, and for that a phone loads and
 * stores all 64 MB.
 */
export class Tiles {
  readonly painter: Painter
  /** Pixels along each side of a cell. */
  private readonly texels = uniform(FINE)
  private readonly map = new ExternalTexture()
  /** Cells side by side on their way to the card, up to a whole row of the map. */
  private readonly pixels = new Uint32Array(MAP * FINE ** 2)
  private readonly bytes = new Uint8Array(this.pixels.buffer)
  private readonly backend: Backend

  constructor(renderer: WebGPURenderer, footprints: Footprints) {
    this.backend = renderer.backend as Backend
    this.painter = new Painter(footprints)
    this.map.magFilter = this.map.minFilter = LinearFilter
    this.create()
  }

  /** Paint cells that have changed, no more than `most`. Those that wait longest come first. */
  update(most: number): void {
    const { painter, pixels } = this
    if (!painter.count) return
    const { side: texels } = painter
    if (texels !== this.texels.value) {
      this.texels.value = texels
      this.create()
      most = painter.count
    }
    for (let left = Math.min(painter.count, most); left > 0;) {
      const cell = painter.take()
      const column = cell % MAP
      // Those beside it that come next go with it
      let run = 1
      while (run < left && column + run < MAP && painter.next === cell + run) {
        painter.take()
        run++
      }
      const width = run * texels
      for (let i = 0; i < run; i++) painter.paint(cell + i, pixels, i * texels, width)
      this.write(column * texels, Math.floor(cell / MAP) * texels, width, texels)
      left -= run
    }
  }

  /** Makes the texture, with the size that the cells have now. */
  private create(): void {
    const { map } = this
    const { device, gl, state } = this.backend
    const size = MAP * this.texels.value
    const old = map.sourceTexture
    map.dispose()
    if (device) {
      ;(old as GPUTexture | null)?.destroy()
      map.sourceTexture = device.createTexture({
        size: [size, size],
        format: 'rgba8unorm',
        usage: USAGE,
      })
    } else {
      gl!.deleteTexture(old as WebGLTexture | null)
      map.sourceTexture = gl!.createTexture()
      state!.bindTexture(gl!.TEXTURE_2D, map.sourceTexture)
      gl!.texStorage2D(gl!.TEXTURE_2D, 1, gl!.RGBA8, size, size)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
      state!.unbindTexture()
    }
    map.needsUpdate = true
  }

  /** Puts what is in `pixels` to its place. */
  private write(x: number, y: number, width: number, height: number): void {
    const { bytes, map } = this
    const { device, gl, state } = this.backend
    if (device) {
      device.queue.writeTexture(
        { texture: map.sourceTexture as GPUTexture, origin: [x, y] },
        bytes,
        { bytesPerRow: 4 * width },
        [width, height]
      )
      return
    }
    state!.bindTexture(gl!.TEXTURE_2D, map.sourceTexture as WebGLTexture)
    state!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false)
    state!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, x, y, width, height, gl!.RGBA, gl!.UNSIGNED_BYTE, bytes)
    state!.unbindTexture()
  }

  /** Colour of the ground. `cell`: column and row on the map, `place`: 0 to 1 inside the cell. */
  colour(cell: Node<'vec2'>, place: Node<'vec2'>): Node<'vec3'> {
    // A cell never shows the pixels of the next one
    const { texels } = this
    const inside = place.mul(texels).clamp(0.5, texels.sub(0.5))
    const at = cell.mul(texels).add(inside).div(texels.mul(MAP))
    return texture(this.map, at).level(float(0)).rgb
  }
}
