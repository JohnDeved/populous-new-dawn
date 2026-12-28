import type { WebGPURenderer } from 'three/webgpu'
import { type Banks, PEOPLE, STORE } from './banks.ts'
import { CellTexture } from './cells.ts'
import { MAP } from './ground.ts'

/**
 * Numbers for each layer of a person: its picture, its place in texels from the foot, 1 if it is mirrored,
 * and if it is a shadow.
 */
export const LAYER = 5
/** Shelves are a multiple of so many texels high, so that pictures of nearly one height share them. */
const STEP = 8
/** So many pictures fit in at the most. */
const MOST = 4096
/** Where whole people begin among the kinds: before them are the single pictures, 2 * file + alpha. */
const WHOLE = 4

/**
 * Pictures of people and effects for 2D-HD in their finished colours, multiplied by their opacity. The card
 * reads one with a single blended read, and a person is one picture and not one for each of his layers.
 * They are painted when they are first seen. When there is no more room all are forgotten, and those that
 * are still seen are painted again.
 */
export class Finished {
  private readonly map: CellTexture
  private readonly banks: Banks
  /** For each kind the place of each of its pictures, from 1, or 0 for none yet. */
  private readonly known = new Map<number, Uint16Array>()
  private count = 0
  private isFull = false
  /** Left end of what is free on the last shelf of each height, and its top. */
  private readonly free = new Uint16Array(STORE / STEP + 1)
  private readonly shelf = new Uint16Array(STORE / STEP + 1)
  private bottom = 0

  /** Of each picture: its place on the texture, its size, and where it begins from the foot or its box. */
  readonly left = new Uint16Array(MOST)
  readonly top = new Uint16Array(MOST)
  readonly width = new Uint16Array(MOST)
  readonly height = new Uint16Array(MOST)
  readonly x = new Int16Array(MOST)
  readonly y = new Int16Array(MOST)

  constructor(renderer: WebGPURenderer, banks: Banks) {
    this.banks = banks
    this.map = new CellTexture(renderer, STORE / MAP, 4, false)
    this.forget()
  }

  dispose(): void {
    this.map.dispose()
  }

  get texture() {
    return this.map.texture
  }

  /** The colours or pictures are other ones. Not while a list is being filled: it knows their places. */
  forget(): void {
    this.known.clear()
    this.count = this.bottom = 0
    this.isFull = false
    // As if all shelves were used up
    this.free.fill(STORE)
  }

  /** A new list begins. */
  begin(): void {
    if (this.isFull) this.forget()
  }

  /** Place of a single picture, or -1 if there is no room. */
  single(file: number, number: number, alpha: boolean): number {
    const kind = 2 * file + Number(alpha)
    const known = this.placesOf(kind, this.banks.pictures[file]!.width.length)
    if (known[number]) return known[number] - 1
    return this.paint(known, number, file, alpha, [number, 0, 0, 0, 0])
  }

  /** The places of a frame of people who wear the same. `worn` is a number for that. */
  whole(worn: number): Uint16Array {
    return this.placesOf(WHOLE + worn, this.banks.animations.element.length)
  }

  /** Paint a person of these layers, the first one at the bottom. `count` of their numbers count. -1 if there is no room. */
  person(known: Uint16Array, frame: number, layers: readonly number[], count: number): number {
    return this.paint(known, frame, PEOPLE, false, layers, count)
  }

  private placesOf(kind: number, length: number): Uint16Array {
    let places = this.known.get(kind)
    if (!places) this.known.set(kind, (places = new Uint16Array(length)))
    return places
  }

  private paint(
    known: Uint16Array,
    number: number,
    file: number,
    alpha: boolean,
    layers: readonly number[],
    count = layers.length
  ): number {
    const { banks } = this
    const pictures = banks.pictures[file]!
    const { cutLeft, cutTop, cutWidth, cutHeight } = pictures
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    const parts: { picture: number; x: number; y: number; mirrored: boolean }[] = []
    for (let i = 0; i < count; i += LAYER) {
      const picture = layers[i]!
      const wide = cutWidth[picture]!
      if (!wide) continue
      const mirrored = layers[i + 3] === 1
      const before = cutLeft[picture]!
      const x = layers[i + 1]! + (mirrored ? pictures.width[picture]! - before - wide : before)
      const y = layers[i + 2]! + cutTop[picture]!
      parts.push({ picture, x, y, mirrored })
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x + wide)
      bottom = Math.max(bottom, y + cutHeight[picture]!)
    }
    if (!parts.length) left = top = right = bottom = 0
    const place = this.make(right - left, bottom - top)
    if (place < 0) return -1
    this.x[place] = left
    this.y[place] = top
    // An empty line all around: the edge of a person looks at the texels beside it
    const width = right - left + 2
    const bytes = new Uint8Array(width * (bottom - top + 2) * 4)
    const texels = banks.store.image.data as Uint8Array
    const colours = banks.colours.image.data as Uint8Array
    for (const { picture, x, y, mirrored } of parts) {
      const wide = cutWidth[picture]!
      for (let row = 0; row < cutHeight[picture]!; row++) {
        const line = (file * STORE + pictures.top[picture]! + row) * STORE + pictures.left[picture]!
        const start = (y - top + 1 + row) * width + x - left + 1
        for (let i = 0; i < wide; i++) {
          const from = 2 * (line + (mirrored ? wide - 1 - i : i))
          if (!texels[from + 1]) continue
          const colour = 4 * (texels[from]! + (alpha ? 256 : 0))
          const opacity = colours[colour + 3]!
          const to = 4 * (start + i)
          for (let c = 0; c < 3; c++) {
            bytes[to + c] = Math.round((colours[colour + c]! * opacity) / 255)
          }
          bytes[to + 3] = opacity
        }
      }
    }
    this.map.write(this.left[place]! - 1, this.top[place]! - 1, width, bottom - top + 2, bytes)
    known[number] = place + 1
    return place
  }

  /** Room for a picture of this size, with an empty line all around it. */
  private make(width: number, height: number): number {
    const { free, shelf } = this
    const steps = Math.ceil((height + 2) / STEP)
    if (free[steps]! + width + 2 > STORE) {
      if (this.bottom + steps * STEP > STORE) this.isFull = true
      else {
        free[steps] = 0
        shelf[steps] = this.bottom
        this.bottom += steps * STEP
      }
    }
    if (this.count === MOST) this.isFull = true
    if (this.isFull) return -1
    const place = this.count++
    this.left[place] = free[steps]! + 1
    this.top[place] = shelf[steps]! + 1
    this.width[place] = width
    this.height[place] = height
    free[steps]! += width + 2
    return place
  }
}
