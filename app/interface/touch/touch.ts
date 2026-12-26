/**
 * Buttons for what a finger cannot do on the world: the keys Ctrl and Alt, the right mouse button,
 * Space and Esc. They show only while they do something, with pictures of the original.
 * app/controls/touch.ts carries them out.
 */
import type { Game } from '../../../game/game.ts'
import { MENU_OPEN } from '../../../game/input.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { type Box, frame, HFX, isIn, type Item, sprite } from '../items.ts'
import { frameRow, SMALL_BUTTON } from '../looks.ts'
import { pictureOf } from '../pictures.ts'

/**
 * `add` is Ctrl: more people, one more order, the same building again. `guard` is Ctrl and Alt,
 * `away` the right mouse button, `turn` Space for a building, `menu` Esc.
 */
type Name = 'menu' | 'full' | 'away' | 'turn' | 'add' | 'guard'

/** Side in CSS pixels, and the least in units, which is the size of a message tab. */
const [SIDE, LEAST] = [44, 32]
/** Part of the side that the picture takes. */
const FILLED = 0.75
const GAP = 4
/** Room for the clock at the top, and for a line of text at the bottom. */
const LINE = 26

const POINTERS = 'point0-0'
const PICTURES: Record<Name, [file: string, picture: number]> = {
  menu: [HFX, 472],
  full: [POINTERS, 28],
  away: [HFX, 449],
  turn: [POINTERS, 29],
  add: [HFX, 416],
  guard: [POINTERS, 138],
}

/** `interface_state` of a mission, and `draw_mode` in the world view. */
const [IN_MISSION, GLOBE] = [2, 2]
/** `pointer_tool` */
const [BUILD, SELECTED, SPELL] = [7, 0xc, 0xd]
/** Bits of `level_flags_1`: the input is locked, the statistics are open. */
const [LOCKED, STATISTICS_OPEN] = [0x10000000, 0x20]
/** Bits of `countdown_flags` */
const COUNTS = 2
const ENCYCLOPAEDIA = 2
const [CTRL, ALT] = [0x1d, 0x38]

/** For the thumb of the right hand, from below. */
function tools({ globals, player }: Game): Name[] {
  if (globals.level_flags_1 & LOCKED) return []
  if (globals.draw_mode === GLOBE) return ['away']
  switch (globals.pointer_tool) {
    case BUILD:
      return ['away', 'turn', 'add']
    case SPELL:
      return ['away', 'add']
    case SELECTED:
      return player.selected_count ? ['away', 'add', 'guard'] : []
  }
  return []
}

const canFill = () => document.fullscreenEnabled && !document.fullscreenElement

function* buttons(game: Game, screen: Screen): Generator<{ name: Name; box: Box }> {
  if (!screen.fingers) return
  const { globals, rules, state } = game
  const { edges, scale, ratio } = screen
  const side = Math.max(LEAST, Math.round((SIDE * ratio) / scale))
  const right = Math.floor(screen.width) - edges.right - GAP - side
  const place = (x: number, y: number): Box => ({ x, y, width: side, height: side })
  const playing = globals.interface_state === IN_MISSION
  const covered =
    globals.message_box_state ||
    globals.level_flags_1 & (MENU_OPEN | STATISTICS_OPEN) ||
    rules.call('window_is_open', ENCYCLOPAEDIA)
  if (playing && covered) return
  const top = edges.top + GAP + (playing && state.countdown_flags & COUNTS ? LINE : 0)
  if (playing) yield { name: 'menu', box: place(right, top) }
  if (canFill()) yield { name: 'full', box: place(right - (playing ? side + GAP : 0), top) }
  if (!playing) return
  let y = Math.floor(screen.height) - edges.bottom - LINE
  for (const name of tools(game)) {
    y -= side + GAP
    yield { name, box: place(right, y) }
  }
}

const buttonsOfFingers: Layout = (game, screen) => {
  const items: Item[] = []
  const { bytes } = game.rules
  const held = game.rules.address('keys_held')
  for (const { name, box } of buttons(game, screen)) {
    const presses =
      bytes[held + CTRL] &&
      (name === 'add' ? !bytes[held + ALT] : name === 'guard' && bytes[held + ALT])
    items.push(frame(frameRow(game, SMALL_BUTTON + (presses ? 1 : 0)), box))
    const [file, number] = PICTURES[name]
    const { width, height } = pictureOf(file, number)
    const times = Math.max(1, Math.floor((box.width * FILLED) / Math.max(width, height)))
    const size = { width: width * times, height: height * times }
    const x = box.x + ((box.width - size.width) >> 1)
    const y = box.y + ((box.height - size.height) >> 1)
    items.push(sprite(number, x, y, { file, ...size }))
  }
  return items
}

/** The button at a place in units of `screen`. */
export function touchButtonAt(
  game: Game,
  screen: Screen,
  x: number,
  y: number
): string | undefined {
  for (const { name, box } of buttons(game, screen)) if (isIn(box, x, y)) return `touch.${name}`
  return undefined
}

export function touch(layouts: Places<Layout>): void {
  layouts.add('touch', buttonsOfFingers, { instead: [] })
}
