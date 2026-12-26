#include "../original.h"

// 0041c6d0
/* End the building phase when its time is up */

void step_land_shaping(void)

{
  if ((((byte)game_state.game_flags & 0x20) != 0) &&
     ((game_state.land_shaping_end_turn - game_state.turn) / 0xc == 0)) {
    end_land_shaping();
    return;
  }
  return;
}
