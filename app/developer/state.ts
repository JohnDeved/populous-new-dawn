import type { Game } from '../../bridge/game.ts'
import type { Part } from '../parts.ts'

/** `&state` in the address: a line with mission, turn and the people of each tribe. */
export function createState(game: Game): Part {
  const line = document.createElement('output')
  line.style.cssText = 'position: fixed; bottom: 0; right: 0; background: #000'
  document.body.append(line)
  return {
    turn() {
      const { turn, tribe_count } = game.state
      const people = Array.from(
        { length: tribe_count },
        (_, tribe) => game.tribe(tribe).people_count
      )
      line.value = `Mission ${game.read('level_number')}, turn ${turn}, people ${people.join(' ')}`
    },
  }
}
