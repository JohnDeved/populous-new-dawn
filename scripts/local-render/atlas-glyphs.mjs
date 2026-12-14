import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

export async function captureFrame(cdp, path, width, height, dpr, clip) {
  const pic = Buffer.from(
    (
      await cdp.send('Page.captureScreenshot', {
        format: 'png',
        clip: clip ? { ...clip, scale: 1 } : { x: 0, y: 0, width, height, scale: 1 },
      })
    ).data,
    'base64'
  )
  assert.deepEqual([pic.readUInt32BE(16), pic.readUInt32BE(20)], [width * dpr, height * dpr])
  writeFileSync(path, pic)
  return pic
}

// Compare all opaque pixels. Transparent areas show the live terrain and sky.
export async function assertGlyphPixels(
  page,
  image,
  { atlas, glyphs, width: glyphWidth, height: glyphHeight, scale, left = 0, top = 0 }
) {
  const match = await page.evaluate(
    async ({ encoded, atlasUrl, rects, width, height, dpr, origin }) => {
      const actual = await createImageBitmap(
        new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], { type: 'image/png' })
      )
      const size = [width * dpr, height * dpr]
      if (
        origin.x < 0 ||
        origin.y < 0 ||
        origin.x + size[0] > actual.width ||
        origin.y + size[1] > actual.height
      )
        throw new Error('Glyph rectangle extends outside the capture')
      const img = new Image()
      img.src = atlasUrl
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = width * dpr
      canvas.height = height * dpr
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data
      ctx.drawImage(actual, -origin.x, -origin.y)
      actual.close()
      const seen = pixels()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.scale(dpr, dpr)
      ctx.imageSmoothingEnabled = false
      let at = 0
      for (const { x, y, w, h, advance = w } of rects) {
        ctx.drawImage(img, x, y, w, h, at, 0, w, h)
        at += advance
      }
      const expected = pixels()
      let opaque = 0,
        different = 0
      for (let i = 0; i < seen.length; i += 4) {
        if (expected[i + 3] !== 255) continue
        opaque++
        if ([0, 1, 2].some(channel => seen[i + channel] !== expected[i + channel])) different++
      }
      return { size: [canvas.width, canvas.height], opaque, different }
    },
    {
      encoded: image.toString('base64'),
      atlasUrl: atlas,
      rects: glyphs,
      width: glyphWidth,
      height: glyphHeight,
      dpr: scale,
      origin: { x: left, y: top },
    }
  )
  assert.deepEqual(match.size, [glyphWidth * scale, glyphHeight * scale])
  assert.ok(match.opaque > 0)
  assert.equal(match.different, 0)
  return match
}
