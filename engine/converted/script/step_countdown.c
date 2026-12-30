#include "../original.h"

// 004a5d40
/* Count the level clock down to 0 while not paused */

void step_countdown(void)

{
  if ((((((byte)session_flags & 2) == 0) && (((byte)game_state.countdown_flags & 1) != 0)) &&
      (0 < game_state.countdown_turns)) &&
     (game_state.countdown_turns = game_state.countdown_turns - game_state.countdown_step,
     game_state.countdown_turns < 0)) {
    game_state.countdown_turns = 0;
  }
  return;
}
