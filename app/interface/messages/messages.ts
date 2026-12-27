import type { Game, Pointed } from '../../../game/game.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { aside, isInBox, messageBox } from './box.ts'
import { countdown, demo, question, resultLine, status } from './lines.ts'
import { lower, messageTabs, tabAt } from './tabs.ts'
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
  add('demo', demo, 'render_some_text_4')
  add('status', status, 'draw_status_text')
  add('question', question, 'render_resync_text')
  add('messageBox', messageBox, 'some_text_rendering_2')
  add('countdown', countdown, 'draw_countdown')
}

/** `draw_mode` in the world view. */
const GLOBE = 2
/** The player turns the globe. The way of the pointer counts then, whatever lies under it. */
const turnsGlobe = ({ globals, rules, view }: Game) =>
  globals.draw_mode === GLOBE &&
  view('tex_struct_1', rules.address('globe_tex_struct')).dragged !== 0

/** Name of the element at a place in units, if it takes clicks. */
export function nameAt(game: Game, screen: Screen, x: number, y: number): string | undefined {
  if (!inMission(game)) return undefined
  if (isInBox(game, screen, x, y)) return 'messageBox'
  return !turnsGlobe(game) && tabAt(game, screen, x, y) ? 'messageTabs' : undefined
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
  const name = nameAt(game, screen, x, y)
  if (name === 'messageBox') return { screen: { x: x - aside(screen), y } }
  if (name) return { screen: { x, y: y - lower(screen, tabAt(game, screen, x, y)!) } }
  if (!inMission(game) || turnsGlobe(game)) return {}
  // The controls centre the globe there and squeeze the land. What is on an element stays
  const original = { ...screen, width: WIDTH, height: HEIGHT }
  const there =
    game.globals.draw_mode === GLOBE
      ? { x: x - (screen.width - WIDTH) / 2, y: y - (screen.height - HEIGHT) / 2 }
      : { x, y: (y * HEIGHT) / screen.height }
  const byAccident = nameAt(game, original, there.x, there.y) ?? nameAt(game, original, x, y)
  return byAccident ? { screen: { x: there.x, y: NOTHING } } : {}
}
