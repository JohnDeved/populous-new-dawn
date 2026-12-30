/** The original's maps for several players: their names, and small pictures of them from the game's files. */
import type { Game } from '../../bridge/game.ts'
import type { Files, MapPicture, NetworkMap } from '../parts.ts'

/** By the number of players. Byte 0x58 of a header says the same, but nobody should have to load it for a list. */
const MAPS = {
  2: [80, 82, 83, 84, 94],
  3: [100, 109, 111, 112],
  4: [120, 127, 128, 131, 133],
} as const
/** Bytes of the longest name. */
const NAME = 256
/** Cells of a side of the world, and bits of a place in it that are less than a cell. */
const [CELLS, IN_CELL] = [128, 9]
/** Place of the land in a header, and of the objects in the file of a level, and bytes of one of them. */
const [LAND, OBJECTS, OBJECT] = [0x60, 81987, 55]
/** In an object: model, class, tribe, x and y. */
const [MODEL, CLASS, TRIBE, X, Y] = [0, 1, 2, 3, 5]
const [PERSON, SHAMAN] = [1, 7]
/** Bytes of the palette in a file `ground`, see tools/pack.ts, and the row of height 0 behind it. */
const [PALETTE, GROUND] = [1024, 120]
/** Column of `tribe_palette` for people. */
const PEOPLE = 1
/** A start place is so many pixels wide, with a dark edge. */
const DOT = 5

/** All of them. After the start of the program, because the names are in its texts. */
export const listMaps = (game: Game): NetworkMap[] =>
  ([2, 3, 4] as const).flatMap(players =>
    MAPS[players].map(map => ({
      map,
      players,
      name: game.engine.borrow(NAME, at => {
        game.engine.call('level_title', at, map, 1)
        return game.words(at)
      }),
    }))
  )

/** The land from above, and where each tribe begins. Nothing while the files of the map are not here. */
export function drawMap(
  { engine, globals }: Game,
  { read }: Pick<Files, 'read'>,
  map: number
): MapPicture | undefined {
  const path = `levels/levl2${String(map).padStart(3, '0')}`
  const [level, land] = [read(`${path}.dat`), read(`${path}.hdr`)?.[LAND]?.toString(36)]
  const colours = read(`ground ${land}`)
  if (!level || !colours) return undefined

  const view = new DataView(level.buffer, level.byteOffset, level.length)
  const pixels = new Uint8ClampedArray(4 * CELLS * CELLS).fill(255)
  /** Row 0 of the world is at the bottom. */
  const put = (x: number, y: number, colour: ArrayLike<number>) =>
    pixels.set(colour, 4 * (CELLS * (CELLS - 1 - (y % CELLS)) + (x % CELLS)))
  const colourOf = (number: number) => colours.subarray(4 * number, 4 * number + 3)

  for (let y = 0; y < CELLS; y++)
    for (let x = 0; x < CELLS; x++) {
      const height = view.getInt16(2 * (CELLS * y + x), true)
      put(x, y, colourOf(colours[PALETTE + GROUND + height]!))
    }
  const starts: { x: number; y: number }[] = []
  for (let at = OBJECTS; at + OBJECT <= level.length; at += OBJECT) {
    if (level[at + CLASS] !== PERSON || level[at + MODEL] !== SHAMAN) continue
    const own = colourOf(engine.bytes[globals.tribe_palette + 5 * level[at + TRIBE]! + PEOPLE]!)
    const [left, below] = [X, Y].map(
      place => (view.getUint16(at + place, true) >> IN_CELL) - (DOT >> 1) + CELLS
    ) as [number, number]
    starts[level[at + TRIBE]!] = {
      x: ((left + (DOT >> 1)) % CELLS) + 0.5,
      y: CELLS - 0.5 - ((below + (DOT >> 1)) % CELLS),
    }
    for (let i = 0; i < DOT * DOT; i++) {
      const [x, y] = [i % DOT, Math.floor(i / DOT)]
      const isEdge = !(x % (DOT - 1)) || !(y % (DOT - 1))
      put(left + x, below + y, isEdge ? [0, 0, 0] : own)
    }
  }
  return { width: CELLS, height: CELLS, pixels, starts }
}
