#include "../original.h"

// 0047f6d0
/* Take back the camera shake after drawing; arm the next one if asked for */

void remove_camera_shake(void)

{
  ushort *puVar1;
  short sVar2;
  int iVar3;
  short sVar4;

  if ((load_level_flags & 0x20) != 0) {
    iVar3 = (int)player_tribe;
    sVar2 = (short)camera_shake_y;
    puVar1 = &game_state.tribes[iVar3].camera_x;
    *puVar1 = *puVar1 - (short)camera_shake_x;
    sVar4 = (short)camera_shake_heading;
    puVar1 = &game_state.tribes[iVar3].camera_y;
    *puVar1 = *puVar1 - sVar2;
    load_level_flags = load_level_flags & 0xffffffdf;
    game_state.tribes[iVar3].camera_angle = game_state.tribes[iVar3].camera_angle - sVar4 & 0x7ff;
  }
  if ((load_level_flags & 0x40) != 0) {
    load_level_flags = load_level_flags & 0xffffffbf | 0x20;
  }
  return;
}
