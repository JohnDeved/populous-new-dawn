#include "../original.h"

// 00448ec0
/* Clear all flyby events; may be skipped */

void reset_flyby(void)

{
  int iVar1;
  undefined4 *puVar2;

  puVar2 = (undefined4 *)&game_state.field_0xcca5a;
  for (iVar1 = 0x6f; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  PART(game_state,838239,1) = PART(game_state,838239,1) | 0x10;
  return;
}
