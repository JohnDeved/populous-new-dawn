#include "../original.h"

// 0041b520
/* Reset a tribe's 12 statistics */

void clear_tribe_statistics(char param_1)

{
  int iVar1;
  uint (*pauVar2) [12];

  pauVar2 = game_state.statistics + param_1;
  for (iVar1 = 0xc; iVar1 != 0; iVar1 = iVar1 + -1) {
    (*pauVar2)[0] = 0;
    pauVar2 = (uint (*) [12])(*pauVar2 + 1);
  }
  game_state.level_clock = timeGetTime();
  return;
}
