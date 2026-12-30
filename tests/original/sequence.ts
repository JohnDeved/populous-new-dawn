// Compares our interface with the original in each tick, for sequence.py and demo.py
import type { Game } from '../../bridge/game.ts'
import { compare, type Drawn, type Pointer } from './lists.ts'

const OURS = /^(panel|reward)\.|^(resultLine|statistics)$/
/** At random a charge sparkles at its end, with one of these pictures. */
const SPARKLES = /"picture",130[0-3]\]/

export class Watch {
  /** What the original has drawn in this tick. */
  wanted?: { draws: Drawn[]; pointer: Pointer }
  private readonly ours: RegExp
  /** What is not the same. */
  found: string[] = []

  /** `ours`: the elements to compare. */
  constructor(game: Game, ours = OURS) {
    this.ours = ours
    // The original draws before it takes the next pictures of the people
    game.hooks.add('step_animations', { before: () => this.look(game) })
  }

  private look(game: Game): void {
    const { draws, pointer } = this.wanted!
    this.found = [...compare(game, draws, pointer)]
      .filter(({ name }) => this.ours.test(name))
      .flatMap(({ name, found }) => found.map(line => `${name} ${line}`))
      .filter(line => !SPARKLES.test(line))
  }
}
