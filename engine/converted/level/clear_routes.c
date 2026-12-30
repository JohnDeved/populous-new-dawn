#include "../original.h"

// 0042c1c0
/* Clear the path solver scratch (0064f4a0) and both walk maps */

void clear_routes(void)

{
  int iVar1;
  undefined4 *puVar2;
  byte *pbVar3;

  puVar2 = &DAT_0064f4a0;
  for (iVar1 = 1999; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar2 = 0;
    puVar2 = puVar2 + 1;
  }
  *(undefined1 *)puVar2 = 0;
  pbVar3 = game_state.steep_walk_mask;
  for (iVar1 = 0x800; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar3[0] = 0;
    pbVar3[1] = 0;
    pbVar3[2] = 0;
    pbVar3[3] = 0;
    pbVar3 = pbVar3 + 4;
  }
  pbVar3 = game_state.gentle_walk_mask;
  for (iVar1 = 0x800; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar3[0] = 0;
    pbVar3[1] = 0;
    pbVar3[2] = 0;
    pbVar3[3] = 0;
    pbVar3 = pbVar3 + 4;
  }
  computer_path_nodes = 200;
  player_path_nodes = 200;
  computer_path_searches = 0;
  player_path_searches = 0;
  return;
}
