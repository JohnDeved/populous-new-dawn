import type { Game } from './game.ts'
import { MISSIONS, WON as WON_NOW } from './situation.ts'

/** Places in the campaign record: the flags of the first mission, and bytes from one mission to the next. */
export const [RESULT, NEXT] = [0x60, 0xa4]
/** Flag of a mission in there: it is won. */
export const WON = 1
/** Bit in the last byte of these flags, ours: it only counts as won. A real win clears it. The original never reads it. */
export const GIVEN = 0x80

/**
 * A new campaign that goes on with `mission`: all before it count as won, and the star map comes next.
 * The packs of the star map must be there. No film is shown.
 */
export function startCampaign(game: Game, mission: number): void {
  const { engine, events, globals } = game
  const flags = engine.address('campaign_record') + RESULT
  events.silent = true
  try {
    engine.guarded(() => {
      game.endDemo()
      engine.call('start_campaign')
      engine.call('load_star_map_data')
      // One after the other, as the player wins them, because each one opens others
      for (let level = 1; level < Math.min(mission, MISSIONS); level++) {
        engine.data.setUint32(flags + (level - 1) * NEXT, (GIVEN << 24) | WON, true)
        globals.session_flags |= WON_NOW
        engine.call('choose_star_map_level', level)
        engine.call('unlock_next_levels', 1)
      }
      engine.call('clear_outcome')
      engine.call('set_interface_state_3_1')
    })
  } finally {
    events.silent = false
  }
}
