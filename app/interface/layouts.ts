import { Places } from '../../game/places.ts'
import type { Layout } from '../parts.ts'
import { encyclopaedia } from './encyclopaedia/encyclopaedia.ts'
import { gameMenu } from './game-menu/game-menu.ts'
import { menus } from './menus/menus.ts'
import { messages } from './messages/messages.ts'
import { panel } from './panel/panel.ts'
import { result } from './result/result.ts'
import { starMap } from './star-map/star-map.ts'
import { world } from './world/world.ts'

/**
 * All elements of the interface by name. `instead` names the functions of the original that an
 * element stands for; judge/lists.ts compares it with what they drew.
 */
export function allLayouts(complain?: (error: unknown, name: string) => void): Places<Layout> {
  const layouts = new Places<Layout>(complain)
  for (const group of [panel, messages, world, menus, gameMenu, starMap, result, encyclopaedia])
    group(layouts)
  return layouts
}
