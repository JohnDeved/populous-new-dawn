import type { Game, Pointed } from '../../../game/game.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT } from '../../screen.ts'
import { aside, isInBox, messageBox, OPEN, OPENS } from './box.ts'
import { countdown, question, resultLine, status } from './lines.ts'
import { inTabs, lower, messageTabs, tabAt } from './tabs.ts'
import { tooltip } from './tooltip.ts'

/** `interface_state`. In menus the memory still holds the messages of the last mission. */
const IN_MISSION = 2
const inMission = ({ globals }: Game) => globals.interface_state === IN_MISSION

/** Message tabs and box, tooltips, and the lines of text over the picture. */
export function messages(layouts: Places<Layout>): void {
  const add = (name: string, layout: Layout, ...instead: string[]) =>
    layouts.add(name, (game, screen) => (inMission(game) ? layout(game, screen) : []), { instead })
  add('messageTabs', messageTabs, 'draw_message_tab')
  add('tooltip', tooltip, 'draw_tooltip', 'draw_tooltip_window')
  add('resultLine', resultLine, 'render_some_text_5')
  add('status', status, 'draw_status_text')
  add('question', question, 'render_resync_text')
  add('messageBox', messageBox, 'some_text_rendering_2')
  add('countdown', countdown, 'draw_countdown')
}

/** Name of the element at a place in units, if it takes clicks. */
export function nameAt(game: Game, screen: Screen, x: number, y: number): string | undefined {
  if (!inMission(game)) return undefined
  if (isInBox(game, screen, x, y)) return 'messageBox'
  return tabAt(game, screen, x, y) && 'messageTabs'
}

/** A row where the rules have neither tabs nor a box. */
const NOTHING = 1

/**
 * Where the rules find what is here, if it is another place. On their screen of 640 x 480 the box
 * is further to the left and the tabs are higher up than on ours, so there the pointer must not
 * touch them by accident.
 */
export function placeInRules(
  game: Game,
  screen: Screen,
  x: number,
  y: number
): Pick<Partial<Pointed>, 'screen'> {
  if (!inMission(game)) return {}
  const tab = tabAt(game, screen, x, y)
  if (tab) return { screen: { x, y: y - lower(game, screen, tab) } }
  if (isInBox(game, screen, x, y)) return { screen: { x: x - aside(screen), y } }
  const { message_box_state: box } = game.globals
  const tall = Math.floor(screen.height) > HEIGHT
  const near = box === OPEN || box === OPENS || (tall && inTabs(x))
  return near ? { screen: { x, y: NOTHING } } : {}
}
