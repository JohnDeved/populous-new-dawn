#include "../original.h"

// 0049cf90
/* Set a frame limiter bit */

void request_frame_limit(byte param_1)

{
  game_state.frame_limiters = game_state.frame_limiters | param_1;
  return;
}
