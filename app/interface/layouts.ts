import { Places } from '../../game/places.ts'
import type { Layout } from '../parts.ts'
import { encyclopaedia } from './encyclopaedia/encyclopaedia.ts'
import { gameMenu } from './game-menu/game-menu.ts'
import { menus } from './menus/menus.ts'
import { messages } from './messages/messages.ts'
import { panel } from './panel/panel.ts'
import { result } from './result/result.ts'
import { starMap } from './star-map/star-map.ts'
import { touch } from './touch/touch.ts'
import { world } from './world/world.ts'

/**
 * All elements of the interface by name. `instead` names the functions of the original that an
 * element stands for; judge/lists.ts compares it with what they drew.
 */
export function allLayouts(complain?: (error: unknown, name: string) => void): Places<Layout> {
  const layouts = new Places<Layout>(complain)
  for (const group of [
    panel,
    messages,
    world,
    menus,
    gameMenu,
    starMap,
    result,
    encyclopaedia,
    touch,
  ])
    group(layouts)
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

/** Names of elements in the order in which they lie over each other. */
export function fromBackToFront(names: string[]): string[] {
  const rank = (name: string) => {
    const at = ORDER.indexOf(name.split('.')[0]!)
    return at < 0 ? ORDER.length : at
  }
  return names.toSorted((a, b) => rank(a) - rank(b))
}
