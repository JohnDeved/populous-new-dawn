#include "../original.h"

// 004a5ee0
/* Clear the display bit of the level clock */

void hide_countdown(void)

{
  game_state.countdown_flags = game_state.countdown_flags & 0xfffffffd;
  return;
}
