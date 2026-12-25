import type { Image } from './game.ts'

/**
 * Reads a memory saved by judge/picture.py, already unpacked: a line of JSON with the places
 * of the parts, then the parts.
 */
export function readImage(content: Uint8Array): { milliseconds: number; image: Image } {
  let at = content.indexOf(10) + 1
  const { milliseconds, parts } = JSON.parse(new TextDecoder().decode(content.subarray(0, at))) as {
    milliseconds: number
    parts: [address: number, length: number][]
  }
  const image = parts.map(([address, length]) => ({
    address,
    content: content.subarray(at, (at += length)),
  }))
  return { milliseconds, image }
}

/** The other way, for tools/pack.ts. */
export function writeImage({ milliseconds, image }: { milliseconds: number; image: Image }) {
  const parts = image.map(({ address, content }) => [address, content.length])
  const head = new TextEncoder().encode(`${JSON.stringify({ milliseconds, parts })}\n`)
  const result = new Uint8Array(image.reduce((sum, part) => sum + part.content.length, head.length))
  result.set(head)
  let at = head.length
  for (const { content } of image) {
    result.set(content, at)
    at += content.length
  }
  return result
}
