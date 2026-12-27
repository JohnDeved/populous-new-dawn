import type { Game } from '../../../game/game.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout } from '../../parts.ts'
import type { Box, Item } from '../items.ts'
import {
  boxOf,
  buttonAt,
  clickBoxOf,
  drawnBy,
  eachButton,
  eachPanel,
  inMission,
  panelAt,
  panelBox,
} from './buttons.ts'
import { figure, fixedParts, lowerPanel, mark } from './fixed.ts'
import type { ButtonLayout, Part } from './parts.ts'
import { arrival, flights } from './reward.ts'
import { tabParts } from './tabs.ts'

const parts = { ...fixedParts, ...tabParts }

/** Address of a function of the original, by its name, or the address itself. */
const addressOf = ({ rules }: Game, name: string) =>
  rules.description.others[name] ?? parseInt(name, 16)

/** Helpers of the original that put some of an element's items into the lists. */
const HELPERS: Record<string, string[]> = {
  'panel.map': ['516790', 'add_polygons_globe_no_texture'],
  'panel.tabs': ['4a1e90'],
  'panel.people': ['draw_follower_count'],
}

/**
 * The control panel. Everything in it is a button of the original, also the map and the
 * backgrounds. Its tables say what is where, and its code keeps the state of each button.
 */
export function panel(layouts: Places<Layout>): void {
  const add = (some: Record<string, Part>) => {
    for (const [name, part] of Object.entries(some))
      layouts.add(name, buttonsOf(part), {
        instead: [...Object.keys(part), ...(HELPERS[name] ?? [])],
      })
  }
  add(fixedParts)
  layouts.add('panel.figure', buttonsOf({ draw_portrait_button: figure }), {
    instead: ['draw_person_layers'],
  })
  layouts.add('panel.lower', lower, { instead: ['draw_panel_background'] })
  add(tabParts)
  layouts.add('panel.mark', marked, { instead: ['draw_pulsing_frame'] })
  const reward = (name: string, layout: Layout, instead: string[]) =>
    layouts.add(name, (game, screen) => (inMission(game) ? layout(game, screen) : []), { instead })
  reward('reward.arrival', arrival, ['step_reward_flights'])
  reward('reward.flights', flights, [
    'step_mana_reward_flight',
    'step_building_reward_flight',
    'draw_spell_reward',
  ])
}

function buttonsOf(part: Part): Layout {
  let layouts: Map<number, ButtonLayout> | undefined
  return game => {
    layouts ??= new Map(Object.entries(part).map(([name, draw]) => [addressOf(game, name), draw]))
    const items: Item[] = []
    eachButton(game, button => {
      const layout = button.visible ? layouts!.get(button.draw) : undefined
      if (layout) items.push(...layout(button, game))
    })
    return items
  }
}

/** Height of the original's screen. On a higher one the background goes on to the end. */
const HEIGHT = 480

const lower: Layout = (game, screen) => {
  const items: Item[] = []
  const background = addressOf(game, 'draw_panel_background')
  eachPanel(game, (one, glass) => {
    if (drawnBy(game, one) !== background) return
    const box = { ...panelBox(game, one) }
    if (box.y + box.height === HEIGHT) box.height += Math.max(0, Math.ceil(screen.height) - HEIGHT)
    items.push(...lowerPanel(game, box, glass))
  })
  return items
}

/** The button that a script points at. */
const marked: Layout = game => {
  let items: Item[] = []
  const { highlighted_button: wanted } = game.globals
  if (wanted < 0) return items
  eachButton(game, button => {
    if (button.id === wanted && button.visible) items = mark(game, clickBoxOf(game, button))
  })
  return items
}

/** The place of the round map, if there is one now. */
export function mapPlace(game: Game): Box | undefined {
  let place: Box | undefined
  const map = addressOf(game, 'draw_minimap_button')
  eachButton(game, button => {
    if (button.draw === map && button.visible) place = boxOf(game, button)
  })
  return place
}

/** Names of the elements by the address of the function that draws their buttons. */
let elements: Map<number, string> | undefined

/** Name of the element of the panel at a place in units. */
export function elementAt(game: Game, x: number, y: number): string | undefined {
  const button = buttonAt(game, x, y)
  if (!button) return panelAt(game, x, Math.min(y, HEIGHT - 1)) ? 'panel.lower' : undefined
  elements ??= new Map(
    Object.entries(parts).flatMap(([name, part]) =>
      Object.keys(part).map(draw => [addressOf(game, draw), name])
    )
  )
  return elements.get(button.draw)
}
