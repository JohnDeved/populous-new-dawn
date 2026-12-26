#include "../original.h"

// 004492f0
/* Store the end view of the flyby */

void set_flyby_end(undefined2 param_1,undefined2 param_2,undefined2 param_3)

{
  PART(game_state,838239,1) = PART(game_state,838239,1) | 4;
  PART(game_state,838242,2) = param_1;
  PART(game_state,838244,2) = param_2;
  PART(game_state,838246,2) = param_3;
  return;
}
