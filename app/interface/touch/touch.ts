/**
 * Buttons for what a finger cannot do on the world: the keys Ctrl and Alt, the right mouse button,
 * Space, Esc and M. They show only while they do something, with pictures of the original.
 * app/controls/touch.ts carries them out. The one for the full screen is also for the mouse, in the
 * menus before a game.
 */
import { showsDemo } from '../../../bridge/demo.ts'
import type { Game } from '../../../bridge/game.ts'
import type { Places } from '../../../bridge/places.ts'
import {
  BUILDING_IN_HAND,
  CLOSING_IN,
  GLOBE,
  inMission,
  isCovered,
  LOCKED,
  MENUS,
  SELECTED,
  SPELL_IN_HAND,
  STAR_MAP,
  STAR_MAP_MENU,
} from '../../../bridge/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { area, type Box, frame, HFX, inset, isIn, type Item, outline, sprite } from '../items.ts'
import { frameRow, SMALL_BUTTON } from '../looks.ts'
import { pictureOf } from '../pictures.ts'
import { advice, corners, fullButton, fullInMenus } from './full.ts'

/**
 * `add` is Ctrl: more people, one more order, the same building again. `guard` is Ctrl and Alt,
 * `away` the right mouse button, `turn` Space for a building, `menu` Esc, `chat` M in a match. `up` and `down` show more of
 * a page that is larger than the window.
 */
type Name = 'menu' | 'full' | 'chat' | 'away' | 'turn' | 'add' | 'guard' | 'up' | 'down'

/** Side in CSS pixels, and the least in units, which is the size of a message tab. */
const [SIDE, LEAST] = [44, 32]
/** Part of the side that the picture takes. */
const FILLED = 0.75
const GAP = 4
/** Room for the clock at the top, and for a line of text at the bottom. */
const LINE = 26

const POINTERS = 'point0-0'
const PICTURES: Partial<Record<Name, [file: string, picture: number]>> = {
  menu: [HFX, 472],
  chat: [HFX, 173],
  away: [HFX, 449],
  turn: [POINTERS, 29],
  add: [HFX, 416],
  guard: [POINTERS, 138],
}

/** `pointer_tool`: the question mark, for the encyclopaedia. */
const ASKS = 0x11
/** Bits of `countdown_flags` */
const COUNTS = 2
const [CTRL, ALT] = [0x1d, 0x38]
/** Of the buttons on a page: every menu has a palette of its own. */
const [INK, SHADE] = ['#f0dc98', '#000000']
/** Behind the corners of a screen in a mission: the wood of the original's pictures. */
const WOOD = '#3a2c20'

/** For the thumb of the right hand, from below. */
function tools({ globals, player }: Game): Name[] {
  if (globals.level_flags_1 & LOCKED) return []
  if (globals.draw_mode === GLOBE) return ['away']
  switch (globals.pointer_tool) {
    case BUILDING_IN_HAND:
      return ['away', 'turn', 'add']
    case SPELL_IN_HAND:
      return ['away', 'add']
    case ASKS:
      return ['away']
    case SELECTED:
      return player.selected_count ? ['away', 'add', 'guard'] : []
  }
  return []
}

function* buttons(game: Game, screen: Screen): Generator<{ name: Name; box: Box }> {
  const { globals, state } = game
  const { fingers, finger = 1, full, talks, edges, scale, ratio, above, below } = screen
  const inMenus = globals.interface_state === MENUS
  if (!fingers) {
    if (full && inMenus) yield { name: 'full', box: fullButton(screen) }
    return
  }
  const side = Math.max(LEAST, Math.round((SIDE * finger * ratio) / scale))
  const right = Math.floor(screen.width) - edges.right - GAP - side
  const place = (x: number, y: number): Box => ({ x, y, width: side, height: side })
  const playing = inMission(game)
  const bottom = Math.floor(screen.height) - edges.bottom - (playing ? LINE : 0)
  if (above) yield { name: 'up', box: place(right, bottom - 2 * (side + GAP)) }
  if (below) yield { name: 'down', box: place(right, bottom - side - GAP) }
  if (playing && (globals.message_box_state || isCovered(game))) return
  const watches = showsDemo(game)
  const top = edges.top + GAP + (playing && state.countdown_flags & COUNTS ? LINE : 0)
  const onStarMap = globals.interface_state === STAR_MAP
  const hasMenu =
    (playing && !watches) || (onStarMap && !(globals.star_map_flags & (CLOSING_IN | STAR_MAP_MENU)))
  if (hasMenu) yield { name: 'menu', box: place(right, top) }
  if (full && inMenus) yield { name: 'full', box: fullButton(screen, side, GAP) }
  else if (full) yield { name: 'full', box: place(right - (hasMenu ? side + GAP : 0), top) }
  if (talks) yield { name: 'chat', box: place(right - (full ? 2 : 1) * (side + GAP), top) }
  if (!playing || watches) return
  let y = bottom
  for (const name of tools(game)) {
    y -= side + GAP
    yield { name, box: place(right, y) }
  }
}

/** On a page: the corners of a screen, the rows of a menu, or an arrow. */
function onPage(name: Name, box: Box): Item[] {
  const items = [area(SHADE, box, { opacity: 0.4 }), ...outline(INK, box, { opacity: 0.5 })]
  const inside = inset(box, box.width >> 2)
  if (name === 'full') return [...items, ...corners(inside)]
  const { x, y, width } = inside
  const thick = Math.max(2, width >> 3)
  if (name === 'menu') {
    const step = (width - thick) >> 1
    for (const row of [0, 1, 2])
      items.push(area(INK, { x, y: y + row * step, width, height: thick }))
    return items
  }
  const half = width >> 1
  // From its tip on it gets wider
  for (let row = 0; row < half; row++) {
    const away = row + (half >> 1)
    const line = { x: x + half - row, y: name === 'up' ? y + away : y + width - away }
    items.push(area(INK, { ...line, width: 2 * row + 1, height: 1 }))
  }
  return items
}

const buttonsOfFingers: Layout = (game, screen) => {
  const items: Item[] = []
  const { bytes } = game.engine
  const held = game.engine.address('keys_held')
  const covered = isCovered(game)
  const inMenus = game.globals.interface_state === MENUS
  for (const { name, box } of buttons(game, screen)) {
    if (name === 'full' && screen.full === 'advice') items.push(...advice(box, screen, inMenus))
    if (name === 'full' && inMenus) {
      items.push(...fullInMenus(box, screen))
      continue
    }
    if (covered) {
      items.push(...onPage(name, box))
      continue
    }
    const presses =
      bytes[held + CTRL] &&
      (name === 'add' ? !bytes[held + ALT] : name === 'guard' && bytes[held + ALT])
    items.push(frame(frameRow(game, SMALL_BUTTON + (presses ? 1 : 0)), box))
    if (name === 'full') {
      const plate = inset(box, box.width >> 3)
      items.push(area(WOOD, plate), ...corners(inset(plate, plate.width >> 3)))
      continue
    }
    const [file, number] = PICTURES[name]!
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
