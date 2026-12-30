import type { Game } from '../../../bridge/game.ts'
import type { Places } from '../../../bridge/places.ts'
import { inMission } from '../../../bridge/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, PANEL } from '../../screen.ts'
import type { Box, Item } from '../items.ts'
import {
  boxOf,
  buttonAt,
  clickBoxOf,
  drawnBy,
  eachButton,
  eachPanel,
  panelAt,
  panelBox,
} from './buttons.ts'
import { background, figure, fixedParts, lowerPanel, mark } from './fixed.ts'
import type { ButtonLayout, Part } from './parts.ts'
import { inPanel, moved, movedBy } from './place.ts'
import { arrival, flights } from './reward.ts'
import { tabParts } from './tabs.ts'

const parts = { ...fixedParts, ...tabParts }

/** Address of a function of the original, by its name, or the address itself. */
const addressOf = ({ engine }: Game, name: string) =>
  engine.description.others[name] ?? parseInt(name, 16)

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
  return (game, screen) => {
    layouts ??= new Map(Object.entries(part).map(([name, draw]) => [addressOf(game, name), draw]))
    const items: Item[] = []
    eachButton(game, button => {
      const layout = button.visible ? layouts!.get(button.draw) : undefined
      if (layout) items.push(...layout(button, game))
    })
    return moved(screen, items)
  }
}

/** On a screen higher than the original's the background goes on to the end. */
const lower: Layout = (game, screen) => {
  const { edges, fold } = screen
  const items: Item[] = []
  const lowerPanels = addressOf(game, 'draw_panel_background')
  const height = Math.ceil(screen.height)
  eachPanel(game, (one, glass) => {
    if (drawnBy(game, one) !== lowerPanels) return
    const box = { ...panelBox(game, one) }
    const end = height - movedBy(screen, box.y).y
    if (box.y + box.height === HEIGHT && end > HEIGHT) box.height = end - box.y
    items.push(...lowerPanel(game, box, glass))
  })
  const all = moved(screen, items)
  if (!inMission(game) || !screen.panel) return all
  // Behind the notch, and below the upper part if the lower one stands beside it
  const { left, top } = edges
  if (left) all.unshift(background({ x: 0, y: 0, width: left, height }))
  if (top)
    all.unshift(background({ x: left, y: 0, width: Math.floor(screen.panel) - left, height: top }))
  if (fold)
    all.unshift(background({ x: left, y: top + fold, width: PANEL, height: height - top - fold }))
  return all
}

/** The button that a script points at. */
const marked: Layout = (game, screen) => {
  let items: Item[] = []
  const { highlighted_button: wanted } = game.globals
  if (wanted < 0) return items
  eachButton(game, button => {
    if (button.id === wanted && button.visible) items = mark(game, clickBoxOf(game, button))
  })
  return moved(screen, items)
}

/** The place of the round map, if there is one now. */
export function mapPlace(game: Game, screen: Screen): Box | undefined {
  let place: Box | undefined
  const map = addressOf(game, 'draw_minimap_button')
  eachButton(game, button => {
    if (button.draw === map && button.visible) place = boxOf(game, button)
  })
  if (!place) return undefined
  const { x, y } = movedBy(screen, 0)
  return { ...place, x: place.x + x, y: place.y + y }
}

/** Names of the elements by the address of the function that draws their buttons. */
let elements: Map<number, string> | undefined

/** Name of the element of the panel at a place in units. */
export function elementAt(game: Game, screen: Screen, right: number, down: number) {
  // In network games the original has a bar beside it
  const { x, y } = inPanel(screen, right, down) ?? { x: right, y: down }
  const button = buttonAt(game, x, y)
  if (!button) return panelAt(game, x, Math.min(y, HEIGHT - 1)) ? 'panel.lower' : undefined
  elements ??= new Map(
    Object.entries(parts).flatMap(([name, part]) =>
      Object.keys(part).map(draw => [addressOf(game, draw), name])
    )
  )
  return elements.get(button.draw)
}

/** `kind` of a button that opens a panel. */
const TAB = 5

/** Whether a click at this place does something. Backgrounds are buttons too. */
export function takesClick(game: Game, screen: Screen, x: number, y: number): boolean {
  const place = inPanel(screen, x, y)
  const button = place && buttonAt(game, place.x, place.y)
  return Boolean(button && (button.on_left || button.on_right || button.kind === TAB))
}
