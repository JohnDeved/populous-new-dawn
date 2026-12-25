#include "../original.h"

// 004935a0
/* Reset the idle time of a wood search */

void keep_timber_search(char param_1)

{
  if (param_1 != -1) {
    game_state.timber_searches[param_1].idle_turns = 0;
  }
  return;
}
