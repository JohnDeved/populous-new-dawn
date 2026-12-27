#include "../original.h"

// 0041b610
/* Move the camera to the win or loss view */

void begin_result_camera(char param_1)

{
  int iVar1;

  if (((((byte)game_state.game_flags & 2) == 0) && (DAT_0089bb77 == '\0')) &&
     (((byte)demo_flags & 0x10) == 0)) {
    iVar1 = (int)player_tribe;
    DAT_0089bb6d = game_state.tribes[iVar1].camera_x;
    DAT_0089bb6f = game_state.tribes[iVar1].camera_y;
    DAT_0089bb73 = game_state.tribes[iVar1].camera_angle;
    DAT_0089bb69 = game_state.tribes[param_1].start_x;
    DAT_0089bb6b = game_state.tribes[param_1].start_y;
    DAT_0089bb77 = '\x01';
    DAT_0089bb76 = 0;
    DAT_0089bb71 = 0xffff;
    DAT_0089bb75 = 1;
  }
  return;
}
