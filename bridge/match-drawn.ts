/**
 * The original changes a few things while it draws them, and only the shown game is drawn. The others have to do
 * the same, or it all begins again whenever the match goes back: houses and trees shake from a Blast that is long
 * over, and a Stone Head moves on after the Shaman has prayed.
 */
import type { Game } from './game.ts'
import type { Records } from './names.ts'

/** The objects in the state of the match, and places in one of them. */
const [STATE, OBJECTS, OBJECT, SHORT_LIVED] = [0x89d178, 0x432b0, 179, 1840]
const [KIND, FLAGS, SHAKES] = [0x2a, 0x35, 0x65]
/** Classes of what a Blast shakes. Vehicles count something else there. */
const [BUILDING, SCENERY] = [2, 5]
/** `recovery_counter` in the last picture that shows a model shaken. */
const LAST_SHAKEN = 4
/** Bits of `render_flags`: drawn in this picture, a shape that changes, and it stops at a certain one. */
const [DRAWN, CHANGES, RUNS_ON] = [1, 8, 0x800]

/** What one more picture does to the match in memory. `shown` is the state of the shown game: it knows what is in view. */
export function drawing(game: Game, shown: Uint8Array): () => void {
  const { data, bytes } = game.engine
  const things: { thing: Records['object']; model: Records['drawn_model'] }[] = []
  for (let id = 1; id < SHORT_LIVED; id++) {
    const at = OBJECTS + id * OBJECT
    const here = STATE + at
    const kind = bytes[here + KIND]!
    const shakes = bytes[here + SHAKES] && (kind === BUILDING || kind === SCENERY)
    const runsOn = data.getUint16(here + FLAGS, true) & RUNS_ON
    if (!kind || (!shakes && !runsOn)) continue
    // Whatever is out of view waits until it is seen. A number can belong to somebody else there
    if (shown[at + KIND] !== kind || !(shown[at + FLAGS]! & DRAWN)) continue
    things.push({ thing: game.view('object', here), model: game.view('drawn_model', here) })
  }
  return () => {
    for (const { thing, model } of things) {
      const { class: kind, recovery_counter: shaken, render_flags: flags } = thing
      if (shaken && (kind === BUILDING || kind === SCENERY))
        thing.recovery_counter = shaken < LAST_SHAKEN ? shaken + 1 : 0
      const isNext = model.held_frame - (thing.frame_time >> 2) === 1
      if (flags & CHANGES && flags & RUNS_ON && isNext) thing.render_flags = flags & ~RUNS_ON
    }
  }
}
