// Independent cartographic symbols, not a reconstruction of native artwork.
export function markerAtlas() {
  const rgba = new Uint8ClampedArray(64 * 32 * 4)
  for (const [left, w, h, variant] of [
    [1, 20, 15, 0],
    [33, 25, 22, 1],
  ]) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = Math.abs((2 * x + 1 - w) / w),
          dy = Math.abs((2 * y + 1 - h) / h)
        const radius = variant ? Math.max(dx, dy) : dx + dy
        if (radius > 0.91) continue
        const mark = variant ? dx < 0.12 || dy < 0.12 : dy < 0.14
        const color = mark
          ? [255, 249, 210]
          : radius > 0.7
            ? [30, 39, 48]
            : variant
              ? [58, 146, 172]
              : [195, 113, 51]
        rgba.set([...color, 255], ((y + 1) * 64 + left + x) * 4)
      }
  }
  return rgba
}
const accepted = new Map([
  [910, 'aa58135961b2781c31f55e4d2b7334b9a8eb4760bafc0d7cd75f878709a04347'],
  [8292, '6deb06f1e59bf79b7b34609125add9126271a59ce2f2f9d18449a9670030ae1f'],
])
// Caller selects a local file; no request, upload, storage or implicit discovery.
export function localSelection(
  apply: (bitmap: ImageBitmap | null) => void,
  decode = (blob: Blob) => createImageBitmap(blob)
) {
  let epoch = 0
  return {
    clear() {
      ++epoch
      apply(null)
    },
    async select(file: Blob) {
      try {
        const current = ++epoch
        const digest = accepted.get(file.size)
        if (!digest) return false
        const bytes = await file.arrayBuffer()
        const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b =>
          b.toString(16).padStart(2, '0')
        ).join('')
        if (hash !== digest || current !== epoch) return false
        const image = await decode(new Blob([bytes], { type: 'image/png' }))
        try {
          if (current !== epoch || image.width !== 64 || image.height !== 32) return false
          apply(image)
          return true
        } finally {
          image.close()
        }
      } catch {
        return false
      }
    },
  }
}
