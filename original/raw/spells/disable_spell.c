#include "../original.h"

// 004c2c60
/* Forbid a spell and clear its stock */

void disable_spell(int param_1,int param_2)

{
  byte *pbVar1;

  game_state.profiles[param_2].spells =
       game_state.profiles[param_2].spells & ~(1 << ((byte)param_1 & 0x1f));
  pbVar1 = (byte *)(param_2 * 0x38 + 0x96071e + param_1);
  *pbVar1 = *pbVar1 & 0xf0;
  *pbVar1 = 0;
  return;
}
