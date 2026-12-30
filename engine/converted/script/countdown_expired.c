#include "../original.h"

// 004a5ec0
/* 1 when the clock runs and is 0 */

undefined4 countdown_expired(void)

{
  if ((((byte)game_state.countdown_flags & 1) != 0) && (game_state.countdown_turns == 0)) {
    return 1;
  }
  return 0;
}
