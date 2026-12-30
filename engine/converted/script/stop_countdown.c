#include "../original.h"

// 004a5eb0
/* Stop the level clock */

void stop_countdown(void)

{
  game_state.countdown_flags = game_state.countdown_flags & 0xfffffffe;
  return;
}
