#include "../original.h"

// 00419480
/* 1 when a tribe is not in the level or was defeated at least 97 turns ago */

char is_tribe_out(int param_1)

{
  uint3 uVar1;

  uVar1 = (uint3)((uint)(param_1 * 0xc65 + 0x89d1c8) >> 8);
  if ((game_state.tribes[param_1].active != 0) && (game_state.tribes[param_1].defeat_timer < 0x61))
  {
    return (uint)uVar1 << 8;
  }
  return CONCAT31(uVar1,1);
}
