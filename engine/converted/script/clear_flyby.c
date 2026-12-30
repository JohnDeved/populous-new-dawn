#include "../original.h"

// 00448ea0
/* Clear the whole flyby record */

void clear_flyby(void)

{
  int iVar1;
  undefined4 *puVar2;

  puVar2 = (undefined4 *)&game_state.field_0xcca5a;
  for (iVar1 = 0x6f; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  return;
}
