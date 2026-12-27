#include "../original.h"

// 00417b70
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Turn the camera one step toward the target angle of a world view transition */

void step_camera_turn(void)

{
  ushort uVar1;
  int iVar2;

  if (DAT_0089ce35 != '\0') {
    iVar2 = (int)player_tribe;
    DAT_0089ce35 = DAT_0089ce35 + -1;
    if (DAT_0089c6c9 != 0) {
      if (DAT_0089ce35 != '\0') {
        uVar1 = game_state.tribes[iVar2].camera_angle + DAT_0089c6c9;
        game_state.tribes[iVar2].camera_angle = uVar1;
        game_state.tribes[iVar2].camera_angle = uVar1 & 0x7ff;
        (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
        return;
      }
      game_state.tribes[iVar2].camera_angle = DAT_0089c6c7;
      (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
      return;
    }
    DAT_0089ce35 = '\0';
    (*(uint32_t *)&render_state_flags) = (*(uint32_t *)&render_state_flags) | 0x80;
  }
  return;
}
