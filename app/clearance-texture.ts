import * as THREE from 'three'
import { markerAtlas, localSelection } from './clearance-art.ts'
// DataTexture defaults to bottom-up upload; use explicit flipY for our top-down rows.
export function makeClearanceTexture() {
  const fallback = new Uint8Array(markerAtlas())
  const texture = new THREE.DataTexture(fallback, 64, 32, THREE.RGBAFormat)
  texture.flipY = true
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  const selection = localSelection(image => {
    let next = fallback
    if (image) {
      const canvas = document.createElement('canvas')
      canvas.width = 64
      canvas.height = 32
      const ctx = canvas.getContext('2d')
      if (!ctx) throw Error('Cannot decode selected marker atlas')
      ctx.drawImage(image, 0, 0)
      next = new Uint8Array(ctx.getImageData(0, 0, 64, 32).data)
    }
    texture.image.data = next
    texture.needsUpdate = true
  })
  let disposed = false
  return {
    texture,
    select: (file: Blob) => (disposed ? Promise.resolve(false) : selection.select(file)),
    reset: () => {
      if (!disposed) selection.clear()
    },
    dispose() {
      if (!disposed) {
        disposed = true
        selection.clear()
        texture.dispose()
      }
    },
  }
}
