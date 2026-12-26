import type { Game, Pointed } from '../../../game/game.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout } from '../../parts.ts'
import { HEIGHT, PANEL, WIDTH } from '../../screen.ts'
import { placeOn, type Screens } from '../zoom.ts'
import { aside, isInBox, messageBox } from './box.ts'
import { countdown, question, resultLine, status } from './lines.ts'
import { lower, messageTabs, tabAt, tabBox } from './tabs.ts'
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

/** `draw_mode` in the world view. */
const GLOBE = 2
/** The player turns the globe. The way of the pointer counts then, whatever lies under it. */
const turnsGlobe = ({ globals, rules, view }: Game) =>
  globals.draw_mode === GLOBE &&
  view('tex_struct_1', rules.address('globe_tex_struct')).dragged !== 0

/** Name of the element at a place in units, if it takes clicks. */
export function nameAt(game: Game, screens: Screens, x: number, y: number): string | undefined {
  if (!inMission(game)) return undefined
  const { box, large } = screens
  const inBox = placeOn(screens, box, x, y)
  if (isInBox(game, box, inBox.x, inBox.y)) return 'messageBox'
  const at = placeOn(screens, large, x, y)
  return !turnsGlobe(game) && tabAt(game, large, at.x, at.y) ? 'messageTabs' : undefined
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
  screens: Screens,
  x: number,
  y: number
): Pick<Partial<Pointed>, 'screen'> {
  const { plain: screen, large, box } = screens
  const name = nameAt(game, screens, x, y)
  if (name === 'messageBox') {
    const at = placeOn(screens, box, x, y)
    return { screen: { x: at.x - aside(box), y: at.y } }
  }
  if (name) {
    const at = placeOn(screens, large, x, y)
    const tab = tabAt(game, large, at.x, at.y)!
    const { x: left } = tabBox(large, tab)
    return { screen: { x: at.x - left + PANEL, y: at.y - lower(large, tab) } }
  }
  if (!inMission(game) || turnsGlobe(game)) return {}
  // The controls centre the globe there and squeeze the land. What is on an element stays
  const theirs = { ...screen, width: WIDTH, height: HEIGHT }
  const original = { plain: theirs, large: theirs, box: theirs, page: theirs }
  const there =
    game.globals.draw_mode === GLOBE
      ? { x: x - (screen.width - WIDTH) / 2, y: y - (screen.height - HEIGHT) / 2 }
      : { x, y: (y * HEIGHT) / screen.height }
  const byAccident = nameAt(game, original, there.x, there.y) ?? nameAt(game, original, x, y)
  return byAccident ? { screen: { x: there.x, y: NOTHING } } : {}
}
