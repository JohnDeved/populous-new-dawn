#include "../original.h"

// 0041ba00
/* Start the camera move to the start cell and angle of the header */

void start_opening_camera(byte param_1)

{
  ushort local_2;

  opening_camera_kind = param_1;
  DAT_0089bbfb = 0;
  DAT_0089bbf8 = 0;
  if (level_header.start_cell == 0) {
    DAT_0089bbf3 = game_state.tribes[player_tribe].camera_x;
    DAT_0089bbf5 = game_state.tribes[player_tribe].camera_y;
  }
  else {
    local_2 = level_header.start_cell & 0xfffe;
    DAT_0089bbf3 = local_2 << 8;
    DAT_0089bbf5 = level_header.start_cell & 0xfe00;
  }
  if (level_header.start_angle == 0) {
    DAT_0089bbf9 = game_state.tribes[player_tribe].camera_angle;
    step_opening_camera();
    return;
  }
  DAT_0089bbf9 = level_header.start_angle;
  step_opening_camera();
  return;
}
