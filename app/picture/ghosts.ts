import type { Ghost, Moment } from '../parts.ts'
import { shortest, Things } from './objects.ts'
import { Sprites } from './sprites.ts'
import type { Stage } from './stage.ts'

/** So far from his true place somebody begins to show, and there all of him does. 512 is a cell. */
const [NEAR, FAR] = [60, 180]
/** That is half transparent. In 2D-HD there is less light around him. */
const [SHOWS, SHOWS_LIT] = [0.6, 0.38]

interface Own {
  ghost: Ghost
  things: Things
  sprites: Sprites
}

/**
 * The lag of a player in a match that is over: wherever he saw somebody who was somewhere else in truth, that one is
 * drawn there once more, in one colour and half transparent. Both are in the same moment.
 */
export class Ghosts {
  private readonly stage: Stage
  private own: Own | undefined
  /** How much of its turn each of the two games has behind it. */
  private readonly part = new Float64Array(2)

  constructor(stage: Stage) {
    this.stage = stage
  }

  draw(moment: Moment): void {
    const { stage, part } = this
    const { ghost, things, view } = stage
    if (!ghost) return void (this.own = undefined)
    if (this.own?.ghost !== ghost) this.own = this.make(ghost)
    const { things: seen, sprites } = this.own
    part[0] = moment.turnPart
    const since = things.stands ? 1 : moment.turnPart - things.ahead
    const over = ghost.show(since, () => seen.turn())
    if (over === undefined) return
    part[1] = over
    seen.gather(view.cell.value.x, view.cell.value.y)
    seen.clear()
    sprites.draw({ ...moment, turnPart: over })
  }

  private make(ghost: Ghost): Own {
    const things = new Things(ghost.game)
    things.mission()
    const stage = { ...this.stage, game: ghost.game, things, walkers: undefined }
    return { ghost, things, sprites: new Sprites(stage, i => this.shows(things, i)) }
  }

  /** How much of him shows. */
  private shows(seen: Things, i: number): number {
    const { things, game, sorted } = this.stage
    const all = sorted.lit ? SHOWS_LIT : SHOWS
    const id = seen.id[i]!
    const { at } = things
    const { data } = game.engine
    const address = data.getUint32(game.globals.object_by_id + 4 * id, true)
    const his = seen.address[i]!
    const { data: hisData } = this.own!.ghost.game.engine
    const isSame = (field: number) =>
      data.getUint8(address + field) === hisData.getUint8(his + field)
    // In truth he is dead, or not born yet
    if (!address || !isSame(at.class) || !isSame(at.model) || !isSame(at.tribe)) return all
    things.locate(id, this.part[0]!, false)
    const [x, y] = [things.shownX, things.shownY]
    seen.locate(id, this.part[1]!, false)
    const far = Math.hypot(shortest(seen.shownX - x), shortest(seen.shownY - y))
    return all * Math.min(Math.max((far - NEAR) / (FAR - NEAR), 0), 1)
  }
}
