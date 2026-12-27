#include "../original.h"

// 0042c150
/* Write the numbers 0 to 3 into the four tribe records */

void number_tribes(void)

{
  sbyte *psVar1;
  sbyte sVar2;

  sVar2 = 0;
  psVar1 = &game_state.tribes[0].index;
  do {
    *psVar1 = sVar2;
    psVar1 = psVar1 + 0xc65;
    sVar2 = sVar2 + 1;
  } while (psVar1 < &game_state.cells[0xb9].cliff);
  return;
}
