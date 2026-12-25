#include "../original.h"

// 004358f0
/* Move the interface to the next stage after a Ctrl click */

void advance_staged_orders(void)

{
  sbyte sVar1;
  int iVar2;
  int iVar3;
  sbyte sVar4;

  iVar2 = (int)player_tribe;
  (&DAT_00895e03)[game_state.tribes[iVar2].staged_count * 0x10] =
       (&DAT_00895e03)[game_state.tribes[iVar2].staged_count * 0x10] | 2;
  sVar1 = game_state.tribes[iVar2].staged_total + 1;
  game_state.tribes[iVar2].staged_total = sVar1;
  if (8 < sVar1) {
    game_state.tribes[iVar2].staged_total = 8;
  }
  iVar3 = (int)player_tribe;
  sVar1 = game_state.tribes[iVar3].staged_total;
  if (sVar1 < 0) {
    sVar1 = 0;
  }
  if (7 < sVar1) {
    sVar1 = 7;
  }
  sVar4 = game_state.tribes[iVar3].staged_count + 1;
  game_state.tribes[iVar3].staged_count = sVar4;
  if (sVar1 < sVar4) {
    game_state.tribes[iVar3].staged_count = 0;
  }
  iVar2 = (int)game_state.tribes[iVar2].staged_count;
  if (((&DAT_00895e03)[iVar2 * 0x10] & 1) != 0) {
    empty_4199b0((uint8_t *)&DAT_00895df6 + iVar2 * 4);
  }
  return;
}
