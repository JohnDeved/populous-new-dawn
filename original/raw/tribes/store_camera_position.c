#include "../original.h"

// 004199c0
/* Copy the local player's camera into a command record */

void store_camera_position(undefined4 *param_1)

{
  undefined1 uVar1;
  int iVar2;

  iVar2 = (int)player_tribe;
  *param_1 = *(undefined4 *)&game_state.tribes[iVar2].camera_x;
  *(undefined2 *)(param_1 + 1) = *(undefined2 *)&game_state.tribes[iVar2].field_0x28;
  *(ushort *)((int)param_1 + 10) = game_state.tribes[iVar2].camera_angle;
  *(short *)((int)param_1 + 6) = (short)screen_coord_3_x;
  *(short *)(param_1 + 2) = (short)screen_coord_3_y;
  uVar1 = (undefined1)draw_mode;
  *(byte *)((int)param_1 + 0xd) = *(byte *)((int)param_1 + 0xd) | 1;
  *(undefined1 *)(param_1 + 3) = uVar1;
  return;
}
