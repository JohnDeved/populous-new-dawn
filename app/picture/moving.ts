import { offsets } from '../../bridge/game.ts'
import type { Stage } from './stage.ts'
import { way } from './view.ts'

/** An object this far from its shown place has just come there. */
const JUMP = 1024

/** Places of objects on the small map and the globe, between two turns. */
export class Moving {
  /** Found by `locate`. */
  x = 0
  y = 0
  /** It has not moved in the last turn. */
  still = true
  private readonly stage: Pick<Stage, 'game' | 'things' | 'exact'>
  private readonly at

  constructor(stage: Moving['stage']) {
    this.stage = stage
    this.at = offsets(stage.game, 'object')
  }

  /** Where this object is shown. The original does not blend on its maps. */
  locate(object: number, turnPart: number): void {
    const { stage, at } = this
    const { data } = stage.game.engine
    this.x = data.getUint16(object + at.x, true)
    this.y = data.getUint16(object + at.y, true)
    if (stage.exact) return
    const { things } = stage
    const id = data.getUint16(object + at.id, true)
    this.still = !things.dx[id] && !things.dy[id]
    // Also for what stands still: the memory may be a turn ahead of what is shown
    things.locate(id, turnPart, false)
    const x = way(things.shownX - this.x)
    const y = way(things.shownY - this.y)
    if (Math.abs(x) > JUMP || Math.abs(y) > JUMP) return
    this.x += x
    this.y += y
  }
}
