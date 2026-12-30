#include "../original.h"

// 00417ca0
/* Move the camera to a place and angle, gliding or at once; ends flyby and person following */

void request_camera_focus(ushort *param_1,ushort param_2,char param_3)

{
  ushort *puVar1;
  bool bVar2;
  int iVar3;

  bVar2 = true;
  if ((((camera_glides != '\0') && (*param_1 == camera_goal_x)) && (param_1[1] == camera_goal_y)) &&
     ((camera_goal_angle == param_2 && (param_3 == '\0')))) {
    bVar2 = false;
  }
  if (bVar2) {
    camera_glides = '\0';
    if (param_3 == '\0') {
      plan_camera_motion(param_1,param_2);
    }
    else {
      iVar3 = (int)player_tribe;
      puVar1 = &game_state.tribes[iVar3].camera_x;
      *puVar1 = *param_1;
      game_state.tribes[iVar3].camera_y = param_1[1];
      if (-1 < (short)param_2) {
        game_state.tribes[iVar3].camera_angle = param_2;
      }
      set_star_camera((short *)puVar1);
      rebuild_all_near_tiles = 1;
    }
  }
  cancel_flyby();
  PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
  camera_spin = 0;
  PART(game_state,838940,1) = 0;
  return;
}
