/**
 * People in 16 directions: the original has 8, and `turns/brave.json` has drawn ones between them. They
 * become pictures and animations behind those of the original, so all that draws a person draws them too.
 */
import { type Animations, type Banks, PEOPLE, type Pictures, STORE } from './banks.ts'

/** What `turns/brave.json` has. */
export interface TurnsFile {
  /** Letters in `rows` and their numbers in the palette. A dot is a hole. */
  colours: Record<string, number>
  /** By the first sprite of an animation. */
  animations: Record<
    string,
    {
      /** So many steps the original's directions 1 to 3 are behind all others in their stride. */
      late: number
      /** Between the directions 0 and 1, 1 and 2, 2 and 3, 3 and 4. The others are these, mirrored. */
      halves: {
        /** For each step which of the frames, counted as in the directions 1 to 3. */
        steps: number[]
        /** Left top corner from the foot, and the place of the standing shadow. */
        frames: { x: number; y: number; shadow: number[] | null; rows: string[] }[]
      }[]
    }
  >
}

/** By the first sprite of an animation: its first of 16 rows in `Animations.start`, or 0, and its steps. */
export interface Turns {
  first: Uint16Array
  steps: Uint8Array
}

export const DIRECTIONS = 16
/** The standing shadow, and its bits as an element. */
const [SHADOW, SHADOW_BITS] = [22, 0x204]
/** The blue cloth from this colour on, and the same for the tribes 1 to 3. */
const BLUE = 216
const CLOTH = [
  [241, 241, 242, 243, 244, 245, 246],
  [168, 168, 234, 171, 236, 237, 238],
  [225, 225, 226, 226, 228, 229, 230],
]
const TRIBE_BITS = (tribe: number) => (tribe << 9) | (1 << 4)

/** Which of 16 directions, from the camera's angle less that of the person. The even ones are the original's. */
export const turnOf = (heading: number): number => ((heading - 0x400 + 64) & 0x7ff) >> 7

/** Adds the pictures and animations of the file to those of the original. */
export function addTurns(
  { colours, animations: given }: TurnsFile,
  banks: Pick<Banks, 'pictures' | 'animations' | 'store' | 'turns'>
): void {
  const { animations, store } = banks
  const people = banks.pictures[PEOPLE]!
  const texels = store.image.data as Uint8Array
  const pictures = rowsOf(people)
  const more = rowsOf(animations)
  const turns = {
    first: new Uint16Array(animations.start.length),
    steps: new Uint8Array(animations.start.length),
  }
  /** The next free place in the store, below all others. */
  let [x, y, shelf] = [1, 0, 0]
  people.top.forEach((top, i) => (y = Math.max(y, top + people.storeHeight[i]! + 1)))

  /** Adds a picture of these colours, 0 for a hole, and answers with its number. */
  function paint(lines: number[][]): number {
    const [width, height] = [Math.max(...lines.map(line => line.length)), lines.length]
    if (x + width + 1 > STORE) [x, y, shelf] = [1, y + shelf, 0]
    shelf = Math.max(shelf, height + 1)
    if (y + shelf > STORE) throw new Error('Too many pictures for the store')
    lines.forEach((line, row) =>
      line.forEach((colour, column) => {
        const to = 2 * ((PEOPLE * STORE + y + row) * STORE + x + column)
        if (colour) texels.set([colour, 255], to)
      })
    )
    for (const name of ['width', 'cutWidth', 'storeWidth'] as const) pictures[name].push(width)
    for (const name of ['height', 'cutHeight', 'storeHeight'] as const) pictures[name].push(height)
    for (const name of ['cutLeft', 'cutTop'] as const) pictures[name].push(0)
    pictures.left.push(x)
    pictures.top.push(y)
    x += width + 1
    return people.width.length + pictures.width.length - 1
  }

  /** Adds a frame with the box of another one, and answers with its number. */
  function frame(one: TurnsFile['animations'][string]['halves'][0]['frames'][0], like: number) {
    const body = one.rows.map(row => [...row].map(letter => colours[letter] ?? 0))
    const layers = [[paint(body), one.x, one.y, 0]]
    if (one.shadow) layers.unshift([SHADOW, one.shadow[0]!, one.shadow[1]!, SHADOW_BITS])
    CLOTH.forEach((cloth, i) => {
      const dyed = body.map(line => line.map(colour => cloth[colour - BLUE] ?? 0))
      layers.push([paint(dyed), one.x, one.y, TRIBE_BITS(i + 1)])
    })
    const first = animations.picture.length + more.picture.length
    layers.forEach(([picture, left, top, bits], i) => {
      more.picture.push(picture!)
      more.x.push(left!)
      more.y.push(top!)
      more.bits.push(bits!)
      more.following.push(i < layers.length - 1 ? first + i + 1 : 0)
    })
    more.element.push(first)
    more.width.push(animations.width[like]!)
    more.height.push(animations.height[like]!)
    return animations.element.length + more.element.length - 1
  }

  for (const [name, { late, halves }] of Object.entries(given)) {
    const sprite = Number(name)
    const count = halves[0]!.steps.length
    const original = (direction: number, step: number) =>
      animations.frames[animations.start[sprite + direction]! + step]!
    // One of the directions 1 to 3 is always beside it
    const drawn = halves.map(({ steps, frames }, half) =>
      frames.map((one, i) => frame(one, original(Math.min(half + 1, 3), steps.indexOf(i))))
    )
    turns.first[sprite] = animations.start.length + more.start.length
    turns.steps[sprite] = count
    for (let turn = 0; turn < DIRECTIONS; turn++) {
      const [direction, isHalf] = [turn >> 1, turn % 2 === 1]
      const half = turn < 8 ? direction : 7 - direction
      more.start.push(animations.frames.length + more.frames.length)
      more.mirrored.push(isHalf ? Number(turn > 8) : animations.mirrored[sprite + direction]!)
      for (let i = 0; i < count; i++) {
        const step = turn > 0 && turn < 8 ? (i + late) % count : i
        more.frames.push(
          isHalf ? drawn[half]![halves[half]!.steps[step]!]! : original(direction, step)
        )
      }
    }
  }
  banks.pictures[PEOPLE] = extended(people, pictures)
  banks.animations = extended(animations, more)
  banks.turns = turns
  store.needsUpdate = true
}

type Rows<Table> = Record<keyof Table, number[]>
const rowsOf = <Table extends Pictures | Animations>(table: Table) =>
  Object.fromEntries(Object.keys(table).map(name => [name, [] as number[]])) as Rows<Table>

/** A table with more rows behind its own. */
function extended<Table extends Pictures | Animations>(table: Table, rows: Rows<Table>): Table {
  return Object.fromEntries(
    Object.entries(table).map(([name, column]: [string, Uint16Array]) => {
      const more = rows[name as keyof Table]
      const longer = new (column.constructor as Uint16ArrayConstructor)(column.length + more.length)
      longer.set(column)
      longer.set(more, column.length)
      return [name, longer]
    })
  ) as unknown as Table
}
