import type { Game } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout } from '../../parts.ts'
import type { Item } from '../items.ts'

/** `interface_state` */
const IN_MISSION = 2
/** Bit of `session_flags`: the panel is gone. */
const NO_PANEL = 4
/** Bit of `load_level_flags`: the player may click tribes, to offer peace. */
const TRIBES_CLICKABLE = 0x10
/** First of the nine pictures of a tribe's icon, normal and lit. */
const TRIBE_ICONS = [
  [879, 888],
  [906, 915],
  [933, 942],
  [960, 969],
] as const

/** The control panel. */
export function panel(layouts: Places<Layout>): void {
  layouts.add('tribeIcons', shown(tribeIcons), { instead: ['draw_tribe_icon'] })
}

/** Nothing in menus, and where the original hides the panel. */
const shown =
  (layout: Layout): Layout =>
  (game, screen) => {
    const { interface_state, session_flags } = game.globals
    return interface_state === IN_MISSION && !(session_flags & NO_PANEL) ? layout(game, screen) : []
  }

/** The live buttons that a function of the original draws. */
function buttonsOf(game: Game, draw: number): Records['button'][] {
  return game
    .list('buttons', 'button')
    .filter(button => button.draw === draw && button.alive && button.visible)
}

const x = (place: number) => Math.trunc((place * 640) / 65536)
const y = (place: number) => Math.trunc((place * 480 + 240) / 65536)

/** Where the original draws a button. Its places are parts of the screen, 65536 for all of it. */
function placeOf(button: Records['button'], { rules }: Game) {
  const number = (field: number) => rules.data.getInt32(field, true)
  const [left, top] = [number(button.draw_place), number(button.draw_place + 4)]
  return {
    x: x(left),
    y: y(top),
    width: x(left + number(button.size)) - x(left),
    height: y(top + number(button.size + 4)) - y(top),
  }
}

/** Nine pictures of a frame from its first one: corners, sides, middle. */
const frame = (first: number) => [0, 4, 1, 6, 8, 7, 2, 5, 3].map(part => first + part)

/** One icon for each other tribe. It blinks when the tribe has lost people or is being defeated. */
const tribeIcons: Layout = game => {
  const items: Item[] = []
  const { frame_counter: time, load_level_flags, player_tribe } = game.globals
  const others = [0, 1, 2, 3].filter(tribe => tribe !== player_tribe)
  const buttons = buttonsOf(game, game.rules.address('draw_tribe_icon'))
  for (const button of buttons) {
    const tribe = others[button.key - 1]!
    if (game.rules.call('is_tribe_being_defeated', tribe) & 0xff && time & 2) continue
    const used = button.left_held || button.right_held || button.pointer_over
    const lit =
      (load_level_flags & TRIBES_CLICKABLE && used) || (game.tribe(tribe).loss_timer && time & 4)
    const pictures = frame(TRIBE_ICONS[tribe]![lit ? 1 : 0])
    items.push({ kind: 'window', file: 'hfx0-0', pictures, ...placeOf(button, game) })
  }
  return items
}
