import { Places } from '../../bridge/places.ts'
import { CREDITS, MENUS, PLAYING, STAR_MAP } from '../../bridge/situation.ts'
import type { Layout } from '../parts.ts'
import { encyclopaedia } from './encyclopaedia/encyclopaedia.ts'
import { gameMenu } from './game-menu/game-menu.ts'
import type { OwnMenuRow } from './game-menu/own-row.ts'
import { menus } from './menus/menus.ts'
import { messages } from './messages/messages.ts'
import { panel } from './panel/panel.ts'
import { result } from './result/result.ts'
import { starMap } from './star-map/star-map.ts'
import { touch } from './touch/touch.ts'
import { world } from './world/world.ts'

/**
 * All elements of the interface by name. `instead` names the functions of the original that an
 * element stands for; tests/original/lists.ts compares it with what they drew. Hooks get copies of the
 * items, because many are the same in every tick, see `kept`. `own`: our row in the menu over a game.
 */
export function allLayouts(
  complain?: (error: unknown, name: string) => void,
  own?: OwnMenuRow
): Places<Layout> {
  const layouts = new Places<Layout>(complain, structuredClone)
  for (const group of [panel, messages, world, menus, starMap, result, encyclopaedia, touch])
    group(layouts)
  gameMenu(layouts, own)
  return layouts
}

/**
 * Elements from back to front, as the original draws them (00522570). A name with a dot belongs
 * to the group before the dot; within a group the order is the one of `layouts.add`. What is
 * not here lies on top.
 */
const ORDER = [
  'infoPanels',
  'brackets',
  'messageTabs',
  'panel',
  'tooltip',
  'reward',
  'resultLine',
  'demo',
  'cursor',
  'encyclopaedia',
  'statistics',
  'status',
  'question',
  'messageBox',
  'countdown',
  'gameMenu',
  'menu',
  'starMap',
  'credits',
  'loading',
]

/** Groups by the names of their elements: each is asked for in every tick. */
const groups = new Map<string, string>()
export function groupOf(name: string): string {
  let group = groups.get(name)
  if (group === undefined) groups.set(name, (group = name.split('.')[0]!))
  return group
}

/** Names of elements in the order in which they lie over each other. */
export function fromBackToFront(names: readonly string[]): string[] {
  const rank = (name: string) => {
    const at = ORDER.indexOf(groupOf(name))
    return at < 0 ? ORDER.length : at
  }
  return names.toSorted((a, b) => rank(a) - rank(b))
}

/** Groups of the screens without a world, by `interface_state`. The other groups are for missions. */
const SCREEN_OF: Record<string, number> = { menu: MENUS, starMap: STAR_MAP, credits: CREDITS }
/** While files are on their way only this group is asked, and the memory may be empty. */
const LOADING = 'loading'

/** Whether an element belongs to this screen. What is not in ORDER, for example of a mod, shows everywhere. */
export function belongsTo(name: string, screen: number, loads: boolean): boolean {
  const group = groupOf(name)
  if (loads || group === LOADING) return loads && group === LOADING
  return !ORDER.includes(group) || (SCREEN_OF[group] ?? PLAYING) === screen
}
