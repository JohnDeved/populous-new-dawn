#include "../original.h"

// 00448c80
/* Clear the 7 statistics counters of each of the 7 creature models */

void clear_creature_counters(void)

{
  int iVar1;
  undefined4 *puVar2;

  puVar2 = (undefined4 *)&game_state.field_0xb8568;
  for (iVar1 = 0x31; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  return;
}
