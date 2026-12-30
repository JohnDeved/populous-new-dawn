#include "../original.h"

// 00408e90
/* Let a tribe build a model once; with last argument 0 it sets the unused second mask */

void allow_building_once(byte param_1,int param_2,char param_3)

{
  uint *puVar1;
  uint uVar2;

  uVar2 = 1 << (param_1 & 0x1f);
  if (param_3 != '\0') {
    puVar1 = &game_state.profiles[param_2].buildings_single_use;
    *puVar1 = *puVar1 | uVar2;
    return;
  }
  puVar1 = &game_state.profiles[param_2].buildings_extra;
  *puVar1 = *puVar1 | uVar2;
  return;
}
