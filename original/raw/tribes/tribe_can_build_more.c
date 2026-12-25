#include "../original.h"

// 0041b4c0
/* Test that a tribe has fewer than 80 buildings and plans together */

undefined4 tribe_can_build_more(char param_1)

{
  int iVar1;

  iVar1 = (int)param_1;
  return CONCAT31((int3)((uint)(iVar1 * 0xc65 + 0x89d1c8) >> 8),
                  (int)(game_state.tribes[iVar1].building_count +
                       game_state.tribes[iVar1].plan_count) < 0x50);
}
