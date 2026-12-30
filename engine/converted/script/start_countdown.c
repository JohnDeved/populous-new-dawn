#include "../original.h"

// 004a5d20
/* Set the level clock in turns and its step */

void start_countdown(int param_1,int param_2)

{
  game_state.countdown_turns = param_1;
  game_state.countdown_step = param_2;
  game_state.countdown_flags = 3;
  return;
}
