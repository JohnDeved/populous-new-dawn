#include "../original.h"

// 00442880
/* Move the camera sideways and keep a part of the speed for gliding on */

void move_camera_sideways(int param_1,int param_2)

{
  if ((PART(level_flags_1,2,1) & 0x10) != 0) {
    param_1 = (int)(DAT_0089c6a9 * param_1 + (DAT_0089c6a9 * param_1 >> 0x1f & 0xffU)) >> 8;
  }
  move_by_angle((T_position *)&game_state.tribes[player_tribe].camera_x,
                game_state.tribes[player_tribe].camera_angle - 0x200 & 0x7ff,(short)param_1);
  if ((PART(level_flags_2,1,1) & 4) == 0) {
    DAT_008926cb = 0;
    return;
  }
  DAT_008926cb = (short)(param_2 * param_1 + (param_2 * param_1 >> 0x1f & 0xffU) >> 8);
  return;
}
