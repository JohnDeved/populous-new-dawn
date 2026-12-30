#include "../original.h"

// 00442920
/* Move the camera forward or back and keep a part of the speed for gliding on */

void move_camera_forward(int param_1,int param_2)

{
  if ((PART(level_flags_1,2,1) & 0x10) != 0) {
    param_1 = (int)(DAT_0089c6a9 * param_1 + (DAT_0089c6a9 * param_1 >> 0x1f & 0xffU)) >> 8;
  }
  move_by_angle((T_position *)&game_state.tribes[player_tribe].camera_x,
                game_state.tribes[player_tribe].camera_angle,(short)param_1);
  if ((PART(level_flags_2,1,1) & 4) == 0) {
    DAT_008926c9 = 0;
    return;
  }
  DAT_008926c9 = (short)(param_2 * param_1 + (param_2 * param_1 >> 0x1f & 0xffU) >> 8);
  return;
}
