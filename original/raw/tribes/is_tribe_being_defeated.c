#include "../original.h"

// 004194b0
/* 1 while the defeat timer of a T_tribe runs, 1 to 95 */

uint is_tribe_being_defeated(int param_1)

{
  uint uVar1;

  uVar1 = param_1 * 0xc65 + 0x89d1c8;
  if (((game_state.tribes[param_1].active != 0) &&
      (uVar1 = game_state.tribes[param_1].defeat_timer, uVar1 != 0)) && ((int)uVar1 < 0x60)) {
    return CONCAT31((int3)(uVar1 >> 8),1);
  }
  return uVar1 & 0xffffff00;
}
