import type { Game } from '../../../game/game.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout } from '../../parts.ts'
import type { Item } from '../items.ts'
import {
  buttonAt,
  clickBoxOf,
  drawnBy,
  eachButton,
  eachPanel,
  panelAt,
  panelBox,
} from './buttons.ts'
import { fixedParts, lowerPanel, mark } from './fixed.ts'
import type { Part } from './parts.ts'
import { tabParts } from './tabs.ts'

const parts = { ...fixedParts, ...tabParts }

/** Address of a function of the original, by its name, or the address itself. */
const addressOf = ({ rules }: Game, name: string) =>
  rules.description.others[name] ?? parseInt(name, 16)

/** Helpers of the original that put some of an element's items into the lists. */
const HELPERS: Record<string, string[]> = {
  'panel.map': ['516790', 'add_polygons_globe_no_texture'],
  'panel.tabs': ['4a1e90'],
  'panel.portrait': ['draw_person_layers'],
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
  layouts.add('panel.lower', lower, { instead: ['draw_panel_background'] })
  add(tabParts)
  layouts.add('panel.mark', marked, { instead: ['draw_pulsing_frame'] })
}

const buttonsOf =
  (part: Part): Layout =>
  game => {
    const layouts = new Map(
      Object.entries(part).map(([name, draw]) => [addressOf(game, name), draw])
    )
    const items: Item[] = []
    eachButton(game, button => {
      if (button.visible) items.push(...(layouts.get(button.draw)?.(button, game) ?? []))
    })
    return items
  }

const lower: Layout = game => {
  const items: Item[] = []
  const background = addressOf(game, 'draw_panel_background')
  eachPanel(game, (one, glass) => {
    if (drawnBy(game, one) === background)
      items.push(...lowerPanel(game, panelBox(game, one), glass))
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

/** Name of the element of the panel at a place in units. */
export function elementAt(game: Game, x: number, y: number): string | undefined {
  const button = buttonAt(game, x, y)
  if (!button) return panelAt(game, x, y) ? 'panel.lower' : undefined
  for (const [name, part] of Object.entries(parts))
    if (Object.keys(part).some(draw => addressOf(game, draw) === button.draw)) return name
  return undefined
}
