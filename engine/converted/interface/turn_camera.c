#include "../original.h"

// 004429c0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Turn the camera and keep a part of the speed for turning on */

void turn_camera(int angle,int param_2)

{
  if ((PART(level_flags_1,2,1) & 0x10) != 0) {
    angle = (int)(DAT_0089c6a9 * angle + (DAT_0089c6a9 * angle >> 0x1f & 0xffU)) >> 8;
  }
  game_state.tribes[player_tribe].camera_angle =
       game_state.tribes[player_tribe].camera_angle + (short)angle & 0x7ff;
  (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
  if ((PART(level_flags_2,1,1) & 4) == 0) {
    DAT_008926c7 = 0;
    return;
  }
  DAT_008926c7 = (short)(param_2 * angle + (param_2 * angle >> 0x1f & 0xffU) >> 8);
  return;
}
