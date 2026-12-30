#include "../original.h"

// 004d6660
/* Random walking speed, doubled under Bloodlust */

void draw_walk_speed(int param_1)

{
  short sVar1;
  uint uVar2;
  uint uVar3;

  uVar3 = (int)movement_types[*(byte *)(param_1 + 0x30)].speed >> 2;
  if (uVar3 == 0) {
    uVar3 = 1;
  }
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  sVar1 = movement_types[*(byte *)(param_1 + 0x30)].speed + (short)(game_state.random % uVar3);
  *(short *)(param_1 + 0x5f) = sVar1;
  if ((*(byte *)(param_1 + 0x16) & 8) != 0) {
    *(short *)(param_1 + 0x5f) = sVar1 * 2;
  }
  return;
}
