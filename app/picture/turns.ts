/**
 * People in 16 or 32 directions: the original has 8, and `turns/brave.json` has drawn ones between them.
 * They become pictures and animations behind those of the original, so all that draws a person draws them
 * too.
 */
import type { Looks } from '../parts.ts'
import { type Animations, type Banks, PEOPLE, type Pictures, STORE } from './banks.ts'

/** What `turns/brave.json` has. */
export interface TurnsFile {
  /** Letters in `rows` and their numbers in the palette. A dot is a hole. */
  colours: Record<string, number>
  /** Letters of the cloth, and their numbers for the tribes 1 to 3. */
  cloth: Record<string, number[]>
  /** By the first sprite of an animation. */
  animations: Record<
    string,
    {
      /** So many steps the original's directions 1 to 3 are behind all others in their stride. */
      late: number
      /**
       * The new directions in order, from 0 to 4 of the original: 4 of them make 16 directions, 12 make 32.
       * The other side is these, mirrored. For each step which of `frames`, counted as in the directions 1
       * to 3.
       */
      between: number[][]
    }
  >
  /** Left top corner from the foot, and the place of the standing shadow. */
  frames: { x: number; y: number; shadow: number[] | null; rows: string[] }[]
}

/** By the first sprite of an animation: its first row in `Animations.start`, or 0, its steps and directions. */
export interface Turns {
  first: Uint16Array
  steps: Uint8Array
  directions: Uint8Array
}

/** The standing shadow, and its bits as an element. */
const [SHADOW, SHADOW_BITS] = [22, 0x204]
/** Tribes with cloth of their own over the blue one. */
const DYED = [1, 2, 3]
const TRIBE_BITS = (tribe: number) => (tribe << 9) | (1 << 4)

/** If Braves have more directions than in the original. */
export const hasTurns = ({ directions, hd }: Pick<Looks, 'directions' | 'hd'>): boolean =>
  directions === 'auto' ? hd !== 'off' : directions === 'more'

/** Which of so many directions, from the camera's angle less that of the person. The first is the original's. */
export const turnOf = (heading: number, directions: number): number =>
  Math.trunc((((heading - 0x400 + 0x400 / directions) & 0x7ff) * directions) / 0x800)

/** Adds the pictures and animations of the file to those of the original. */
export function addTurns(
  { colours, cloth, animations: given, frames: drawings }: TurnsFile,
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
    directions: new Uint8Array(animations.start.length),
  }
  /** The frame of each drawing that has one. */
  const known: number[] = []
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

  /** Adds a drawing as a frame with the box of another one, and answers with its number. */
  function frame(number: number, like: number): number {
    if (known[number]) return known[number]
    const { x: across, y: down, shadow, rows } = drawings[number]!
    const drawn = (colour: (letter: string) => number | undefined) =>
      paint(rows.map(row => Array.from(row, letter => colour(letter) ?? 0)))
    const layers = [[drawn(letter => colours[letter]), across, down, 0]]
    if (shadow) layers.unshift([SHADOW, shadow[0]!, shadow[1]!, SHADOW_BITS])
    for (const tribe of DYED) {
      layers.push([drawn(letter => cloth[letter]?.[tribe - 1]), across, down, TRIBE_BITS(tribe)])
    }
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
    return (known[number] = animations.element.length + more.element.length - 1)
  }

  for (const [name, { late, between }] of Object.entries(given)) {
    const sprite = Number(name)
    const count = between[0]!.length
    // So many of them for each of the original, and the original's before a turn
    const each = between.length / 4 + 1
    const directions = 8 * each
    const before = (turn: number) => Math.trunc(turn / each)
    const original = (direction: number, step: number) =>
      animations.frames[animations.start[sprite + direction]! + step]!
    // One of the directions 1 to 3 is always beside it
    const drawn = between.map((numbers, i) => {
      const beside = Math.min(Math.trunc(i / (each - 1)) + 1, 3)
      return numbers.map((number, step) => frame(number, original(beside, step)))
    })
    turns.first[sprite] = animations.start.length + more.start.length
    turns.steps[sprite] = count
    turns.directions[sprite] = directions
    for (let turn = 0; turn < directions; turn++) {
      const direction = before(turn)
      const isNew = turn % each > 0
      const side = Math.min(turn, directions - turn)
      const isRight = turn > 0 && turn < directions / 2
      more.start.push(animations.frames.length + more.frames.length)
      more.mirrored.push(isNew ? Number(!isRight) : animations.mirrored[sprite + direction]!)
      for (let i = 0; i < count; i++) {
        const step = isRight ? (i + late) % count : i
        more.frames.push(isNew ? drawn[side - before(side) - 1]![step]! : original(direction, step))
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
