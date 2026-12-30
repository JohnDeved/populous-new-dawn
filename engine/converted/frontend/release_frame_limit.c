#include "../original.h"

// 0049cfa0
/* Clear frame limiter bits */

void release_frame_limit(byte param_1)

{
  game_state.frame_limiters = game_state.frame_limiters & ~param_1;
  if (game_state.frame_limiters == 0) {
    frames_last_second = frame_rate_without_limit;
  }
  return;
}
