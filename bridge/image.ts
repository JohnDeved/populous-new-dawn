import type { Image } from './game.ts'

/** Parts of the memory, and when they were as they are. */
export interface Memory {
  /** The clock of the engine. */
  milliseconds: number
  image: Image
  /** Of a saved game: the version of its form, and when it was saved, as in `Date.now()`. */
  version?: number
  date?: number
  /** And which game it was, see app/saves/saves.ts. */
  campaign?: string
  home?: number
  /** The mods that ran then, and what they keep with the game. */
  mods?: SavedMods
}
export type SavedMods = Record<string, { name: string; version: string; saved?: object }>

/**
 * Reads a memory that was saved here or by tests/original/picture.py, already unpacked: a line of JSON with
 * the places of the parts, then the parts.
 */
export function readImage(content: Uint8Array): Memory {
  let at = content.indexOf(10) + 1
  const { parts, ...rest } = JSON.parse(new TextDecoder().decode(content.subarray(0, at))) as Omit<
    Memory,
    'image'
  > & { parts: [address: number, length: number][] }
  const image = parts.map(([address, length]) => ({
    address,
    content: content.subarray(at, (at += length)),
  }))
  return { ...rest, image }
}

/** The other way. */
export function writeImage({ image, ...rest }: Memory): Uint8Array<ArrayBuffer> {
  const parts = image.map(({ address, content }) => [address, content.length])
  const head = new TextEncoder().encode(`${JSON.stringify({ ...rest, parts })}\n`)
  const result = new Uint8Array(image.reduce((sum, part) => sum + part.content.length, head.length))
  result.set(head)
  let at = head.length
  for (const { content } of image) {
    result.set(content, at)
    at += content.length
  }
  return result
}
