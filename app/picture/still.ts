import { FOLLOW, STRIDE } from './records.ts'
import type { Kept, Sorted } from './sorted.ts'

/**
 * So many milliseconds the faces of a model that stands still are taken again. What it does not notice, such as the land
 * that rises under a tree, shows so much later. Not all end in the same picture, but in one of so many parts.
 */
const [LASTS, PARTS] = [80, 8]
/** In a record: from where on and how many numbers say that it moves between two turns. See `Records`. */
const MOVES = [
  [4, 4],
  [22, 5],
] as const
/** Its bits, such as that it follows the ground, and its last number: 1 for leaves in the wind, and below 0 it is in the ground. */
const [BITS, SWAY] = [16, 27]

interface One {
  id: number
  record: Float32Array
  ends: number
  faces: Kept
}

/**
 * The half transparent faces of models are worked out by the processor for each picture. Mostly neither the camera
 * nor the model has moved since the last one, and then they are the same.
 */
export class Still {
  private readonly all: (One | undefined)[] = []
  private view = -1
  private now = 0
  /** The camera stands. While it moves, nothing of this picture is of use for the next one. */
  private stands = false

  /** A new picture. `view`: another number, and the camera or the screen is another one. */
  begin(view: number, now: number): void {
    this.now = now
    this.stands = view === this.view
    if (!this.stands) this.forget()
    this.view = view
  }
  /** All models look different now. */
  forget(): void {
    this.all.length = 0
  }

  /** Adds the faces of record `i` of the thing `id`, if they are known. */
  again(list: Sorted, i: number, id: number, data: Float32Array): boolean {
    const one = this.all[i]
    if (!one || one.id !== id || one.ends < this.now) return false
    const at = i * STRIDE
    for (let k = 0; k < STRIDE; k++) if (one.record[k] !== data[at + k]) return false
    list.again(one.faces)
    return true
  }

  /** What the list has from `from` on are the faces of record `i`. `wind`: leaves move. */
  keep(list: Sorted, from: number, i: number, id: number, data: Float32Array, wind: boolean): void {
    const at = i * STRIDE
    const sway = data[at + SWAY]!
    this.all[i] = undefined
    if (!this.stands || sway < 0 || (sway && wind) || data[at + BITS]! & FOLLOW) return
    for (const [first, count] of MOVES)
      for (let k = first; k < first + count; k++) if (data[at + k]) return
    const ends = this.now + LASTS * (1 + (i % PARTS) / PARTS)
    this.all[i] = { id, record: data.slice(at, at + STRIDE), ends, faces: list.keep(from) }
  }
}
