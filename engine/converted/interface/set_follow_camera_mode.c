#include "../original.h"

// 00419a60
/* Set how the following camera turns: not, to a fixed angle, constantly, or to see the person from
   the front */

void set_follow_camera_mode(undefined1 param_1,undefined2 param_2,undefined2 param_3)

{
  PART(game_state,838932,2) = param_2;
  PART(game_state,838934,2) = param_3;
  PART(game_state,838942,1) = param_1;
  PART(game_state,838945,1) = 0;
  PART(game_state,838944,1) = 0;
  return;
}
