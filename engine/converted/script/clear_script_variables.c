#include "../original.h"

// 0048c620
/* Meant to clear all script variables; clears those of tribes 2 and 3 and 256 bytes of the second
   walk map instead */

void clear_script_variables(void)

{
  int iVar1;
  int *piVar2;
  byte *pbVar3;

  piVar2 = game_state.scripts[1].variables;
  for (iVar1 = 0x40; iVar1 != 0; iVar1 = iVar1 + -1) {
    *piVar2 = 0;
    piVar2 = piVar2 + 1;
  }
  piVar2 = game_state.scripts[2].variables;
  for (iVar1 = 0x40; iVar1 != 0; iVar1 = iVar1 + -1) {
    *piVar2 = 0;
    piVar2 = piVar2 + 1;
  }
  pbVar3 = game_state.gentle_walk_mask + 0x118;
  for (iVar1 = 0x40; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar3[0] = 0;
    pbVar3[1] = 0;
    pbVar3[2] = 0;
    pbVar3[3] = 0;
    pbVar3 = pbVar3 + 4;
  }
  return;
}
