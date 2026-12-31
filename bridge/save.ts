/**
 * Saved games. The original's own code writes and reads them (`save_game` 00427220, `load_game`
 * 00427730). What it leaves out or makes anew is kept here too, so that a loaded game goes on
 * exactly like the one that was saved.
 */
import { GIVEN, LEVEL, NEXT, NO_MISSION, RESULT, WON } from './campaign.ts'
import { showsDemo } from './demo.ts'
import type { Game } from './game.ts'
import { type Memory, readImage } from './image.ts'
import {
  CROWD,
  MISSIONS,
  NETWORK,
  PAUSED,
  PLAYING,
  QUESTION,
  RUNS,
  STAR_MAP,
  TUTORIAL,
} from './situation.ts'

/**
 * What the engine changes while a mission runs, besides the state and the campaign record: from, to.
 * Not here: files of the game and addresses inside them, options, held keys, menus, the pages that
 * the encyclopaedia has shown, the sound, and what is counted anew for every picture. tests/saves.ts
 * tells when something is missing.
 */
const REST = [
  [0x59bbcc, 0x59bc14], // flight of the camera to a place
  [0x59cd3c, 0x59cd40], // speed of a tour
  [0x59d130, 0x59d138], // before the menu opened
  [0x5a7157, 0x5a7158], // how often Preachers look around: the tutorial changes it
  [0x5a80c0, 0x5a80ce], // what a building site needs
  [0x5a2180, 0x5a2342], // open windows: the encyclopaedia
  [0x5a9f20, 0x5aa114], // moving tiles of the land
  [0x5cae90, 0x5cae99], // tooltips of huts
  [0x5d4678, 0x5d4680], // special spell
  [0x5d56b0, 0x5d56b1], // marked cells: the mark
  [0x5fe250, 0x5fe43c], // world view
  [0x64f480, 0x6513e8], // search for paths
  [0x683b70, 0x68c6d6], // messages, panels, buttons, tooltip
  [0x6906d8, 0x6912e8], // land that changes, marked cells
  [0x749e08, 0x749e0c], // page of the encyclopaedia
  [0x749e48, 0x749e4a], // spell and tool in hand before it opened
  [0x760d10, 0x761088], // land in view
  [0x87ca1c, 0x87ca20], // whether that is out of date
  [0x88f004, 0x88f0c0], // view
  [0x89031c, 0x890390], // heads of the object lists
  [0x8922d8, 0x8922ec], // guard post that is being placed
  [0x892395, 0x8926cf], // note about the pause, arguments for new objects
  [0x8928ef, 0x892927], // where a person goes next
  [0x895dd4, 0x895ec0], // building that is being placed, click
  [0x895fad, 0x897379], // info panels
  [0x897381, 0x89915b], // pictures counted, orders for the next turn
  [0x899ed3, 0x899f8b],
  [0x89b741, 0x89bc62], // files of the mission in use, message box, flights of the camera
  [0x89bc72, 0x89bc86], // second random number, counts
  [0x89c651, 0x89c671], // counts, flags
  [0x89c6b1, 0x89c6b9], // locked input
  [0x89c6c1, 0x89c6cf], // world view, size of the view
  [0x89c6d9, 0x89c6f4], // pointer tool, number of the view
  [0x89ce32, 0x89ce33], // colour behind the land
  [0x89ce34, 0x89ce37], // change of the view
  [0x89ce3f, 0x89ce71],
  [0x89ce7e, 0x89ce9c], // chosen spell, earthquake
  [0x89d160, 0x89d161],
  [0x89d163, 0x89d16e], // mood of the music, groups
  [0x89d171, 0x89d173],
  [0x974110, 0x974160],
  [0x985b48, 0x98c62c], // rewards on their way to the control panel
  [0x98cecc, 0x98cecf], // people who hear a sermon, for a script
  [0x98f74c, 0x98f74d],
  [0x9fcfe0, 0x9fcfff], // spells of the control panel
  [0xa0d108, 0xa0d298], // chosen people
  [0xa64e88, 0xa69132], // marks of cells, cell of an Erosion
  [0xafc288, 0xafc2e8], // marches
] as const

/** The original's own files: the state in the form that `convert_state_for_file` gives it. */
const [STATE, STATE_SIZE] = [0x89d178, 0xd1964]
const [RECORD, RECORD_SIZE] = [0x89a3a9, 0x1398]
/** Parts of a save, in this order. */
export const PARTS: readonly (readonly [address: number, length: number])[] = [
  [STATE, STATE_SIZE],
  [RECORD, RECORD_SIZE],
  ...REST.map(([from, to]) => [from, to - from] as const),
]
/** Changes when an old save would not go on any more. Another list of parts is another form too. */
const VERSION = 1

/** Bits of the flags in the campaign record: a single mission, saved on the star map. */
const [SINGLE, ON_MAP] = [0x100, 0x2000000]
/** Places in the campaign record. */
const [NAME, FLAGS] = [0x38, 0x1390]
/** Cells along one side of the map. */
const MAP = 128
/** Most letters of a name. */
const LETTERS = 31

/** A saved game, unpacked. */
export type SavedGame = Memory & Required<Pick<Memory, 'version' | 'date'>>

const pathOf = (slot: number, end: string) => `save/savgam${String(slot).padStart(2, '0')}.${end}`
/** The campaign record of a save. */
export const recordPath = (slot: number) => pathOf(slot, 'hdr')
/** The state. The number of its level is in the record. */
export const statePath = (slot: number, record: Uint8Array) =>
  pathOf(slot, `l${String(record[LEVEL]).padStart(2, '0')}`)

const flagsOf = (record: Uint8Array) =>
  new DataView(record.buffer, record.byteOffset).getUint32(FLAGS, true)

/** What a campaign record says about its save. */
export function describe(record: Uint8Array) {
  const flags = flagsOf(record)
  const level = record[LEVEL]!
  // Missions of the campaign count from 0 there
  const mission = level === NO_MISSION ? 0 : level + (flags & SINGLE ? 0 : 1)
  const onMap = Boolean(flags & ON_MAP) && !(flags & SINGLE)
  return {
    name: String.fromCharCode(...record.subarray(NAME, record.indexOf(0, NAME))),
    /** 0: the star map. */
    mission: onMap ? 0 : mission,
    screen: onMap ? STAR_MAP : PLAYING,
    /** The mission whose files loading needs. After a mission the star map needs none: 0. */
    level: mission,
  }
}

/** Of a mission outside of a campaign. */
export const isSingle = (record: Uint8Array) => Boolean(flagsOf(record) & SINGLE)

/** The won missions of a campaign. A single mission belongs to none. */
export function wonMissions(record: Uint8Array): number[] {
  if (isSingle(record)) return []
  return Array.from({ length: MISSIONS }, (_, i) => i).filter(i => record[RESULT + i * NEXT]! & WON)
}
/** How many of them the player has won himself, see `startCampaign`. */
export const winsOf = (record: Uint8Array): number =>
  wonMissions(record).filter(i => !(record[RESULT + i * NEXT + 3]! & GIVEN)).length

/** The campaign record of the game that runs. */
export const recordOf = ({ engine }: Game) => engine.bytes.slice(RECORD, RECORD + RECORD_SIZE)

/** The game as it is right after `save_game`, with the two files that this has written. */
export function capture(game: Game, state: Uint8Array, record: Uint8Array): SavedGame {
  const { bytes } = game.engine
  const rest = REST.map(([from, to]) => ({ address: from, content: bytes.slice(from, to) }))
  return {
    version: VERSION,
    date: Date.now(),
    milliseconds: game.milliseconds,
    image: [{ address: STATE, content: state }, { address: RECORD, content: record }, ...rest],
  }
}

/** Reads a save. Throws if it is damaged or of another version. */
export function readSave(content: Uint8Array): SavedGame {
  const saved = readImage(content)
  const { version, image } = saved
  const fits =
    image.length === PARTS.length &&
    PARTS.every(
      ([address, length], i) => image[i]!.address === address && image[i]!.content.length === length
    )
  if (version === VERSION && fits) {
    const { content: record } = image[1]!
    // A mod can bring single missions with numbers of their own
    if (flagsOf(record) & SINGLE || describe(record).level <= MISSIONS) return saved as SavedGame
  }
  throw new Error('This saved game is damaged or too old')
}

/** The two files of the original in a save. */
export const filesOf = ({ image }: Pick<SavedGame, 'image'>) => ({
  state: image[0]!.content,
  record: image[1]!.content,
})

/** Save the game under a name. Without one it keeps the last. False if it did not work. */
export function save(game: Game, slot: number, name?: string): boolean {
  const { engine } = game
  if (name !== undefined)
    for (let i = 0; i <= LETTERS; i++)
      engine.bytes[RECORD + NAME + i] = i < LETTERS ? name.charCodeAt(i) || 0 : 0
  return engine.guarded(() => engine.call('save_game', slot)) !== 0
}

/** The same without a trace: the state stays as it is, and the sound goes on. */
export function saveQuietly(game: Game, slot: number, act = () => void save(game, slot)): void {
  const { events, globals, engine } = game
  const [state, record] = PARTS.slice(0, 2).map(([from, length]) =>
    engine.bytes.slice(from, from + length)
  )
  const { sound_on: sound } = globals
  events.silent = true
  try {
    act()
  } finally {
    events.silent = false
    globals.sound_on = sound
    engine.bytes.set(state!, STATE)
    engine.bytes.set(record!, RECORD)
  }
}

/** Takes the name that the player has typed for a save out of a campaign record. */
export const forgetName = (record: Uint8Array): unknown => record.fill(0, NAME, NAME + LETTERS + 1)

/** The original has no such place. */
const APART = 99
/**
 * The same for a file that goes to somebody else. It belongs to no place and has no name. `files`: where
 * `writeFile` of the game puts them.
 */
export function saveApart(game: Game, files: Map<string, Uint8Array>): SavedGame {
  const { engine } = game
  let saved: SavedGame | undefined
  saveQuietly(game, APART, () => {
    // Nobody who listens to saves shall hear of it
    if (!engine.guarded(() => engine.original('save_game')(APART)))
      throw new Error('The game cannot be saved now')
    const record = files.get(recordPath(APART))!
    const paths = [APART, 0].map(slot => statePath(slot, record))
    saved = capture(game, paths.map(path => files.get(path)).find(Boolean)!, record.slice())
    for (const path of [recordPath(APART), ...paths]) files.delete(path)
  })
  forgetName(filesOf(saved!).record)
  return saved!
}

/** Whether there is something to save: a mission or the star map, but no tutorial, no demo, no match and no crowd. */
export function canSave(game: Game): boolean {
  const { interface_state: screen, interface_state_3: phase } = game.globals
  const { load_level_flags, session_flags, session_flags_2 } = game.globals
  if (session_flags_2 & CROWD) return false
  if (load_level_flags & TUTORIAL || session_flags & NETWORK || showsDemo(game)) return false
  return (screen === PLAYING && phase === RUNS) || screen === STAR_MAP
}

/**
 * A save keeps the cells that wait for a change of the land, but not the array that says who waits. Without it a
 * cell can wait twice, and the land gets other heights.
 */
function markWaitingCells({ engine, globals }: Game): void {
  const marks = engine.address('is_cell_marked')
  const cells = engine.address('marked_cells')
  engine.bytes.fill(0, marks, marks + MAP * MAP)
  for (let i = 0; i < globals.marked_cell_count; i++) {
    const [x, y] = [engine.bytes[cells + 2 * i]!, engine.bytes[cells + 2 * i + 1]!]
    engine.bytes[marks + (y >> 1) * MAP + (x >> 1)] = 1
  }
}

/**
 * Go on with a saved game, in place of what stands in memory. The engine must be able to read its
 * files in place `slot`, and those of its mission. Afterwards `interface_state` says which screen
 * goes on. The star map still has to be set up.
 */
export function resume(game: Game, slot: number, { image, milliseconds }: SavedGame): void {
  const { globals, engine } = game
  engine.guarded(() => {
    game.endDemo()
    // A save has no place for it
    game.crowd = false
    globals.session_flags_2 &= ~CROWD
    const screen = engine.call('load_game', slot) === 2 ? STAR_MAP : PLAYING
    globals.load_level_flags &= ~TUTORIAL
    engine.call('clear_outcome')
    engine.call('set_interface_state_2_3', screen)
    engine.call('leave_pause_menu')
    engine.call('close_star_map_menu')
    engine.call('release_frame_limit', 0xff)
    engine.call('set_interface_state_3_1')
    if (screen === PLAYING) game.open()
    // The original stops here. Its lists of objects are in another order now, mana has been paid a
    // second time, messages are gone
    const [state, , ...rest] = image
    game.milliseconds = milliseconds
    game.restore([...rest, state!])
    engine.call('convert_state_for_file', 0)
    markWaitingCells(game)
    // F9 saves while its question is still open
    globals.session_flags &= ~QUESTION
    globals.status_flags = (globals.status_flags & ~PAUSED) | (globals.session_flags & PAUSED)
    // It was open if the player has saved there
    engine.call('leave_pause_menu')
  })
}
