#include "../original.h"

// 0042b7f0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Clear all tribe totals and set up each tribe in the level */

void init_tribes(void)

{
  int iVar1;
  uint uVar2;
  uint uVar3;
  int iVar4;
  undefined4 *puVar5;

  rddata_chunk_data_0089798d.type = 0;
  PART(rddata_chunk_data_0089798d,2,2) = 0;
  PART(rddata_chunk_data_0089798d,4,4) = 0;
  DAT_00897995 = 0;
  _DAT_008926c7 = 0;
  _DAT_008926cb = 0;
  uVar2 = 0x89d1c8;
  do {
    *(undefined1 *)(uVar2 + 0xc20) = 0;
    uVar3 = uVar2 + 0xc65;
    *(undefined4 *)(uVar2 + 0x949) = 0;
    *(undefined4 *)(uVar2 + 0x91d) = 0;
    *(undefined4 *)(uVar2 + 0x925) = 0;
    *(undefined4 *)(uVar2 + 0x885) = 0;
    *(undefined4 *)(uVar2 + 0x881) = 0;
    *(undefined4 *)(uVar2 + 0x945) = 0;
    *(undefined4 *)(uVar2 + 0x94d) = 0;
    *(undefined4 *)(uVar2 + 0xa27) = 0;
    *(undefined4 *)(uVar2 + 0xa2b) = 0;
    *(undefined4 *)(uVar2 + 0xa2f) = 0;
    *(undefined4 *)(uVar2 + 0xa33) = 0;
    *(undefined2 *)(uVar2 + 0xa37) = 0;
    *(undefined4 *)(uVar2 + 0xa39) = 0;
    *(undefined4 *)(uVar2 + 0xa3d) = 0;
    *(undefined4 *)(uVar2 + 0xa41) = 0;
    *(undefined4 *)(uVar2 + 0xa45) = 0;
    *(undefined2 *)(uVar2 + 0xa49) = 0;
    puVar5 = (undefined4 *)(uVar2 + 0xa4b);
    for (iVar1 = 0x16; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar5 = 0;
      puVar5 = puVar5 + 1;
    }
    *(undefined2 *)puVar5 = 0;
    puVar5 = (undefined4 *)(uVar2 + 0xaa5);
    for (iVar1 = 0x1b; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar5 = 0;
      puVar5 = puVar5 + 1;
    }
    puVar5 = (undefined4 *)(uVar2 + 0xb11);
    for (iVar1 = 0x1b; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar5 = 0;
      puVar5 = puVar5 + 1;
    }
    puVar5 = (undefined4 *)(uVar2 + 0xb7d);
    for (iVar1 = 10; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar5 = 0;
      puVar5 = puVar5 + 1;
    }
    *(undefined4 *)(uVar2 + 0xba5) = 0;
    *(undefined4 *)(uVar2 + 0xba9) = 0;
    *(undefined2 *)(uVar2 + 0xbad) = 0;
    puVar5 = (undefined4 *)(uVar2 + 0xbaf);
    for (iVar1 = 10; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar5 = 0;
      puVar5 = puVar5 + 1;
    }
    uVar2 = uVar3;
  } while (uVar3 < 0x8a035c);
  iVar1 = 0;
  if (game_state.tribe_count != 0) {
    iVar4 = 0x89d1c8;
    do {
      init_tribe((char)iVar1);
      iVar1 = iVar1 + 1;
      clear_staged_orders(iVar4);
      iVar4 = iVar4 + 0xc65;
    } while (iVar1 < (int)(uint)game_state.tribe_count);
  }
  return;
}
