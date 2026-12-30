#include "../original.h"

// 00408e30
/* Let a tribe build a model from now on */

void allow_building(byte param_1,int param_2)

{
  uint *puVar1;

  puVar1 = &game_state.profiles[param_2].buildings;
  *puVar1 = *puVar1 | 1 << (param_1 & 0x1f);
  return;
}
