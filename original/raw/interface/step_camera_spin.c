#include "../original.h"

// 00417c40
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void step_camera_spin(void)

{
  int iVar1;
  ushort uVar2;

  if ((DAT_0089c6e3 != 0) && (draw_mode != 2)) {
    iVar1 = (int)player_tribe;
    uVar2 = game_state.tribes[iVar1].camera_angle + DAT_0089c6e3;
    game_state.tribes[iVar1].camera_angle = uVar2;
    game_state.tribes[iVar1].camera_angle = uVar2 & 0x7ff;
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
  }
  return;
}
