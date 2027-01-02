import type { Game, Pointed } from '../../../bridge/game.ts'
import type { Places } from '../../../bridge/places.ts'
import { GLOBE, inMission } from '../../../bridge/situation.ts'
import type { Layout } from '../../parts.ts'
import { HEIGHT, PANEL, WIDTH } from '../../screen.ts'
import { inPanel } from '../panel/place.ts'
import { placeOn, type Screens } from '../zoom.ts'
import { aside, isInBox, messageBox } from './box.ts'
import { countdown, demo, question, resultLine, status } from './lines.ts'
import { lower, messageTabs, tabAt, tabBox } from './tabs.ts'
import { tooltip } from './tooltip.ts'

/** Message tabs and box, tooltips, and the lines of text over the picture. */
export function messages(layouts: Places<Layout>): void {
  // In menus the memory still holds the messages of the last mission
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

/** The player turns the globe. The way of the pointer counts then, whatever lies under it. */
const turnsGlobe = ({ globals, engine, view }: Game) =>
  globals.draw_mode === GLOBE &&
  view('tex_struct_1', engine.address('globe_tex_struct')).dragged !== 0

/** Name of the element at a place in units, if it takes clicks. */
export function nameAt(game: Game, screens: Screens, x: number, y: number): string | undefined {
  if (!inMission(game)) return undefined
  const { box, large } = screens
  const inBox = placeOn(screens, box, x, y)
  if (isInBox(game, box, inBox.x, inBox.y)) return 'messageBox'
  const at = placeOn(screens, large, x, y)
  return !turnsGlobe(game) && tabAt(game, large, at.x, at.y) ? 'messageTabs' : undefined
}

/** A row where the engine has neither tabs nor a box. */
const NOTHING = 1

/**
 * Where the engine finds what is here, if it is another place. On its screen of 640 x 480 the box
 * is further to the left and the tabs are higher up than on ours, so there the pointer must not
 * touch them by accident.
 */
export function placeInEngine(
  game: Game,
  screens: Screens,
  x: number,
  y: number
): Pick<Partial<Pointed>, 'screen'> {
  const { own, large, panel, box } = screens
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
  // A wider panel reaches over the place of their tabs
  const onPanel = placeOn(screens, panel, x, y)
  if (inPanel(panel, onPanel.x, onPanel.y)) return {}
  // The controls centre the globe there and squeeze the land. What is on an element stays
  const theirs = { ...own, width: WIDTH, height: HEIGHT }
  const original = Object.fromEntries(
    Object.keys(screens).map(kind => [kind, theirs])
  ) as unknown as Screens
  const at = placeOn(screens, own, x, y)
  const there =
    game.globals.draw_mode === GLOBE
      ? { x: at.x - (own.width - WIDTH) / 2, y: at.y - (own.height - HEIGHT) / 2 }
      : { x: at.x, y: (at.y * HEIGHT) / own.height }
  const byAccident = nameAt(game, original, there.x, there.y) ?? nameAt(game, original, at.x, at.y)
  return byAccident ? { screen: { x: there.x, y: NOTHING } } : {}
}
