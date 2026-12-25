/**
 * What an element of the interface consists of. The same kinds and fields as in the lists of
 * judge/picture.py, so judge/lists.ts can compare ours with the original's. Places are units,
 * x and y the top left corner.
 */
interface Common {
  /** 0 to 1, missing: 1. It belongs to the single item, never to a group. */
  opacity?: number
  /** Left, top, right and bottom end of what may be seen. */
  clip?: [number, number, number, number]
}
interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type Item =
  | (Common &
      Box & {
        kind: 'sprite'
        /** Sprite file without its ending, such as `hfx0-0`. */
        file: string
        picture: number
        /** Only the outline counts, filled with `colour`, or `palette`, a number of a colour. */
        shape_only?: boolean
        colour?: string
        palette?: number
        /** How often the picture fits into the box. */
        repeat?: [number, number]
        mirror?: 'x' | 'y'
        /** `shade` darkens what is below. */
        blend?: 'shade'
      })
  | (Common & Box & { kind: 'text'; text: string; font: string; colour?: string })
  /** Nine pictures: corners stay, sides and middle repeat. 0: none. */
  | (Common & Box & { kind: 'window'; file: string; pictures: number[] })
  | (Common & Box & { kind: 'area' | 'outline'; colour: string })
  | (Common & { kind: 'triangles'; points: number[][]; colour: string })
