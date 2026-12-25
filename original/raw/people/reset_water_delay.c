#include "../original.h"

// 004d4870
/* New random delay until the next visit to the shore */

uint reset_water_delay(int param_1)

{
  byte bVar1;
  uint uVar2;

  bVar1 = person_types[*(byte *)(param_1 + 0x2b)].water_delay >> 1;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  uVar2 = game_state.random / bVar1;
  *(byte *)(param_1 + 0x7c) = bVar1 + (char)(game_state.random % (uint)bVar1);
  return uVar2;
}
