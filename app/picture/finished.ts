import type { WebGPURenderer } from 'three/webgpu'
import { type Banks, PEOPLE, STORE } from './banks.ts'
import { CellTexture } from './cells.ts'
import { MAP } from './ground.ts'

/**
 * Numbers for each layer of a person: its picture, its place in texels from the foot, 1 if it is mirrored,
 * and if it is a shadow.
 */
export const LAYER = 5
/** Opacity of shadows and ghosts. */
export const GHOST = 85 / 255
/** Shelves are a multiple of so many texels high, so that pictures of nearly one height share them. */
const STEP = 8
/** So many pictures fit in at the most. */
const MOST = 4096
/** So many are painted for a list at the most: one or two milliseconds on a fast processor. */
export const AT_ONCE = 100
/** Where whole people begin among the kinds: before them are the single pictures, 2 * file + alpha. */
const WHOLE = 4

let versions = 0

/**
 * Pictures of people and effects in their finished colours, multiplied by their opacity. The card reads one
 * with a single blended read, and a person is one picture and not one for each of his layers.
 * They are painted when they are first seen, but only so many for each list, or a picture with a crowd would come
 * late. The others are drawn from the bytes of the original until their turn comes. When there is no more room
 * all are forgotten, and those that are still seen are painted again.
 */
export class Finished {
  private readonly map: CellTexture
  private readonly banks: Banks
  /** For each kind the place of each of its pictures, from 1, or 0 for none yet. */
  private readonly known = new Map<number, Uint16Array>()
  private count = 0
  /** Another number whenever all are forgotten, and their places with them. No two stores ever share one. */
  version = 0
  private isFull = false
  /** So many can still be painted for this list. */
  private more = AT_ONCE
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
    this.version = ++versions
    this.known.clear()
    this.count = this.bottom = 0
    this.isFull = false
    // As if all shelves were used up
    this.free.fill(STORE)
  }

  /** A new list begins. */
  begin(): void {
    if (this.isFull) this.forget()
    this.more = AT_ONCE
  }

  /** Place of a single picture, or -1 if there is none yet. */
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

  /** Paint a person of these layers, the first one at the bottom. `count` of their numbers count. -1 if there is none yet. */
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
    if (!this.more) return -1
    this.more--
    const { banks } = this
    const pictures = banks.pictures[file]!
    const { cutLeft, cutTop, cutWidth, cutHeight } = pictures
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
    const parts: { picture: number; x: number; y: number; mirrored: boolean; share: number }[] = []
    for (let i = 0; i < count; i += LAYER) {
      const picture = layers[i]!
      const wide = cutWidth[picture]!
      if (!wide) continue
      const mirrored = layers[i + 3] === 1
      const before = cutLeft[picture]!
      const x = layers[i + 1]! + (mirrored ? pictures.width[picture]! - before - wide : before)
      const y = layers[i + 2]! + cutTop[picture]!
      parts.push({ picture, x, y, mirrored, share: layers[i + 4] ? GHOST : 1 })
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
    for (const { picture, x, y, mirrored, share } of parts) {
      const wide = cutWidth[picture]!
      for (let row = 0; row < cutHeight[picture]!; row++) {
        const line = (file * STORE + pictures.top[picture]! + row) * STORE + pictures.left[picture]!
        const start = (y - top + 1 + row) * width + x - left + 1
        for (let i = 0; i < wide; i++) {
          const from = 2 * (line + (mirrored ? wide - 1 - i : i))
          if (!texels[from + 1]) continue
          const colour = 4 * (texels[from]! + (alpha ? 256 : 0))
          const opacity = (colours[colour + 3]! / 255) * share
          const to = 4 * (start + i)
          for (let c = 0; c < 4; c++) {
            const own = c < 3 ? colours[colour + c]! : 255
            bytes[to + c] = Math.round(own * opacity + bytes[to + c]! * (1 - opacity))
          }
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
