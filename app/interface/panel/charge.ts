import type { Game } from '../../../bridge/game.ts'
import { area, type Box, inset, type Item } from '../items.ts'
import { CHARGE, colour, tribeColour } from '../looks.ts'

/** The brightest gold of the bar. The ones before it are darker. */
const GOLD = 0xef

/**
 * What fills the bar of a spell or a training hut. The cost falls into parts, each as many
 * times larger than the one below as the bar has pixels. A gold bar for each part runs from left
 * to right again and again, the largest comes last. The tribe's colour over them shows the whole
 * charge. `spark` adds something at the end of the last gold bar.
 */
export function charge(
  game: Game,
  bar: Box,
  cost: number,
  mana: number,
  spark: (end: number) => Item[] = () => []
): Item[] {
  const inside = inset(bar, 1)
  const items: Item[] = []
  const fill = (ink: string, wanted: number) => {
    // Also a bar without length, so the list keeps its length and little is painted again
    const width = Math.max(0, Math.min(inside.width, wanted))
    items.push(area(ink, { ...inside, width }))
    return inside.x + width
  }
  let [part, darker] = [Math.trunc(cost / inside.width), 0]
  for (let next = part; next > inside.width; next = Math.trunc(next / inside.width)) {
    part = next
    darker++
  }
  let end = inside.x + inside.width
  for (let gold = GOLD + 1 - darker; part && part < cost; part *= inside.width, gold++) {
    const ink = colour(game, Math.min(gold, GOLD))
    end = fill(ink, Math.trunc(((mana % part) * inside.width) / part))
  }
  items.push(...spark(end))
  const all = cost > 0 ? Math.trunc((inside.width * mana) / cost) : inside.width
  fill(tribeColour(game, game.globals.player_tribe, CHARGE), all)
  return items
}
