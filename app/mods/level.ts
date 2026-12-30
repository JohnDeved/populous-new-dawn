/** Missions of mods. docs/original/missions.md has the form of the files. */
import type { Game } from '../../bridge/game.ts'
import type { Level, Placed } from '../parts.ts'

/** Cells along each side, and units of the map in a cell. */
const [MAP, CELL] = [128, 512]
const [HEADER, LAND, VERSIONS, ATTRIBUTES, SCRIPT] = [616, 192137, 68, 144, 12552]
/** Places in the header. */
const [SPELLS, BUILDINGS, TRIBES, SCRIPTS, BANKS] = [0, 4, 0x58, 0x59, 0x60]
/** Places in the land: tables that all levels have, the light, the objects and the bytes of each. */
const [TABLE, SUN, OBJECTS, OBJECT, MOST] = [0x14000, 0x14042, 0x14043, 55, 2000]
/** `object.class` of what has its angle somewhere else. */
const SCENERY = 5
const [VERSION, SUNLIGHT] = [11, 32]
/** Nothing, as the original writes it where a script is missing (00492be0). */
const EMPTY_SCRIPT = [12, 1003, 1004, 1019]
/** The campaign record has room for levels up to here. */
const LAST = 29
/** Such a level: with nothing of the campaign. */
const NO_LEVEL = 99
const NUMBERS = [100, 255] as const

const three = (number: number) => String(number).padStart(3, '0')
const bitsOf = (numbers: readonly number[] = []) =>
  numbers.reduce((sum, one) => sum | (1 << one), 0)

/** The files of a level, by their paths. */
export function filesOf(level: Level): Map<string, Uint8Array> {
  const { number, scripts, tribes = 2, height, objects } = level
  if (!(number >= NUMBERS[0] && number <= NUMBERS[1]))
    throw new Error(`Missions of mods have numbers from ${NUMBERS[0]} to ${NUMBERS[1]}`)
  if (objects.length > MOST) throw new Error(`A mission has room for ${MOST} objects`)
  const own = three(number)
  const header = new Uint8Array(HEADER)
  const head = new DataView(header.buffer)
  head.setUint32(SPELLS, bitsOf(level.spells), true)
  head.setUint32(BUILDINGS, bitsOf(level.buildings), true)
  header[TRIBES] = tribes
  for (let i = 0; i < 3; i++) header[SCRIPTS + i] = scripts?.[i] ?? number
  header[BANKS] = parseInt(level.land ?? 'c', 36)
  header[BANKS + 1] = level.models ?? 2

  const land = new Uint8Array(LAND)
  const data = new DataView(land.buffer)
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++)
      data.setInt16(2 * (y * MAP + x), Math.max(Math.round(height(x, y)), 0), true)
  for (let tribe = 0; tribe < 4; tribe++)
    for (const at of [0, 2]) data.setUint16(TABLE + 16 * tribe + at, tribe + 1, true)
  land[SUN] = SUNLIGHT
  for (const [i, one] of objects.entries()) put(data, OBJECTS + OBJECT * i, one)

  const version = new Uint8Array(VERSIONS)
  version[0] = VERSION
  const files = new Map([
    [`levels/levl2${own}.hdr`, header],
    [`levels/levl2${own}.dat`, land],
    [`levels/levl2${own}.ver`, version],
  ])
  if (!scripts) {
    const script = new Uint8Array(SCRIPT)
    for (const [i, code] of EMPTY_SCRIPT.entries())
      new DataView(script.buffer).setUint16(2 * i, code, true)
    files.set(`levels/cpscr${own}.dat`, script)
    files.set(`levels/cpatr${own}.dat`, new Uint8Array(ATTRIBUTES))
  }
  return files
}

function put(data: DataView, at: number, one: Placed): void {
  const place = (cells: number) => Math.round(cells * CELL + CELL / 2) & 0xffff
  data.setUint8(at, one.model)
  data.setUint8(at + 1, one.class)
  data.setInt8(at + 2, one.tribe ?? -1)
  data.setUint16(at + 3, place(one.x), true)
  data.setUint16(at + 5, place(one.y), true)
  data.setUint16(at + (one.class === SCENERY ? 10 : 7), one.angle ?? 0, true)
}

/** Numbers of missions among the files of a mod that no campaign has. */
export const ownLevels = (paths: Iterable<string>): number[] =>
  [...paths].flatMap(path => {
    const number = Number(/^levels\/levl2(\d{3})\.hdr$/.exec(path)?.[1] ?? 0)
    return number > LAST ? [number] : []
  })

/**
 * While there are missions with high numbers, a save leaves the campaign record alone: the original
 * would write behind its end. What it would keep there is in our saves anyway.
 */
export function guardRecord(game: Pick<Game, 'hooks'>): (() => void)[] {
  return [
    game.hooks.add('store_level_in_campaign', {
      replace: (original, level) => (level! > LAST ? 0 : original(level!)),
    }),
    game.hooks.add('restore_level_from_campaign', {
      replace: (original, level) => original(level! > LAST ? NO_LEVEL : level!),
    }),
  ]
}
