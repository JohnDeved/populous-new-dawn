#include "../original.h"

// 0041cdc0
void remember_camera_angle(void)

{
  DAT_005fe42c = (int)(short)game_state.tribes[player_tribe].camera_angle;
  return;
}
