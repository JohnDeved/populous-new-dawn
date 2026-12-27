/** Reading the original's small textures, so that they look good when they are large and far away. */
import { dFdx, dFdy, floor, fwidth, max, vec2 } from 'three/tsl'
import type { Node, Texture } from 'three/webgpu'
import { LinearFilter, LinearMipmapLinearFilter } from 'three/webgpu'

/** Reads of a texture at a flat angle. More is not seen. */
export const FLAT_READS = 8

/**
 * The place to read, in texels, so that each texel is a clean square: colours only mix within a pixel
 * of the screen at its edges. That is the smooth edge that makes it calm while the camera moves. `width`:
 * of a pixel, in texels.
 */
export function crisp(texel: Node<'vec2'>, width: Node<'vec2'> = fwidth(texel)): Node<'vec2'> {
  const seam = floor(texel.add(0.5)).toVar()
  // Far away a pixel holds several texels. Then the smaller copies do the work
  return seam.add(texel.sub(seam).div(max(width, 0.0001)).clamp(-0.5, 0.5))
}

/** How far a place moves from one pixel to the next. Shaders have to ask before anything branches. */
export class Slope {
  readonly across: Node<'vec2'>
  readonly down: Node<'vec2'>
  constructor(place: Node<'vec2'>) {
    this.across = vec2(dFdx(place)).toVar()
    this.down = vec2(dFdy(place)).toVar()
  }
}

/** The card may take smaller copies of this texture, and reads more of them at flat angles. */
export function withCopies<T extends Texture>(texture: T): T {
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = FLAT_READS
  return texture
}
