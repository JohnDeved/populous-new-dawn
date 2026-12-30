#include "../original.h"

// 004bb160
/* Start point of a shot relative to the camera */

void sky_shot_start(int param_1,T_position *param_2)

{
  undefined4 uVar1;
  uint uVar2;
  uint uVar3;

  if (((byte)game_state.game_flags & 0x20) == 0) {
    uVar3 = cosmetic_random * 0x24a1 + 0x24df;
    uVar2 = uVar3 >> 0xd;
    cosmetic_random = uVar2 | uVar3 * 0x80000;
    uVar1 = *(undefined4 *)(param_1 + 0x24);
    param_2->x = (short)uVar1;
    param_2->y = (short)((uint)uVar1 >> 0x10);
    param_2->height = *(short *)(param_1 + 0x28);
    move_by_angle(param_2,*(short *)(param_1 + 0x32) +
                          (-(ushort)((uVar2 & 1) == 0) & 0xff8f) + 0x438 & 0x7ff,0x1c00);
    return;
  }
  uVar1 = *(undefined4 *)(param_1 + 0x24);
  param_2->x = (short)uVar1;
  param_2->y = (short)((uint)uVar1 >> 0x10);
  param_2->height = *(short *)(param_1 + 0x28);
  move_by_angle(param_2,*(short *)(param_1 + 0x32) + 0x400U & 0x7ff,0x1000);
  return;
}
